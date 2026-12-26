/** Node 无头环境缺少系统拉丁/中文字体时的兜底字体族名（浏览器不注册此族名，不影响网页渲染） */
export const AVATAR_FALLBACK_FONT_FAMILY = 'AvatarFallbackSans'

/** 头像画布与网页缩略图共用的跨平台无衬线字体栈（含 Windows / macOS / Linux 及 Node 兜底回退） */
export const AVATAR_FONT_FAMILY =
  `"InterVariable", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", "Helvetica Neue", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "Noto Sans CJK SC", "WenQuanYi Micro Hei", "Liberation Sans", "DejaVu Sans", "${AVATAR_FALLBACK_FONT_FAMILY}", sans-serif`

const INTER_VARIABLE_FAMILY = 'InterVariable'
const INTER_VARIABLE_URL = 'https://rsms.me/inter/font-files/InterVariable.woff2?v=4.1'
const INTER_CHECK_SPEC = `700 16px "${INTER_VARIABLE_FAMILY}"`
const INTER_SAMPLE_TEXT = 'P0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'

/** 单次等待字体 CDN 加载的最长超时（毫秒） */
export const AVATAR_FONT_TIMEOUT_MS = 4_000
/** 加载失败或超时后的重试冷却时长（毫秒），避免离线/弱网下每次渲染重复卡顿 */
export const AVATAR_FONT_RETRY_COOLDOWN_MS = 30_000

let inFlightLoadPromise: Promise<void> | null = null
let workerFaceLoadPromise: Promise<FontFace> | null = null
let retryAfter = 0

function getFontFaceSet(): FontFaceSet | undefined {
  return typeof document !== 'undefined'
    ? document.fonts
    : (globalThis as unknown as { fonts?: FontFaceSet }).fonts
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs = AVATAR_FONT_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout>
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Avatar font load timed out')), timeoutMs)
  })
  try {
    return await Promise.race([promise, timeout])
  } finally {
    clearTimeout(timer!)
  }
}

/** 当前环境中 InterVariable 是否已经就绪（供 Worker 缓存键区分回退渲染与字体就绪渲染） */
export function isAvatarFontReady(): boolean {
  const fonts = getFontFaceSet()
  if (!fonts) return false
  try {
    return fonts.check(INTER_CHECK_SPEC, 'P0')
  } catch {
    return false
  }
}

/**
 * 在浏览器主线程与 Web Worker 中加载 InterVariable，使 Canvas 与网页共用同一套拉丁/数字字体；
 * Node 环境或离线/超时场景下静默降级至跨平台无衬线字体栈，不阻塞渲染，并在网络恢复或冷却结束后自动重试。
 */
export function ensureAvatarFontLoaded(): Promise<void> {
  const fonts = getFontFaceSet()
  if (!fonts || typeof FontFace === 'undefined') {
    return Promise.resolve()
  }

  if (fonts.check(INTER_CHECK_SPEC, 'P0')) {
    retryAfter = 0
    return Promise.resolve()
  }

  // 离线状态不写入失败冷却或缓存，联网后下一次渲染可立即重新加载
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return Promise.resolve()
  }

  if (inFlightLoadPromise) {
    return inFlightLoadPromise
  }

  if (Date.now() < retryAfter) {
    return Promise.resolve()
  }

  const loading = loadInterVariable(fonts)
    .then((ready) => {
      retryAfter = ready ? 0 : Date.now() + AVATAR_FONT_RETRY_COOLDOWN_MS
    })
    .catch(() => {
      retryAfter = Date.now() + AVATAR_FONT_RETRY_COOLDOWN_MS
    })
    .finally(() => {
      if (inFlightLoadPromise === loading) {
        inFlightLoadPromise = null
      }
    })

  inFlightLoadPromise = loading
  return loading
}

async function loadInterVariable(fonts: FontFaceSet): Promise<boolean> {
  // 主线程已由 index.html 的 inter.css 声明 @font-face，直接等待其就绪即可；
  // Web Worker 拥有独立的 FontFaceSet，需显式注册同一份 InterVariable.woff2（命中浏览器缓存）。
  if (typeof document === 'undefined') {
    if (!workerFaceLoadPromise) {
      const face = new FontFace(
        INTER_VARIABLE_FAMILY,
        `url("${INTER_VARIABLE_URL}") format("woff2")`,
        { style: 'normal', weight: '100 900' },
      )
      const faceLoad = face.load().then(
        (loaded) => {
          fonts.add(loaded)
          if (workerFaceLoadPromise === faceLoad) {
            workerFaceLoadPromise = null
          }
          return loaded
        },
        (error: unknown) => {
          if (workerFaceLoadPromise === faceLoad) {
            workerFaceLoadPromise = null
          }
          throw error
        },
      )
      // 防止超时返回后延迟失败触发 unhandledRejection
      faceLoad.catch(() => {})
      workerFaceLoadPromise = faceLoad
    }

    await withTimeout(workerFaceLoadPromise)
  }

  await withTimeout(fonts.load(INTER_CHECK_SPEC, INTER_SAMPLE_TEXT))
  return fonts.check(INTER_CHECK_SPEC, 'P0')
}
