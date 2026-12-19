import { describe, expect, it } from 'vitest'
import { wrapStickerText } from './wrap'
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

  it('wraps long single-line Chinese text into balanced near-square lines', () => {
    expect(wrapStickerText('今天天气真不错呀', baseOptions)).toEqual([
      '今天天气',
      '真不错呀',
    ])

    expect(wrapStickerText('今天天气真不错啊哈', baseOptions)).toEqual([
      '今天天',
      '气真不',
      '错啊哈',
    ])

    expect(wrapStickerText('今天天气真不错我们一起去', baseOptions)).toEqual([
      '今天天气',
      '真不错我',
      '们一起去',
    ])

    expect(wrapStickerText('今天天气真不错我们一起去吃火锅吧', baseOptions)).toEqual([
      '今天天气',
      '真不错我',
      '们一起去',
      '吃火锅吧',
    ])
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

  it('preserves explicit user newlines on short or already-balanced multi-line text', () => {
    expect(wrapStickerText('怎么衡量\n变蠢7.4%', baseOptions)).toEqual([
      '怎么衡量',
      '变蠢7.4%',
    ])
    expect(
      wrapStickerText('进豆包公司\n干豆包岗位\n用豆包工作\n享豆包人生', baseOptions),
    ).toEqual(['进豆包公司', '干豆包岗位', '用豆包工作', '享豆包人生'])
  })

  it('wraps overly wide multi-line paragraphs into near-square while respecting explicit newlines', () => {
    const p1 = '今天天气真不错我们一起去吃火锅吧'
    const p2 = '顺便再买两杯奶茶回来大家一起喝'
    const lines = wrapStickerText(`${p1}\n${p2}`, baseOptions)

    // 显式段落边界被保留：第一段与第二段分别拆行、不跨段合并。
    expect(lines.length).toBeGreaterThanOrEqual(5)
    expect(lines.length).toBeLessThanOrEqual(7)
    let seenP1 = ''
    let splitIndex = -1
    for (let i = 0; i < lines.length; i += 1) {
      seenP1 += lines[i]
      if (seenP1 === p1) {
        splitIndex = i + 1
        break
      }
    }
    expect(splitIndex).toBeGreaterThan(1)
    expect(lines.slice(splitIndex).join('')).toBe(p2)
  })

  it('keeps short title paragraph intact when wrapping a long second paragraph', () => {
    const title = '紧急通知'
    const body = '今天下午三点在三楼大会议室召开全员项目复盘会请准时参加'
    const lines = wrapStickerText(`${title}\n${body}`, baseOptions)

    expect(lines[0]).toBe(title)
    expect(lines.length).toBeGreaterThanOrEqual(4)
    expect(lines.slice(1).join('')).toBe(body)
  })

  it('falls back to grapheme wrapping for a single unbroken long token', () => {
    const token = 'abcdefghijklmnopqrstuvwxyz'
    const lines = wrapStickerText(token, baseOptions)

    expect(lines.length).toBeGreaterThanOrEqual(3)
    expect(lines.join('')).toBe(token)
  })

  it('handles emoji sequences as atomic graphemes', () => {
    const text = '🚀🔥🎉✨💯🎯🏆🌟'
    const lines = wrapStickerText(text, baseOptions)

    expect(lines).toEqual(['🚀🔥🎉✨', '💯🎯🏆🌟'])
  })

  it('ignores leading and trailing empty or whitespace-only lines when wrapping', () => {
    const trailing = wrapStickerText('今天天气真不错啊\n\n', baseOptions)
    expect(trailing.filter((line) => line.trim().length > 0)).toEqual(['今天天气', '真不错啊'])

    const surrounded = wrapStickerText('\n今天天气真不错啊\n ', baseOptions)
    expect(surrounded.filter((line) => line.trim().length > 0)).toEqual(['今天天气', '真不错啊'])

    const multiWithBlanks = wrapStickerText(
      '\n今天天气真不错我们一起去吃火锅吧\n顺便再买两杯奶茶回来大家一起喝\n\n',
      baseOptions,
    )
    const visible = multiWithBlanks.filter((line) => line.trim().length > 0)
    expect(visible.length).toBeGreaterThanOrEqual(5)
    expect(visible.length).toBeLessThanOrEqual(7)
  })
})
