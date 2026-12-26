import { describe, expect, it } from 'vitest'
import { createFullwidthPunctMeasure, measureSquareGlyph } from './glyphMeasureFixtures'
import { formatStickerLines } from './wrap'

describe('formatStickerLines', () => {
  const baseOptions = {
    fontSize: 220,
    letterSpacing: -8,
    lineHeight: 1,
    measureGlyph: measureSquareGlyph,
  }

  it('keeps short single-line Chinese text on one line', () => {
    for (const text of ['聚焦', '勇攀高峰', '高峰不常有', '做了≠做好了']) {
      expect(formatStickerLines(text, baseOptions)).toEqual([text])
    }
  })

  it('wraps long single-line Chinese text at word boundaries into balanced near-square lines', () => {
    expect(formatStickerLines('今天天气真不错呀', baseOptions)).toEqual([
      '今天天气',
      '真不错呀',
    ])
    expect(formatStickerLines('今天天气真不错啊哈', baseOptions)).toEqual([
      '今天',
      '天气真',
      '不错啊哈',
    ])
    expect(formatStickerLines('今天天气真不错我们一起去', baseOptions)).toEqual([
      '今天天气',
      '真不错',
      '我们一起去',
    ])
    expect(formatStickerLines('今天天气真不错我们一起去吃火锅吧', baseOptions)).toEqual([
      '今天天气',
      '真不错我们',
      '一起去吃',
      '火锅吧',
    ])
  })

  it('keeps Chinese words intact on realistic sentences via Intl.Segmenter', () => {
    const meeting = formatStickerLines(
      '今天下午三点召开全员项目复盘会，请大家准时参加！',
      baseOptions,
    )
    expect(meeting.join('')).toBe('今天下午三点召开全员项目复盘会，请大家准时参加！')
    for (const word of ['今天', '下午', '召开', '项目', '大家', '准时', '参加']) {
      expect(meeting.some((line) => line.includes(word))).toBe(true)
    }

    const quote = formatStickerLines('“高峰”不常有，但我们总能攀登！', baseOptions)
    expect(quote.join('')).toBe('“高峰”不常有，但我们总能攀登！')
    for (const word of ['“高峰”', '常有，', '我们', '总能', '攀登！']) {
      expect(quote.some((line) => line.includes(word))).toBe(true)
    }

    const mixed = formatStickerLines('We Are ByteDancers 一起攀登高峰', baseOptions)
    expect(mixed).toEqual(['We Are', 'ByteDancers', '一起攀登高峰'])
  })

  it('keeps closing and opening punctuation attached so punctuation never dangles', () => {
    const lines = formatStickerLines('今天天气真不错，我们一起去吃火锅吧！', baseOptions)
    expect(lines.length).toBeGreaterThanOrEqual(3)
    for (const line of lines) {
      expect(line).not.toMatch(/^[，。、！？：；）】》」』”’.,!?;:\])}]/)
      expect(line).not.toMatch(/[（【《「『“‘[({]$/)
    }
    expect(lines.join('')).toBe('今天天气真不错，我们一起去吃火锅吧！')
  })

  it('wraps multi-word English text at word boundaries and trims boundary spaces', () => {
    expect(formatStickerLines('We Are ByteDancers', baseOptions)).toEqual([
      'We Are',
      'ByteDancers',
    ])

    const sentence = formatStickerLines(
      'scale new heights together every single day',
      baseOptions,
    )
    expect(sentence.length).toBeGreaterThanOrEqual(3)
    for (const line of sentence) {
      expect(line).toBe(line.trim())
    }
    expect(sentence.join(' ')).toBe('scale new heights together every single day')
  })

  it('falls back to grapheme wrapping for a single unbroken long token or oversized URL segment', () => {
    const token = 'abcdefghijklmnopqrstuvwxyz'
    const lines = formatStickerLines(token, baseOptions)
    expect(lines.length).toBeGreaterThanOrEqual(3)
    expect(lines.join('')).toBe(token)

    const withUrl = '请访问 https://example.com/very/long/unbroken/path 谢谢'
    const urlLines = formatStickerLines(withUrl, baseOptions)
    expect(urlLines.length).toBeGreaterThanOrEqual(3)
    expect(urlLines.some((line) => line.includes('请访问'))).toBe(true)
    expect(urlLines.some((line) => line.includes('谢谢'))).toBe(true)

    // 超长单元带附着开闭标点拆分时仍遵循避头尾，避免（落行尾或）！落行首。
    const wrappedPunctUrl = formatStickerLines(
      '一二三四五（https://example.com/a/b/c/d/e/f/g）！好',
      baseOptions,
    )
    expect(wrappedPunctUrl.join('')).toBe('一二三四五（https://example.com/a/b/c/d/e/f/g）！好')
    for (const line of wrappedPunctUrl) {
      expect(line).not.toMatch(/^[，。、！？：；）】》」』”’.,!?;:\])}]/)
      expect(line).not.toMatch(/[（【《「『“‘[({]$/)
    }
  })

  it('handles emoji sequences as atomic graphemes', () => {
    expect(formatStickerLines('🚀🔥🎉✨💯🎯🏆🌟', baseOptions)).toEqual([
      '🚀🔥🎉✨',
      '💯🎯🏆🌟',
    ])
  })

  it('trims surrounding blank lines and preserves whitespace-only input as-is', () => {
    expect(formatStickerLines('今天天气真不错啊\n\n', baseOptions)).toEqual(['今天天气', '真不错啊'])
    expect(formatStickerLines('\n今天天气真不错啊\n ', baseOptions)).toEqual(['今天天气', '真不错啊'])
    expect(formatStickerLines('   \n  ', baseOptions)).toEqual(['   ', '  '])
  })

  it('uses optical CJK punctuation compression by default and respects compressPunctuation: false', () => {
    const opticalOptions = {
      ...baseOptions,
      measureGlyph: createFullwidthPunctMeasure(),
    }
    // “高峰”不常有！（8 字素，其中 3 个全角标点经光学挤压后总宽 < 6.5em，保持单行）
    expect(formatStickerLines('“高峰”不常有！', opticalOptions)).toEqual(['“高峰”不常有！'])
    // 关闭标点挤压或使用满宽 mock 时按原始全角步进测量，超过 6.5em 触发折行。
    expect(
      formatStickerLines('“高峰”不常有！', { ...opticalOptions, compressPunctuation: false }).length,
    ).toBeGreaterThan(1)
    expect(formatStickerLines('“高峰”不常有！', baseOptions).length).toBeGreaterThan(1)
  })

  it('flattens and re-wraps manual multi-line text with proper ASCII boundary spacing', () => {
    const messyCjk = '今天下午\n三点召开全员项目复盘会，\n请大家准时参加！'
    const formatted = formatStickerLines(messyCjk, baseOptions)
    expect(formatted.length).toBeGreaterThanOrEqual(3)
    expect(formatted.join('')).toBe('今天下午三点召开全员项目复盘会，请大家准时参加！')

    expect(formatStickerLines('We Are\nByteDancers\n一起攀登高峰', baseOptions)).toEqual([
      'We Are',
      'ByteDancers',
      '一起攀登高峰',
    ])

    // 短多行经一键排版合并后可回归整洁单行。
    expect(formatStickerLines('勇攀\n高峰', baseOptions)).toEqual(['勇攀高峰'])

    // 合并英文引号/括号边界时自动补空格，避免粘连成 (Hello)World 或 We Are"ByteDancers"(Team)。
    expect(formatStickerLines('(Hello)\nWorld', baseOptions)).toEqual(['(Hello) World'])
    const quotedEnglish = formatStickerLines('We Are\n"ByteDancers"\n(Team)', baseOptions)
    expect(quotedEnglish.join(' ')).toBe('We Are "ByteDancers" (Team)')
    for (const line of quotedEnglish) {
      expect(line).not.toContain('Are"')
      expect(line).not.toContain('"(Team)')
    }
  })
})
