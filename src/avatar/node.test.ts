import { Buffer } from 'node:buffer'
import { describe, expect, it } from 'vitest'
import { createNapiCanvasRuntime } from '../shared/render/node'
import { setCanvasRuntime } from '../shared/render/runtime'
import { renderAvatar } from './render/avatar'
import { renderAvatarToBuffer } from './node'

function pngSize(bytes: Uint8Array) {
  const view = new DataView(Uint8Array.from(bytes).buffer)
  return {
    width: view.getUint32(16),
    height: view.getUint32(20),
  }
}

async function renderPixels(input: Parameters<typeof renderAvatar>[0]) {
  const runtime = await createNapiCanvasRuntime()
  setCanvasRuntime(runtime)
  const result = await renderAvatar(input)
  const ctx = result.canvas.getContext('2d') as OffscreenCanvasRenderingContext2D
  const imageData = ctx.getImageData(0, 0, result.width, result.height)
  const pixelAt = (x: number, y: number) => {
    const px = Math.max(0, Math.min(result.width - 1, Math.round(x)))
    const py = Math.max(0, Math.min(result.height - 1, Math.round(y)))
    const offset = (py * result.width + px) * 4
    return {
      r: imageData.data[offset],
      g: imageData.data[offset + 1],
      b: imageData.data[offset + 2],
      a: imageData.data[offset + 3],
    }
  }
  return { width: result.width, height: result.height, pixelAt }
}

