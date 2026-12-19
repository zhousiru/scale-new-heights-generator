import { clampNumber, isRecord } from '../../shared/config/normalize'
import {
  DEFAULT_FLASH_STOPS,
  FLASH_STOPS_MAX,
  FLASH_STOPS_MIN,
} from '../../shared/config/hdr'
import {
  AVATAR_STYLES,
  normalizeCustomColors,
  type AvatarStyle,
} from './styles'
import { isAvatarTextRule, type AvatarTextRule } from './textRule'

export interface AvatarControls {
  text: string
  style: AvatarStyle
  mode: AvatarMode
  customColors: string[]
  solidFill: boolean
  tenantRounded: boolean
  tenantBorder: boolean
  textRule: AvatarTextRule
  size: number
  rotation: number
  gradientAngle: number
  fontScale: number
  fontWeight: number
  lineHeight: number
  flash: boolean
  flashStops: number
}

export type AvatarMode = 'fill' | 'outline' | 'tenant' | 'oncall'

export const AVATAR_MODES: readonly AvatarMode[] = ['fill', 'outline', 'tenant', 'oncall']

/** 头像输出尺寸最小值 */
export const AVATAR_SIZE_MIN = 128
/** 头像输出尺寸最大值 */
export const AVATAR_SIZE_MAX = 1024
/** 头像字号缩放最小值 */
export const AVATAR_FONT_SCALE_MIN = 0.85
/** 头像字号缩放最大值 */
export const AVATAR_FONT_SCALE_MAX = 1.25
/** 头像字重最小值 */
export const AVATAR_FONT_WEIGHT_MIN = 100
/** 头像字重最大值 */
export const AVATAR_FONT_WEIGHT_MAX = 800
/** 头像字重滑杆步进 */
export const AVATAR_FONT_WEIGHT_STEP = 50
/** 头像行高最小值 */
export const AVATAR_LINE_HEIGHT_MIN = 1
/** 头像行高最大值 */
export const AVATAR_LINE_HEIGHT_MAX = 1.4

/** 头像工具默认控件状态 */
export const DEFAULT_AVATAR_CONTROLS: AvatarControls = {
  text: '离职',
  style: 'aurora',
  mode: 'fill',
  customColors: [],
  solidFill: false,
  tenantRounded: true,
  tenantBorder: true,
  textRule: 'auto',
  size: 512,
  rotation: 0,
  gradientAngle: 135,
  fontScale: 1,
  fontWeight: 600,
  lineHeight: 1.1,
  flash: false,
  flashStops: DEFAULT_FLASH_STOPS,
}

export function isAvatarMode(value: unknown): value is AvatarMode {
  return value === 'fill' || value === 'outline' || value === 'tenant' || value === 'oncall'
}

export function defaultAvatarStyleForMode(mode: AvatarMode): AvatarStyle {
  return mode === 'oncall' ? 'oncallRed' : DEFAULT_AVATAR_CONTROLS.style
}

export function defaultFontWeightForMode(mode: AvatarMode): number {
  return mode === 'oncall' ? 700 : DEFAULT_AVATAR_CONTROLS.fontWeight
}

export function defaultGradientAngleForStyle(style: AvatarStyle): number {
  return AVATAR_STYLES[style].gradientAngle ?? DEFAULT_AVATAR_CONTROLS.gradientAngle
}

export function avatarModeUsesGradient(controls: Pick<AvatarControls, 'mode' | 'solidFill' | 'customColors'>): boolean {
  if (controls.mode === 'outline') return false
  if (controls.customColors.length === 1) return false
  if (controls.mode === 'oncall') return true
  return !controls.solidFill
}

export function normalizeAvatarControls(value: unknown): AvatarControls {
  const input = isRecord(value) ? value : {}
  const mode: AvatarMode = isAvatarMode(input.mode) ? input.mode : DEFAULT_AVATAR_CONTROLS.mode
  const style =
    typeof input.style === 'string' && Object.hasOwn(AVATAR_STYLES, input.style)
      ? input.style as AvatarStyle
      : defaultAvatarStyleForMode(mode)

  return {
    text:
      typeof input.text === 'string'
        ? input.text
        : DEFAULT_AVATAR_CONTROLS.text,
    style,
    mode,
    customColors: normalizeCustomColors(input.customColors),
    solidFill:
      typeof input.solidFill === 'boolean'
        ? input.solidFill
        : DEFAULT_AVATAR_CONTROLS.solidFill,
    tenantRounded:
      typeof input.tenantRounded === 'boolean'
        ? input.tenantRounded
        : DEFAULT_AVATAR_CONTROLS.tenantRounded,
    tenantBorder:
      typeof input.tenantBorder === 'boolean'
        ? input.tenantBorder
        : DEFAULT_AVATAR_CONTROLS.tenantBorder,
    textRule: isAvatarTextRule(input.textRule)
      ? input.textRule
      : DEFAULT_AVATAR_CONTROLS.textRule,
    size: clampNumber(
      input.size,
      AVATAR_SIZE_MIN,
      AVATAR_SIZE_MAX,
      DEFAULT_AVATAR_CONTROLS.size,
    ),
    rotation: clampNumber(
      input.rotation,
      -180,
      180,
      DEFAULT_AVATAR_CONTROLS.rotation,
    ),
    gradientAngle: clampNumber(
      input.gradientAngle,
      0,
      360,
      defaultGradientAngleForStyle(style),
    ),
    fontScale: clampNumber(
      input.fontScale,
      AVATAR_FONT_SCALE_MIN,
      AVATAR_FONT_SCALE_MAX,
      DEFAULT_AVATAR_CONTROLS.fontScale,
    ),
    fontWeight: clampNumber(
      input.fontWeight,
      AVATAR_FONT_WEIGHT_MIN,
      AVATAR_FONT_WEIGHT_MAX,
      defaultFontWeightForMode(mode),
    ),
    lineHeight: clampNumber(
      input.lineHeight,
      AVATAR_LINE_HEIGHT_MIN,
      AVATAR_LINE_HEIGHT_MAX,
      DEFAULT_AVATAR_CONTROLS.lineHeight,
    ),
    flash:
      typeof input.flash === 'boolean'
        ? input.flash
        : DEFAULT_AVATAR_CONTROLS.flash,
    flashStops: clampNumber(
      input.flashStops,
      FLASH_STOPS_MIN,
      FLASH_STOPS_MAX,
      DEFAULT_AVATAR_CONTROLS.flashStops,
    ),
  }
}
