import { afterEach, describe, expect, it, vi } from 'vitest'
import { AVATAR_FONT_RETRY_COOLDOWN_MS, AVATAR_FONT_TIMEOUT_MS } from './font'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (reason?: unknown) => void
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

async function setupWorkerFixture(options: { onLine?: boolean } = {}) {
  vi.resetModules()
  const mod = await import('./font')

  const addedFaces = new Set<FakeFontFace>()
  const instances: FakeFontFace[] = []
  let nextLoadBehavior: ((face: FakeFontFace) => Promise<FakeFontFace>) | null = null

  class FakeFontFace {
    readonly family: string
    readonly source: string
    readonly descriptors: FontFaceDescriptors
    status: FontFaceLoadStatus = 'unloaded'
    load: ReturnType<typeof vi.fn<() => Promise<FakeFontFace>>>

    constructor(family: string, source: string, descriptors: FontFaceDescriptors = {}) {
      this.family = family
      this.source = source
      this.descriptors = descriptors
      this.load = vi.fn<() => Promise<FakeFontFace>>(async () => {
        this.status = 'loading'
        const behavior = nextLoadBehavior
        nextLoadBehavior = null
        if (behavior) {
          return await behavior(this)
        }
        this.status = 'loaded'
        return this
      })
      instances.push(this)
    }
  }

  const fonts = {
    add: vi.fn<(face: FakeFontFace) => void>((face) => {
      addedFaces.add(face)
    }),
    check: vi.fn<(spec: string, text?: string) => boolean>(() =>
      [...addedFaces].some((face) => face.family === 'InterVariable' && face.status === 'loaded'),
    ),
    load: vi.fn<(spec: string, text?: string) => Promise<FakeFontFace[]>>(async () => [...addedFaces]),
  }

  const nav = { onLine: options.onLine ?? true }

  vi.stubGlobal('FontFace', FakeFontFace)
  vi.stubGlobal('fonts', fonts)
  vi.stubGlobal('navigator', nav)

  return {
    ...mod,
    fonts,
    instances,
    nav,
    setNextLoad(fn: (face: FakeFontFace) => Promise<FakeFontFace>) {
      nextLoadBehavior = fn
    },
  }
}

