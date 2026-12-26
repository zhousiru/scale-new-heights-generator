import { Icon } from '@iconify/react'
import type { CSSProperties } from 'react'
import { Button } from '../../../shared/ui/button'
import type { AvatarMode } from '../../config/defaults'
import { ONCALL_BUBBLE_SVG_PATH } from '../../config/oncallGeometry'
import {
  AVATAR_STYLES,
  ONCALL_AVATAR_STYLES,
  UD1_AVATAR_STYLES,
  UD2_AVATAR_STYLES,
  getAvatarStyleStops,
  type AvatarStyle,
  type AvatarStylePreset,
} from '../../config/styles'

export type PaletteTab = 'ud2' | 'ud1' | 'oncall' | 'custom'

export function usesSingleCustomColor(mode: AvatarMode, solidFill: boolean): boolean {
  return mode === 'outline' || (mode === 'fill' && solidFill)
}

const ONCALL_TABS: readonly { id: PaletteTab; label: string }[] = [
  { id: 'oncall', label: '彩虹预设' },
  { id: 'custom', label: '自定义' },
]

const FEISHU_TABS: readonly { id: PaletteTab; label: string }[] = [
  { id: 'ud2', label: '新版' },
  { id: 'ud1', label: '旧版' },
  { id: 'custom', label: '自定义' },
]

const PRESETS_BY_SERIES = {
  ud2: UD2_AVATAR_STYLES,
  ud1: UD1_AVATAR_STYLES,
  oncall: ONCALL_AVATAR_STYLES,
} as const

const FILL_STYLE_OPTIONS = [
  { solid: false, label: '渐变' },
  { solid: true, label: '纯色' },
] as const

interface AvatarPalettePickerProps {
  mode: AvatarMode
  style: AvatarStyle
  tab: PaletteTab
  customColors: string[]
  solidFill: boolean
  onTabChange: (tab: PaletteTab) => void
  onStyleSelect: (style: AvatarStyle) => void
  onCustomColorChange: (index: 0 | 1, hex: string) => void
  onSwapCustomColors: () => void
  onSolidFillChange: (solid: boolean) => void
  onMatchByText: () => void
  onRandomizeStyle: () => void
}

