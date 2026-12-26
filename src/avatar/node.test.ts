import { Buffer } from 'node:buffer'
import { describe, expect, it } from 'vitest'
import { createNapiCanvasRuntime } from '../shared/render/node'
import { setCanvasRuntime } from '../shared/render/runtime'
import { renderAvatar } from './render/avatar'
import { AVATAR_FALLBACK_FONT_FAMILY, AVATAR_FONT_FAMILY } from './render/font'
import { AvatarGenerator, registerAvatarFonts, renderAvatarToBuffer } from './node'

function pngSize(bytes: Uint8Array) {
  const view = new DataView(Uint8Array.from(bytes).buffer)
  return {
    width: view.getUint32(16),
    height: view.getUint32(20),
  }
}

async function renderPixels(
  input: Parameters<typeof renderAvatar>[0],
  options: { forceFallbackFont?: boolean } = {},
) {
  const baseRuntime = await createNapiCanvasRuntime()
  await registerAvatarFonts(undefined, baseRuntime)
  const runtime = options.forceFallbackFont
    ? {
        ...baseRuntime,
        createCanvas: (width: number, height: number) => {
          const canvas = baseRuntime.createCanvas(width, height)
          const ctx = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D | null
          if (ctx) {
            const protoDesc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(ctx), 'font')
            if (protoDesc?.get && protoDesc?.set) {
              Object.defineProperty(ctx, 'font', {
                get() {
                  return protoDesc.get!.call(this)
                },
                set(value: string) {
                  protoDesc.set!.call(
                    this,
                    value.replace(AVATAR_FONT_FAMILY, `"${AVATAR_FALLBACK_FONT_FAMILY}"`),
                  )
                },
                configurable: true,
              })
            }
          }
          return canvas
        },
      }
    : baseRuntime
  const restoreRuntime = setCanvasRuntime(runtime)
  try {
    const result = await renderAvatar(input)
    const ctx = result.canvas.getContext('2d') as OffscreenCanvasRenderingContext2D
    const imageData = ctx.getImageData(0, 0, result.width, result.height)
    const pixelAt = (x: number, y: number) => {
      const px = Math.max(0, Math.min(result.width - 1, Math.round(x)))
      const py = Math.max(0, Math.min(result.height - 1, Math.round(y)))
      const offset = (py * result.width + px) * 4
      return {
        r: imageData.data[offset],
        g: imageData.data[offset + 1],
        b: imageData.data[offset + 2],
        a: imageData.data[offset + 3],
      }
    }
    return { width: result.width, height: result.height, pixelAt }
  } finally {
    restoreRuntime()
  }
}

const ONCALL_CENTER_CASES = [
  { text: 'P0', style: 'oncallRed' as const },
  { text: 'P1', style: 'oncallOrange' as const },
  { text: 'P2', style: 'oncallYellow' as const },
  { text: '紧急', style: 'oncallRed' as const },
  { text: '值班\n通知', style: 'oncallBlue' as const },
]

