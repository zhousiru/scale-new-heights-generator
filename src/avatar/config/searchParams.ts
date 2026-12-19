import {
  createSearchReader,
  createSearchWriter,
  formatSearchNumber,
  validateStringSearch,
  type SearchRecord,
} from '../../shared/config/searchParams'
import {
  DEFAULT_AVATAR_CONTROLS,
  defaultAvatarStyleForMode,
  defaultFontWeightForMode,
  defaultGradientAngleForStyle,
  normalizeAvatarControls,
  type AvatarControls,
} from './defaults'

export type AvatarSearch = SearchRecord

/** 头像 URL query 支持的短键集合 */
const AVATAR_SEARCH_KEYS = new Set([
  't', 'st', 'md', 'c', 'sf', 'rd', 'tb', 'tr',
  's', 'r', 'ga', 'fz', 'fw', 'lh', 'fx',
])

export function controlsToSearch(controls: AvatarControls): AvatarSearch {
  const defaults = DEFAULT_AVATAR_CONTROLS
  const { search, put } = createSearchWriter()

  put('t', controls.text, defaults.text)
  put('st', controls.style, defaultAvatarStyleForMode(controls.mode))
  put('md', controls.mode, defaults.mode)
  if (controls.customColors.length > 0) {
    search.c = controls.customColors.map((hex) => hex.replace(/^#/, '')).join(',')
  }
  put('sf', controls.solidFill, defaults.solidFill)
  put('rd', controls.tenantRounded, defaults.tenantRounded)
  put('tb', controls.tenantBorder, defaults.tenantBorder)
  put('tr', controls.textRule, defaults.textRule)
  put('s', controls.size, defaults.size)
  put('r', controls.rotation, defaults.rotation)
  put('ga', controls.gradientAngle, defaultGradientAngleForStyle(controls.style))
  put('fz', controls.fontScale, defaults.fontScale)
  put('fw', controls.fontWeight, defaultFontWeightForMode(controls.mode))
  put('lh', controls.lineHeight, defaults.lineHeight)
  if (controls.flash && controls.flashStops > 0) search.fx = formatSearchNumber(controls.flashStops)
  return search
}

export function searchToControls(search: AvatarSearch): AvatarControls {
  const { get, number, boolean } = createSearchReader(search)

  const flashStops = number('fx')
  const customRaw = get('c')
  const customColors = customRaw ? customRaw.split(',') : undefined

  return normalizeAvatarControls({
    text: get('t'),
    style: get('st'),
    mode: get('md'),
    customColors,
    solidFill: boolean('sf'),
    tenantRounded: boolean('rd'),
    tenantBorder: boolean('tb'),
    textRule: get('tr'),
    size: number('s'),
    rotation: number('r'),
    gradientAngle: number('ga'),
    fontScale: number('fz'),
    fontWeight: number('fw'),
    lineHeight: number('lh'),
    flash: flashStops !== undefined && flashStops > 0,
    flashStops,
  })
}

export function validateAvatarSearch(search: Record<string, unknown>): AvatarSearch {
  return validateStringSearch(search, AVATAR_SEARCH_KEYS)
}
