import type { StickerEditor } from '../hooks/useStickerEditor'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '@iconify/react'
import { Button } from '../../shared/ui/button'
import { Textarea } from '../../shared/ui/input'
import { cn } from '../../shared/utils/cn'
import type { StickerFlavor } from '../config/defaults'
import type { GlyphMeasurement } from '../render/types'
import { formatStickerLines } from '../render/wrap'
import {
  applyStickerFormatLines,
  deactivateStickerFormat,
  isStickerFormatActive,
  shouldShowStickerFormatButton,
  type StickerFormatMeasureOptions,
  type StickerFormatSnapshot,
} from './stickerFormatToggle'
import { StickerAdvancedControls } from './control-panel/StickerAdvancedControls'
import { StickerIconField } from './control-panel/StickerIconField'
import { StickerPresetToolbar } from './control-panel/StickerPresetToolbar'
import { StickerStyleField } from './control-panel/StickerStyleField'
import {
  ensureStickerUiFontLoaded,
  stickerUiFontFamily,
  stickerUiFontSpec,
} from '../worker/fontStylesheet'

type StickerControlsPanelProps = Pick<
  StickerEditor,
  'controls' | 'updateControl' | 'updateFlavor' | 'updateEnvelope' | 'updatePadding'
  | 'randomizeColors' | 'updateColorAt' | 'addColor' | 'removeColor' | 'applyPresetText'
>

let uiMeasureContext: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null = null

function getUiMeasureContext(): CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null {
  if (uiMeasureContext) return uiMeasureContext
  if (typeof document !== 'undefined') {
    uiMeasureContext = document.createElement('canvas').getContext('2d')
  } else if (typeof OffscreenCanvas !== 'undefined') {
    uiMeasureContext = new OffscreenCanvas(1, 1).getContext('2d')
  }
  return uiMeasureContext
}

function measureStickerUiGlyph(
  grapheme: string,
  fontSize: number,
  flavor: StickerFlavor,
): GlyphMeasurement {
  const context = getUiMeasureContext()
  if (!context) {
    const isNarrow = /^[\u0020-\u007e]$/u.test(grapheme)
    const width = grapheme === ' ' ? fontSize * 0.28 : isNarrow ? fontSize * 0.55 : fontSize
    return {
      advanceWidth: width,
      left: 0,
      right: width,
      ascent: fontSize * 0.82,
      descent: fontSize * 0.18,
    }
  }

  context.font = stickerUiFontSpec(flavor, fontSize, grapheme)
  context.textBaseline = 'alphabetic'

  const metrics = context.measureText(grapheme)
  const left = metrics.actualBoundingBoxLeft || 0
  const right = metrics.actualBoundingBoxRight || metrics.width
  const ascent = metrics.actualBoundingBoxAscent || fontSize * 0.82
  const descent = metrics.actualBoundingBoxDescent || fontSize * 0.18

  return {
    advanceWidth: metrics.width || right + left || fontSize,
    left,
    right,
    ascent,
    descent,
  }
}

function createStickerUiMeasureOptions(
  controls: Pick<
    StickerEditor['controls'],
    'flavor' | 'fontSize' | 'letterSpacing' | 'lineHeight' | 'compressPunctuation'
  >,
): StickerFormatMeasureOptions {
  const measurements = new Map<string, GlyphMeasurement>()
  return {
    fontSize: controls.fontSize,
    letterSpacing: controls.letterSpacing,
    lineHeight: controls.lineHeight,
    compressPunctuation: controls.compressPunctuation,
    measureGlyph: (grapheme, fontSize) => {
      let measurement = measurements.get(grapheme)
      if (!measurement) {
        measurement = measureStickerUiGlyph(grapheme, fontSize, controls.flavor)
        measurements.set(grapheme, measurement)
      }
      return measurement
    },
  }
}

