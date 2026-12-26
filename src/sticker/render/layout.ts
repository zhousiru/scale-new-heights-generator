import { splitGraphemes } from '../../shared/render/input'
import type { StickerFlavor } from '../config/defaults'
import { classifyGrapheme, type GraphemeKind } from './characters'
import { resolvePunctuationMetrics } from './punctuation'
import { wrapStickerText } from './wrap'
import {
  IDENTITY_GLYPH_TRANSFORM,
  type Bounds,
  type GlyphMeasurement,
  type GlyphPlacement,
  type GlyphTransform,
  type StickerLayout,
} from './types'

export { classifyGrapheme, type GraphemeKind }

export function getAlternatingOffset(index: number, amplitude: number): number {
  return index % 2 === 0 ? -amplitude : amplitude
}

/** 图形类 Emoji 匹配；命中后保持直立，避免斜切描边产生尖峰 */
const EMOJI_PATTERN = /\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}]|[\u200d\u{FE0F}\u{20E3}]/u // eslint-disable-line no-misleading-character-class

// 对于永远不应被斜切的字素（彩色 Emoji 字形）返回 true。
export function isEmojiGrapheme(grapheme: string): boolean {
  return EMOJI_PATTERN.test(grapheme)
}

export function measureSkewedGlyphBounds(measurement: GlyphMeasurement, skewDeg: number): Bounds {
  const skewTangent = Math.tan((skewDeg * Math.PI) / 180)
  const corners = [
    { x: -measurement.left, y: -measurement.ascent },
    { x: measurement.right, y: -measurement.ascent },
    { x: -measurement.left, y: measurement.descent },
    { x: measurement.right, y: measurement.descent },
  ]

  let minX = Number.POSITIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  let maxY = Number.NEGATIVE_INFINITY

  for (const corner of corners) {
    const nextY = corner.y + skewTangent * corner.x
    minX = Math.min(minX, corner.x)
    minY = Math.min(minY, nextY)
    maxX = Math.max(maxX, corner.x)
    maxY = Math.max(maxY, nextY)
  }

  return { minX, minY, maxX, maxY }
}

export function createStickerLayout(
  text: string,
  options: {
    fontSize: number
    alternatingOffset: number
    letterSpacing: number
    lineHeight?: number
    flavor?: StickerFlavor
    glyphTransform?: GlyphTransform
    /** 开启后将过长文本自动折行为近似正方形多行 */
    autoWrap?: boolean
    /** 开启后多行排版自动关闭字符上下浮动 */
    autoFlat?: boolean
    measureGlyph: (grapheme: string, fontSize: number) => GlyphMeasurement
  },
): StickerLayout {
  const glyphTransform = options.glyphTransform ?? IDENTITY_GLYPH_TRANSFORM
  // 垂直斜切参与字形边界测量，让居中/裁剪把倾斜后的外扩纳入考量。
  const verticalSkewDeg = glyphTransform.skewDeg[1]
  const lineHeight = options.lineHeight ?? 1.1
  const lines = options.autoWrap
    ? wrapStickerText(text, {
        fontSize: options.fontSize,
        letterSpacing: options.letterSpacing,
        lineHeight,
        measureGlyph: options.measureGlyph,
      })
    : text.split(/\r\n|\r|\n/)
  const nonEmptyLineCount = lines.filter((line) => line.trim().length > 0).length
  const effectiveAlternatingOffset =
    options.autoFlat && nonEmptyLineCount > 1 ? 0 : options.alternatingOffset
  const lineSpacing = options.fontSize * lineHeight
  const laidLines = lines.map((line) =>
    layoutLine(line, {
      ...options,
      alternatingOffset: effectiveAlternatingOffset,
      verticalSkewDeg,
    }),
  )

  const lineWidths = laidLines.map((line) =>
    line.bounds ? line.bounds.maxX - line.bounds.minX : 0,
  )
  const maxWidth = lineWidths.reduce((max, width) => Math.max(max, width), 0)
  const commonLeft = laidLines.reduce(
    (left, line) => (line.bounds ? Math.min(left, line.bounds.minX) : left),
    Number.POSITIVE_INFINITY,
  )
  const anchorLeft = Number.isFinite(commonLeft) ? commonLeft : 0

  const placements: GlyphPlacement[] = []
  let bounds: Bounds | null = null

  laidLines.forEach((line, lineIndex) => {
    const offsetY = lineIndex * lineSpacing
    const shiftX = line.bounds
      ? anchorLeft + (maxWidth - (line.bounds.maxX - line.bounds.minX)) / 2 - line.bounds.minX
      : 0
    if (line.bounds) {
      const shiftedBounds = offsetBounds(line.bounds, shiftX, offsetY)
      bounds = bounds ? mergeBounds(bounds, shiftedBounds) : shiftedBounds
    }

    for (const placement of line.placements) {
      const shifted: GlyphPlacement = {
        grapheme: placement.grapheme,
        x: placement.x + shiftX,
        baselineY: placement.baselineY + offsetY,
        advanceWidth: placement.advanceWidth,
        bounds: offsetBounds(placement.bounds, shiftX, offsetY),
        skew: placement.skew,
      }
      placements.push(shifted)
    }
  })

  return {
    lines,
    placements,
    bounds: bounds ?? emptyBounds(),
    letterSpacing: options.letterSpacing,
    fontSize: options.fontSize,
    flavor: options.flavor ?? 'snh',
    glyphTransform,
  }
}

