import { describe, expect, it } from 'vitest'
import { AVATAR_MODES } from './defaults'
import { AVATAR_FONT_FAMILY } from '../render/font'
import {
  AVATAR_STYLES,
  ONCALL_AVATAR_STYLES,
  UD1_AVATAR_STYLES,
  UD2_AVATAR_STYLES,
  getAvatarStyleStops,
  hashAvatarText,
  matchAvatarStyleByText,
  normalizeCustomColors,
  normalizeHexColor,
} from './styles'
import { applyAvatarTextRule } from './textRule'

describe('avatar styles and palettes', () => {
  it('preserves all 14 legacy style IDs with calibrated UD 1.0 / UD 2.0 values', () => {
    const legacyIds = [
      'aurora', 'deepBlue', 'violet', 'mint', 'gray',
      'magenta', 'olive', 'purplePink', 'sunset', 'ocean',
      'grape', 'lime', 'orange', 'rose',
    ] as const

    for (const id of legacyIds) {
      expect(AVATAR_STYLES[id]).toBeDefined()
    }

    // Verified UD 2.0 dual-hue presets
    expect(AVATAR_STYLES.aurora.stops.map((s) => s.srgb)).toEqual(['#1456F0', '#5083FB'])
    expect(AVATAR_STYLES.aurora.solid).toBe('#1456F0')
    expect(AVATAR_STYLES.magenta.stops.map((s) => s.srgb)).toEqual(['#BF3DBF', '#E59CE5'])
    expect(AVATAR_STYLES.sunset.stops.map((s) => s.srgb)).toEqual(['#F54A45', '#FF9D4C'])
    expect(AVATAR_STYLES.ocean.stops.map((s) => s.srgb)).toEqual(['#336DF4', '#5CD168'])
    expect(AVATAR_STYLES.rose.stops.map((s) => s.srgb)).toEqual(['#E22E28', '#F598CC'])

    // Verified UD 1.0 vertical 180° gradients & group-8 tokens
    expect(AVATAR_STYLES.deepBlue.stops.map((s) => s.srgb)).toEqual(['#407AFF', '#2763F0'])
    expect(AVATAR_STYLES.deepBlue.solid).toBe('#3370FF')
    expect(AVATAR_STYLES.deepBlue.gradientAngle).toBe(180)
    expect(AVATAR_STYLES.violet.stops.map((s) => s.srgb)).toEqual(['#925AF6', '#7D32FF'])
    expect(AVATAR_STYLES.mint.stops.map((s) => s.srgb)).toEqual(['#01D9BC', '#01BFA5'])
    expect(AVATAR_STYLES.orange.stops.map((s) => s.srgb)).toEqual(['#FF9E2F', '#F18001'])
    expect(AVATAR_STYLES.orange.gradientAngle).toBe(180)
    expect(AVATAR_STYLES.gray.stops.map((s) => s.srgb)).toEqual(['#D5D8DC', '#B5B9BF'])
  })

  it('includes complete UD 2.0, UD 1.0, and Oncall Rainbow 7+2 series', () => {
    expect(UD2_AVATAR_STYLES.length).toBeGreaterThanOrEqual(14)
    expect(UD1_AVATAR_STYLES.length).toBe(9)
    expect(ONCALL_AVATAR_STYLES.length).toBe(9)

    // P0 Red uses 3-stop gradient with #FF4453 mid-tone lift
    expect(getAvatarStyleStops(AVATAR_STYLES.oncallRed).map((s) => s.srgb)).toEqual([
      '#FF0101',
      '#FF4453',
      '#FF758F',
    ])
    expect(AVATAR_STYLES.oncallOrange.stops.map((s) => s.srgb)).toEqual(['#FF7228', '#FFC88B'])
    expect(AVATAR_STYLES.oncallYellow.stops.map((s) => s.srgb)).toEqual(['#FFC82B', '#FEDC97'])
  })

  it('normalizes hex colors and deterministic FNV-1a text matching', () => {
    expect(normalizeHexColor('abc')).toBe('#AABBCC')
    expect(normalizeHexColor('#ff0101')).toBe('#FF0101')
    expect(normalizeHexColor('not-a-color')).toBeNull()
    expect(normalizeCustomColors(['ff0101', 'xyz', '#7ce89e', '#000000'])).toEqual([
      '#FF0101',
      '#7CE89E',
    ])

    expect(hashAvatarText('前端架构群')).toBe(hashAvatarText(' 前端架构群 '))
    const first = matchAvatarStyleByText('基础架构值班群', UD2_AVATAR_STYLES)
    const second = matchAvatarStyleByText('基础架构值班群', UD2_AVATAR_STYLES)
    expect(first.id).toBe(second.id)
  })
})

describe('Feishu avatar text rules', () => {
  it('applies auto, group, tenant, and personal rules accurately', () => {
    expect(applyAvatarTextRule('基础架构前端研发群', 'auto')).toBe('基础架构前端研发群')
    expect(applyAvatarTextRule('基础架构前端研发群', 'group')).toBe('基础架构')
    expect(applyAvatarTextRule('Frontend Team Chat', 'group')).toBe('Frontend')
    expect(applyAvatarTextRule('字节跳动科技有限公司', 'tenant')).toBe('字')
    expect(applyAvatarTextRule('bytedance', 'tenant')).toBe('B')
    expect(applyAvatarTextRule('张三丰', 'personal')).toBe('三丰')
    expect(applyAvatarTextRule('李四', 'personal')).toBe('李四')
    expect(applyAvatarTextRule('John Doe', 'personal')).toBe('JD')
    expect(applyAvatarTextRule('alice', 'personal')).toBe('AL')
  })

  it('exposes exactly 3 non-redundant avatar modes and unified cross-platform font stack', () => {
    expect(AVATAR_MODES).toEqual(['fill', 'outline', 'oncall'])
    expect(AVATAR_FONT_FAMILY).toContain('InterVariable')
    expect(AVATAR_FONT_FAMILY).toContain('Segoe UI')
    expect(AVATAR_FONT_FAMILY).toContain('Microsoft YaHei')
    expect(AVATAR_FONT_FAMILY).toContain('PingFang SC')
    expect(AVATAR_FONT_FAMILY).toContain('Noto Sans SC')
  })
})