describe('node avatar renderer', () => {
  it('renders a fixed-size square PNG', async () => {
    const buffer = await renderAvatarToBuffer({
      text: '前端群',
      style: 'sunset',
      size: 256,
      rotation: -8,
    })

    expect(buffer).toBeInstanceOf(Buffer)
    expect(buffer.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
    expect(pngSize(buffer)).toEqual({ width: 256, height: 256 })
  })

  it('uses CSS-exact corner-to-corner gradient span at 135°', async () => {
    const { pixelAt } = await renderPixels({
      text: ' ',
      mode: 'fill',
      customColors: ['#FF0000', '#0000FF'],
      gradientAngle: 135,
      size: 256,
    }).catch(() => renderPixels({
      text: '.',
      mode: 'fill',
      customColors: ['#FF0000', '#0000FF'],
      gradientAngle: 135,
      size: 256,
    }))

    const tl = pixelAt(0, 0)
    const nearTl = pixelAt(24, 24)
    const br = pixelAt(255, 255)
    const nearBr = pixelAt(231, 231)

    // Corners hit exact stops and vary smoothly along the outer 15% (not clamped flat!)
    expect(tl.r).toBeGreaterThan(250)
    expect(tl.b).toBeLessThan(5)
    expect(nearTl.b).toBeGreaterThan(15)
    expect(nearTl.r).toBeLessThan(240)

    expect(br.b).toBeGreaterThan(250)
    expect(br.r).toBeLessThan(5)
    expect(nearBr.r).toBeGreaterThan(15)
    expect(nearBr.b).toBeLessThan(240)
  })

  it('renders tenant mode with rounded transparent corners and optional square mode', async () => {
    const rounded = await renderPixels({
      text: '字节',
      mode: 'tenant',
      style: 'aurora',
      tenantRounded: true,
      tenantBorder: true,
      size: 256,
    })
    expect(rounded.pixelAt(0, 0).a).toBe(0)
    expect(rounded.pixelAt(128, 24).a).toBe(255)

    const square = await renderPixels({
      text: '字节',
      mode: 'tenant',
      style: 'aurora',
      tenantRounded: false,
      solidFill: true,
      size: 256,
    })
    const corner = square.pixelAt(2, 2)
    expect(corner.a).toBe(255)
    expect(corner.b).toBeGreaterThan(200)
  })

  it('renders outline mode with calibrated 0.03125 ring stroke', async () => {
    const { pixelAt } = await renderPixels({
      text: '群',
      mode: 'outline',
      style: 'deepBlue',
      size: 256,
    })

    // Outside circle is white
    const outerCorner = pixelAt(2, 2)
    expect(outerCorner).toEqual({ r: 255, g: 255, b: 255, a: 255 })

    // Ring at top center (y = 4px inside 8px stroke) matches B500 #3370FF
    const ring = pixelAt(128, 4)
    expect(ring.r).toBeCloseTo(0x33, -1)
    expect(ring.g).toBeCloseTo(0x70, -1)
    expect(ring.b).toBeCloseTo(0xff, -1)
  })

  it('renders ByteDance Oncall speech-bubble ring, vertical-ellipse cutout, and custom gradients', async () => {
    const size = 256
    const { pixelAt } = await renderPixels({
      text: 'P0',
      mode: 'oncall',
      style: 'oncallRed',
      size,
    })

    // Full-bleed diagonal gradient corners (#FF0101 TL -> #FF758F BR)
    const tl = pixelAt(1, 1)
    expect(tl.r).toBeGreaterThan(245)
    expect(tl.g).toBeLessThan(15)
    expect(tl.b).toBeLessThan(15)

    const br = pixelAt(size - 2, size - 2)
    expect(br.r).toBeGreaterThan(245)
    expect(br.g).toBeGreaterThan(105)
    expect(br.b).toBeGreaterThan(130)

    // Speech-bubble ring top & bottom-left tail are pure white
    const ringTop = pixelAt(size * 0.5, size * 0.14)
    expect(ringTop).toEqual({ r: 255, g: 255, b: 255, a: 255 })

    const tail = pixelAt(size * 0.21, size * 0.82)
    expect(tail).toEqual({ r: 255, g: 255, b: 255, a: 255 })

    // Vertical-ellipse inner cutout: top inner (r=0.319 < innerRy=0.325) is gradient,
    // while horizontal at same distance (r=0.319 > innerRx=0.312) is white ring!
    const topInner = pixelAt(size * 0.5, size * (0.5 - 0.318))
    expect(topInner.g).toBeLessThan(200)
    const rightRing = pixelAt(size * (0.5 + 0.318), size * 0.5)
    expect(rightRing).toEqual({ r: 255, g: 255, b: 255, a: 255 })

    // Custom gradient & 1-3+ char PNG export works cleanly
    for (const badge of ['A', 'P1', 'SRE', '值班\n通知']) {
      const buf = await renderAvatarToBuffer({
        text: badge,
        mode: 'oncall',
        customColors: ['#16B853', '#7CE89E'],
        size: 256,
      })
      expect(pngSize(buf)).toEqual({ width: 256, height: 256 })
    }
  })

  it('keeps CJK Oncall text horizontally centered inside the inner ellipse without shifting into the ring', async () => {
    const size = 256
    const { pixelAt } = await renderPixels({
      text: '紧急',
      mode: 'oncall',
      style: 'oncallRed',
      size,
    })

    // Scan strictly inside the inner ellipse (margin 0.02 inside ring walls) for white text ink
    let minX = size
    let maxX = -1
    const cx = size * 0.5
    const cy = size * 0.5
    const safeRx = size * (0.312 - 0.02)
    const safeRy = size * (0.325 - 0.02)
    for (let y = Math.floor(cy - safeRy); y <= Math.ceil(cy + safeRy); y += 1) {
      for (let x = Math.floor(cx - safeRx); x <= Math.ceil(cx + safeRx); x += 1) {
        const nx = (x - cx) / safeRx
        const ny = (y - cy) / safeRy
        if (nx * nx + ny * ny > 1) continue
        const p = pixelAt(x, y)
        if (p.r > 240 && p.g > 240 && p.b > 240) {
          if (x < minX) minX = x
          if (x > maxX) maxX = x
        }
      }
    }

    expect(maxX).toBeGreaterThan(minX)
    const inkCenterX = (minX + maxX) / 2
    // Centered within ±4% of canvas width and well clear of both inner ring walls (0.188..0.812)
    expect(Math.abs(inkCenterX - cx)).toBeLessThan(size * 0.04)
    expect(minX).toBeGreaterThan(size * 0.22)
    expect(maxX).toBeLessThan(size * 0.78)
  })
})
