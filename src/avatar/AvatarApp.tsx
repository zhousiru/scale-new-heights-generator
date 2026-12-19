import { AvatarControlsPanel } from './components/AvatarControlsPanel'
import { ToolPreviewPanel } from '../shared/components/ToolPreviewPanel'
import { useAvatarEditor } from './hooks/useAvatarEditor'

export function AvatarApp() {
  const avatar = useAvatarEditor()
  const emptyPlaceholder =
    avatar.controls.mode === 'oncall'
      ? '输入分级后预览'
      : avatar.controls.mode === 'tenant'
        ? '输入租户名后预览'
        : '输入群名后预览'

  const previewPanel = (
    <ToolPreviewPanel
      preview={avatar.preview}
      previewError={avatar.previewError}
      isRendering={avatar.isRendering}
      isExporting={avatar.isExporting}
      copied={avatar.copied}
      hasText={avatar.hasText}
      shareUrl={avatar.shareUrl}
      editorUrl={avatar.editorUrl}
      simpleMode={avatar.isSimpleMode}
      exportLabel={avatar.exportLabel}
      canCopyImage={!avatar.controls.flash}
      onCopyImage={() => void avatar.handleCopyImage()}
      onExport={() => void avatar.handleExport()}
      onCopyLink={() => void avatar.handleCopyLink()}
      placeholder={emptyPlaceholder}
      switchTool="sticker"
      switchIcon="tabler:mountain"
      switchLabel="高峰生成"
    />
  )

  const modeAttrs = {
    'data-avatar-mode': avatar.controls.mode,
    'data-tenant-rounded': avatar.controls.tenantRounded ? 'true' : 'false',
  }

  if (avatar.isSimpleMode) {
    return (
      <main className="app-simple avatar-app" {...modeAttrs}>
        {previewPanel}
      </main>
    )
  }

  return (
    <main className="app avatar-app" {...modeAttrs}>
      <AvatarControlsPanel
        controls={avatar.controls}
        setControls={avatar.setControls}
        updateControl={avatar.updateControl}
      />
      {previewPanel}
    </main>
  )
}
