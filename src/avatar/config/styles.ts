export interface AvatarColorStop {
  srgb: string
}

export type AvatarPaletteSeries = 'ud2' | 'ud1' | 'oncall'

interface AvatarStyleAppearance {
  label: string
  series: AvatarPaletteSeries
  stops: [AvatarColorStop, AvatarColorStop]
  midStop?: AvatarColorStop
  solid: string
  gradientAngle?: number
  token?: string
  defaultBadge?: string
}

function defineStyles<K extends string>(styles: Record<K, AvatarStyleAppearance>) {
  return Object.fromEntries(
    Object.entries<AvatarStyleAppearance>(styles).map(([id, style]) => [id, { id, ...style }]),
  ) as Record<K, AvatarStyleAppearance & { id: K }>
}

/** 头像样式预设表（含飞书新版 UD 2.0、旧版 UD 1.0 及 Oncall 彩虹预设） */
export const AVATAR_STYLES = defineStyles({
  // --- 飞书新版 (UD 2.0, V7+) ---
  aurora: {
    label: '飞书蓝',
    series: 'ud2',
    stops: [
      { srgb: '#1456F0' },
      { srgb: '#5083FB' },
    ],
    solid: '#1456F0',
    token: 'blue-600 → blue-400',
  },
  ocean: {
    label: '蓝绿',
    series: 'ud2',
    stops: [
      { srgb: '#336DF4' },
      { srgb: '#5CD168' },
    ],
    solid: '#336DF4',
    token: 'blue-500 → green-300',
  },
  grape: {
    label: '靛青',
    series: 'ud2',
    stops: [
      { srgb: '#5B65F5' },
      { srgb: '#25B0E7' },
    ],
    solid: '#5B65F5',
    token: 'indigo-500 → wathet-350',
  },
  purplePink: {
    label: '紫粉',
    series: 'ud2',
    stops: [
      { srgb: '#8D55ED' },
      { srgb: '#E59CE5' },
    ],
    solid: '#7A35F0',
    token: 'purple-500 → violet-300',
  },
  magenta: {
    label: '粉紫',
    series: 'ud2',
    stops: [
      { srgb: '#BF3DBF' },
      { srgb: '#E59CE5' },
    ],
    solid: '#BF3DBF',
    token: 'violet-500 → violet-300',
  },
  rose: {
    label: '红粉',
    series: 'ud2',
    stops: [
      { srgb: '#E22E28' },
      { srgb: '#F598CC' },
    ],
    solid: '#CC398C',
    token: 'red-500 → carmine-300',
  },
  sunset: {
    label: '红橙',
    series: 'ud2',
    stops: [
      { srgb: '#F54A45' },
      { srgb: '#FF9D4C' },
    ],
    solid: '#E22E28',
    token: 'red-400 → orange-300',
  },
  olive: {
    label: '绿黄',
    series: 'ud2',
    stops: [
      { srgb: '#258832' },
      { srgb: '#A2C10B' },
    ],
    solid: '#258832',
    token: 'green-500 → lime-300',
  },
  lime: {
    label: '绿青',
    series: 'ud2',
    stops: [
      { srgb: '#258832' },
      { srgb: '#25B0E7' },
    ],
    solid: '#258832',
    token: 'green-500 → wathet-350',
  },
  turquoise: {
    label: '青绿',
    series: 'ud2',
    stops: [
      { srgb: '#0F8575' },
      { srgb: '#28C4AE' },
    ],
    solid: '#0F8575',
    token: 'turquoise-500',
  },
  citron: {
    label: '柠绿',
    series: 'ud2',
    stops: [
      { srgb: '#6B7F06' },
      { srgb: '#A2C10B' },
    ],
    solid: '#6B7F06',
    token: 'lime-500 → lime-300',
  },
  amber: {
    label: '琥珀黄',
    series: 'ud2',
    stops: [
      { srgb: '#AD7A03' },
      { srgb: '#F5B81D' },
    ],
    solid: '#AD7A03',
    token: 'yellow-500 → yellow-300',
  },
  tangerine: {
    label: '暖橙',
    series: 'ud2',
    stops: [
      { srgb: '#C25705' },
      { srgb: '#FF9D4C' },
    ],
    solid: '#C25705',
    token: 'orange-500 → orange-300',
  },
  neutral: {
    label: '中性灰',
    series: 'ud2',
    stops: [
      { srgb: '#8F959E' },
      { srgb: '#646A73' },
    ],
    solid: '#646A73',
    gradientAngle: 180,
    token: 'grey-500 → grey-600',
  },

  // --- 飞书旧版 (UD 1.0, V5-V6) ---
  deepBlue: {
    label: '深蓝',
    series: 'ud1',
    stops: [
      { srgb: '#407AFF' },
      { srgb: '#2763F0' },
    ],
    solid: '#3370FF',
    gradientAngle: 180,
    token: 'B500 #3370FF',
  },
  violet: {
    label: '紫色',
    series: 'ud1',
    stops: [
      { srgb: '#925AF6' },
      { srgb: '#7D32FF' },
    ],
    solid: '#7F3BF5',
    gradientAngle: 180,
    token: 'P500 #7F3BF5',
  },
  mint: {
    label: '薄荷',
    series: 'ud1',
    stops: [
      { srgb: '#01D9BC' },
      { srgb: '#01BFA5' },
    ],
    solid: '#04B49C',
    gradientAngle: 180,
    token: 'T600 #04B49C',
  },
  green: {
    label: '绿色',
    series: 'ud1',
    stops: [
      { srgb: '#4CD23D' },
      { srgb: '#2EA121' },
    ],
    solid: '#2EA121',
    gradientAngle: 180,
    token: 'G600 #2EA121',
  },
  limeGreen: {
    label: '柠绿',
    series: 'ud1',
    stops: [
      { srgb: '#A9C718' },
      { srgb: '#8FAC02' },
    ],
    solid: '#8FAC02',
    gradientAngle: 180,
    token: 'L600 #8FAC02',
  },
  yellow: {
    label: '黄色',
    series: 'ud1',
    stops: [
      { srgb: '#F5B81D' },
      { srgb: '#DC9B04' },
    ],
    solid: '#DC9B04',
    gradientAngle: 180,
    token: 'Y600 #DC9B04',
  },
  orange: {
    label: '暖橙',
    series: 'ud1',
    stops: [
      { srgb: '#FF9E2F' },
      { srgb: '#F18001' },
    ],
    solid: '#DE7802',
    gradientAngle: 180,
    token: 'O600 #DE7802',
  },
  carmine: {
    label: '玫红',
    series: 'ud1',
    stops: [
      { srgb: '#F549A8' },
      { srgb: '#F01D94' },
    ],
    solid: '#F01D94',
    gradientAngle: 180,
    token: 'C500 #F01D94',
  },
  gray: {
    label: '灰色',
    series: 'ud1',
    stops: [
      { srgb: '#D5D8DC' },
      { srgb: '#B5B9BF' },
    ],
    solid: '#8F959E',
    gradientAngle: 180,
    token: 'Anon Gray / N500',
  },

  // --- Oncall 彩虹渐变预设 ---
  oncallRed: {
    label: '红 · P0',
    series: 'oncall',
    stops: [
      { srgb: '#FF0101' },
      { srgb: '#FF758F' },
    ],
    midStop: { srgb: '#FF4453' },
    solid: '#FF3B4B',
    gradientAngle: 135,
    defaultBadge: 'P0',
  },
  oncallOrange: {
    label: '橙 · P1',
    series: 'oncall',
    stops: [
      { srgb: '#FF7228' },
      { srgb: '#FFC88B' },
    ],
    solid: '#FF9B57',
    gradientAngle: 135,
    defaultBadge: 'P1',
  },
  oncallYellow: {
    label: '黄 · P2',
    series: 'oncall',
    stops: [
      { srgb: '#FFC82B' },
      { srgb: '#FEDC97' },
    ],
    solid: '#FFD261',
    gradientAngle: 135,
    defaultBadge: 'P2',
  },
  oncallGreen: {
    label: '绿 · P3',
    series: 'oncall',
    stops: [
      { srgb: '#16B853' },
      { srgb: '#7CE89E' },
    ],
    solid: '#3CD074',
    gradientAngle: 135,
    defaultBadge: 'P3',
  },
  oncallCyan: {
    label: '青 · 蓝绿',
    series: 'oncall',
    stops: [
      { srgb: '#00B5C8' },
      { srgb: '#76E8F0' },
    ],
    solid: '#2CD0DF',
    gradientAngle: 135,
    defaultBadge: 'ON',
  },
  oncallBlue: {
    label: '蓝 · 飞书蓝',
    series: 'oncall',
    stops: [
      { srgb: '#2970FF' },
      { srgb: '#88BAFF' },
    ],
    solid: '#5291FF',
    gradientAngle: 135,
    defaultBadge: 'OK',
  },
  oncallPurple: {
    label: '紫 · 紫罗兰',
    series: 'oncall',
    stops: [
      { srgb: '#7B4DFF' },
      { srgb: '#C49EFF' },
    ],
    solid: '#9D73FF',
    gradientAngle: 135,
    defaultBadge: 'SR',
  },
  oncallPink: {
    label: '粉 · 玫红',
    series: 'oncall',
    stops: [
      { srgb: '#F0388C' },
      { srgb: '#FF9CC8' },
    ],
    solid: '#F768A9',
    gradientAngle: 135,
  },
  oncallSlate: {
    label: '灰 · 冷静灰',
    series: 'oncall',
    stops: [
      { srgb: '#64748B' },
      { srgb: '#B8C4D4' },
    ],
    solid: '#8C9BB0',
    gradientAngle: 135,
  },
})

