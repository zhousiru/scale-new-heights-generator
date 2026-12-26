import { describe, expect, it } from 'vitest'
import { measureSquareGlyph } from '../render/glyphMeasureFixtures'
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

const defaultMeasureOptions: StickerFormatMeasureOptions = {
  fontSize: 220,
  letterSpacing: -8,
  lineHeight: 1,
  compressPunctuation: true,
  measureGlyph: measureSquareGlyph,
}

describe('stickerFormatToggle', () => {
  it.each([
    ['', 0],
    ['   \n\t\r\n  ', 0],
    ['勇攀高峰', 1],
    ['\n勇攀高峰\n ', 1],
    ['今天天气\n真不错呀', 2],
    ['第一行\r\n\r\n第二行\r第三行', 3],
  ])('counts non-empty lines for %j as %i', (text, expected) => {
    expect(countNonEmptyLines(text)).toBe(expected)
  })

  it('activates on multi-line format and restores original text and peak on deactivate', () => {
    const initial = { text: '今天天气真不错呀', peak: true }
    const lines = formatStickerLines(initial.text, defaultMeasureOptions)

    const activated = applyStickerFormatLines(initial, lines)
    expect(activated).toEqual({
      active: true,
      text: '今天天气\n真不错呀',
      peak: false,
      snapshot: {
        text: '今天天气真不错呀',
        appliedText: '今天天气\n真不错呀',
        peak: true,
      },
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

  it('cancels active state on edits, external changes, or single-line text/snapshots', () => {
    const activated = applyStickerFormatLines(
      { text: '今天天气真不错呀', peak: true },
      ['今天天气', '真不错呀'],
    )
    expect(isStickerFormatActive(activated.snapshot, activated.text)).toBe(true)

    for (const edited of ['今天天气\n真不错呀！', '勇攀高峰', '今天天气真不错呀', '\n今天天气真不错呀\n ']) {
      expect(isStickerFormatActive(activated.snapshot, edited)).toBe(false)
      expect(deactivateStickerFormat(activated.snapshot, edited)).toBeNull()
    }

    // 即便快照中记录的文本只有一行，也不允许进入激活态
    const singleLineSnapshot: StickerFormatSnapshot = {
      text: '勇攀\n高峰',
      appliedText: '勇攀高峰',
      peak: true,
    }
    expect(isStickerFormatActive(singleLineSnapshot, '勇攀高峰')).toBe(false)
    expect(deactivateStickerFormat(singleLineSnapshot, '勇攀高峰')).toBeNull()
  })

  it.each([
    ['勇攀高峰', '勇攀高峰'],
    ['勇攀\n高峰', '勇攀高峰'],
  ])('does not activate when formatting %j collapses to single line %j', (input, expected) => {
    const initial = { text: input, peak: true }
    const result = applyStickerFormatLines(
      initial,
      formatStickerLines(initial.text, defaultMeasureOptions),
    )
    expect(result).toEqual({
      text: expected,
      peak: true,
      snapshot: null,
      active: false,
    })
    expect(isStickerFormatActive(result.snapshot, result.text)).toBe(false)
  })

  it.each([true, false])('activates on already-formatted multi-line text and restores peak=%s', (peak) => {
    const applied = applyStickerFormatLines(
      { text: '今天天气\n真不错呀', peak },
      ['今天天气', '真不错呀'],
    )
    expect(applied.active).toBe(true)
    expect(applied.peak).toBe(false)
    expect(deactivateStickerFormat(applied.snapshot, applied.text)).toEqual({
      text: '今天天气\n真不错呀',
      peak,
      snapshot: null,
      active: false,
    })
  })

  describe('shouldShowStickerFormatButton', () => {
    it.each([
      ['', false, false],
      ['   ', false, false],
      [' \n\t\r\n  ', false, false],
      ['高峰不常有', false, false],
      ['勇攀高峰', false, false],
      ['Hello', false, false],
      ['今天天气很好', false, false],
      ['\n高峰不常有\n ', false, false],
      ['今天天气真不错呀', false, true],
      ['Scale new heights together', false, true],
      ['\n今天天气真不错呀\n ', false, true],
      ['勇攀\n高峰', false, true],
      ['A\nB', false, true],
      ['高\r\n峰', false, true],
      ['高峰不常有', true, true],
      ['', true, true],
    ])('returns %s for text=%j (active=%s)', (text, active, expected) => {
      expect(shouldShowStickerFormatButton(text, active, defaultMeasureOptions)).toBe(expected)
    })

    it('keeps showing after activation and re-evaluates wrapping on typography changes', () => {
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

      const wideSpacingOptions: StickerFormatMeasureOptions = {
        ...defaultMeasureOptions,
        letterSpacing: 60,
      }
      expect(shouldShowStickerFormatButton('今天天气很好', false, defaultMeasureOptions)).toBe(false)
      expect(shouldShowStickerFormatButton('今天天气很好', false, wideSpacingOptions)).toBe(true)
    })
  })
})
