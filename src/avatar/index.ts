export {
  OUTLINE_STROKE_RATIO,
  renderAvatar,
} from './render/avatar'
export { AVATAR_FONT_FAMILY } from './render/font'
export {
  AVATAR_MODES,
  DEFAULT_AVATAR_CONTROLS,
  defaultAvatarStyleForMode,
  defaultFontWeightForMode,
  normalizeAvatarControls,
  type AvatarControls,
  type AvatarMode,
} from './config/defaults'
export {
  controlsToSearch,
  searchToControls,
  validateAvatarSearch,
  type AvatarSearch,
} from './config/searchParams'
export {
  AVATAR_STYLE_LIST,
  AVATAR_STYLES,
  ONCALL_AVATAR_STYLES,
  UD1_AVATAR_STYLES,
  UD2_AVATAR_STYLES,
  getAvatarStyleStops,
  hashAvatarText,
  matchAvatarStyleByText,
  normalizeCustomColors,
  normalizeHexColor,
  type AvatarColorStop,
  type AvatarPaletteSeries,
  type AvatarStyle,
  type AvatarStylePreset,
} from './config/styles'
export {
  AVATAR_TEXT_RULE_OPTIONS,
  applyAvatarTextRule,
  type AvatarTextRule,
} from './config/textRule'
