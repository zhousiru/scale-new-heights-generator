import { describe, expect, it } from 'vitest'
import type { GlyphMeasurement } from '../render/types'
import { formatStickerLines } from '../render/wrap'
import {
  applyStickerFormatLines,
  countNonEmptyLines,
  deactivateStickerFormat,
  isStickerFormatActive,
  shouldShowStickerFormatButton,
  type StickerFormatMeasureOptions,
  type StickerFormatSnapshot,
} from './stickerFormatToggle'

function measureSquareGlyph(grapheme: string, fontSize: number): GlyphMeasurement {
  const isNarrow = /^[\u0020-\u007e]$/u.test(grapheme)
  const width = grapheme === ' '
    ? fontSize * 0.28
    : isNarrow
      ? fontSize * 0.55
      : fontSize
  return {
    advanceWidth: width,
    left: 0,
    right: width,
    ascent: fontSize * 0.8,
    descent: fontSize * 0.2,
  }
}

describe('stickerFormatToggle', () => {
  it('counts non-empty lines across line ending variants', () => {
    expect(countNonEmptyLines('')).toBe(0)
    expect(countNonEmptyLines('   \n\t\r\n  ')).toBe(0)
    expect(countNonEmptyLines('勇攀高峰')).toBe(1)
    expect(countNonEmptyLines('\n勇攀高峰\n ')).toBe(1)
    expect(countNonEmptyLines('今天天气\n真不错呀')).toBe(2)
    expect(countNonEmptyLines('第一行\r\n\r\n第二行\r第三行')).toBe(3)
  })

  it('activates on multi-line format and restores original text and peak on deactivate', () => {
    const initial = { text: '今天天气真不错呀', peak: true }
    const lines = formatStickerLines(initial.text, {
      fontSize: 220,
      letterSpacing: -8,
      lineHeight: 1,
      compressPunctuation: true,
      measureGlyph: measureSquareGlyph,
    })

    const activated = applyStickerFormatLines(initial, lines)
    expect(activated.active).toBe(true)
    expect(activated.text).toBe('今天天气\n真不错呀')
    expect(activated.peak).toBe(false)
    expect(activated.snapshot).toEqual({
      text: '今天天气真不错呀',
      appliedText: '今天天气\n真不错呀',
      peak: true,
    })
    expect(isStickerFormatActive(activated.snapshot, activated.text)).toBe(true)

    const deactivated = deactivateStickerFormat(activated.snapshot, activated.text)
    expect(deactivated).toEqual({
      text: '今天天气真不错呀',
      peak: true,
      snapshot: null,
      active: false,
    })
    expect(isStickerFormatActive(deactivated?.snapshot ?? null, deactivated?.text ?? '')).toBe(false)
  })

  it('cancels active state when text is edited to something else or changed externally', () => {
    const activated = applyStickerFormatLines(
      { text: '今天天气真不错呀', peak: true },
      ['今天天气', '真不错呀'],
    )
    expect(isStickerFormatActive(activated.snapshot, activated.text)).toBe(true)

    // 用户编辑内容或切换预设后自动退出激活态
    expect(isStickerFormatActive(activated.snapshot, '今天天气\n真不错呀！')).toBe(false)
    expect(isStickerFormatActive(activated.snapshot, '勇攀高峰')).toBe(false)
    expect(deactivateStickerFormat(activated.snapshot, '今天天气\n真不错呀！')).toBeNull()
  })

  it('cancels active state when text returns to a single non-empty line', () => {
    const activated = applyStickerFormatLines(
      { text: '今天天气真不错呀', peak: true },
      ['今天天气', '真不错呀'],
    )
    expect(isStickerFormatActive(activated.snapshot, '今天天气真不错呀')).toBe(false)
    expect(isStickerFormatActive(activated.snapshot, '\n今天天气真不错呀\n ')).toBe(false)

    // 即便快照中记录的文本只有一行，也不允许进入激活态
    const singleLineSnapshot: StickerFormatSnapshot = {
      text: '勇攀\n高峰',
      appliedText: '勇攀高峰',
      peak: true,
    }
    expect(isStickerFormatActive(singleLineSnapshot, '勇攀高峰')).toBe(false)
    expect(deactivateStickerFormat(singleLineSnapshot, '勇攀高峰')).toBeNull()
  })

  it('does not activate when short text stays on a single line', () => {
    const initial = { text: '勇攀高峰', peak: true }
    const lines = formatStickerLines(initial.text, {
      fontSize: 220,
      letterSpacing: -8,
      lineHeight: 1,
      compressPunctuation: true,
      measureGlyph: measureSquareGlyph,
    })

    const result = applyStickerFormatLines(initial, lines)
    expect(result).toEqual({
      text: '勇攀高峰',
      peak: true,
      snapshot: null,
      active: false,
    })
    expect(isStickerFormatActive(result.snapshot, result.text)).toBe(false)
  })

  it('applies flattened single-line text without activating when short manual multi-line collapses to one line', () => {
    const initial = { text: '勇攀\n高峰', peak: true }
    const lines = formatStickerLines(initial.text, {
      fontSize: 220,
      letterSpacing: -8,
      lineHeight: 1,
      compressPunctuation: true,
      measureGlyph: measureSquareGlyph,
    })

    const result = applyStickerFormatLines(initial, lines)
    expect(result).toEqual({
      text: '勇攀高峰',
      peak: true,
      snapshot: null,
      active: false,
    })
  })

  it('activates when multi-line text is already formatted and preserves peak restoration', () => {
    const withPeakOn = applyStickerFormatLines(
      { text: '今天天气\n真不错呀', peak: true },
      ['今天天气', '真不错呀'],
    )
    expect(withPeakOn.active).toBe(true)
    expect(withPeakOn.peak).toBe(false)
    expect(deactivateStickerFormat(withPeakOn.snapshot, withPeakOn.text)).toEqual({
      text: '今天天气\n真不错呀',
      peak: true,
      snapshot: null,
      active: false,
    })

    const withPeakOff = applyStickerFormatLines(
      { text: '今天天气\n真不错呀', peak: false },
      ['今天天气', '真不错呀'],
    )
    expect(withPeakOff.active).toBe(true)
    expect(withPeakOff.peak).toBe(false)
    expect(deactivateStickerFormat(withPeakOff.snapshot, withPeakOff.text)).toEqual({
      text: '今天天气\n真不错呀',
      peak: false,
      snapshot: null,
      active: false,
    })
  })

  describe('shouldShowStickerFormatButton', () => {
    const defaultMeasureOptions: StickerFormatMeasureOptions = {
      fontSize: 220,
      letterSpacing: -8,
      lineHeight: 1,
      compressPunctuation: true,
      measureGlyph: measureSquareGlyph,
    }

    it('hides the button for empty or whitespace-only input', () => {
      expect(shouldShowStickerFormatButton('', false, defaultMeasureOptions)).toBe(false)
      expect(shouldShowStickerFormatButton('   ', false, defaultMeasureOptions)).toBe(false)
      expect(shouldShowStickerFormatButton(' \n\t\r\n  ', false, defaultMeasureOptions)).toBe(false)
    })

    it('hides the button for short single-line text that does not wrap', () => {
      expect(shouldShowStickerFormatButton('高峰不常有', false, defaultMeasureOptions)).toBe(false)
      expect(shouldShowStickerFormatButton('勇攀高峰', false, defaultMeasureOptions)).toBe(false)
      expect(shouldShowStickerFormatButton('Hello', false, defaultMeasureOptions)).toBe(false)
      expect(shouldShowStickerFormatButton('今天天气很好', false, defaultMeasureOptions)).toBe(false)
      expect(shouldShowStickerFormatButton('\n高峰不常有\n ', false, defaultMeasureOptions)).toBe(false)
    })

    it('shows the button for long single-line text that wraps to multiple lines', () => {
      expect(shouldShowStickerFormatButton('今天天气真不错呀', false, defaultMeasureOptions)).toBe(true)
      expect(shouldShowStickerFormatButton('Scale new heights together', false, defaultMeasureOptions)).toBe(true)
      expect(shouldShowStickerFormatButton('\n今天天气真不错呀\n ', false, defaultMeasureOptions)).toBe(true)
    })

    it('shows the button for multi-line text even when each line is short', () => {
      expect(shouldShowStickerFormatButton('勇攀\n高峰', false, defaultMeasureOptions)).toBe(true)
      expect(shouldShowStickerFormatButton('A\nB', false, defaultMeasureOptions)).toBe(true)
      expect(shouldShowStickerFormatButton('高\r\n峰', false, defaultMeasureOptions)).toBe(true)
    })

    it('shows the button whenever format state is active', () => {
      expect(shouldShowStickerFormatButton('高峰不常有', true, defaultMeasureOptions)).toBe(true)
      expect(shouldShowStickerFormatButton('', true, defaultMeasureOptions)).toBe(true)

      const activated = applyStickerFormatLines(
        { text: '今天天气真不错呀', peak: true },
        ['今天天气', '真不错呀'],
      )
      expect(
        shouldShowStickerFormatButton(
          activated.text,
          isStickerFormatActive(activated.snapshot, activated.text),
          defaultMeasureOptions,
        ),
      ).toBe(true)
    })

    it('re-evaluates single-line wrapping based on typography options', () => {
      const wideSpacingOptions: StickerFormatMeasureOptions = {
        ...defaultMeasureOptions,
        letterSpacing: 60,
      }
      expect(shouldShowStickerFormatButton('今天天气很好', false, defaultMeasureOptions)).toBe(false)
      expect(shouldShowStickerFormatButton('今天天气很好', false, wideSpacingOptions)).toBe(true)
    })
  })
})
