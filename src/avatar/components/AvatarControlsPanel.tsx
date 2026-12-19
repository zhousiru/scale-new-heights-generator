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
  type AvatarStyle,
} from '../config/styles'
import { AvatarAdvancedControls } from './control-panel/AvatarAdvancedControls'
import { AvatarModePicker } from './control-panel/AvatarModePicker'
import { AvatarPalettePicker, type PaletteTab } from './control-panel/AvatarPalettePicker'

type AvatarControlsPanelProps = Pick<AvatarEditor, 'controls' | 'setControls' | 'updateControl'>

function initialPaletteTab(controls: AvatarControls): PaletteTab {
  if (controls.customColors.length > 0) return 'custom'
  if (controls.mode === 'oncall') return 'oncall'
  const series = AVATAR_STYLES[controls.style].series
  return series === 'ud1' ? 'ud1' : 'ud2'
}

function textPlaceholderForMode(mode: AvatarMode): string {
  if (mode === 'oncall') return '输入分级，如 P0、P1、P2'
  if (mode === 'tenant') return '输入租户或部门名称'
  return '输入群名'
}

export function AvatarControlsPanel({
  controls,
  setControls,
  updateControl,
}: AvatarControlsPanelProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [paletteTab, setPaletteTab] = useState<PaletteTab>(() => initialPaletteTab(controls))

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
    AVATAR_STYLES[controls.style].series !== 'oncall' ? controls.style : 'aurora',
  )
  const lastUd2StyleRef = useRef<AvatarStyle>(
    AVATAR_STYLES[controls.style].series === 'ud2' ? controls.style : 'aurora',
  )
  const lastUd1StyleRef = useRef<AvatarStyle>(
    AVATAR_STYLES[controls.style].series === 'ud1' ? controls.style : 'deepBlue',
  )
  const lastOncallStyleRef = useRef<AvatarStyle>(
    AVATAR_STYLES[controls.style].series === 'oncall' ? controls.style : 'oncallRed',
  )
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
          ? AVATAR_STYLES[controls.style].series === 'ud1'
            ? 'ud1'
            : 'ud2'
          : paletteTab

  const activePreset = AVATAR_STYLES[controls.style]
  const usesGradient = avatarModeUsesGradient(controls)
  const previewStops =
    controls.customColors.length >= 2
      ? [controls.customColors[0], controls.customColors[1]]
      : controls.customColors.length === 1
        ? [controls.customColors[0], controls.customColors[0]]
        : getAvatarStyleStops(activePreset).map((s) => s.srgb)
  const previewSolid =
    controls.customColors.length > 0 ? controls.customColors[0] : activePreset.solid
  const previewGradient = `linear-gradient(${controls.gradientAngle}deg, ${previewStops.join(', ')})`

  const handleModeChange = (nextMode: AvatarMode) => {
    if (nextMode === controls.mode) return

    const patch: Partial<AvatarControls> = { mode: nextMode }

    if (nextMode === 'oncall') {
      if (AVATAR_STYLES[controls.style].series !== 'oncall') {
        lastFeishuStyleRef.current = controls.style
      }
      if (controls.customColors.length === 0) {
        const nextStyle = lastOncallStyleRef.current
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
    } else {
      if (controls.mode === 'oncall') {
        if (AVATAR_STYLES[controls.style].series === 'oncall') {
          lastOncallStyleRef.current = controls.style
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
    }

    if (controls.customColors.length > 0) {
      const targetStyle = patch.style ?? controls.style
      const fallbackEnd = lastCustomEndColorRef.current ?? AVATAR_STYLES[targetStyle].stops[1].srgb
      const wantsSingleCustom =
        nextMode === 'outline' ||
        ((nextMode === 'fill' || nextMode === 'tenant') && controls.solidFill)

      if (wantsSingleCustom && controls.customColors.length > 1) {
        lastCustomEndColorRef.current = controls.customColors[1]
        patch.customColors = [controls.customColors[0]]
      } else if (!wantsSingleCustom && controls.customColors.length === 1) {
        patch.customColors = [controls.customColors[0], fallbackEnd]
      }
    }

    patchControls(patch)
  }

  const handleStyleSelect = (nextStyle: AvatarStyle) => {
    const preset = AVATAR_STYLES[nextStyle]
    if (preset.series === 'ud2') {
      lastUd2StyleRef.current = nextStyle
      lastFeishuStyleRef.current = nextStyle
    } else if (preset.series === 'ud1') {
      lastUd1StyleRef.current = nextStyle
      lastFeishuStyleRef.current = nextStyle
    } else {
      lastOncallStyleRef.current = nextStyle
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
        const single =
          controls.mode === 'outline' ||
          ((controls.mode === 'fill' || controls.mode === 'tenant') && controls.solidFill)
        patchControls({
          customColors: single
            ? [activePreset.solid]
            : [activePreset.stops[0].srgb, activePreset.stops[1].srgb],
        })
      }
      return
    }

    const targetStyle =
      nextTab === 'oncall'
        ? lastOncallStyleRef.current
        : nextTab === 'ud1'
          ? lastUd1StyleRef.current
          : lastUd2StyleRef.current

    handleStyleSelect(targetStyle)
  }

  const handleCustomColorChange = (index: 0 | 1, rawHex: string) => {
    const hex = normalizeHexColor(rawHex)
    if (!hex) return

    const single =
      controls.mode === 'outline' ||
      ((controls.mode === 'fill' || controls.mode === 'tenant') && controls.solidFill)

    if (single) {
      patchControls({ customColors: [hex] })
      return
    }

    const baseStart = controls.customColors[0] ?? activePreset.stops[0].srgb
    const baseEnd = controls.customColors[1] ?? lastCustomEndColorRef.current ?? activePreset.stops[1].srgb
    const next: [string, string] = index === 0 ? [hex, baseEnd] : [baseStart, hex]
    lastCustomEndColorRef.current = next[1]
    patchControls({ customColors: next })
  }

  const handleSwapCustomColors = () => {
    const start = controls.customColors[0] ?? activePreset.stops[0].srgb
    const end = controls.customColors[1] ?? lastCustomEndColorRef.current ?? activePreset.stops[1].srgb
    lastCustomEndColorRef.current = start
    patchControls({ customColors: [end, start] })
  }

  const handleSolidFillChange = (solid: boolean) => {
    const patch: Partial<AvatarControls> = { solidFill: solid }
    if (controls.customColors.length > 0) {
      if (solid) {
        if (controls.customColors.length > 1) {
          lastCustomEndColorRef.current = controls.customColors[1]
        }
        patch.customColors = [controls.customColors[0]]
      } else if (controls.customColors.length === 1) {
        const fallbackEnd = lastCustomEndColorRef.current ?? activePreset.stops[1].srgb
        patch.customColors = [controls.customColors[0], fallbackEnd]
      }
    }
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
        placeholder={textPlaceholderForMode(controls.mode)}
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
          tenantRounded={controls.tenantRounded}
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
          tenantRounded={controls.tenantRounded}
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
