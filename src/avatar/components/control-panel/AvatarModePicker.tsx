import type { CSSProperties } from 'react'
import { Button } from '../../../shared/ui/button'
import type { AvatarMode } from '../../config/defaults'
import { ONCALL_BUBBLE_SVG_PATH } from '../../config/oncallGeometry'

interface AvatarModePickerProps {
  mode: AvatarMode
  previewGradient: string
  previewSolid: string
  useSolidFill: boolean
  tenantRounded: boolean
  onModeChange: (value: AvatarMode) => void
}

const MODE_OPTIONS: {
  id: AvatarMode
  label: string
}[] = [
  { id: 'fill', label: '彩底白字' },
  { id: 'outline', label: '彩环同色字' },
  { id: 'tenant', label: '租户方块' },
  { id: 'oncall', label: 'Oncall 群' },
]

export function AvatarModePicker({
  mode,
  previewGradient,
  previewSolid,
  useSolidFill,
  tenantRounded,
  onModeChange,
}: AvatarModePickerProps) {
  const fillBg = useSolidFill ? previewSolid : previewGradient

  return (
    <div className="avatar-mode-grid">
      {MODE_OPTIONS.map((option) => {
        const isActive = mode === option.id
        return (
          <Button
            key={option.id}
            className={`avatar-mode-card${isActive ? ' ui-button-active' : ''}`}
            variant="secondary"
            type="button"
            aria-pressed={isActive}
            onClick={() => onModeChange(option.id)}
          >
            <AvatarModeThumb
              mode={option.id}
              fillBg={fillBg}
              gradientBg={previewGradient}
              solid={previewSolid}
              tenantRounded={tenantRounded}
            />
            <span className="avatar-mode-card-label">{option.label}</span>
          </Button>
        )
      })}
    </div>
  )
}

function AvatarModeThumb({
  mode,
  fillBg,
  gradientBg,
  solid,
  tenantRounded,
}: {
  mode: AvatarMode
  fillBg: string
  gradientBg: string
  solid: string
  tenantRounded: boolean
}) {
  if (mode === 'oncall') {
    return (
      <span
        className="avatar-mode-thumb avatar-mode-thumb-oncall"
        style={{ '--avatar-preview-gradient': gradientBg } as CSSProperties}
        aria-hidden="true"
      >
        <svg className="avatar-oncall-ring-svg" viewBox="0 0 1024 1024" aria-hidden="true">
          <path d={ONCALL_BUBBLE_SVG_PATH} fill="#ffffff" fillRule="evenodd" />
        </svg>
        <span className="avatar-oncall-thumb-text">P0</span>
      </span>
    )
  }

  const label = mode === 'tenant' ? '租' : '群'
  const extraClass =
    mode === 'tenant'
      ? tenantRounded
        ? ' avatar-mode-thumb-tenant'
        : ' avatar-mode-thumb-tenant-square'
      : mode === 'outline'
        ? ' avatar-mode-thumb-outline'
        : ''

  return (
    <span
      className={`avatar-mode-thumb${extraClass}`}
      style={{
        '--avatar-preview-gradient': fillBg,
        '--avatar-preview-solid': solid,
      } as CSSProperties}
      aria-hidden="true"
    >
      {label}
    </span>
  )
}
