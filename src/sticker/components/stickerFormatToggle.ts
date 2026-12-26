import { formatStickerLines, type WrapStickerTextOptions } from '../render/wrap'

export type StickerFormatMeasureOptions = Omit<WrapStickerTextOptions, 'forceRewrap'>

export interface StickerFormatSnapshot {
  text: string
  appliedText: string
  peak: boolean
}

export interface StickerFormatControlState {
  text: string
  peak: boolean
}

export interface StickerFormatTransition {
  text: string
  peak: boolean
  snapshot: StickerFormatSnapshot | null
  active: boolean
}

/** 统计文本中的非空行数（支持 `\n` / `\r\n` / `\r`）。 */
export function countNonEmptyLines(text: string): number {
  return text
    .split(/\r\n|\r|\n/)
    .filter((line) => line.trim().length > 0)
    .length
}

/**
 * 判断「一键排版」按钮当前是否处于激活态：
 * 仅当存在排版快照、当前文本与排版结果完全一致、且排版结果实际包含多行（> 1 个非空行）时激活。
 */
export function isStickerFormatActive(
  snapshot: StickerFormatSnapshot | null,
  currentText: string,
): boolean {
  return (
    snapshot !== null &&
    snapshot.appliedText === currentText &&
    countNonEmptyLines(currentText) > 1
  )
}

/**
 * 在激活态点击「一键排版」时，恢复排版前的文本与错位攀登设置，并退出激活态。
 */
export function deactivateStickerFormat(
  snapshot: StickerFormatSnapshot | null,
  currentText: string,
): StickerFormatTransition | null {
  if (!isStickerFormatActive(snapshot, currentText) || !snapshot) {
    return null
  }
  return {
    text: snapshot.text,
    peak: snapshot.peak,
    snapshot: null,
    active: false,
  }
}

/**
 * 在未激活态执行「一键排版」后的状态迁移：
 * - 结果为多行（> 1 个非空行）：关闭多行上下浮动（`peak: false`），保存快照进入激活态；
 * - 结果仍为单行（<= 1 个非空行）：不进入激活态（`snapshot: null`），保留原 `peak`，若文本变化仍写回。
 */
export function applyStickerFormatLines(
  current: StickerFormatControlState,
  lines: string[],
): StickerFormatTransition {
  const formattedText = lines.join('\n')
  const isMultiLine = countNonEmptyLines(formattedText) > 1
  const nextPeak = isMultiLine ? false : current.peak
  const nextSnapshot: StickerFormatSnapshot | null = isMultiLine
    ? {
        text: current.text,
        appliedText: formattedText,
        peak: current.peak,
      }
    : null

  return {
    text: formattedText,
    peak: nextPeak,
    snapshot: nextSnapshot,
    active: isStickerFormatActive(nextSnapshot, formattedText),
  }
}

/**
 * 判断是否应展示悬浮的「一键排版」按钮：
 * - 当前处于一键排版激活态时展示；
 * - 文本包含多行非空内容时展示（便于重新均衡排版或整理换行）；
 * - 单行非空文本且长度足以触发自动折行（排版结果 > 1 个非空行）时展示；
 * - 空白文本或单行非长句（排版后仍 <= 1 行）时隐藏。
 */
export function shouldShowStickerFormatButton(
  text: string,
  isFormatActive: boolean,
  measureOptions: StickerFormatMeasureOptions,
): boolean {
  if (isFormatActive) return true

  const nonEmptyLines = countNonEmptyLines(text)
  if (nonEmptyLines === 0) return false
  if (nonEmptyLines > 1) return true

  const formattedLines = formatStickerLines(text, measureOptions)
  return countNonEmptyLines(formattedLines.join('\n')) > 1
}
