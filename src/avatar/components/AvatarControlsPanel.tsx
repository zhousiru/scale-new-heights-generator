import type { AvatarEditor } from '../hooks/useAvatarEditor'
import { useLayoutEffect, useRef, useState } from 'react'
import { AngleKnob } from '../../shared/components/AngleKnob'
import { FieldLabel } from '../../shared/components/FieldLabel'
import { Textarea } from '../../shared/ui/input'
import {
  DEFAULT_AVATAR_CONTROLS,
  avatarModeUsesGradient,
  defaultAvatarStyleForMode,
  defaultFontWeightForMode,
  defaultGradientAngleForStyle,
  type AvatarControls,
  type AvatarMode,
} from '../config/defaults'
import {
  AVATAR_STYLES,
  ONCALL_AVATAR_STYLES,
  SYNCABLE_ONCALL_BADGES,
  UD1_AVATAR_STYLES,
  UD2_AVATAR_STYLES,
  getAvatarStyleStops,
  matchAvatarStyleByText,
  normalizeHexColor,
  type AvatarPaletteSeries,
  type AvatarStyle,
} from '../config/styles'
import { AvatarAdvancedControls } from './control-panel/AvatarAdvancedControls'
import { AvatarModePicker } from './control-panel/AvatarModePicker'
import {
  AvatarPalettePicker,
  usesSingleCustomColor,
  type PaletteTab,
} from './control-panel/AvatarPalettePicker'

type AvatarControlsPanelProps = Pick<AvatarEditor, 'controls' | 'setControls' | 'updateControl'>

function initialPaletteTab(controls: AvatarControls): PaletteTab {
  if (controls.customColors.length > 0) return 'custom'
  if (controls.mode === 'oncall') return 'oncall'
  return AVATAR_STYLES[controls.style].series === 'ud1' ? 'ud1' : 'ud2'
}

