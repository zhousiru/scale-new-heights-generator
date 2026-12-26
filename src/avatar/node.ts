import { Buffer } from 'node:buffer'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  runtimeCanvasToPngBytes,
  setCanvasRuntime,
  type CanvasRuntime,
} from '../shared/render/runtime'
import { createNapiCanvasRuntime } from '../shared/render/node'
import type { TextRenderInput } from '../shared/render/input'
import type { AvatarControls } from './config/defaults'
import { renderAvatar } from './render/avatar'
import { AVATAR_FALLBACK_FONT_FAMILY } from './render/font'

export type AvatarRenderInput = TextRenderInput<AvatarControls>

export type AvatarGeneratorRuntime = CanvasRuntime

export interface RenderAvatarNodeOptions {
  /**
   * Node 无头环境缺少系统拉丁/中文字体时的兜底字体路径；
   * 默认自动定位随包 public/DouyinSansBold.woff2。
   */
  fontFile?: string
}

const BUNDLED_AVATAR_FALLBACK_FONT = 'DouyinSansBold.woff2'
const registeredRuntimes = new WeakSet<AvatarGeneratorRuntime>()
let defaultGeneratorPromise: Promise<AvatarGenerator> | null = null

export { createNapiCanvasRuntime } from '../shared/render/node'

function candidateFontUrls(fileName: string): URL[] {
  return [
    new URL(`../../../public/${fileName}`, import.meta.url),
    new URL(`../../public/${fileName}`, import.meta.url),
    new URL(`../public/${fileName}`, import.meta.url),
    new URL(`./fonts/${fileName}`, import.meta.url),
  ]
}

function findBundledAvatarFallbackFont(): string {
  for (const url of candidateFontUrls(BUNDLED_AVATAR_FALLBACK_FONT)) {
    const filePath = fileURLToPath(url)
    if (existsSync(filePath)) return filePath
  }
  return ''
}

function registerAvatarFontsWithRuntime(
  runtime: AvatarGeneratorRuntime,
  fontFile?: string,
): void {
  if (!runtime.registerFont) return
  if (!fontFile) {
    if (runtime.hasFont?.(AVATAR_FALLBACK_FONT_FAMILY)) return
    if (!runtime.hasFont && registeredRuntimes.has(runtime)) return
  }

  const fontPath = fontFile ?? findBundledAvatarFallbackFont()
  if (!fontPath) return

  const registered = runtime.registerFont(fontPath, AVATAR_FALLBACK_FONT_FAMILY)
  if (!registered) {
    if (fontFile) {
      throw new Error(`注册头像兜底字体失败：${fontPath}`)
    }
    return
  }
  registeredRuntimes.add(runtime)
}

export async function registerAvatarFonts(
  fontFile?: string,
  runtime?: AvatarGeneratorRuntime,
): Promise<void> {
  registerAvatarFontsWithRuntime(runtime ?? (await createNapiCanvasRuntime()), fontFile)
}

async function defaultGenerator(): Promise<AvatarGenerator> {
  defaultGeneratorPromise ??= createNapiCanvasRuntime().then(
    (runtime) => new AvatarGenerator(runtime),
  )
  return defaultGeneratorPromise
}

export async function renderAvatarToPngBytes(
  input: AvatarRenderInput,
  options: RenderAvatarNodeOptions = {},
): Promise<Uint8Array> {
  return await (await defaultGenerator()).renderPngBytes(input, options)
}

export async function renderAvatarToBuffer(
  input: AvatarRenderInput,
  options: RenderAvatarNodeOptions = {},
): Promise<Buffer> {
  return await (await defaultGenerator()).renderBuffer(input, options)
}

export class AvatarGenerator {
  readonly runtime: AvatarGeneratorRuntime

  constructor(runtime: AvatarGeneratorRuntime) {
    this.runtime = runtime
    setCanvasRuntime(runtime)
  }

  registerFonts(fontFile?: string): void {
    registerAvatarFontsWithRuntime(this.runtime, fontFile)
  }

  async renderPngBytes(
    input: AvatarRenderInput,
    options: RenderAvatarNodeOptions = {},
  ): Promise<Uint8Array> {
    this.registerFonts(options.fontFile)
    const result = await renderAvatar(input)
    return await runtimeCanvasToPngBytes(result.canvas)
  }

  async renderBuffer(
    input: AvatarRenderInput,
    options: RenderAvatarNodeOptions = {},
  ): Promise<Buffer> {
    const bytes = await this.renderPngBytes(input, options)
    return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  }
}
