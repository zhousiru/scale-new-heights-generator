import { describe, expect, it } from 'vitest'
import {
  controlsToSearch,
  searchToControls,
  validateAvatarSearch,
} from './searchParams'

describe('avatar search params', () => {
  it('round-trips flat string controls', () => {
    const controls = searchToControls({
      t: '前端群',
      st: 'sunset',
      md: 'outline',
      s: '768',
      r: '-8',
      ga: '45',
      fz: '1.12',
      fw: '700',
      lh: '1.24',
      fx: '1',
    })

    expect(controls).toMatchObject({
      text: '前端群',
      style: 'sunset',
      mode: 'outline',
      size: 768,
      rotation: -8,
      gradientAngle: 45,
      fontScale: 1.12,
      fontWeight: 700,
      lineHeight: 1.24,
      flash: true,
      flashStops: 1,
    })
    expect(controlsToSearch(controls)).toEqual({
      t: '前端群',
      st: 'sunset',
      md: 'outline',
      s: '768',
      r: '-8',
      ga: '45',
      fz: '1.12',
      fw: '700',
      lh: '1.24',
      fx: '1',
    })
  })

  it('共享参数读取仍过滤非法值，并保留头像边界与短键限制', () => {
    const controls = searchToControls({
      t: '', st: 'constructor', s: 'Infinity', fz: '0.01', fw: '1200', lh: 'bad', r: '-900', fx: '-1',
    })
    expect(controls).toMatchObject({
      text: '离职', style: 'aurora', size: 512, fontScale: 0.85, fontWeight: 800,
      lineHeight: 1.1, rotation: -180, flash: false, flashStops: 0,
    })
    expect(validateAvatarSearch({ t: '测试', s: 768, ic: 'fa7-solid:check', fx: null, lh: [] }))
      .toEqual({ t: '测试', s: '768' })
  })

  it('支持 oncall 模式默认值及自定义渐变色往返序列化', () => {
    const defaultOncall = searchToControls({ md: 'oncall', t: 'P0' })
    expect(defaultOncall).toMatchObject({
      text: 'P0',
      mode: 'oncall',
      style: 'oncallRed',
      fontWeight: 700,
      gradientAngle: 135,
      customColors: [],
    })
    expect(controlsToSearch(defaultOncall)).toEqual({
      t: 'P0',
      md: 'oncall',
    })

    const customOncall = searchToControls({
      md: 'oncall',
      t: 'SRE',
      st: 'aurora',
      c: 'ff0101,ff758f',
      ga: '90',
      fw: '600',
    })
    expect(customOncall).toMatchObject({
      text: 'SRE',
      mode: 'oncall',
      style: 'aurora',
      customColors: ['#FF0101', '#FF758F'],
      gradientAngle: 90,
      fontWeight: 600,
    })
    expect(controlsToSearch(customOncall)).toEqual({
      t: 'SRE',
      st: 'aurora',
      md: 'oncall',
      c: 'FF0101,FF758F',
      ga: '90',
      fw: '600',
    })
  })

  it('支持 tenant 模式选项、纯色开关与飞书取字规则往返序列化', () => {
    const controls = searchToControls({
      t: '字节跳动',
      md: 'tenant',
      st: 'deepBlue',
      sf: '1',
      rd: '0',
      tb: '0',
      tr: 'tenant',
      c: '#3370ff',
    })

    expect(controls).toMatchObject({
      text: '字节跳动',
      mode: 'tenant',
      style: 'deepBlue',
      solidFill: true,
      tenantRounded: false,
      tenantBorder: false,
      textRule: 'tenant',
      customColors: ['#3370FF'],
      gradientAngle: 180,
    })
    expect(controlsToSearch(controls)).toEqual({
      t: '字节跳动',
      st: 'deepBlue',
      md: 'tenant',
      c: '3370FF',
      sf: '1',
      rd: '0',
      tb: '0',
      tr: 'tenant',
    })
  })
})