describe('avatar font loader', () => {
  it('cleanly no-ops in Node when FontFace and fonts are unavailable', async () => {
    vi.resetModules()
    const { ensureAvatarFontLoaded, isAvatarFontReady } = await import('./font')
    const fetchSpy = vi.fn<typeof globalThis.fetch>()
    vi.stubGlobal('fetch', fetchSpy)

    await expect(ensureAvatarFontLoaded()).resolves.toBeUndefined()
    expect(isAvatarFontReady()).toBe(false)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('loads and registers InterVariable once in Web Worker', async () => {
    const { ensureAvatarFontLoaded, isAvatarFontReady, fonts, instances } = await setupWorkerFixture()

    await ensureAvatarFontLoaded()
    expect(instances).toHaveLength(1)
    expect(instances[0].family).toBe('InterVariable')
    expect(instances[0].descriptors.weight).toBe('100 900')
    expect(fonts.add).toHaveBeenCalledWith(instances[0])
    expect(fonts.load).toHaveBeenCalledTimes(1)
    expect(isAvatarFontReady()).toBe(true)

    // Subsequent calls short-circuit immediately without constructing another FontFace
    await ensureAvatarFontLoaded()
    expect(instances).toHaveLength(1)
    expect(fonts.load).toHaveBeenCalledTimes(1)
  })

  it('does not wedge permanently when worker starts offline and later comes online', async () => {
    const { ensureAvatarFontLoaded, isAvatarFontReady, nav, instances } = await setupWorkerFixture({
      onLine: false,
    })

    await ensureAvatarFontLoaded()
    expect(instances).toHaveLength(0)
    expect(isAvatarFontReady()).toBe(false)

    nav.onLine = true
    await ensureAvatarFontLoaded()
    expect(instances).toHaveLength(1)
    expect(isAvatarFontReady()).toBe(true)
  })

  it('recovers cleanly when face.load() resolves after the 4s timeout', async () => {
    vi.useFakeTimers()
    const { ensureAvatarFontLoaded, isAvatarFontReady, fonts, instances, setNextLoad } =
      await setupWorkerFixture()

    const deferred = createDeferred<void>()
    setNextLoad(async (face) => {
      await deferred.promise
      face.status = 'loaded'
      return face
    })

    const first = ensureAvatarFontLoaded()
    await vi.advanceTimersByTimeAsync(AVATAR_FONT_TIMEOUT_MS)
    await first
    expect(isAvatarFontReady()).toBe(false)
    expect(fonts.add).not.toHaveBeenCalled()

    // Late arrival at 4.5s still registers the face into self.fonts
    await vi.advanceTimersByTimeAsync(500)
    deferred.resolve()
    await instances[0].load.mock.results[0]?.value
    await Promise.resolve()

    expect(fonts.add).toHaveBeenCalledWith(instances[0])
    expect(isAvatarFontReady()).toBe(true)

    // Next call sees font ready immediately (even within cooldown) and creates no duplicate FontFace
    await ensureAvatarFontLoaded()
    expect(instances).toHaveLength(1)
  })

  it('avoids unhandled rejections on late failure after timeout and retries after cooldown', async () => {
    vi.useFakeTimers()
    const unhandled: unknown[] = []
    const onUnhandled = (reason: unknown) => {
      unhandled.push(reason)
    }
    const nodeProcess = (
      globalThis as unknown as {
        process?: {
          on: (event: string, listener: (reason: unknown) => void) => void
          off: (event: string, listener: (reason: unknown) => void) => void
        }
      }
    ).process
    nodeProcess?.on('unhandledRejection', onUnhandled)

    try {
      const { ensureAvatarFontLoaded, isAvatarFontReady, instances, setNextLoad } =
        await setupWorkerFixture()

      const deferred = createDeferred<void>()
      setNextLoad(async () => {
        await deferred.promise
        throw new Error('late CDN failure')
      })

      const first = ensureAvatarFontLoaded()
      await vi.advanceTimersByTimeAsync(AVATAR_FONT_TIMEOUT_MS)
      await first
      expect(isAvatarFontReady()).toBe(false)

      // Late rejection after timeout must not surface as unhandledRejection
      deferred.reject(new Error('network reset'))
      await Promise.resolve()
      await Promise.resolve()
      expect(unhandled).toEqual([])

      // During cooldown, calls return immediately without retrying
      await ensureAvatarFontLoaded()
      expect(instances).toHaveLength(1)

      // After cooldown expires, retries cleanly and succeeds
      await vi.advanceTimersByTimeAsync(AVATAR_FONT_RETRY_COOLDOWN_MS)
      await ensureAvatarFontLoaded()
      expect(instances).toHaveLength(2)
      expect(isAvatarFontReady()).toBe(true)
    } finally {
      nodeProcess?.off('unhandledRejection', onUnhandled)
    }
  })

  it('retries on main thread if inter.css has not parsed yet during the first call', async () => {
    vi.useFakeTimers()
    vi.resetModules()
    const { ensureAvatarFontLoaded, isAvatarFontReady } = await import('./font')

    let cssParsed = false
    let fontLoaded = false
    const docFonts = {
      check: vi.fn<() => boolean>(() => fontLoaded),
      load: vi.fn<() => Promise<FontFace[]>>(async () => {
        if (cssParsed) {
          fontLoaded = true
          return [{} as FontFace]
        }
        return []
      }),
    }
    vi.stubGlobal('FontFace', class {})
    vi.stubGlobal('document', { fonts: docFonts })
    vi.stubGlobal('navigator', { onLine: true })

    // Early call before inter.css parses does not permanently cache success
    await ensureAvatarFontLoaded()
    expect(isAvatarFontReady()).toBe(false)
    expect(docFonts.load).toHaveBeenCalledTimes(1)

    // Within cooldown before stylesheet finishes, no duplicate load
    await ensureAvatarFontLoaded()
    expect(docFonts.load).toHaveBeenCalledTimes(1)

    // After cooldown expires and stylesheet has parsed, retries fonts.load and succeeds
    cssParsed = true
    await vi.advanceTimersByTimeAsync(AVATAR_FONT_RETRY_COOLDOWN_MS)
    await ensureAvatarFontLoaded()
    expect(docFonts.load).toHaveBeenCalledTimes(2)
    expect(isAvatarFontReady()).toBe(true)
  })
})
