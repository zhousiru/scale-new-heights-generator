import { classifyCjkPunctuation } from './punctuation'
import type { GlyphMeasurement } from './types'

export function createSquareMeasure(latinRatio = 0.55) {
  return (grapheme: string, fontSize: number): GlyphMeasurement => {
    const isNarrow = /^[\u0020-\u007e]$/u.test(grapheme)
    const width = grapheme === ' '
      ? fontSize * 0.28
      : isNarrow
        ? fontSize * latinRatio
        : fontSize
    return {
      advanceWidth: width,
      left: 0,
      right: width,
      ascent: fontSize * 0.8,
      descent: fontSize * 0.2,
    }
  }
}

export const measureSquareGlyph = createSquareMeasure()

export function fullwidthClosingPunctuation(fontSize: number): GlyphMeasurement {
  return {
    advanceWidth: fontSize,
    left: -fontSize * 0.15,
    right: fontSize * 0.36,
    ascent: fontSize * 0.72,
    descent: fontSize * 0.08,
  }
}

export function fullwidthOpeningPunctuation(fontSize: number): GlyphMeasurement {
  return {
    advanceWidth: fontSize,
    left: -fontSize * 0.62,
    right: fontSize * 0.88,
    ascent: fontSize * 0.72,
    descent: fontSize * 0.08,
  }
}

/** 模拟全角字体的中式标点实际墨迹边界（带真实留白），验证 wrap.ts 与 layout.ts 共用光学挤压 */
export function createFullwidthPunctMeasure(
  fallback: (grapheme: string, fontSize: number) => GlyphMeasurement = measureSquareGlyph,
) {
  return (grapheme: string, fontSize: number): GlyphMeasurement => {
    const role = classifyCjkPunctuation(grapheme)
    if (role === 'closing') return fullwidthClosingPunctuation(fontSize)
    if (role === 'opening') return fullwidthOpeningPunctuation(fontSize)
    return fallback(grapheme, fontSize)
  }
}
