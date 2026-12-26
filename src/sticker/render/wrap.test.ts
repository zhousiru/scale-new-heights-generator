import { describe, expect, it } from 'vitest'
import { formatStickerLines, formatStickerText, wrapStickerText } from './wrap'
import type { GlyphMeasurement } from './types'

function createSquareMeasure(latinRatio = 0.55) {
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

/** 模拟全角字体的中式标点实际墨迹边界（带真实留白），验证 wrap.ts 与 layout.ts 共用光学挤压 */
function createFullwidthPunctMeasure() {
  const base = createSquareMeasure()
  return (grapheme: string, fontSize: number): GlyphMeasurement => {
    if (/^[，。、！？：；）】》」』”’]$/u.test(grapheme)) {
      return {
        advanceWidth: fontSize,
        left: -fontSize * 0.15,
        right: fontSize * 0.36,
        ascent: fontSize * 0.72,
        descent: fontSize * 0.08,
      }
    }
    if (/^[（【《「『“‘]$/u.test(grapheme)) {
      return {
        advanceWidth: fontSize,
        left: -fontSize * 0.62,
        right: fontSize * 0.88,
        ascent: fontSize * 0.72,
        descent: fontSize * 0.08,
      }
    }
    return base(grapheme, fontSize)
  }
}

describe('wrapStickerText', () => {
  const measureGlyph = createSquareMeasure()
  const baseOptions = {
    fontSize: 220,
    letterSpacing: -8,
    lineHeight: 1,
    measureGlyph,
  }

  it('keeps short single-line Chinese text on one line', () => {
    for (const text of ['聚焦', '勇攀高峰', '高峰不常有', '做了≠做好了']) {
      expect(wrapStickerText(text, baseOptions)).toEqual([text])
    }
  })

  it('wraps long single-line Chinese text at word boundaries into balanced near-square lines', () => {
    expect(wrapStickerText('今天天气真不错呀', baseOptions)).toEqual([
      '今天天气',
      '真不错呀',
    ])

    expect(wrapStickerText('今天天气真不错啊哈', baseOptions)).toEqual([
      '今天',
      '天气真',
      '不错啊哈',
    ])

    expect(wrapStickerText('今天天气真不错我们一起去', baseOptions)).toEqual([
      '今天天气',
      '真不错',
      '我们一起去',
    ])

    expect(wrapStickerText('今天天气真不错我们一起去吃火锅吧', baseOptions)).toEqual([
      '今天天气',
      '真不错我们',
      '一起去吃',
      '火锅吧',
    ])
  })

  it('keeps Chinese words intact on realistic sentences via Intl.Segmenter', () => {
    const meeting = wrapStickerText(
      '今天下午三点召开全员项目复盘会，请大家准时参加！',
      baseOptions,
    )
    expect(meeting.join('')).toBe('今天下午三点召开全员项目复盘会，请大家准时参加！')
    for (const word of ['今天', '下午', '召开', '项目', '大家', '准时', '参加']) {
      expect(meeting.some((line) => line.includes(word))).toBe(true)
    }

    const quote = wrapStickerText('“高峰”不常有，但我们总能攀登！', baseOptions)
    expect(quote.join('')).toBe('“高峰”不常有，但我们总能攀登！')
    for (const word of ['“高峰”', '常有，', '我们', '总能', '攀登！']) {
      expect(quote.some((line) => line.includes(word))).toBe(true)
    }

    const mixed = wrapStickerText('We Are ByteDancers 一起攀登高峰', baseOptions)
    expect(mixed).toEqual(['We Are', 'ByteDancers', '一起攀登高峰'])
  })

  it('keeps closing and opening punctuation attached so punctuation never dangles', () => {
    const lines = wrapStickerText('今天天气真不错，我们一起去吃火锅吧！', baseOptions)
    expect(lines.length).toBeGreaterThanOrEqual(3)
    for (const line of lines) {
      expect(line).not.toMatch(/^[，。、！？：；）】》」』”’.,!?;:\])}]/)
      expect(line).not.toMatch(/[（【《「『“‘[({]$/)
    }
    expect(lines.join('')).toBe('今天天气真不错，我们一起去吃火锅吧！')
  })

  it('wraps multi-word English text at word boundaries and trims boundary spaces', () => {
    const lines = wrapStickerText('We Are ByteDancers', baseOptions)
    expect(lines).toEqual(['We Are', 'ByteDancers'])

    const sentence = wrapStickerText(
      'scale new heights together every single day',
      baseOptions,
    )
    expect(sentence.length).toBeGreaterThanOrEqual(3)
    for (const line of sentence) {
      expect(line).toBe(line.trim())
    }
    expect(sentence.join(' ')).toBe('scale new heights together every single day')
  })

  it('disables implicit auto-wrap whenever explicit user newlines separate lines', () => {
    expect(wrapStickerText('怎么衡量\n变蠢7.4%', baseOptions)).toEqual([
      '怎么衡量',
      '变蠢7.4%',
    ])
    expect(
      wrapStickerText('进豆包公司\n干豆包岗位\n用豆包工作\n享豆包人生', baseOptions),
    ).toEqual(['进豆包公司', '干豆包岗位', '用豆包工作', '享豆包人生'])

    // 即便段落很长，只要用户显式使用 \n 分行，默认模式就 100% 尊重手动换行。
    const p1 = '今天天气真不错我们一起去吃火锅吧'
    const p2 = '顺便再买两杯奶茶回来大家一起喝'
    expect(wrapStickerText(`${p1}\n${p2}`, baseOptions)).toEqual([p1, p2])

    const title = '紧急通知'
    const body = '今天下午三点在三楼大会议室召开全员项目复盘会请准时参加'
    expect(wrapStickerText(`${title}\n${body}`, baseOptions)).toEqual([title, body])
  })

  it('falls back to grapheme wrapping for a single unbroken long token or oversized URL segment', () => {
    const token = 'abcdefghijklmnopqrstuvwxyz'
    const lines = wrapStickerText(token, baseOptions)
    expect(lines.length).toBeGreaterThanOrEqual(3)
    expect(lines.join('')).toBe(token)

    const withUrl = '请访问 https://example.com/very/long/unbroken/path 谢谢'
    const urlLines = wrapStickerText(withUrl, baseOptions)
    expect(urlLines.length).toBeGreaterThanOrEqual(3)
    expect(urlLines.some((line) => line.includes('请访问'))).toBe(true)
    expect(urlLines.some((line) => line.includes('谢谢'))).toBe(true)

    // 超长单元带附着开闭标点拆分时仍遵循避头尾，避免（落行尾或）！落行首。
    const wrappedPunctUrl = wrapStickerText(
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
    const text = '🚀🔥🎉✨💯🎯🏆🌟'
    const lines = wrapStickerText(text, baseOptions)

    expect(lines).toEqual(['🚀🔥🎉✨', '💯🎯🏆🌟'])
  })

  it('ignores leading and trailing empty lines around a single paragraph, while respecting multi-paragraph newlines', () => {
    const trailing = wrapStickerText('今天天气真不错啊\n\n', baseOptions)
    expect(trailing.filter((line) => line.trim().length > 0)).toEqual(['今天天气', '真不错啊'])

    const surrounded = wrapStickerText('\n今天天气真不错啊\n ', baseOptions)
    expect(surrounded.filter((line) => line.trim().length > 0)).toEqual(['今天天气', '真不错啊'])

    const multiWithBlanks = wrapStickerText(
      '\n今天天气真不错我们一起去吃火锅吧\n顺便再买两杯奶茶回来大家一起喝\n\n',
      baseOptions,
    )
    expect(multiWithBlanks).toEqual([
      '',
      '今天天气真不错我们一起去吃火锅吧',
      '顺便再买两杯奶茶回来大家一起喝',
      '',
      '',
    ])
  })

  it('uses optical CJK punctuation compression by default and respects compressPunctuation: false', () => {
    const opticalOptions = {
      ...baseOptions,
      measureGlyph: createFullwidthPunctMeasure(),
    }
    // “高峰”不常有！（8 字素，其中 3 个全角标点经光学挤压后总宽 < 6.5em，保持单行）
    expect(wrapStickerText('“高峰”不常有！', opticalOptions)).toEqual(['“高峰”不常有！'])
    expect(formatStickerLines('“高峰”不常有！', opticalOptions)).toEqual(['“高峰”不常有！'])
    // 关闭标点挤压后按原始全角步进测量，超过 6.5em 触发折行。
    expect(
      wrapStickerText('“高峰”不常有！', { ...opticalOptions, compressPunctuation: false }).length,
    ).toBeGreaterThan(1)
    expect(
      formatStickerLines('“高峰”不常有！', { ...opticalOptions, compressPunctuation: false }).length,
    ).toBeGreaterThan(1)
    // 同样文本若标点未压缩（满宽 mock）也超过 6.5em 触发折行。
    expect(wrapStickerText('“高峰”不常有！', baseOptions).length).toBeGreaterThan(1)
  })

  it('flattens and re-wraps manual multi-line text when forceRewrap / formatStickerLines is used', () => {
    const messyCjk = '今天下午\n三点召开全员项目复盘会，\n请大家准时参加！'
    const formatted = formatStickerLines(messyCjk, baseOptions)
    expect(formatted.length).toBeGreaterThanOrEqual(3)
    expect(formatted.join('')).toBe('今天下午三点召开全员项目复盘会，请大家准时参加！')

    const messyEnglish = 'We Are\nByteDancers\n一起攀登高峰'
    expect(formatStickerText(messyEnglish, baseOptions)).toBe(
      ['We Are', 'ByteDancers', '一起攀登高峰'].join('\n'),
    )

    // 短多行经一键排版合并后可回归整洁单行。
    expect(formatStickerText('勇攀\n高峰', baseOptions)).toBe('勇攀高峰')

    // 合并英文引号/括号边界时自动补空格，避免粘连成 (Hello)World 或 We Are"ByteDancers"(Team)。
    expect(formatStickerText('(Hello)\nWorld', baseOptions)).toBe('(Hello) World')
    const quotedEnglish = formatStickerLines('We Are\n"ByteDancers"\n(Team)', baseOptions)
    expect(quotedEnglish.join(' ')).toBe('We Are "ByteDancers" (Team)')
    for (const line of quotedEnglish) {
      expect(line).not.toContain('Are"')
      expect(line).not.toContain('"(Team)')
    }
  })
})