export function AvatarControlsPanel({
  controls,
  setControls,
  updateControl,
}: AvatarControlsPanelProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [paletteTab, setPaletteTab] = useState<PaletteTab>(() => initialPaletteTab(controls))
  const activePreset = AVATAR_STYLES[controls.style]

  // 记录文本是否被用户手动编辑过，避免自动联动覆盖自定义输入
  const isTextUserEditedRef = useRef(
    controls.text !== DEFAULT_AVATAR_CONTROLS.text &&
      !(controls.mode === 'oncall' && SYNCABLE_ONCALL_BADGES.has(controls.text)),
  )
  const autoSeededTextRef = useRef<string | null>(
    controls.mode === 'oncall' && SYNCABLE_ONCALL_BADGES.has(controls.text)
      ? controls.text
      : null,
  )

  const lastFeishuStyleRef = useRef<AvatarStyle>(
    activePreset.series !== 'oncall' ? controls.style : 'aurora',
  )
  const lastStyleBySeriesRef = useRef<Record<AvatarPaletteSeries, AvatarStyle>>({
    ud2: activePreset.series === 'ud2' ? controls.style : 'aurora',
    ud1: activePreset.series === 'ud1' ? controls.style : 'deepBlue',
    oncall: activePreset.series === 'oncall' ? controls.style : 'oncallRed',
  })
  const lastCustomEndColorRef = useRef<string | null>(controls.customColors[1] ?? null)

  useLayoutEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    textarea.style.height = 'auto'
    textarea.style.height = `${textarea.scrollHeight}px`
  }, [controls.text])

  const patchControls = (patch: Partial<AvatarControls>) => {
    setControls((current) => ({ ...current, ...patch }))
  }

  // 保证外部 URL 切换或状态重置时 tab 始终合法
  const effectiveTab: PaletteTab =
    controls.customColors.length > 0
      ? 'custom'
      : controls.mode === 'oncall'
        ? paletteTab === 'custom'
          ? 'custom'
          : 'oncall'
        : paletteTab === 'oncall'
          ? activePreset.series === 'ud1'
            ? 'ud1'
            : 'ud2'
          : paletteTab

  const usesGradient = avatarModeUsesGradient(controls)
  const singleCustomColor = usesSingleCustomColor(controls.mode, controls.solidFill)
  const previewStops =
    controls.customColors.length >= 2
      ? [controls.customColors[0], controls.customColors[1]]
      : controls.customColors.length === 1
        ? [controls.customColors[0], controls.customColors[0]]
        : getAvatarStyleStops(activePreset).map((s) => s.srgb)
  const previewSolid =
    controls.customColors.length > 0 ? controls.customColors[0] : activePreset.solid
  const previewGradient = `linear-gradient(${controls.gradientAngle}deg, ${previewStops.join(', ')})`

  const syncCustomColors = (single: boolean, fallbackStyle: AvatarStyle): string[] | undefined => {
    if (controls.customColors.length === 0) return undefined
    if (single) {
      if (controls.customColors.length > 1) {
        lastCustomEndColorRef.current = controls.customColors[1]
        return [controls.customColors[0]]
      }
      return undefined
    }
    if (controls.customColors.length === 1) {
      const fallbackEnd = lastCustomEndColorRef.current ?? AVATAR_STYLES[fallbackStyle].stops[1].srgb
      return [controls.customColors[0], fallbackEnd]
    }
    return undefined
  }

  const getCustomColorPair = (): [string, string] => [
    controls.customColors[0] ?? activePreset.stops[0].srgb,
    controls.customColors[1] ?? lastCustomEndColorRef.current ?? activePreset.stops[1].srgb,
  ]

  const handleModeChange = (nextMode: AvatarMode) => {
    if (nextMode === controls.mode) return

    const patch: Partial<AvatarControls> = { mode: nextMode }

    if (nextMode === 'oncall') {
      if (activePreset.series !== 'oncall') {
        lastFeishuStyleRef.current = controls.style
      }
      if (controls.customColors.length === 0) {
        const nextStyle = lastStyleBySeriesRef.current.oncall
        patch.style = nextStyle
        patch.gradientAngle = defaultGradientAngleForStyle(nextStyle)
        setPaletteTab('oncall')
      }
      if (controls.fontWeight === defaultFontWeightForMode(controls.mode)) {
        patch.fontWeight = defaultFontWeightForMode('oncall')
      }
      if (!isTextUserEditedRef.current && controls.text === DEFAULT_AVATAR_CONTROLS.text) {
        const seedBadge = AVATAR_STYLES[patch.style ?? controls.style].defaultBadge ?? 'P0'
        patch.text = seedBadge
        autoSeededTextRef.current = seedBadge
      }
    } else if (controls.mode === 'oncall') {
      if (activePreset.series === 'oncall') {
        lastStyleBySeriesRef.current.oncall = controls.style
      }
      if (controls.customColors.length === 0) {
        const nextStyle = lastFeishuStyleRef.current
        patch.style = nextStyle
        patch.gradientAngle = defaultGradientAngleForStyle(nextStyle)
        setPaletteTab(AVATAR_STYLES[nextStyle].series === 'ud1' ? 'ud1' : 'ud2')
      }
      if (controls.fontWeight === defaultFontWeightForMode('oncall')) {
        patch.fontWeight = defaultFontWeightForMode(nextMode)
      }
      if (
        !isTextUserEditedRef.current &&
        autoSeededTextRef.current !== null &&
        controls.text === autoSeededTextRef.current
      ) {
        patch.text = DEFAULT_AVATAR_CONTROLS.text
        autoSeededTextRef.current = null
      }
    }

    const syncedCustom = syncCustomColors(
      usesSingleCustomColor(nextMode, controls.solidFill),
      patch.style ?? controls.style,
    )
    if (syncedCustom) patch.customColors = syncedCustom

    patchControls(patch)
  }

  const handleStyleSelect = (nextStyle: AvatarStyle) => {
    const preset = AVATAR_STYLES[nextStyle]
    lastStyleBySeriesRef.current[preset.series] = nextStyle
    if (preset.series !== 'oncall') {
      lastFeishuStyleRef.current = nextStyle
    }

    const patch: Partial<AvatarControls> = {
      style: nextStyle,
      customColors: [],
      gradientAngle: defaultGradientAngleForStyle(nextStyle),
    }

    if (
      controls.mode === 'oncall' &&
      preset.defaultBadge &&
      SYNCABLE_ONCALL_BADGES.has(preset.defaultBadge) &&
      !isTextUserEditedRef.current &&
      (controls.text === DEFAULT_AVATAR_CONTROLS.text ||
        SYNCABLE_ONCALL_BADGES.has(controls.text))
    ) {
      patch.text = preset.defaultBadge
      autoSeededTextRef.current = preset.defaultBadge
    }

    patchControls(patch)
  }

  const handleTabChange = (nextTab: PaletteTab) => {
    setPaletteTab(nextTab)
    if (nextTab === 'custom') {
      if (controls.customColors.length === 0) {
        patchControls({
          customColors: singleCustomColor
            ? [activePreset.solid]
            : [activePreset.stops[0].srgb, activePreset.stops[1].srgb],
        })
      }
      return
    }

    handleStyleSelect(lastStyleBySeriesRef.current[nextTab])
  }

  const handleCustomColorChange = (index: 0 | 1, rawHex: string) => {
    const hex = normalizeHexColor(rawHex)
    if (!hex) return

    if (singleCustomColor) {
      patchControls({ customColors: [hex] })
      return
    }

    const [baseStart, baseEnd] = getCustomColorPair()
    const next: [string, string] = index === 0 ? [hex, baseEnd] : [baseStart, hex]
    lastCustomEndColorRef.current = next[1]
    patchControls({ customColors: next })
  }

  const handleSwapCustomColors = () => {
    const [start, end] = getCustomColorPair()
    lastCustomEndColorRef.current = start
    patchControls({ customColors: [end, start] })
  }

  const handleSolidFillChange = (solid: boolean) => {
    const patch: Partial<AvatarControls> = { solidFill: solid }
    const syncedCustom = syncCustomColors(solid, controls.style)
    if (syncedCustom) patch.customColors = syncedCustom
    patchControls(patch)
  }

  const activeSeriesPresets =
    controls.mode === 'oncall'
      ? ONCALL_AVATAR_STYLES
      : effectiveTab === 'ud1'
        ? UD1_AVATAR_STYLES
        : UD2_AVATAR_STYLES

  const handleMatchByText = () => {
    const matched = matchAvatarStyleByText(controls.text, activeSeriesPresets)
    setPaletteTab(matched.series)
    handleStyleSelect(matched.id)
  }

  const handleRandomizeStyle = () => {
    const pool = activeSeriesPresets.filter(
      (item) => controls.customColors.length > 0 || item.id !== controls.style,
    )
    const source = pool.length > 0 ? pool : activeSeriesPresets
    const picked = source[Math.floor(Math.random() * source.length)]
    setPaletteTab(picked.series)
    handleStyleSelect(picked.id)
  }

  const defaultStyleForMode = defaultAvatarStyleForMode(controls.mode)
  const defaultAngle = defaultGradientAngleForStyle(controls.style)
  const isPaletteDirty =
    controls.customColors.length > 0 || controls.style !== defaultStyleForMode

  return (
    <section className="panel panel-controls">
      <Textarea
        ref={textareaRef}
        className="text-input"
        value={controls.text}
        placeholder={controls.mode === 'oncall' ? '输入分级，如 P0、P1、P2' : '输入群名'}
        rows={2}
        onChange={(event) => {
          isTextUserEditedRef.current = true
          autoSeededTextRef.current = null
          updateControl('text', event.target.value)
        }}
      />

      <div className="field avatar-field avatar-field-top">
        <FieldLabel
          isDirty={controls.mode !== DEFAULT_AVATAR_CONTROLS.mode}
          onReset={() => handleModeChange(DEFAULT_AVATAR_CONTROLS.mode)}
        >
          模式
        </FieldLabel>
        <AvatarModePicker
          mode={controls.mode}
          previewGradient={previewGradient}
          previewSolid={previewSolid}
          useSolidFill={controls.solidFill || controls.customColors.length === 1}
          onModeChange={handleModeChange}
        />
      </div>

      <div className="field avatar-field avatar-field-top">
        <FieldLabel
          isDirty={isPaletteDirty}
          onReset={() => {
            const target = defaultAvatarStyleForMode(controls.mode)
            setPaletteTab(AVATAR_STYLES[target].series)
            handleStyleSelect(target)
          }}
        >
          配色
        </FieldLabel>
        <AvatarPalettePicker
          mode={controls.mode}
          style={controls.style}
          tab={effectiveTab}
          customColors={controls.customColors}
          solidFill={controls.solidFill}
          onTabChange={handleTabChange}
          onStyleSelect={handleStyleSelect}
          onCustomColorChange={handleCustomColorChange}
          onSwapCustomColors={handleSwapCustomColors}
          onSolidFillChange={handleSolidFillChange}
          onMatchByText={handleMatchByText}
          onRandomizeStyle={handleRandomizeStyle}
        />
      </div>

      <div
        className={`field avatar-field avatar-rotation-field${usesGradient ? ' has-gradient' : ''}`}
      >
        <span className="rotation-control">
          <FieldLabel
            isDirty={controls.rotation !== DEFAULT_AVATAR_CONTROLS.rotation}
            onReset={() => updateControl('rotation', DEFAULT_AVATAR_CONTROLS.rotation)}
          >
            文字旋转
          </FieldLabel>
          <AngleKnob
            label="文字旋转"
            signed
            value={controls.rotation}
            defaultValue={DEFAULT_AVATAR_CONTROLS.rotation}
            onChange={(value) => updateControl('rotation', value)}
          />
        </span>
        {usesGradient && (
          <span className="rotation-control">
            <FieldLabel
              isDirty={controls.gradientAngle !== defaultAngle}
              onReset={() => updateControl('gradientAngle', defaultAngle)}
            >
              背景角度
            </FieldLabel>
            <AngleKnob
              label="背景角度"
              value={controls.gradientAngle}
              defaultValue={defaultAngle}
              onChange={(value) => updateControl('gradientAngle', value)}
            />
          </span>
        )}
      </div>

      <AvatarAdvancedControls
        controls={controls}
        updateControl={updateControl}
        onSolidFillChange={handleSolidFillChange}
      />
    </section>
  )
}
