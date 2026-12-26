import type { GlyphMeasurement } from './types'

export type PunctuationRole = 'closing' | 'opening' | 'none'

export interface OpticalPunctuationMetrics {
  /** 相对当前笔位 cursorX 的水平绘制偏移（负值向左回拉，消除左侧多余留白） */
  offsetX: number
  /** 光学挤压后的有效水平步进宽度（不含外部 letterSpacing） */
  advanceWidth: number
}

/** 闭标点 / 句末标点：常规全角字体右侧有大块空白，部分系统字体（如苹方）左右居中留白 */
const CLOSING_CJK_PUNCTUATION = /^[，。、！？：；）】》」』”’]$/u
/** 开标点：常规全角字体左侧有大块空白，部分系统字体左右居中留白 */
const OPENING_CJK_PUNCTUATION = /^[（【《「『“‘]$/u

/** 闭标点前允许保留的最大左侧留白（相对字号） */
const CLOSING_MAX_LEAD_RATIO = 0.1
/** 连续闭标点（如 ）， / ！”）时第二个闭标点前允许保留的最大左侧留白 */
const CLOSING_AFTER_CLOSING_MAX_LEAD_RATIO = 0.06
/** 闭标点后常规允许保留的最大右侧留白 */
const CLOSING_MAX_TRAIL_RATIO = 0.16
/** 闭标点紧接另一中式标点（如 ）， / ！” / 。“）时的最大右侧留白 */
const CLOSING_BEFORE_PUNCT_MAX_TRAIL_RATIO = 0.08

/** 开标点前常规允许保留的最大左侧留白 */
const OPENING_MAX_LEAD_RATIO = 0.14
/** 开标点紧随另一中式标点（如 。“ / （“）时的最大左侧留白 */
const OPENING_AFTER_PUNCT_MAX_LEAD_RATIO = 0.08
/** 开标点后允许保留的最大右侧留白 */
const OPENING_MAX_TRAIL_RATIO = 0.1

export function classifyCjkPunctuation(grapheme?: string): PunctuationRole {
  if (!grapheme) return 'none'
  if (CLOSING_CJK_PUNCTUATION.test(grapheme)) return 'closing'
  if (OPENING_CJK_PUNCTUATION.test(grapheme)) return 'opening'
  return 'none'
}

/**
 * 基于实际墨迹边界（left / right）对中式全角标点做光学挤压：
 * - 只裁切超出目标留白的多余空侧距，绝不侵入墨迹宽度，避免与相邻笔画碰撞；
 * - 已经紧凑的字形（如苹方中的 “”《》 或测试用满宽 mock）不额外挤压；
 * - 居中/对称标点（· — …）保持自然步进，避免破折号和省略号粘连。
 *
 * `layout.ts` 与 `wrap.ts` 共用此函数，确保折行估算宽度与实际绘制完全一致。
 */
export function resolvePunctuationMetrics(
  grapheme: string,
  measurement: GlyphMeasurement,
  fontSize: number,
  prevGrapheme?: string,
  nextGrapheme?: string,
): OpticalPunctuationMetrics {
  const baseAdvance = Math.max(0, measurement.advanceWidth)
  const role = classifyCjkPunctuation(grapheme)
  if (role === 'none' || fontSize <= 0 || baseAdvance <= 0) {
    return { offsetX: 0, advanceWidth: baseAdvance }
  }

  // Canvas2D TextMetrics 中 actualBoundingBoxLeft 为锚点向左延伸距离，
  // 因此字形墨迹左缘相对笔位 x=0 的位置为 -left，右缘为 right。
  const inkLeft = -measurement.left
  const inkRight = measurement.right
  const inkWidth = inkRight - inkLeft
  if (inkWidth <= 0) {
    return { offsetX: 0, advanceWidth: baseAdvance }
  }

  const leadGap = Math.max(0, inkLeft)
  const trailGap = Math.max(0, baseAdvance - inkRight)
  const prevRole = classifyCjkPunctuation(prevGrapheme)
  const nextRole = classifyCjkPunctuation(nextGrapheme)

  if (role === 'closing') {
    const maxLead = fontSize * (
      prevRole === 'closing'
        ? CLOSING_AFTER_CLOSING_MAX_LEAD_RATIO
        : CLOSING_MAX_LEAD_RATIO
    )
    const maxTrail = fontSize * (
      nextRole !== 'none'
        ? CLOSING_BEFORE_PUNCT_MAX_TRAIL_RATIO
        : CLOSING_MAX_TRAIL_RATIO
    )
    const trimLead = Math.max(0, leadGap - maxLead)
    const trimTrail = Math.max(0, trailGap - maxTrail)
    return {
      offsetX: trimLead > 0 ? -trimLead : 0,
      advanceWidth: Math.max(inkWidth, baseAdvance - trimLead - trimTrail),
    }
  }

  // role === 'opening'
  const maxLead = fontSize * (
    prevRole !== 'none'
      ? OPENING_AFTER_PUNCT_MAX_LEAD_RATIO
      : OPENING_MAX_LEAD_RATIO
  )
  const maxTrail = fontSize * OPENING_MAX_TRAIL_RATIO
  const trimLead = Math.max(0, leadGap - maxLead)
  const trimTrail = Math.max(0, trailGap - maxTrail)
  return {
    offsetX: trimLead > 0 ? -trimLead : 0,
    advanceWidth: Math.max(inkWidth, baseAdvance - trimLead - trimTrail),
  }
}
