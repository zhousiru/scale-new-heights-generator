import { splitGraphemes } from '../../shared/render/input'

export type AvatarTextRule = 'auto' | 'group' | 'tenant' | 'personal'

export const AVATAR_TEXT_RULE_OPTIONS: {
  id: AvatarTextRule
  label: string
  description: string
}[] = [
  { id: 'auto', label: '完整智能换行', description: '保留全部文字并自动排版' },
  { id: 'group', label: '群聊简写', description: '飞书群头像规则，最多约 4 个汉字' },
  { id: 'tenant', label: '租户首字', description: '飞书企业/租户头像规则，取首字' },
  { id: 'personal', label: '姓名后两字', description: '飞书个人头像规则，中文取后两字' },
]

export function isAvatarTextRule(value: unknown): value is AvatarTextRule {
  return value === 'auto' || value === 'group' || value === 'tenant' || value === 'personal'
}

/** 按飞书头像取字规则提取展示文案（auto 模式原样返回） */
export function applyAvatarTextRule(text: string, rule: AvatarTextRule): string {
  if (rule === 'auto') return text

  const trimmed = text.trim()
  if (!trimmed) return text

  if (rule === 'tenant') {
    const first = splitGraphemes(trimmed)[0] ?? ''
    return /^[a-z]$/i.test(first) ? first.toUpperCase() : first
  }

  if (rule === 'group') {
    const compact = trimmed.replace(/\s+/g, ' ')
    const graphemes = splitGraphemes(compact)
    let units = 0
    let result = ''
    for (const grapheme of graphemes) {
      if (grapheme === ' ' && result.length === 0) continue
      const cost = isAsciiChar(grapheme) ? 1 : 2
      if (units + cost > 8) break
      result += grapheme
      units += cost
    }
    return result.trim() || splitGraphemes(trimmed)[0] || text
  }

  // personal: 中文姓名取后两字，英文姓名取首尾词首字母或前两位大写
  if (/\p{Script=Han}/u.test(trimmed)) {
    const compact = trimmed.replace(/\s+/g, '')
    const graphemes = splitGraphemes(compact)
    return graphemes.slice(-2).join('')
  }

  const words = trimmed.split(/\s+/).filter(Boolean)
  if (words.length >= 2) {
    const first = splitGraphemes(words[0])[0] ?? ''
    const last = splitGraphemes(words[words.length - 1])[0] ?? ''
    return (first + last).toUpperCase()
  }

  return splitGraphemes(trimmed).slice(0, 2).join('').toUpperCase()
}

function isAsciiChar(grapheme: string): boolean {
  return grapheme.length === 1 && grapheme.charCodeAt(0) <= 0x7f
}
