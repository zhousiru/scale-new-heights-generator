import { CanvasPreview, PreviewActions } from './ImagePreview'
import { SimpleEditFooter } from './SimpleEditFooter'
import { ToolFooter } from './ToolFooter'
import { UsageHintCarousel } from './UsageHintCarousel'
import { useIntranetAvailable } from '../hooks/useIntranetAvailable'
import type { Tool } from '../utils/tool'

import type { ComponentProps } from 'react'

type ToolPreviewPanelProps =
  Omit<ComponentProps<typeof CanvasPreview>, 'hasContent'> &
  ComponentProps<typeof PreviewActions> & {
    hasText: boolean
    editorUrl: string
    simpleMode?: boolean
    switchTool: Tool
    switchIcon: string
    switchLabel: string
  }

export function ToolPreviewPanel({
  preview,
  previewError,
  isRendering,
  isExporting,
  copied,
  hasText,
  shareUrl,
  editorUrl,
  simpleMode = false,
  exportLabel,
  canCopyImage = true,
  circularGuide = false,
  onCopyImage,
  onExport,
  onCopyLink,
  placeholder,
  switchTool,
  switchIcon,
  switchLabel,
}: ToolPreviewPanelProps) {
  const showIntranetContent = useIntranetAvailable()

  if (simpleMode) {
    return (
      <section className="panel panel-preview panel-preview-simple">
        <CanvasPreview
          preview={preview}
          previewError={previewError}
          isRendering={isRendering}
          hasContent={hasText}
          placeholder={placeholder}
          circularGuide={circularGuide}
        />
        <SimpleEditFooter editorUrl={editorUrl} />
      </section>
    )
  }

  return (
    <section className="panel panel-preview">
      <CanvasPreview
        preview={preview}
        previewError={previewError}
        isRendering={isRendering}
        hasContent={hasText}
        placeholder={placeholder}
        circularGuide={circularGuide}
      />
      {hasText && (
        <PreviewActions
          copied={copied}
          isExporting={isExporting}
          shareUrl={shareUrl}
          exportLabel={exportLabel}
          canCopyImage={canCopyImage}
          onCopyImage={onCopyImage}
          onExport={onExport}
          onCopyLink={onCopyLink}
        />
      )}
      {hasText && <UsageHintCarousel showIntranetHints={showIntranetContent} />}
      <ToolFooter
        tool={switchTool}
        icon={switchIcon}
        label={switchLabel}
        showIntranetLink={showIntranetContent}
      />
    </section>
  )
}
