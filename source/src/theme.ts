import type React from 'react'
import type { Theme } from './types'
import { applySkinClass, isRestrained, skinBackground } from './skins'

const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n))
export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  const n = parseInt(h || '0078d4', 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
export function rgbToHsl([r, g, b]: number[]): [number, number, number] {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b); let h = 0, s = 0; const l = (max + min) / 2
  if (max !== min) {
    const d = max - min; s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60
  }
  return [h, s, l]
}
export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  h = ((h % 360) + 360) % 360; s = clamp(s); l = clamp(l)
  const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)]
}
const css = (c: number[], a?: number) => (a === undefined ? `rgb(${c.join(' ')})` : `rgb(${c.join(' ')} / ${a})`)
const trip = (c: number[]) => c.join(' ')

export interface Palette {
  dark: boolean; accent: string; accent2: string; soft: string; ink: (a?: number) => string
  series: (i: number) => string; panel: string; grid: string
}

export function palette(t: Theme): Palette {
  const dark = t.mode === 'sombre'
  const a = hexToRgb(t.accent); const [h, s, l] = rgbToHsl(a)
  const sat = Math.max(s, 0.08)
  const restrained = isRestrained(t)
  const a2 = restrained ? a : hslToRgb(h + (sat < 0.15 ? 0 : 38), sat, clamp(l + 0.1, 0.35, 0.72))
  const soft = dark ? hslToRgb(h, Math.min(sat, 0.85), restrained ? 0.72 : 0.75) : hslToRgb(h, Math.min(sat, 0.9), restrained ? 0.38 : 0.42)
  const ink = restrained ? (dark ? [237, 237, 237] : [28, 27, 25]) : (dark ? [245, 243, 250] : [28, 25, 38])
  return {
    dark, accent: css(a), accent2: css(a2), soft: css(soft), ink: (x = 1) => css(ink, x),
    series: (i) => css(hslToRgb(h + i * 47, sat < 0.15 ? 0.1 : clamp(sat, 0.45, 0.85), dark ? 0.66 : 0.52)),
    panel: restrained ? (dark ? 'rgb(22 22 24)' : 'rgb(255 255 255)') : (dark ? css(hslToRgb(h, Math.min(sat, 0.35) * 0.5, 0.11), 0.97) : 'rgba(255,255,255,0.98)'),
    grid: dark ? 'rgba(255,255,255,0.06)' : 'rgba(16,24,40,0.07)',
  }
}

export function applyTheme(t: Theme) {
  const p = palette(t); const dark = p.dark
  const a = hexToRgb(t.accent); const [h, s] = rgbToHsl(a)
  const a2 = p.accent2.match(/\d+/g)!.slice(0, 3).map(Number)
  const soft = p.soft.match(/\d+/g)!.slice(0, 3).map(Number)
  const root = document.documentElement
  root.classList.toggle('dark', dark)
  applySkinClass(t.skin)
  const restrained = isRestrained(t)
  const i = t.glassIntensity / 100
  const cs = Math.min(s, 0.35)
  const vars: Record<string, string> = {
    '--accent': trip(a), '--accent2': trip(restrained ? a : a2), '--accent-soft': trip(soft),
    '--ink': trip(restrained ? (dark ? [237, 237, 237] : [28, 27, 25]) : (dark ? hslToRgb(h, cs * 0.25, 0.93) : hslToRgb(h, cs * 0.4, 0.12))),
    '--panel': restrained || !t.glass ? trip(dark ? (restrained ? [22, 22, 24] : hslToRgb(h, cs * 0.5, 0.1)) : [255, 255, 255]) : '255 255 255',
    '--pa': restrained || !t.glass ? '1' : String(dark ? 0.035 + i * 0.07 : 0.5 + i * 0.35),
    '--blur': restrained || !t.glass ? '0px' : `${Math.round(8 + i * 28)}px`,
    '--line': dark ? '255 255 255' : '20 20 40',
    '--opt': trip(dark ? (restrained ? [10, 10, 11] : hslToRgb(h, cs * 0.5, 0.1)) : [255, 255, 255]),
  }
  Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v))
  root.style.colorScheme = dark ? 'dark' : 'light'
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', dark ? (restrained ? '#0A0A0B' : '#0c0c12') : (restrained ? '#F7F7F8' : '#f5f6fa'))
}

export function background(t: Theme): React.CSSProperties {
  if (isRestrained(t)) {
    return { background: skinBackground(t) }
  }
  const dark = t.mode === 'sombre'
  const [h, s] = rgbToHsl(hexToRgb(t.accent)); const k = t.tint / 100
  const sat = Math.min(s, 0.85)
  const base1 = dark ? hslToRgb(h, sat * 0.35 * k, 0.065) : hslToRgb(h, sat * 0.3 * k, 0.972)
  const base2 = dark ? hslToRgb(h + 25, sat * 0.3 * k, 0.045) : hslToRgb(h + 25, sat * 0.25 * k, 0.955)
  const c1 = hslToRgb(h, sat, dark ? 0.55 : 0.7), c2 = hslToRgb(h + 40, sat, dark ? 0.55 : 0.75)
  const al = (x: number) => (dark ? x * 1.5 : x * 1.1) * (0.35 + k)
  if (t.wallpaper === 'uni') return { background: css(base1) }
  if (t.wallpaper === 'degrade') return { backgroundImage: `linear-gradient(135deg, ${css(c1, al(0.22))} 0%, transparent 45%), linear-gradient(315deg, ${css(c2, al(0.18))} 0%, transparent 45%), linear-gradient(160deg, ${css(base1)}, ${css(base2)})`, backgroundAttachment: 'fixed' }
  return { backgroundImage: [
    `radial-gradient(900px 600px at 8% 0%, ${css(c1, al(0.22))}, transparent 60%)`,
    `radial-gradient(800px 600px at 100% 10%, ${css(c2, al(0.16))}, transparent 60%)`,
    `radial-gradient(1000px 700px at 55% 110%, ${css(c1, al(0.14))}, transparent 60%)`,
    `linear-gradient(160deg, ${css(base1)} 0%, ${css(base2)} 100%)`,
  ].join(', '), backgroundAttachment: 'fixed' }
}

// Grille de couleurs d'accentuation façon Windows
export const ACCENTS = [
  '#FFB900', '#FF8C00', '#F7630C', '#CA5010', '#DA3B01', '#EF6950', '#D13438', '#FF4343',
  '#E74856', '#E81123', '#EA005E', '#C30052', '#E3008C', '#BF0077', '#C239B3', '#9A0089',
  '#0078D4', '#0063B1', '#8E8CD8', '#6B69D6', '#8764B8', '#744DA9', '#B146C2', '#881798',
  '#0099BC', '#2D7D9A', '#00B7C3', '#038387', '#00B294', '#018574', '#00CC6A', '#10893E',
  '#7A7574', '#5D5A58', '#68768A', '#515C6B', '#567C73', '#486860', '#498205', '#107C10',
  '#767676', '#4C4A48', '#69797E', '#4A5459', '#647C64', '#525E54', '#847545', '#7E735F',
]
