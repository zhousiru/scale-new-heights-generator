/** 头像画布与网页缩略图共用的跨平台无衬线字体栈（含 Windows Segoe UI / 微软雅黑回退） */
export const AVATAR_FONT_FAMILY =
  '"InterVariable", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", "Helvetica Neue", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", sans-serif'

const INTER_VARIABLE_FAMILY = 'InterVariable'
const INTER_VARIABLE_URL = 'https://rsms.me/inter/font-files/InterVariable.woff2?v=4.1'
const INTER_SAMPLE_TEXT = 'P0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const FONT_LOAD_TIMEOUT_MS = 4_000

let avatarFontLoadPromise: Promise<void> | null = null

function getFontFaceSet(): FontFaceSet | undefined {
  return typeof document !== 'undefined'
    ? document.fonts
    : (globalThis as unknown as { fonts?: FontFaceSet }).fonts
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs = FONT_LOAD_TIMEOUT_MS): Promise<T> {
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

/**
 * 在浏览器主线程与 Web Worker 中加载 InterVariable，使 Canvas 与网页共用同一套拉丁/数字字体；
 * Node 环境或离线场景下静默降级至跨平台无衬线字体栈，不阻塞渲染。
 */
export function ensureAvatarFontLoaded(): Promise<void> {
  const fonts = getFontFaceSet()
  if (!fonts || typeof FontFace === 'undefined') {
    return Promise.resolve()
  }

  avatarFontLoadPromise ??= loadInterVariable(fonts).catch(() => {
    // 离线或 CDN 不可达时静默回退至系统字体栈，不重复阻塞后续渲染
  })

  return avatarFontLoadPromise
}

async function loadInterVariable(fonts: FontFaceSet): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return
  }

  const checkSpec = `700 16px "${INTER_VARIABLE_FAMILY}"`
  if (fonts.check(checkSpec, 'P0')) {
    return
  }

  // 主线程已由 index.html 的 inter.css 声明 @font-face，直接等待其就绪即可；
  // Web Worker 拥有独立的 FontFaceSet，需显式注册同一份 InterVariable.woff2（命中浏览器缓存）。
  if (typeof document === 'undefined') {
    const face = new FontFace(
      INTER_VARIABLE_FAMILY,
      `url("${INTER_VARIABLE_URL}") format("woff2")`,
      { style: 'normal', weight: '100 900' },
    )
    const loaded = await withTimeout(face.load())
    fonts.add(loaded)
  }

  await withTimeout(fonts.load(checkSpec, INTER_SAMPLE_TEXT))
}