function measureOncallInkBounds(
  pixelAt: (x: number, y: number) => { r: number; g: number; b: number; a: number },
  size: number,
) {
  const cx = size * 0.5
  const cy = size * 0.5
  const safeRx = size * (0.312 - 0.02)
  const safeRy = size * (0.325 - 0.02)

  let minX = size
  let maxX = -1
  let minY = size
  let maxY = -1
  for (let y = Math.floor(cy - safeRy); y <= Math.ceil(cy + safeRy); y += 1) {
    for (let x = Math.floor(cx - safeRx); x <= Math.ceil(cx + safeRx); x += 1) {
      const nx = (x - cx) / safeRx
      const ny = (y - cy) / safeRy
      if (nx * nx + ny * ny > 1) continue
      const p = pixelAt(x, y)
      if (p.r > 240 && p.g > 240 && p.b > 240) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }

  return {
    cx,
    cy,
    minX,
    maxX,
    minY,
    maxY,
    inkCenterX: (minX + maxX) / 2,
    inkCenterY: (minY + maxY) / 2,
  }
}

describe('node avatar renderer', () => {
  it('renders a fixed-size square PNG', async () => {
    const buffer = await renderAvatarToBuffer({
      text: '前端群',
      style: 'sunset',
      size: 256,
      rotation: -8,
    })

    expect(buffer).toBeInstanceOf(Buffer)
    expect(buffer.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
    expect(pngSize(buffer)).toEqual({ width: 256, height: 256 })
  })

  it('uses CSS-exact corner-to-corner gradient span at 135°', async () => {
    const { pixelAt } = await renderPixels({
      text: ' ',
      mode: 'fill',
      customColors: ['#FF0000', '#0000FF'],
      gradientAngle: 135,
      size: 256,
    }).catch(() => renderPixels({
      text: '.',
      mode: 'fill',
      customColors: ['#FF0000', '#0000FF'],
      gradientAngle: 135,
      size: 256,
    }))

    const tl = pixelAt(0, 0)
    const nearTl = pixelAt(24, 24)
    const br = pixelAt(255, 255)
    const nearBr = pixelAt(231, 231)

    // Corners hit exact stops and vary smoothly along the outer 15% (not clamped flat!)
    expect(tl.r).toBeGreaterThan(250)
    expect(tl.b).toBeLessThan(5)
    expect(nearTl.b).toBeGreaterThan(15)
    expect(nearTl.r).toBeLessThan(240)

    expect(br.b).toBeGreaterThan(250)
    expect(br.r).toBeLessThan(5)
    expect(nearBr.r).toBeGreaterThan(15)
    expect(nearBr.b).toBeLessThan(240)
  })

  it('always exports full-bleed opaque square canvases across fill, outline, and oncall modes', async () => {
    const cases = [
      { text: '字节跳动', mode: 'fill' as const, style: 'aurora' as const, solidFill: true, textRule: 'tenant' as const },
      { text: '前端群', mode: 'fill' as const, style: 'sunset' as const },
      { text: '群', mode: 'outline' as const, style: 'deepBlue' as const },
      { text: 'P0', mode: 'oncall' as const, style: 'oncallRed' as const },
    ]

    for (const input of cases) {
      const rendered = await renderPixels({ ...input, size: 256 })
      for (const [x, y] of [[0, 0], [255, 0], [0, 255], [255, 255]]) {
        expect(rendered.pixelAt(x, y).a).toBe(255)
      }
    }
  })

  it('renders outline mode with calibrated 0.03125 ring stroke', async () => {
    const { pixelAt } = await renderPixels({
      text: '群',
      mode: 'outline',
      style: 'deepBlue',
      size: 256,
    })

    // Outside circle is white
    const outerCorner = pixelAt(2, 2)
    expect(outerCorner).toEqual({ r: 255, g: 255, b: 255, a: 255 })

    // Ring at top center (y = 4px inside 8px stroke) matches B500 #3370FF
    const ring = pixelAt(128, 4)
    expect(ring.r).toBeCloseTo(0x33, -1)
    expect(ring.g).toBeCloseTo(0x70, -1)
    expect(ring.b).toBeCloseTo(0xff, -1)
  })

  it('renders ByteDance Oncall speech-bubble ring, vertical-ellipse cutout, and custom gradients', async () => {
    const size = 256
    const { pixelAt } = await renderPixels({
      text: 'P0',
      mode: 'oncall',
      style: 'oncallRed',
      size,
    })

    // Full-bleed diagonal gradient corners (#FF0101 TL -> #FF758F BR)
    const tl = pixelAt(1, 1)
    expect(tl.r).toBeGreaterThan(245)
    expect(tl.g).toBeLessThan(15)
    expect(tl.b).toBeLessThan(15)

    const br = pixelAt(size - 2, size - 2)
    expect(br.r).toBeGreaterThan(245)
    expect(br.g).toBeGreaterThan(105)
    expect(br.b).toBeGreaterThan(130)

    // Speech-bubble ring top & bottom-left tail are pure white
    const ringTop = pixelAt(size * 0.5, size * 0.14)
    expect(ringTop).toEqual({ r: 255, g: 255, b: 255, a: 255 })

    const tail = pixelAt(size * 0.21, size * 0.82)
    expect(tail).toEqual({ r: 255, g: 255, b: 255, a: 255 })

    // Vertical-ellipse inner cutout: top inner (r=0.319 < innerRy=0.325) is gradient,
    // while horizontal at same distance (r=0.319 > innerRx=0.312) is white ring!
    const topInner = pixelAt(size * 0.5, size * (0.5 - 0.318))
    expect(topInner.g).toBeLessThan(200)
    const rightRing = pixelAt(size * (0.5 + 0.318), size * 0.5)
    expect(rightRing).toEqual({ r: 255, g: 255, b: 255, a: 255 })

    // Custom gradient & 1-3+ char PNG export works cleanly
    for (const badge of ['A', 'P1', 'SRE', '值班\n通知']) {
      const buf = await renderAvatarToBuffer({
        text: badge,
        mode: 'oncall',
        customColors: ['#16B853', '#7CE89E'],
        size: 256,
      })
      expect(pngSize(buf)).toEqual({ width: 256, height: 256 })
    }
  })

  it('keeps Oncall text dead-center vertically and horizontally inside the inner ellipse for P0, P1, P2, CJK, and multiline', async () => {
    const size = 256
    for (const item of ONCALL_CENTER_CASES) {
      const { pixelAt } = await renderPixels({
        text: item.text,
        mode: 'oncall',
        style: item.style,
        size,
      })
      const bounds = measureOncallInkBounds(pixelAt, size)
      expect(bounds.maxX).toBeGreaterThan(bounds.minX)
      expect(bounds.maxY).toBeGreaterThan(bounds.minY)
      expect(Math.abs(bounds.inkCenterX - bounds.cx)).toBeLessThan(size * 0.04)
      expect(Math.abs(bounds.inkCenterY - bounds.cy)).toBeLessThan(size * 0.015)
      expect(bounds.minX).toBeGreaterThan(size * 0.2)
      expect(bounds.maxX).toBeLessThan(size * 0.8)
    }
  })

  it('registers bundled fallback font automatically and keeps all Oncall cases centered when only fallback font is available', async () => {
    const baseRuntime = await createNapiCanvasRuntime()
    const registered: Array<{ filePath: string; family: string }> = []
    let hasFallback = false
    const generator = new AvatarGenerator({
      ...baseRuntime,
      hasFont: (family) => (family === AVATAR_FALLBACK_FONT_FAMILY ? hasFallback : baseRuntime.hasFont(family)),
      registerFont: (filePath, family) => {
        registered.push({ filePath, family })
        hasFallback = true
        return baseRuntime.registerFont(filePath, family)
      },
    })

    try {
      const buffer = await generator.renderBuffer({
        text: '紧急',
        mode: 'oncall',
        style: 'oncallRed',
        size: 256,
      })
      expect(pngSize(buffer)).toEqual({ width: 256, height: 256 })
      expect(registered).toHaveLength(1)
      expect(registered[0].family).toBe(AVATAR_FALLBACK_FONT_FAMILY)
      expect(registered[0].filePath).toMatch(/DouyinSansBold\.woff2$/)
      expect(baseRuntime.hasFont(AVATAR_FALLBACK_FONT_FAMILY)).toBe(true)
    } finally {
      setCanvasRuntime(baseRuntime)
    }

    const size = 256
    for (const item of ONCALL_CENTER_CASES) {
      const { pixelAt } = await renderPixels(
        {
          text: item.text,
          mode: 'oncall',
          style: item.style,
          size,
        },
        { forceFallbackFont: true },
      )
      const bounds = measureOncallInkBounds(pixelAt, size)
      expect(bounds.maxX).toBeGreaterThan(bounds.minX)
      expect(bounds.maxY).toBeGreaterThan(bounds.minY)
      expect(Math.abs(bounds.inkCenterX - bounds.cx)).toBeLessThan(size * 0.04)
      expect(Math.abs(bounds.inkCenterY - bounds.cy)).toBeLessThan(size * 0.015)
      expect(bounds.minX).toBeGreaterThan(size * 0.2)
      expect(bounds.maxX).toBeLessThan(size * 0.8)
    }
  })
})