export type AvatarStyle = keyof typeof AVATAR_STYLES

export interface AvatarStylePreset extends AvatarStyleAppearance {
  id: AvatarStyle
}

/** 全部头像样式预设列表 */
export const AVATAR_STYLE_LIST: AvatarStylePreset[] = Object.values(AVATAR_STYLES)

/** 飞书新版 (UD 2.0) 预设列表 */
export const UD2_AVATAR_STYLES: AvatarStylePreset[] = AVATAR_STYLE_LIST.filter(
  (preset) => preset.series === 'ud2',
)

/** 飞书旧版 (UD 1.0) 预设列表 */
export const UD1_AVATAR_STYLES: AvatarStylePreset[] = AVATAR_STYLE_LIST.filter(
  (preset) => preset.series === 'ud1',
)

/** Oncall 彩虹渐变预设列表 */
export const ONCALL_AVATAR_STYLES: AvatarStylePreset[] = AVATAR_STYLE_LIST.filter(
  (preset) => preset.series === 'oncall',
)

/** 支持自动联动文案的 Oncall 告警分级标识 */
export const SYNCABLE_ONCALL_BADGES = new Set(['P0', 'P1', 'P2', 'P3'])

/** 返回预设实际用于渲染的色标列表（含可选中段过渡色） */
export function getAvatarStyleStops(preset: AvatarStylePreset): AvatarColorStop[] {
  return preset.midStop
    ? [preset.stops[0], preset.midStop, preset.stops[1]]
    : [preset.stops[0], preset.stops[1]]
}

/** 规范化 3/6 位 hex 颜色（支持省略 #），非法值返回 null */
export function normalizeHexColor(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const raw = value.trim().replace(/^#/, '')
  if (/^[0-9a-f]{3}$/i.test(raw)) {
    const expanded = raw
      .split('')
      .map((ch) => ch + ch)
      .join('')
    return `#${expanded.toUpperCase()}`
  }
  if (/^[0-9a-f]{6}$/i.test(raw)) {
    return `#${raw.toUpperCase()}`
  }
  return null
}

/** 规范化自定义颜色数组（最多保留 2 个合法 hex 颜色） */
export function normalizeCustomColors(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const result: string[] = []
  for (const item of value) {
    const hex = normalizeHexColor(item)
    if (hex) result.push(hex)
    if (result.length >= 2) break
  }
  return result
}

/** 对文本执行确定性 FNV-1a 32 位哈希 */
export function hashAvatarText(text: string): number {
  let hash = 0x811c9dc5
  const normalized = text.trim()
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

/** 按文本内容确定性匹配目标色板中的一项预设 */
export function matchAvatarStyleByText<T extends AvatarStylePreset>(
  text: string,
  presets: readonly T[],
): T {
  const index = hashAvatarText(text) % presets.length
  return presets[index]
}
