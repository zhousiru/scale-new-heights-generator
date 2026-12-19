import { splitGraphemes } from '../../shared/render/input'
import { classifyGrapheme, type GraphemeKind } from './characters'
import type { GlyphMeasurement } from './types'

/** 单行触发智能换行的最大宽度相对字号的倍率（6 个汉字以内保持单行） */
const SINGLE_LINE_MAX_WIDTH_RATIO = 6.5
/** 已含手动换行时触发再次折行的最大宽高比 */
const MULTI_LINE_MAX_ASPECT_RATIO = 2.8
/** 目标近似正方形表情包的理想宽高比（略偏横构图视觉更自然） */
const TARGET_ASPECT_RATIO = 1.25
/** 尽量避免折出过窄碎行的最小行宽相对字号倍率 */
const MIN_PREFERRED_LINE_WIDTH_RATIO = 2.5

/** 避头标点：不单独落在新行行首，优先贴合前一个单元 */
const CLOSING_PUNCTUATION = /^[，。、！？：；）】》」』”’…—·.,!?;:\])}%‰℃℉~～]+$/u
/** 避尾标点：不单独留在行尾，优先贴合后一个单元 */
const OPENING_PUNCTUATION = /^[（【《「『“‘[({¥$￥]+$/u

export interface WrapStickerTextOptions {
  fontSize: number
  letterSpacing: number
  lineHeight: number
  measureGlyph: (grapheme: string, fontSize: number) => GlyphMeasurement
}

interface RawRun {
  text: string
  width: number
  kind: GraphemeKind
  graphemeCount: number
}

interface WrapItem {
  text: string
  width: number
  leadingSpaceText: string
  /** 与前一个 item 处在同一行时的水平间隔（含 letterSpacing 或空格宽度） */
  gapBefore: number
}

interface PreparedParagraph {
  rawText: string
  rawWidth: number
  items: WrapItem[]
  prefix: number[]
}

interface PartitionResult {
  lines: string[]
  widths: number[]
}

/**
 * 将贴纸文本按实际字形宽度智能折行成近似正方形的均衡多行：
 * - 短文本保持单行；
 * - 显式换行符（`\n`）始终被尊重，不会跨段合并；
 * - 过长的单行或过宽的多行段落会自动折行并避免孤立短尾行和标点悬空。
 */
export function wrapStickerText(text: string, options: WrapStickerTextOptions): string[] {
  const paragraphs = text.split(/\r\n|\r|\n/)
  const fontSize = Math.max(1, options.fontSize)
  const lineSpacing = Math.max(1, fontSize * options.lineHeight)
  const singleLineThreshold = fontSize * SINGLE_LINE_MAX_WIDTH_RATIO

  const prepared = paragraphs.map((paragraph) =>
    prepareParagraph(paragraph, fontSize, options.letterSpacing, options.measureGlyph, singleLineThreshold),
  )

  const firstNonEmpty = prepared.findIndex((p) => p.items.length > 0)
  if (firstNonEmpty === -1) {
    return paragraphs
  }
  const lastNonEmpty = prepared.findLastIndex((p) => p.items.length > 0)
  const nonEmptyCount = prepared.filter((p) => p.items.length > 0).length

  const maxRawWidth = prepared.reduce(
    (max, p) => (p.items.length > 0 ? Math.max(max, p.rawWidth) : max),
    0,
  )
  if (maxRawWidth <= singleLineThreshold) {
    return paragraphs
  }

  if (nonEmptyCount === 1) {
    const wrapped = wrapSingleParagraph(prepared[firstNonEmpty], fontSize, lineSpacing)
    return [
      ...paragraphs.slice(0, firstNonEmpty),
      ...wrapped,
      ...paragraphs.slice(firstNonEmpty + 1),
    ]
  }

  const rawVisualHeight = (lastNonEmpty - firstNonEmpty) * lineSpacing + fontSize
  const rawAspect = maxRawWidth / Math.max(1, rawVisualHeight)
  if (rawAspect <= MULTI_LINE_MAX_ASPECT_RATIO) {
    return paragraphs
  }

  return wrapMultipleParagraphs(prepared, fontSize, lineSpacing)
}

function wrapSingleParagraph(
  paragraph: PreparedParagraph,
  fontSize: number,
  lineSpacing: number,
): string[] {
  const n = paragraph.items.length
  if (n <= 1) return [paragraph.rawText]

  const idealLineEstimate = Math.sqrt(
    paragraph.rawWidth / Math.max(1, lineSpacing * TARGET_ASPECT_RATIO),
  )
  const minLines = Math.max(2, Math.floor(idealLineEstimate) - 2)
  const maxLines = Math.min(n, Math.max(4, Math.ceil(idealLineEstimate) + 2))

  let bestLines = [paragraph.rawText]
  let bestScore = Number.POSITIVE_INFINITY

  for (let lineCount = minLines; lineCount <= maxLines; lineCount += 1) {
    const partition = partitionParagraph(paragraph, lineCount)
    const score = scoreWrappedLayout(
      partition.lines,
      partition.widths,
      [partition.widths],
      fontSize,
      lineSpacing,
    )
    if (score < bestScore) {
      bestScore = score
      bestLines = partition.lines
    }
  }

  return bestLines
}

function wrapMultipleParagraphs(
  paragraphs: PreparedParagraph[],
  fontSize: number,
  lineSpacing: number,
): string[] {
  const totalWidth = paragraphs.reduce(
    (sum, p) => (p.items.length > 0 ? sum + p.rawWidth : sum),
    0,
  )
  const baseTargetWidth = Math.max(
    fontSize * 3,
    Math.sqrt(totalWidth * lineSpacing * TARGET_ASPECT_RATIO),
  )
  const factors = [0.7, 0.85, 1, 1.15, 1.35, 1.6]

  let bestLines = paragraphs.map((p) => p.rawText)
  let bestScore = Number.POSITIVE_INFINITY

  for (const factor of factors) {
    const targetWidth = Math.max(fontSize * 3, baseTargetWidth * factor)
    const candidateLines: string[] = []
    const candidateWidths: number[] = []
    const wrappedGroups: number[][] = []

    for (const paragraph of paragraphs) {
      if (paragraph.items.length <= 1 || paragraph.rawWidth <= targetWidth * 1.12) {
        candidateLines.push(paragraph.rawText)
        candidateWidths.push(paragraph.items.length > 0 ? paragraph.rawWidth : 0)
        wrappedGroups.push(paragraph.items.length > 0 ? [paragraph.rawWidth] : [])
        continue
      }

      const desiredLines = Math.min(
        paragraph.items.length,
        Math.max(2, Math.round(paragraph.rawWidth / targetWidth)),
      )
      const partition = partitionParagraph(paragraph, desiredLines)
      candidateLines.push(...partition.lines)
      candidateWidths.push(...partition.widths)
      wrappedGroups.push(partition.widths)
    }

    const score = scoreWrappedLayout(
      candidateLines,
      candidateWidths,
      wrappedGroups,
      fontSize,
      lineSpacing,
    )
    if (score < bestScore) {
      bestScore = score
      bestLines = candidateLines
    }
  }

  return bestLines
}

function prepareParagraph(
  rawText: string,
  fontSize: number,
  letterSpacing: number,
  measureGlyph: (grapheme: string, fontSize: number) => GlyphMeasurement,
  singleLineThreshold: number,
): PreparedParagraph {
  const graphemes = splitGraphemes(rawText)
  if (graphemes.length === 0) {
    return { rawText, rawWidth: 0, items: [], prefix: [0] }
  }

  const advances = graphemes.map((grapheme) =>
    Math.max(0, measureGlyph(grapheme, fontSize).advanceWidth),
  )
  const rawWidth = measureGraphemeSpanWidth(graphemes, advances, letterSpacing)
  const runs = mergePunctuationRuns(buildRawRuns(graphemes, advances, letterSpacing), letterSpacing)
  let items = buildWrapItems(runs, letterSpacing)

  // 单个超长连续词（如无空格长英文串）在无法按词拆行时退化为按字素拆行。
  if (items.length === 1 && rawWidth > singleLineThreshold && graphemes.length > 1) {
    const nonSpaceGraphemes = graphemes.filter((g) => classifyGrapheme(g) !== 'space')
    if (nonSpaceGraphemes.length > 1) {
      items = nonSpaceGraphemes.map((grapheme, index) => ({
        text: grapheme,
        width: Math.max(0, measureGlyph(grapheme, fontSize).advanceWidth),
        leadingSpaceText: '',
        gapBefore: index === 0 ? 0 : letterSpacing,
      }))
    }
  }

  return {
    rawText,
    rawWidth,
    items,
    prefix: buildPrefixWidths(items),
  }
}

function measureGraphemeSpanWidth(
  graphemes: string[],
  advances: number[],
  letterSpacing: number,
): number {
  let width = 0
  for (let i = 0; i < graphemes.length; i += 1) {
    width += advances[i]
    if (i < graphemes.length - 1 && classifyGrapheme(graphemes[i]) !== 'space') {
      width += letterSpacing
    }
  }
  return Math.max(0, width)
}

function buildRawRuns(
  graphemes: string[],
  advances: number[],
  letterSpacing: number,
): RawRun[] {
  const runs: RawRun[] = []

  for (let i = 0; i < graphemes.length; i += 1) {
    const grapheme = graphemes[i]
    const kind = classifyGrapheme(grapheme)
    const advance = advances[i]
    const prev = runs[runs.length - 1]

    if (kind === 'space') {
      if (prev && prev.kind === 'space') {
        prev.text += grapheme
        prev.width += advance
        prev.graphemeCount += 1
      } else {
        runs.push({ text: grapheme, width: advance, kind, graphemeCount: 1 })
      }
      continue
    }

    if (kind === 'word' && prev && prev.kind === 'word') {
      prev.text += grapheme
      prev.width += letterSpacing + advance
      prev.graphemeCount += 1
      continue
    }

    runs.push({ text: grapheme, width: advance, kind, graphemeCount: 1 })
  }

  return runs
}

function mergePunctuationRuns(runs: RawRun[], letterSpacing: number): RawRun[] {
  // Pass 1: 避头标点并入前一个非空单元。
  const closingMerged: RawRun[] = []
  for (const run of runs) {
    const prev = closingMerged[closingMerged.length - 1]
    if (run.kind !== 'space' && prev && prev.kind !== 'space' && CLOSING_PUNCTUATION.test(run.text)) {
      prev.text += run.text
      prev.width += letterSpacing + run.width
      prev.graphemeCount += run.graphemeCount
      continue
    }
    closingMerged.push({ ...run })
  }

  // Pass 2: 避尾标点并入后一个非空单元。
  const merged: RawRun[] = []
  for (let i = 0; i < closingMerged.length; i += 1) {
    const current = closingMerged[i]
    const next = closingMerged[i + 1]
    if (current.kind !== 'space' && next && next.kind !== 'space' && OPENING_PUNCTUATION.test(current.text)) {
      closingMerged[i + 1] = {
        text: current.text + next.text,
        width: current.width + letterSpacing + next.width,
        kind: next.kind,
        graphemeCount: current.graphemeCount + next.graphemeCount,
      }
      continue
    }
    merged.push(current)
  }

  return merged
}

function buildWrapItems(runs: RawRun[], letterSpacing: number): WrapItem[] {
  const items: WrapItem[] = []
  let pendingSpaceText = ''
  let pendingSpaceWidth = 0

  for (const run of runs) {
    if (run.kind === 'space') {
      pendingSpaceText += run.text
      pendingSpaceWidth += run.width
      continue
    }

    const isFirst = items.length === 0
    const gapBefore = isFirst
      ? 0
      : pendingSpaceText.length > 0
        ? letterSpacing + pendingSpaceWidth
        : letterSpacing

    items.push({
      text: run.text,
      width: Math.max(0, run.width),
      leadingSpaceText: isFirst ? '' : pendingSpaceText,
      gapBefore,
    })

    pendingSpaceText = ''
    pendingSpaceWidth = 0
  }

  return items
}

function buildPrefixWidths(items: WrapItem[]): number[] {
  const prefix = [0]
  for (let i = 0; i < items.length; i += 1) {
    prefix.push(prefix[i] + (i === 0 ? 0 : items[i].gapBefore) + items[i].width)
  }
  return prefix
}

function rangeWidth(paragraph: PreparedParagraph, start: number, end: number): number {
  if (start >= end) return 0
  const base = paragraph.prefix[end] - paragraph.prefix[start]
  const width = start === 0 ? base : base - paragraph.items[start].gapBefore
  return Math.max(1, width)
}

function partitionParagraph(paragraph: PreparedParagraph, lineCount: number): PartitionResult {
  const n = paragraph.items.length
  if (lineCount <= 1 || n <= 1) {
    return {
      lines: [joinItems(paragraph.items, 0, n)],
      widths: [rangeWidth(paragraph, 0, n)],
    }
  }

  const totalWidth = rangeWidth(paragraph, 0, n)
  const idealWidth = Math.max(1, totalWidth / lineCount)
  const stride = n + 1
  const dp = new Float64Array((lineCount + 1) * stride)
  dp.fill(Number.POSITIVE_INFINITY)
  const prev = new Int32Array((lineCount + 1) * stride)
  prev.fill(-1)
  dp[0] = 0

  for (let line = 1; line <= lineCount; line += 1) {
    const minStart = line - 1
    const maxStart = n - (lineCount - line + 1)
    const isLast = line === lineCount
    const rowOffset = line * stride
    const prevRowOffset = (line - 1) * stride

    for (let start = minStart; start <= maxStart; start += 1) {
      const baseCost = dp[prevRowOffset + start]
      if (!Number.isFinite(baseCost)) continue

      if (isLast) {
        const w = rangeWidth(paragraph, start, n)
        const cost = baseCost + lineCost(w, idealWidth, true)
        if (cost < dp[rowOffset + n]) {
          dp[rowOffset + n] = cost
          prev[rowOffset + n] = start
        }
        continue
      }

      const maxEnd = n - (lineCount - line)
      for (let end = start + 1; end <= maxEnd; end += 1) {
        const w = rangeWidth(paragraph, start, end)
        const cost = baseCost + lineCost(w, idealWidth, false)
        if (cost < dp[rowOffset + end]) {
          dp[rowOffset + end] = cost
          prev[rowOffset + end] = start
        }
        if (n > 40 && w > idealWidth * 2.5 && end > start + 1) break
      }
    }
  }

  if (!Number.isFinite(dp[lineCount * stride + n])) {
    return greedyPartition(paragraph, lineCount)
  }

  const lines = Array.from<string>({ length: lineCount })
  const widths = Array.from<number>({ length: lineCount })
  let end = n
  for (let line = lineCount; line >= 1; line -= 1) {
    const start = prev[line * stride + end]
    lines[line - 1] = joinItems(paragraph.items, start, end)
    widths[line - 1] = rangeWidth(paragraph, start, end)
    end = start
  }

  return { lines, widths }
}

function greedyPartition(paragraph: PreparedParagraph, lineCount: number): PartitionResult {
  const n = paragraph.items.length
  const totalWidth = rangeWidth(paragraph, 0, n)
  const targetWidth = Math.max(1, totalWidth / lineCount)
  const lines: string[] = []
  const widths: number[] = []

  let start = 0
  for (let line = 0; line < lineCount; line += 1) {
    const remainingLines = lineCount - line
    if (remainingLines === 1) {
      lines.push(joinItems(paragraph.items, start, n))
      widths.push(rangeWidth(paragraph, start, n))
      break
    }

    const maxEnd = n - remainingLines + 1
    let end = start + 1
    while (end < maxEnd && rangeWidth(paragraph, start, end + 1) <= targetWidth * 1.1) {
      end += 1
    }
    lines.push(joinItems(paragraph.items, start, end))
    widths.push(rangeWidth(paragraph, start, end))
    start = end
  }

  return { lines, widths }
}

function lineCost(width: number, idealWidth: number, isLast: boolean): number {
  const diff = (width - idealWidth) / idealWidth
  let cost = diff * diff
  if (isLast && width < idealWidth * 0.7) {
    const shortage = (idealWidth * 0.7 - width) / idealWidth
    cost += shortage * shortage * 1.5
  }
  return cost
}

function scoreWrappedLayout(
  lines: string[],
  lineWidths: number[],
  wrappedGroups: number[][],
  fontSize: number,
  lineSpacing: number,
): number {
  const firstNonEmpty = lines.findIndex((line) => line.trim().length > 0)
  const lastNonEmpty = lines.findLastIndex((line) => line.trim().length > 0)
  const visualLineSpan = firstNonEmpty === -1 ? 1 : lastNonEmpty - firstNonEmpty + 1
  const maxW = lineWidths.reduce(
    (max, w, i) => (lines[i].trim().length > 0 ? Math.max(max, w) : max),
    1,
  )
  const totalH = Math.max(1, (visualLineSpan - 1) * lineSpacing + fontSize)
  const aspect = maxW / totalH
  const logRatio = Math.log(aspect / TARGET_ASPECT_RATIO)
  const aspectPenalty = logRatio * logRatio * (aspect < 0.85 ? 1.8 : 1)

  let raggedSum = 0
  let lastShortSum = 0
  let narrowSum = 0
  let activeGroups = 0

  for (const group of wrappedGroups) {
    if (group.length <= 1) continue
    activeGroups += 1
    const groupMax = group.reduce((max, w) => Math.max(max, w), 1)
    const groupMin = group.reduce((min, w) => Math.min(min, w), groupMax)
    const fills = group.map((w) => w / groupMax)
    const avgFill = fills.reduce((sum, f) => sum + f, 0) / fills.length
    const ragged = fills.reduce((sum, f) => sum + (f - avgFill) ** 2, 0) / fills.length
    const lastShort = Math.max(0, avgFill - fills[fills.length - 1])
    const narrow = Math.max(0, MIN_PREFERRED_LINE_WIDTH_RATIO - groupMin / fontSize)

    raggedSum += ragged
    lastShortSum += lastShort
    narrowSum += narrow
  }

  const groupCount = Math.max(1, activeGroups)
  return (
    aspectPenalty +
    (raggedSum / groupCount) * 4.5 +
    (lastShortSum / groupCount) * 1.2 +
    (narrowSum / groupCount) * 0.35
  )
}

function joinItems(items: WrapItem[], start: number, end: number): string {
  if (start >= end) return ''
  let text = items[start].text
  for (let i = start + 1; i < end; i += 1) {
    text += items[i].leadingSpaceText + items[i].text
  }
  return text
}
