import type { AvatarEditor } from '../../hooks/useAvatarEditor'
import { AdvancedSection } from '../../../shared/components/AdvancedSection'
import { FieldLabel } from '../../../shared/components/FieldLabel'
import { HdrControls } from '../../../shared/components/HdrControls'
import { SliderField } from '../../../shared/components/SliderField'
import { Select } from '../../../shared/ui/select'
import {
  DEFAULT_AVATAR_CONTROLS,
  AVATAR_FONT_SCALE_MAX,
  AVATAR_FONT_SCALE_MIN,
  AVATAR_FONT_WEIGHT_MAX,
  AVATAR_FONT_WEIGHT_MIN,
  AVATAR_FONT_WEIGHT_STEP,
  AVATAR_LINE_HEIGHT_MAX,
  AVATAR_LINE_HEIGHT_MIN,
  AVATAR_SIZE_MAX,
  AVATAR_SIZE_MIN,
  defaultFontWeightForMode,
} from '../../config/defaults'
import { AVATAR_TEXT_RULE_OPTIONS, type AvatarTextRule } from '../../config/textRule'

type AvatarAdvancedControlsProps = Pick<AvatarEditor, 'controls' | 'updateControl'> & {
  onSolidFillChange: (solid: boolean) => void
}

export function AvatarAdvancedControls({
  controls,
  updateControl,
  onSolidFillChange,
}: AvatarAdvancedControlsProps) {
  const defaults = DEFAULT_AVATAR_CONTROLS
  const defaultFontWeight = defaultFontWeightForMode(controls.mode)
  const hasAdvancedParams =
    controls.flash !== defaults.flash ||
    controls.flashStops !== defaults.flashStops ||
    controls.solidFill !== defaults.solidFill ||
    controls.tenantRounded !== defaults.tenantRounded ||
    controls.tenantBorder !== defaults.tenantBorder ||
    controls.textRule !== defaults.textRule ||
    controls.fontScale !== defaults.fontScale ||
    controls.fontWeight !== defaultFontWeight ||
    controls.lineHeight !== defaults.lineHeight ||
    controls.size !== defaults.size

  const showFillToggle = controls.mode === 'fill' || controls.mode === 'tenant'
  const showTenantOptions = controls.mode === 'tenant'
  const showTextRule = controls.mode !== 'oncall'

  return (
    <AdvancedSection defaultOpen={hasAdvancedParams}>
      <HdrControls
        flashStops={controls.flash ? controls.flashStops : 0}
        className="avatar-field field-slider"
        onFlashStopsChange={(value) => {
          updateControl('flashStops', value)
          updateControl('flash', value > 0)
        }}
      />

      {showFillToggle && (
        <div className="field avatar-field">
          <FieldLabel
            isDirty={controls.solidFill !== defaults.solidFill}
            onReset={() => onSolidFillChange(defaults.solidFill)}
          >
            背景填充
          </FieldLabel>
          <div className="avatar-segmented avatar-field-control">
            <button
              type="button"
              className={`avatar-segmented-item${!controls.solidFill ? ' is-active' : ''}`}
              aria-pressed={!controls.solidFill}
              onClick={() => onSolidFillChange(false)}
            >
              渐变
            </button>
            <button
              type="button"
              className={`avatar-segmented-item${controls.solidFill ? ' is-active' : ''}`}
              aria-pressed={controls.solidFill}
              onClick={() => onSolidFillChange(true)}
            >
              纯色
            </button>
          </div>
        </div>
      )}

      {showTenantOptions && (
        <>
          <div className="field avatar-field">
            <FieldLabel
              isDirty={controls.tenantRounded !== defaults.tenantRounded}
              onReset={() => updateControl('tenantRounded', defaults.tenantRounded)}
            >
              方块圆角
            </FieldLabel>
            <div className="avatar-segmented avatar-field-control">
              <button
                type="button"
                className={`avatar-segmented-item${controls.tenantRounded ? ' is-active' : ''}`}
                aria-pressed={controls.tenantRounded}
                onClick={() => updateControl('tenantRounded', true)}
              >
                圆角方块
              </button>
              <button
                type="button"
                className={`avatar-segmented-item${!controls.tenantRounded ? ' is-active' : ''}`}
                aria-pressed={!controls.tenantRounded}
                onClick={() => updateControl('tenantRounded', false)}
              >
                直角满幅
              </button>
            </div>
          </div>

          <div className="field avatar-field">
            <FieldLabel
              isDirty={controls.tenantBorder !== defaults.tenantBorder}
              onReset={() => updateControl('tenantBorder', defaults.tenantBorder)}
            >
              细内描边
            </FieldLabel>
            <div className="avatar-segmented avatar-field-control">
              <button
                type="button"
                className={`avatar-segmented-item${controls.tenantBorder ? ' is-active' : ''}`}
                aria-pressed={controls.tenantBorder}
                onClick={() => updateControl('tenantBorder', true)}
              >
                开启
              </button>
              <button
                type="button"
                className={`avatar-segmented-item${!controls.tenantBorder ? ' is-active' : ''}`}
                aria-pressed={!controls.tenantBorder}
                onClick={() => updateControl('tenantBorder', false)}
              >
                关闭
              </button>
            </div>
          </div>
        </>
      )}

      {showTextRule && (
        <div className="field avatar-field">
          <FieldLabel
            isDirty={controls.textRule !== defaults.textRule}
            onReset={() => updateControl('textRule', defaults.textRule)}
          >
            取字规则
          </FieldLabel>
          <div className="avatar-field-control">
            <Select
              value={controls.textRule}
              triggerLabel="取字规则"
              options={AVATAR_TEXT_RULE_OPTIONS.map((opt) => ({
                value: opt.id,
                label: opt.label,
              }))}
              onValueChange={(value) => updateControl('textRule', value as AvatarTextRule)}
            />
          </div>
        </div>
      )}

      <SliderField
        className="avatar-field"
        label="字号"
        min={AVATAR_FONT_SCALE_MIN}
        max={AVATAR_FONT_SCALE_MAX}
        step={0.01}
        value={controls.fontScale}
        defaultValue={DEFAULT_AVATAR_CONTROLS.fontScale}
        valueLabel={`${Math.round(controls.fontScale * 100)}%`}
        onValueChange={(value) => updateControl('fontScale', value)}
      />

      <SliderField
        className="avatar-field"
        label="字重"
        min={AVATAR_FONT_WEIGHT_MIN}
        max={AVATAR_FONT_WEIGHT_MAX}
        step={AVATAR_FONT_WEIGHT_STEP}
        value={controls.fontWeight}
        defaultValue={defaultFontWeight}
        onValueChange={(value) => updateControl('fontWeight', value)}
      />

      <SliderField
        className="avatar-field"
        label="行距"
        min={AVATAR_LINE_HEIGHT_MIN}
        max={AVATAR_LINE_HEIGHT_MAX}
        step={0.01}
        value={controls.lineHeight}
        defaultValue={DEFAULT_AVATAR_CONTROLS.lineHeight}
        valueLabel={controls.lineHeight.toFixed(2)}
        onValueChange={(value) => updateControl('lineHeight', value)}
      />

      <SliderField
        className="avatar-field"
        label="尺寸"
        min={AVATAR_SIZE_MIN}
        max={AVATAR_SIZE_MAX}
        step={64}
        value={controls.size}
        defaultValue={DEFAULT_AVATAR_CONTROLS.size}
        onValueChange={(value) => updateControl('size', value)}
      />
    </AdvancedSection>
  )
}
