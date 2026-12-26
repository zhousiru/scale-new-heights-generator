import { splitGraphemes } from '../../shared/render/input'
import { classifyGrapheme, type GraphemeKind } from './characters'
import { resolvePunctuationMetrics } from './punctuation'
import type { GlyphMeasurement } from './types'

/** 单行触发智能换行的最大宽度相对字号的倍率（6 个汉字以内保持单行） */
const SINGLE_LINE_MAX_WIDTH_RATIO = 6.5
/** 目标近似正方形表情包的理想宽高比（略偏横构图视觉更自然） */
const TARGET_ASPECT_RATIO = 1.25
/** 尽量避免折出过窄碎行的最小行宽相对字号倍率 */
const MIN_PREFERRED_LINE_WIDTH_RATIO = 2.5
/** 行尾恰好落在句读标点后的轻微奖励，帮助在自然停顿处断行 */
const CLAUSE_BREAK_DP_BONUS = 0.08
const CLAUSE_BREAK_LAYOUT_BONUS = 0.04

/** 避头标点：不单独落在新行行首，优先贴合前一个单元 */
const CLOSING_PUNCTUATION = /^[，。、！？：；）】》」』”’…—·.,!?;:\])}%‰℃℉~～]+$/u
/** 避尾标点：不单独留在行尾，优先贴合后一个单元 */
const OPENING_PUNCTUATION = /^[（【《「『“‘[({¥$￥]+$/u
/** 双向直引号：贴前字时作闭引号，贴后字时作开引号 */
const AMBIGUOUS_QUOTE = /^["']+$/u
/** 句读停顿标点：断行落在此类标点之后更符合中文阅读习惯 */
const CLAUSE_END_PUNCTUATION = /[，。、！？：；,!?;:]$/u
/** 英文标点/闭括号/引号结尾：合并手动换行的拉丁行时需补空格 */
const ASCII_JOIN_AFTER = /[.,!?;:\])}"']$/u
/** 英文开括号/引号开头：前接拉丁词或英文标点时需补空格 */
const ASCII_JOIN_BEFORE = /^[[({"']/u

export interface WrapStickerTextOptions {
  fontSize: number
  letterSpacing: number
  lineHeight: number
  measureGlyph: (grapheme: string, fontSize: number) => GlyphMeasurement
  /** 是否启用全角中式标点光学挤压（默认 true），与 layout.ts 保持一致 */
  compressPunctuation?: boolean
  /**
   * 显式强制重新排版（供「一键排版」按钮调用）：
   * 会先合并手动换行，再按分词与实际字宽重新折行。
   * 默认 false：文本一旦包含显式换行分隔多行，即 100% 尊重用户手动换行。
   */
  forceRewrap?: boolean
}

interface RawRun {
  text: string
  graphemes: string[]
  advances: number[]
  width: number
  kind: GraphemeKind
}

interface WrapItem {
  text: string
  graphemes: string[]
  advances: number[]
  width: number
  leadingSpaceText: string
  /** 与前一个 item 处在同一行时的水平间隔（含 letterSpacing 或空格宽度） */
  gapBefore: number
  /** 该单元结尾是否落在句读标点上 */
  endsWithPause: boolean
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
  pauseBreaks: number
}

let zhWordSegmenter: Intl.Segmenter | null | undefined

function getZhWordSegmenter(): Intl.Segmenter | null {
  if (zhWordSegmenter === undefined) {
    zhWordSegmenter =
      typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
        ? new Intl.Segmenter('zh-CN', { granularity: 'word' })
        : null
  }
  return zhWordSegmenter
}

/**
 * 将贴纸文本按中文分词与实际字形宽度智能折行成近似正方形的均衡多行：
 * - 短文本保持单行；
 * - 默认模式下，文本包含显式换行（`\n`）分隔多行时 100% 尊重用户手动换行，不再静默重排；
 * - 传入 `forceRewrap: true`（或调用 `formatStickerLines`）时，将多行合并后按词重新排版；
 * - 中文按 `Intl.Segmenter('zh-CN', { granularity: 'word' })` 保持词语完整，并遵循标点避头尾规则；
 * - 单个超长不可分单元（如长 URL / 无空格英文串）自动退化为按字素拆分，避免单行溢出。
 */
export function wrapStickerText(text: string, options: WrapStickerTextOptions): string[] {
  const paragraphs = text.split(/\r\n|\r|\n/)
  const fontSize = Math.max(1, options.fontSize)
  const lineSpacing = Math.max(1, fontSize * options.lineHeight)
  const singleLineThreshold = fontSize * SINGLE_LINE_MAX_WIDTH_RATIO
  const compressPunctuation = options.compressPunctuation ?? true

  if (options.forceRewrap) {
    const flattened = flattenStickerParagraphs(paragraphs)
    if (flattened.length === 0) {
      return paragraphs
    }
    const prepared = prepareParagraph(
      flattened,
      fontSize,
      options.letterSpacing,
      lineSpacing,
      options.measureGlyph,
      singleLineThreshold,
      compressPunctuation,
    )
    if (prepared.items.length === 0 || prepared.rawWidth <= singleLineThreshold) {
      return [flattened]
    }
    return wrapSingleParagraph(prepared, fontSize, lineSpacing)
  }

  const nonEmptyIndices: number[] = []
  for (let i = 0; i < paragraphs.length; i += 1) {
    if (paragraphs[i].trim().length > 0) {
      nonEmptyIndices.push(i)
    }
  }

  if (nonEmptyIndices.length === 0) {
    return paragraphs
  }

  // 用户已通过显式换行分隔多行时，100% 尊重手动换行，不做静默自动重排。
  if (nonEmptyIndices.length > 1) {
    return paragraphs
  }

  const targetIndex = nonEmptyIndices[0]
  const prepared = prepareParagraph(
    paragraphs[targetIndex],
    fontSize,
    options.letterSpacing,
    lineSpacing,
    options.measureGlyph,
    singleLineThreshold,
    compressPunctuation,
  )

  if (prepared.items.length === 0 || prepared.rawWidth <= singleLineThreshold) {
    return paragraphs
  }

  const wrapped = wrapSingleParagraph(prepared, fontSize, lineSpacing)
  return [
    ...paragraphs.slice(0, targetIndex),
    ...wrapped,
    ...paragraphs.slice(targetIndex + 1),
  ]
}

/**
 * 一键排版辅助：合并已有换行后按词与光学字宽重新折行，返回行数组。
 */
export function formatStickerLines(
  text: string,
  options: Omit<WrapStickerTextOptions, 'forceRewrap'>,
): string[] {
  return wrapStickerText(text, { ...options, forceRewrap: true })
}

/**
 * 一键排版辅助：返回以 `\n` 拼接好的最终文本，便于直接写回输入框供用户微调。
 */
export function formatStickerText(
  text: string,
  options: Omit<WrapStickerTextOptions, 'forceRewrap'>,
): string {
  return formatStickerLines(text, options).join('\n')
}

function flattenStickerParagraphs(paragraphs: string[]): string {
  const nonEmpty = paragraphs.map((line) => line.trim()).filter((line) => line.length > 0)
  if (nonEmpty.length <= 1) return nonEmpty[0] ?? ''

  let result = nonEmpty[0]
  for (let i = 1; i < nonEmpty.length; i += 1) {
    const next = nonEmpty[i]
    const prevGraphemes = splitGraphemes(result)
    const nextGraphemes = splitGraphemes(next)
    const prevLast = prevGraphemes[prevGraphemes.length - 1] ?? ''
    const nextFirst = nextGraphemes[0] ?? ''
    const prevKind = classifyGrapheme(prevLast)
    const nextKind = classifyGrapheme(nextFirst)
    const prevIsAsciiBoundary = prevKind === 'word' || ASCII_JOIN_AFTER.test(prevLast)
    const nextIsAsciiBoundary = nextKind === 'word' || ASCII_JOIN_BEFORE.test(nextFirst)
    const needsSpace = prevIsAsciiBoundary && nextIsAsciiBoundary
    result += (needsSpace ? ' ' : '') + next
  }
  return result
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
      partition.pauseBreaks,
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

function prepareParagraph(
  rawText: string,
  fontSize: number,
  letterSpacing: number,
  lineSpacing: number,
  measureGlyph: (grapheme: string, fontSize: number) => GlyphMeasurement,
  singleLineThreshold: number,
  compressPunctuation: boolean,
): PreparedParagraph {
  const graphemes = splitGraphemes(rawText)
  if (graphemes.length === 0) {
    return { rawText, rawWidth: 0, items: [], prefix: [0] }
  }

  const advances = graphemes.map((grapheme, index) => {
    const measurement = measureGlyph(grapheme, fontSize)
    if (!compressPunctuation) {
      return Math.max(0, measurement.advanceWidth)
    }
    return resolvePunctuationMetrics(
      grapheme,
      measurement,
      fontSize,
      graphemes[index - 1],
      graphemes[index + 1],
    ).advanceWidth
  })
  const rawWidth = measureGraphemeSpanWidth(graphemes, advances, letterSpacing)
  const rawRuns = buildRawRuns(rawText, graphemes, advances, letterSpacing)
  const runs = mergePunctuationRuns(rawRuns, letterSpacing)
  let items = buildWrapItems(runs, letterSpacing)

  if (rawWidth > singleLineThreshold) {
    const targetLineWidth = Math.max(
      fontSize * 3,
      Math.sqrt(rawWidth * lineSpacing * TARGET_ASPECT_RATIO),
    )
    // 多词段落中，仅对明显超长（如长 URL）的不可分单元退化为按字素拆行，
    // 避免正常英文长词或带引号词（如 "ByteDancers"）被误切。
    const maxAtomicWidth = Math.max(fontSize * 9, targetLineWidth * 1.8)
    items = splitOversizedItems(items, rawWidth, singleLineThreshold, maxAtomicWidth, letterSpacing)
  }

  return {
    rawText,
    rawWidth,
    items,
    prefix: buildPrefixWidths(items),
  }
}

function splitOversizedItems(
  items: WrapItem[],
  rawWidth: number,
  singleLineThreshold: number,
  maxAtomicWidth: number,
  letterSpacing: number,
): WrapItem[] {
  const singleOversized = items.length === 1 && rawWidth > singleLineThreshold
  const needsSplit = singleOversized || items.some((item) => item.width > maxAtomicWidth)
  if (!needsSplit) return items

  const expanded: WrapItem[] = []
  for (const item of items) {
    if ((!singleOversized && item.width <= maxAtomicWidth) || item.graphemes.length <= 1) {
      expanded.push(item)
      continue
    }

    const graphemeRuns: RawRun[] = []
    for (let i = 0; i < item.graphemes.length; i += 1) {
      const grapheme = item.graphemes[i]
      const kind = classifyGrapheme(grapheme)
      if (kind === 'space') continue
      const advance = Math.max(0, item.advances[i])
      graphemeRuns.push({
        text: grapheme,
        graphemes: [grapheme],
        advances: [advance],
        width: advance,
        kind,
      })
    }

    const mergedRuns = mergePunctuationRuns(graphemeRuns, letterSpacing)
    for (let i = 0; i < mergedRuns.length; i += 1) {
      const run = mergedRuns[i]
      expanded.push({
        text: run.text,
        graphemes: run.graphemes,
        advances: run.advances,
        width: Math.max(0, run.width),
        leadingSpaceText: i === 0 ? item.leadingSpaceText : '',
        gapBefore: i === 0 ? item.gapBefore : letterSpacing,
        endsWithPause: CLAUSE_END_PUNCTUATION.test(run.text),
      })
    }
  }

  return expanded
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
  rawText: string,
  graphemes: string[],
  advances: number[],
  letterSpacing: number,
): RawRun[] {
  const segmenter = getZhWordSegmenter()
  if (!segmenter) {
    return buildGraphemeRawRuns(graphemes, advances, letterSpacing)
  }

  const runs: RawRun[] = []
  let graphemeIndex = 0
  let codeUnitOffset = 0

  for (const part of segmenter.segment(rawText)) {
    const segEnd = part.index + part.segment.length
    const startG = graphemeIndex
    while (graphemeIndex < graphemes.length && codeUnitOffset < segEnd) {
      codeUnitOffset += graphemes[graphemeIndex].length
      graphemeIndex += 1
    }
    if (graphemeIndex === startG) continue

    const segGraphemes = graphemes.slice(startG, graphemeIndex)
    const segAdvances = advances.slice(startG, graphemeIndex)
    const segText = segGraphemes.join('')
    const segKind = classifyRunGraphemes(segGraphemes)
    const segWidth = measureGraphemeSpanWidth(segGraphemes, segAdvances, letterSpacing)
    pushOrMergeRun(runs, {
      text: segText,
      graphemes: segGraphemes,
      advances: segAdvances,
      width: segWidth,
      kind: segKind,
    }, letterSpacing)
  }

  // 防御：若因码位对齐残留尾部字素，逐字补齐避免丢字。
  while (graphemeIndex < graphemes.length) {
    const grapheme = graphemes[graphemeIndex]
    const advance = advances[graphemeIndex]
    pushOrMergeRun(runs, {
      text: grapheme,
      graphemes: [grapheme],
      advances: [advance],
      width: advance,
      kind: classifyGrapheme(grapheme),
    }, letterSpacing)
    graphemeIndex += 1
  }

  return runs
}

function buildGraphemeRawRuns(
  graphemes: string[],
  advances: number[],
  letterSpacing: number,
): RawRun[] {
  const runs: RawRun[] = []

  for (let i = 0; i < graphemes.length; i += 1) {
    const grapheme = graphemes[i]
    const advance = advances[i]
    pushOrMergeRun(runs, {
      text: grapheme,
      graphemes: [grapheme],
      advances: [advance],
      width: advance,
      kind: classifyGrapheme(grapheme),
    }, letterSpacing)
  }

  return runs
}

function classifyRunGraphemes(graphemes: string[]): GraphemeKind {
  let hasCjk = false
  let allSpace = true
  let allWord = true

  for (const grapheme of graphemes) {
    const kind = classifyGrapheme(grapheme)
    if (kind !== 'space') allSpace = false
    if (kind !== 'word') allWord = false
    if (kind === 'cjk') hasCjk = true
  }

  if (allSpace) return 'space'
  if (allWord) return 'word'
  if (hasCjk) return 'cjk'
  return 'other'
}

function pushOrMergeRun(runs: RawRun[], next: RawRun, letterSpacing: number): void {
  const prev = runs[runs.length - 1]
  if (next.kind === 'space' && prev && prev.kind === 'space') {
    prev.text += next.text
    prev.graphemes.push(...next.graphemes)
    prev.advances.push(...next.advances)
    prev.width += next.width
    return
  }

  // 合并相邻的拉丁/数字/词内符号片段（如 foo_bar-v2.0/api、18:00、7.4%）。
  if (next.kind === 'word' && prev && prev.kind === 'word') {
    prev.text += next.text
    prev.graphemes.push(...next.graphemes)
    prev.advances.push(...next.advances)
    prev.width += letterSpacing + next.width
    return
  }

  runs.push(next)
}

function mergePunctuationRuns(runs: RawRun[], letterSpacing: number): RawRun[] {
  // Pass 1: 避头标点（及紧贴前字的直引号）并入前一个非空单元。
  const closingMerged: RawRun[] = []
  for (const run of runs) {
    const prev = closingMerged[closingMerged.length - 1]
    if (
      run.kind !== 'space' &&
      prev &&
      prev.kind !== 'space' &&
      (CLOSING_PUNCTUATION.test(run.text) || AMBIGUOUS_QUOTE.test(run.text))
    ) {
      prev.text += run.text
      prev.graphemes.push(...run.graphemes)
      prev.advances.push(...run.advances)
      prev.width += letterSpacing + run.width
      continue
    }
    closingMerged.push({
      ...run,
      graphemes: [...run.graphemes],
      advances: [...run.advances],
    })
  }

  // Pass 2: 避尾标点（及紧贴后字的直引号）并入后一个非空单元。
  const merged: RawRun[] = []
  for (let i = 0; i < closingMerged.length; i += 1) {
    const current = closingMerged[i]
    const next = closingMerged[i + 1]
    if (
      current.kind !== 'space' &&
      next &&
      next.kind !== 'space' &&
      (OPENING_PUNCTUATION.test(current.text) || AMBIGUOUS_QUOTE.test(current.text))
    ) {
      closingMerged[i + 1] = {
        text: current.text + next.text,
        graphemes: [...current.graphemes, ...next.graphemes],
        advances: [...current.advances, ...next.advances],
        width: current.width + letterSpacing + next.width,
        kind: next.kind,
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
      graphemes: run.graphemes,
      advances: run.advances,
      width: Math.max(0, run.width),
      leadingSpaceText: isFirst ? '' : pendingSpaceText,
      gapBefore,
      endsWithPause: CLAUSE_END_PUNCTUATION.test(run.text),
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
      pauseBreaks: 0,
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
        const pauseBonus = paragraph.items[end - 1].endsWithPause ? CLAUSE_BREAK_DP_BONUS : 0
        const cost = baseCost + lineCost(w, idealWidth, false) - pauseBonus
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
  let pauseBreaks = 0
  let end = n
  for (let line = lineCount; line >= 1; line -= 1) {
    const start = prev[line * stride + end]
    lines[line - 1] = joinItems(paragraph.items, start, end)
    widths[line - 1] = rangeWidth(paragraph, start, end)
    if (line < lineCount && paragraph.items[end - 1].endsWithPause) {
      pauseBreaks += 1
    }
    end = start
  }

  return { lines, widths, pauseBreaks }
}

function greedyPartition(paragraph: PreparedParagraph, lineCount: number): PartitionResult {
  const n = paragraph.items.length
  const totalWidth = rangeWidth(paragraph, 0, n)
  const targetWidth = Math.max(1, totalWidth / lineCount)
  const lines: string[] = []
  const widths: number[] = []
  let pauseBreaks = 0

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
    if (paragraph.items[end - 1].endsWithPause) pauseBreaks += 1
    start = end
  }

  return { lines, widths, pauseBreaks }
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
  pauseBreaks: number,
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

  const groupMax = lineWidths.reduce((max, w) => Math.max(max, w), 1)
  const groupMin = lineWidths.reduce((min, w) => Math.min(min, w), groupMax)
  const fills = lineWidths.map((w) => w / groupMax)
  const avgFill = fills.reduce((sum, f) => sum + f, 0) / fills.length
  const ragged = fills.reduce((sum, f) => sum + (f - avgFill) ** 2, 0) / fills.length
  const lastShort = Math.max(0, avgFill - fills[fills.length - 1])
  const narrow = Math.max(0, MIN_PREFERRED_LINE_WIDTH_RATIO - groupMin / fontSize)
  const pauseRatio = lines.length > 1 ? pauseBreaks / (lines.length - 1) : 0

  return (
    aspectPenalty +
    ragged * 4.5 +
    lastShort * 1.2 +
    narrow * 0.35 -
    pauseRatio * CLAUSE_BREAK_LAYOUT_BONUS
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
