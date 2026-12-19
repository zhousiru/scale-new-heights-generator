export type GraphemeKind = 'space' | 'cjk' | 'word' | 'other'

export function isCjkGrapheme(grapheme: string): boolean {
  return /\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}|\p{Script=Hangul}/u.test(grapheme)
}

export function isCommonHanGrapheme(grapheme: string): boolean {
  return /^[\u3007\u4E00-\u9FFF]$/u.test(grapheme)
}

export function isWesternWordGrapheme(grapheme: string): boolean {
  return /\p{Script=Latin}|\p{Number}/u.test(grapheme)
}

export function isWordSymbolGrapheme(grapheme: string): boolean {
  return /['’._:+/@#&%-]/u.test(grapheme)
}

// 对字素分类，决定它如何归入一个“攀登”单元。CJK 字符逐字攀登（行为不变），
// 而连续的西文/数字/词内符号合并为一个词单元，使词内每个字符共享同一高度。
export function classifyGrapheme(grapheme: string): GraphemeKind {
  if (/^\s+$/u.test(grapheme)) return 'space'
  if (isCjkGrapheme(grapheme)) return 'cjk'
  if (isWesternWordGrapheme(grapheme) || isWordSymbolGrapheme(grapheme)) {
    return 'word'
  }
  return 'other'
}