export function AvatarPalettePicker({
  mode,
  style,
  tab,
  customColors,
  solidFill,
  onTabChange,
  onStyleSelect,
  onCustomColorChange,
  onSwapCustomColors,
  onSolidFillChange,
  onMatchByText,
  onRandomizeStyle,
}: AvatarPalettePickerProps) {
  const isOncall = mode === 'oncall'
  const isCustom = tab === 'custom'
  const tabs = isOncall ? ONCALL_TABS : FEISHU_TABS
  const presets = isCustom ? UD2_AVATAR_STYLES : PRESETS_BY_SERIES[tab]

  const activePreset = AVATAR_STYLES[style]
  const startHex = customColors[0] ?? (mode === 'outline' || solidFill ? activePreset.solid : activePreset.stops[0].srgb)
  const endHex = customColors[1] ?? activePreset.stops[1].srgb
  const singleColorCustom = usesSingleCustomColor(mode, solidFill)

  return (
    <div className="avatar-palette">
      <div className="avatar-palette-header">
        <div className="avatar-segmented" role="tablist" aria-label="配色系列">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={`avatar-segmented-item${tab === item.id ? ' is-active' : ''}`}
              onClick={() => onTabChange(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="avatar-palette-actions">
          <Button
            className="avatar-icon-action"
            variant="secondary"
            size="icon"
            type="button"
            title="按名称匹配配色（FNV-1a 确定性映射）"
            aria-label="按名称匹配配色"
            onClick={onMatchByText}
          >
            <Icon icon="tabler:sparkles" />
          </Button>
          <Button
            className="avatar-icon-action"
            variant="secondary"
            size="icon"
            type="button"
            title="随机切换配色"
            aria-label="随机切换配色"
            onClick={onRandomizeStyle}
          >
            🎲
          </Button>
        </div>
      </div>

      {isCustom ? (
        <div className="avatar-custom-row">
          <div className="avatar-custom-pickers">
            <div className="color-pair">
              <label
                className="color-swatch"
                style={{ backgroundColor: startHex }}
                title={singleColorCustom ? `主色 ${startHex}` : `起色 ${startHex}`}
              >
                <input
                  type="color"
                  aria-label={singleColorCustom ? '主色' : '渐变起色'}
                  value={startHex}
                  onChange={(event) => onCustomColorChange(0, event.target.value)}
                />
              </label>

              {!singleColorCustom && (
                <>
                  <button
                    type="button"
                    className="avatar-color-swap"
                    title="交换起止色"
                    aria-label="交换起止色"
                    onClick={onSwapCustomColors}
                  >
                    <Icon icon="tabler:arrows-left-right" />
                  </button>
                  <label
                    className="color-swatch"
                    style={{ backgroundColor: endHex }}
                    title={`止色 ${endHex}`}
                  >
                    <input
                      type="color"
                      aria-label="渐变止色"
                      value={endHex}
                      onChange={(event) => onCustomColorChange(1, event.target.value)}
                    />
                  </label>
                </>
              )}
            </div>

            <span className="avatar-custom-hex">
              {singleColorCustom ? startHex : `${startHex} → ${endHex}`}
            </span>
          </div>

          {mode === 'fill' && (
            <div className="avatar-segmented avatar-segmented-compact">
              {FILL_STYLE_OPTIONS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  className={`avatar-segmented-item${solidFill === item.solid ? ' is-active' : ''}`}
                  aria-pressed={solidFill === item.solid}
                  onClick={() => onSolidFillChange(item.solid)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className={`avatar-swatch-grid${isOncall ? ' is-oncall' : ''}`}>
          {presets.map((preset) => (
            <AvatarSwatchButton
              key={preset.id}
              preset={preset}
              mode={mode}
              solidFill={solidFill}
              isSelected={customColors.length === 0 && style === preset.id}
              onSelect={() => onStyleSelect(preset.id)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function AvatarSwatchButton({
  preset,
  mode,
  solidFill,
  isSelected,
  onSelect,
}: {
  preset: AvatarStylePreset
  mode: AvatarMode
  solidFill: boolean
  isSelected: boolean
  onSelect: () => void
}) {
  const stops = getAvatarStyleStops(preset)
  const gradientCss = `linear-gradient(${preset.gradientAngle ?? 135}deg, ${stops.map((s) => s.srgb).join(', ')})`
  const tooltip = preset.token
    ? `${preset.label} · ${preset.token}`
    : `${preset.label} (${preset.stops[0].srgb} → ${preset.stops[1].srgb})`
  const isOncall = mode === 'oncall'
  const variantClass = isOncall
    ? ' avatar-swatch-oncall'
    : mode === 'outline'
      ? ' avatar-swatch-outline'
      : ''
  const swatchStyle: CSSProperties = isOncall
    ? ({ '--avatar-swatch-bg': gradientCss } as CSSProperties)
    : ({
        '--avatar-swatch-bg': mode === 'outline' ? '#ffffff' : solidFill ? preset.solid : gradientCss,
        '--avatar-swatch-solid': preset.solid,
      } as CSSProperties)

  return (
    <button
      type="button"
      className={`avatar-swatch${variantClass}${isSelected ? ' is-selected' : ''}`}
      style={swatchStyle}
      title={tooltip}
      aria-label={preset.label}
      aria-pressed={isSelected}
      onClick={onSelect}
    >
      {isOncall && (
        <>
          <svg className="avatar-oncall-ring-svg" viewBox="0 0 1024 1024" aria-hidden="true">
            <path d={ONCALL_BUBBLE_SVG_PATH} fill="#ffffff" fillRule="evenodd" />
          </svg>
          {preset.defaultBadge ? <span className="avatar-swatch-badge">{preset.defaultBadge}</span> : null}
        </>
      )}
    </button>
  )
}