function layoutLine(
  text: string,
  options: {
    fontSize: number
    verticalSkewDeg: number
    alternatingOffset: number
    letterSpacing: number
    measureGlyph: (grapheme: string, fontSize: number) => GlyphMeasurement
  },
): { placements: GlyphPlacement[]; bounds: Bounds | null } {
  const graphemes = splitGraphemes(text)
  const letterSpacing = options.letterSpacing
  // 垂直斜切的正切：把词内字母的锚点沿倾斜基线预先下压，实现整词连续倾斜。
  const verticalSkewTangent = Math.tan((options.verticalSkewDeg * Math.PI) / 180)

  const placements: GlyphPlacement[] = []
  let cursorX = 0
  let bounds: Bounds | null = null

  // 一个“单元”是一个攀登步。每个 CJK 字符自成一个单元，而连续的拉丁词字符
  // 共享同一个单元（因而共享同一个 baselineY），使英文词内所有字母坐落同一高度。
  let unitIndex = -1
  let prevKind: GraphemeKind | null = null
  // 当前攀登单元起点的水平笔位；词内字母以此为参照计算 unitOffsetX。
  let unitStartX = 0

  graphemes.forEach((grapheme, index) => {
    const kind = classifyGrapheme(grapheme)

    if (kind === 'space') {
      const measurement = options.measureGlyph(grapheme, options.fontSize)
      // 空格保持字体自然宽度，避免西文单词粘连。
      const advanceWidth = Math.max(0, measurement.advanceWidth)
      const spaceBounds = {
        minX: cursorX,
        minY: -measurement.ascent,
        maxX: cursorX + advanceWidth,
        maxY: measurement.descent,
      }
      bounds = bounds ? mergeBounds(bounds, spaceBounds) : spaceBounds
      cursorX += advanceWidth
      prevKind = 'space'
      return
    }

    const continuesWord = kind === 'word' && prevKind === 'word'
    if (!continuesWord) {
      unitIndex += 1
      unitStartX = cursorX
    }

    const measurement = options.measureGlyph(grapheme, options.fontSize)
    const optical = resolvePunctuationMetrics(
      grapheme,
      measurement,
      options.fontSize,
      graphemes[index - 1],
      graphemes[index + 1],
    )
    const canSkew = !isEmojiGrapheme(grapheme)
    const drawX = cursorX + optical.offsetX
    // 字母相对所属单元起点的水平偏移；CJK/Emoji 自成一个单元恒为 0。
    const unitOffsetX = drawX - unitStartX
    const skewedBounds = measureSkewedGlyphBounds(
      measurement,
      canSkew ? options.verticalSkewDeg : 0,
    )
    // 词内字母的锚点沿倾斜基线预先下压 tan(垂直斜切)*词内偏移，叠加到攀登基线上。
    // 这样整个英文单词共享一条连续倾斜的基线，绘制时逐字形的垂直斜切便自然首尾相接，
    // 消除了原先每个字母各自以自身锚点倾斜导致的参差。
    const wordTiltY = canSkew ? verticalSkewTangent * unitOffsetX : 0
    const baselineY = getAlternatingOffset(unitIndex, options.alternatingOffset) + wordTiltY
    const placementBounds = offsetBounds(skewedBounds, drawX, baselineY)

    placements.push({
      grapheme,
      x: drawX,
      baselineY,
      advanceWidth: optical.advanceWidth,
      bounds: placementBounds,
      skew: canSkew,
    })

    bounds = bounds ? mergeBounds(bounds, placementBounds) : placementBounds
    cursorX += optical.advanceWidth + letterSpacing
    prevKind = kind
  })

  return { placements, bounds }
}

export function mergeBounds(left: Bounds, right: Bounds): Bounds {
  return {
    minX: Math.min(left.minX, right.minX),
    minY: Math.min(left.minY, right.minY),
    maxX: Math.max(left.maxX, right.maxX),
    maxY: Math.max(left.maxY, right.maxY),
  }
}

function offsetBounds(bounds: Bounds, offsetX: number, offsetY: number): Bounds {
  return {
    minX: bounds.minX + offsetX,
    minY: bounds.minY + offsetY,
    maxX: bounds.maxX + offsetX,
    maxY: bounds.maxY + offsetY,
  }
}

function emptyBounds(): Bounds {
  return {
    minX: 0,
    minY: 0,
    maxX: 0,
    maxY: 0,
  }
}
