import { describe, expect, it } from 'vitest'
import { classifyCjkPunctuation, resolvePunctuationMetrics } from './punctuation'
import type { GlyphMeasurement } from './types'

function fullwidthClosing(fontSize: number): GlyphMeasurement {
  return {
    advanceWidth: fontSize,
    left: -fontSize * 0.15,
    right: fontSize * 0.36,
    ascent: fontSize * 0.7,
    descent: fontSize * 0.05,
  }
}

function fullwidthOpening(fontSize: number): GlyphMeasurement {
  return {
    advanceWidth: fontSize,
    left: -fontSize * 0.62,
    right: fontSize * 0.88,
    ascent: fontSize * 0.7,
    descent: fontSize * 0.05,
  }
}

describe('classifyCjkPunctuation', () => {
  it('classifies closing, opening, and symmetric punctuation accurately', () => {
    for (const ch of ['，', '。', '、', '！', '？', '：', '；', '）', '】', '》', '」', '』', '”', '’']) {
      expect(classifyCjkPunctuation(ch)).toBe('closing')
    }
    for (const ch of ['（', '【', '《', '「', '『', '“', '‘']) {
      expect(classifyCjkPunctuation(ch)).toBe('opening')
    }
    for (const ch of ['·', '—', '…', '高', 'A', ',', '.', '!']) {
      expect(classifyCjkPunctuation(ch)).toBe('none')
    }
  })
})

describe('resolvePunctuationMetrics', () => {
  const fontSize = 220

  it('trims excess trailing bearing on closing fullwidth punctuation without clipping ink', () => {
    const measurement = fullwidthClosing(fontSize)
    const inkWidth = measurement.right + measurement.left
    const optical = resolvePunctuationMetrics('，', measurement, fontSize, '高', '峰')

    expect(optical.advanceWidth).toBeLessThan(fontSize * 0.6)
    expect(optical.advanceWidth).toBeGreaterThan(inkWidth)
    expect(optical.offsetX).toBeLessThanOrEqual(0)
  })

  it('tightens consecutive punctuation pairs like ）， and 。“', () => {
    const closing = fullwidthClosing(fontSize)
    const opening = fullwidthOpening(fontSize)

    const normalPeriod = resolvePunctuationMetrics('。', closing, fontSize, '甲', '乙')
    const pairedPeriod = resolvePunctuationMetrics('。', closing, fontSize, '甲', '“')
    expect(pairedPeriod.advanceWidth).toBeLessThan(normalPeriod.advanceWidth)

    const normalQuote = resolvePunctuationMetrics('“', opening, fontSize, '甲', '乙')
    const pairedQuote = resolvePunctuationMetrics('“', opening, fontSize, '。', '乙')
    expect(pairedQuote.advanceWidth).toBeLessThan(normalQuote.advanceWidth)
    expect(pairedQuote.offsetX).toBeLessThan(normalQuote.offsetX)
  })

  it('shifts opening punctuation left to remove leading whitespace gap', () => {
    const measurement = fullwidthOpening(fontSize)
    const optical = resolvePunctuationMetrics('（', measurement, fontSize, '甲', '乙')

    expect(optical.offsetX).toBeLessThan(-fontSize * 0.3)
    expect(optical.advanceWidth).toBeLessThan(fontSize * 0.65)
    // 偏移后墨迹左缘仍位于正区间（留有合理前距，不向左侵入前字）。
    const shiftedInkLeft = optical.offsetX - measurement.left
    expect(shiftedInkLeft).toBeGreaterThan(0)
  })

  it('does not compress middle/symmetric punctuation like — … ·', () => {
    for (const ch of ['—', '…', '·']) {
      const measurement: GlyphMeasurement = {
        advanceWidth: fontSize,
        left: -fontSize * 0.1,
        right: fontSize * 0.9,
        ascent: fontSize * 0.45,
        descent: -fontSize * 0.25,
      }
      expect(resolvePunctuationMetrics(ch, measurement, fontSize)).toEqual({
        offsetX: 0,
        advanceWidth: fontSize,
      })
    }
  })

  it('leaves already-compact glyphs and full-box measurements untouched', () => {
    const compactQuote: GlyphMeasurement = {
      advanceWidth: fontSize * 0.33,
      left: -fontSize * 0.05,
      right: fontSize * 0.31,
      ascent: fontSize * 0.8,
      descent: -fontSize * 0.5,
    }
    expect(resolvePunctuationMetrics('“', compactQuote, fontSize, '甲', '乙')).toEqual({
      offsetX: 0,
      advanceWidth: compactQuote.advanceWidth,
    })
  })
})
