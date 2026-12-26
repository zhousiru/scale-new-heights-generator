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

type PresetExtra = Omit<
  AvatarStyleAppearance,
  'label' | 'series' | 'stops' | 'solid' | 'midStop'
> & {
  midStop?: string
}

function createPreset(
  series: AvatarPaletteSeries,
  label: string,
  [start, end]: [string, string],
  solid: string,
  extra?: PresetExtra,
): AvatarStyleAppearance {
  const { midStop, ...rest } = extra ?? {}
  return {
    label,
    series,
    stops: [{ srgb: start }, { srgb: end }],
    ...(midStop ? { midStop: { srgb: midStop } } : {}),
    solid,
    ...rest,
  }
}

const ud2 = (
  label: string,
  stops: [string, string],
  solid: string,
  token: string,
  gradientAngle?: number,
) =>
  createPreset(
    'ud2',
    label,
    stops,
    solid,
    gradientAngle !== undefined ? { gradientAngle, token } : { token },
  )

const ud1 = (label: string, stops: [string, string], solid: string, token: string) =>
  createPreset('ud1', label, stops, solid, { gradientAngle: 180, token })

const oncall = (
  label: string,
  stops: [string, string],
  solid: string,
  defaultBadge?: string,
  midStop?: string,
) =>
  createPreset('oncall', label, stops, solid, {
    ...(midStop ? { midStop } : {}),
    gradientAngle: 135,
    ...(defaultBadge ? { defaultBadge } : {}),
  })

function defineStyles<K extends string>(styles: Record<K, AvatarStyleAppearance>) {
  return Object.fromEntries(
    Object.entries<AvatarStyleAppearance>(styles).map(([id, style]) => [id, { id, ...style }]),
  ) as Record<K, AvatarStyleAppearance & { id: K }>
}

/** 头像样式预设表（含飞书新版 UD 2.0、旧版 UD 1.0 及 Oncall 彩虹预设） */
export const AVATAR_STYLES = defineStyles({
  // --- 飞书新版 (UD 2.0, V7+) ---
  aurora: ud2('飞书蓝', ['#1456F0', '#5083FB'], '#1456F0', 'blue-600 → blue-400'),
  ocean: ud2('蓝绿', ['#336DF4', '#5CD168'], '#336DF4', 'blue-500 → green-300'),
  grape: ud2('靛青', ['#5B65F5', '#25B0E7'], '#5B65F5', 'indigo-500 → wathet-350'),
  purplePink: ud2('紫粉', ['#8D55ED', '#E59CE5'], '#7A35F0', 'purple-500 → violet-300'),
  magenta: ud2('粉紫', ['#BF3DBF', '#E59CE5'], '#BF3DBF', 'violet-500 → violet-300'),
  rose: ud2('红粉', ['#E22E28', '#F598CC'], '#CC398C', 'red-500 → carmine-300'),
  sunset: ud2('红橙', ['#F54A45', '#FF9D4C'], '#E22E28', 'red-400 → orange-300'),
  olive: ud2('绿黄', ['#258832', '#A2C10B'], '#258832', 'green-500 → lime-300'),
  lime: ud2('绿青', ['#258832', '#25B0E7'], '#258832', 'green-500 → wathet-350'),
  turquoise: ud2('青绿', ['#0F8575', '#28C4AE'], '#0F8575', 'turquoise-500'),
  citron: ud2('柠绿', ['#6B7F06', '#A2C10B'], '#6B7F06', 'lime-500 → lime-300'),
  amber: ud2('琥珀黄', ['#AD7A03', '#F5B81D'], '#AD7A03', 'yellow-500 → yellow-300'),
  tangerine: ud2('暖橙', ['#C25705', '#FF9D4C'], '#C25705', 'orange-500 → orange-300'),
  neutral: ud2('中性灰', ['#8F959E', '#646A73'], '#646A73', 'grey-500 → grey-600', 180),

  // --- 飞书旧版 (UD 1.0, V5-V6) ---
  deepBlue: ud1('深蓝', ['#407AFF', '#2763F0'], '#3370FF', 'B500 #3370FF'),
  violet: ud1('紫色', ['#925AF6', '#7D32FF'], '#7F3BF5', 'P500 #7F3BF5'),
  mint: ud1('薄荷', ['#01D9BC', '#01BFA5'], '#04B49C', 'T600 #04B49C'),
  green: ud1('绿色', ['#4CD23D', '#2EA121'], '#2EA121', 'G600 #2EA121'),
  limeGreen: ud1('柠绿', ['#A9C718', '#8FAC02'], '#8FAC02', 'L600 #8FAC02'),
  yellow: ud1('黄色', ['#F5B81D', '#DC9B04'], '#DC9B04', 'Y600 #DC9B04'),
  orange: ud1('暖橙', ['#FF9E2F', '#F18001'], '#DE7802', 'O600 #DE7802'),
  carmine: ud1('玫红', ['#F549A8', '#F01D94'], '#F01D94', 'C500 #F01D94'),
  gray: ud1('灰色', ['#D5D8DC', '#B5B9BF'], '#8F959E', 'Anon Gray / N500'),

  // --- Oncall 彩虹渐变预设 ---
  oncallRed: oncall('红 · P0', ['#FF0101', '#FF758F'], '#FF3B4B', 'P0', '#FF4453'),
  oncallOrange: oncall('橙 · P1', ['#FF7228', '#FFC88B'], '#FF9B57', 'P1'),
  oncallYellow: oncall('黄 · P2', ['#FFC82B', '#FEDC97'], '#FFD261', 'P2'),
  oncallGreen: oncall('绿 · P3', ['#16B853', '#7CE89E'], '#3CD074', 'P3'),
  oncallCyan: oncall('青 · 蓝绿', ['#00B5C8', '#76E8F0'], '#2CD0DF', 'ON'),
  oncallBlue: oncall('蓝 · 飞书蓝', ['#2970FF', '#88BAFF'], '#5291FF', 'OK'),
  oncallPurple: oncall('紫 · 紫罗兰', ['#7B4DFF', '#C49EFF'], '#9D73FF', 'SR'),
  oncallPink: oncall('粉 · 玫红', ['#F0388C', '#FF9CC8'], '#F768A9'),
  oncallSlate: oncall('灰 · 冷静灰', ['#64748B', '#B8C4D4'], '#8C9BB0'),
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
