/** Oncall 语音气泡白环归一化几何参数（相对画布尺寸 0..1） */
export const ONCALL_RING = {
  cx: 0.5,
  cy: 0.5,
  outerR: 0.3986,
  innerRx: 0.312,
  innerRy: 0.325,
  tailAttachAngleDeg: 135.24,
  tailTipX: 0.1692,
  tailTipY: 0.8284,
  tailCp1X: 0.2619,
  tailCp1Y: 0.8774,
  tailCp2X: 0.4109,
  tailCp2Y: 0.8986,
  textOpticalShiftY: -0.016,
} as const

/** Oncall 气泡白环 SVG 路径（viewBox="0 0 1024 1024", fillRule="evenodd"） */
export const ONCALL_BUBBLE_SVG_PATH =
  'M 512 920.17 A 408.17 408.17 0 1 0 222.17 799.38 L 173.26 848.28 C 268.19 898.46 420.76 920.17 512 920.17 Z M 831.49 512 A 319.49 332.80 0 1 0 192.51 512 A 319.49 332.80 0 1 0 831.49 512 Z'