export function StickerControlsPanel({
  controls,
  updateControl,
  updateFlavor,
  updateEnvelope,
  updatePadding,
  randomizeColors,
  updateColorAt,
  addColor,
  removeColor,
  applyPresetText,
}: StickerControlsPanelProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const latestControlsRef = useRef(controls)
  latestControlsRef.current = controls
  const formatRequestIdRef = useRef(0)
  const [fontReadyTick, setFontReadyTick] = useState(0)
  const [formatUndo, setFormatUndo] = useState<StickerFormatSnapshot | null>(null)
  const isFormatActive = isStickerFormatActive(formatUndo, controls.text)

  const showFormatButton = useMemo(() => {
    if (fontReadyTick < 0) return false
    return shouldShowStickerFormatButton(
      controls.text,
      isFormatActive,
      createStickerUiMeasureOptions({
        flavor: controls.flavor,
        fontSize: controls.fontSize,
        letterSpacing: controls.letterSpacing,
        lineHeight: controls.lineHeight,
        compressPunctuation: controls.compressPunctuation,
      }),
    )
  }, [
    controls.text,
    controls.flavor,
    controls.fontSize,
    controls.letterSpacing,
    controls.lineHeight,
    controls.compressPunctuation,
    isFormatActive,
    fontReadyTick,
  ])

  useEffect(() => () => {
    formatRequestIdRef.current += 1
  }, [])

  useEffect(() => {
    if (formatUndo !== null && !isFormatActive) {
      setFormatUndo(null)
    }
  }, [formatUndo, isFormatActive])

  useEffect(() => {
    let active = true
    void ensureStickerUiFontLoaded(controls.flavor, controls.text)
      .then(() => {
        if (active) setFontReadyTick((tick) => tick + 1)
      })
      .catch(() => undefined)
    return () => { active = false }
  }, [controls.flavor, controls.text])

  useLayoutEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    textarea.style.height = 'auto'
    const borderY = textarea.offsetHeight - textarea.clientHeight
    textarea.style.height = `${textarea.scrollHeight + borderY}px`
  }, [controls.text, controls.flavor, showFormatButton, fontReadyTick])

  const handleToggleFormat = async () => {
    const deactivation = deactivateStickerFormat(formatUndo, controls.text)
    if (deactivation) {
      formatRequestIdRef.current += 1
      setFormatUndo(deactivation.snapshot)
      if (deactivation.text !== controls.text) updateControl('text', deactivation.text)
      if (deactivation.peak !== controls.peak) updateControl('peak', deactivation.peak)
      return
    }

    const sourceText = controls.text
    const sourceFlavor = controls.flavor
    if (!sourceText.trim()) return

    formatRequestIdRef.current += 1
    const requestId = formatRequestIdRef.current
    await ensureStickerUiFontLoaded(sourceFlavor, sourceText).catch(() => undefined)
    if (formatRequestIdRef.current !== requestId) return

    const current = latestControlsRef.current
    if (current.text !== sourceText || current.flavor !== sourceFlavor) return

    const lines = formatStickerLines(current.text, createStickerUiMeasureOptions(current))

    const next = applyStickerFormatLines(current, lines)
    setFormatUndo(next.snapshot)
    if (next.text !== current.text) updateControl('text', next.text)
    if (next.peak !== current.peak) updateControl('peak', next.peak)
  }

  return (
    <section className="panel panel-controls">
      <StickerPresetToolbar
        controls={controls}
        updateEnvelope={updateEnvelope}
        randomizeColors={randomizeColors}
        updateColorAt={updateColorAt}
        addColor={addColor}
        removeColor={removeColor}
        applyPresetText={(value) => {
          formatRequestIdRef.current += 1
          if (formatUndo) setFormatUndo(null)
          applyPresetText(value)
        }}
      />

      <div className={cn('sticker-text-field', showFormatButton && 'has-format-action')}>
        <Textarea
          ref={textareaRef}
          className="text-input sticker-text-input"
          style={{ fontFamily: stickerUiFontFamily(controls.flavor) }}
          value={controls.text}
          placeholder="输入文本，回车换行"
          rows={1}
          onChange={(e) => {
            formatRequestIdRef.current += 1
            if (formatUndo) setFormatUndo(null)
            updateControl('text', e.target.value)
          }}
        />
        {showFormatButton && (
          <div className="sticker-text-actions">
            <Button
              className="sticker-text-action"
              variant="secondary"
              size="sm"
              type="button"
              active={isFormatActive}
              aria-pressed={isFormatActive}
              disabled={!controls.text.trim()}
              title={
                isFormatActive
                  ? '取消一键排版：恢复排版前的文本与对齐设置'
                  : '一键排版：按中文分词与字宽自动折行，并关闭多行上下浮动'
              }
              onClick={() => void handleToggleFormat()}
            >
              <Icon icon="tabler:text-wrap" width={14} height={14} aria-hidden="true" />
              一键排版
            </Button>
          </div>
        )}
      </div>

      <StickerStyleField
        flavor={controls.flavor}
        updateFlavor={updateFlavor}
      />

      <StickerIconField
        icon={controls.icon}
        updateControl={updateControl}
      />

      <StickerAdvancedControls
        controls={controls}
        updateControl={updateControl}
        updateEnvelope={updateEnvelope}
        updatePadding={updatePadding}
      />
    </section>
  )
}
