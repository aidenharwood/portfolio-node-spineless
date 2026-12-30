import * as THREE from 'three'
import { makeRng, type Rng } from '../game/rng.ts'

type Draw = (c: CanvasRenderingContext2D, w: number, h: number, rng: Rng) => void

export function paint(w: number, h: number, draw: Draw, grain = 0.05, colour = true): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d', { willReadFrequently: true })!
  const rng = makeRng(w * 31 + h)
  draw(c, w, h, rng)
  if (grain) {
    const image = c.getImageData(0, 0, w, h)
    for (let i = 0; i < image.data.length; i += 4) {
      const n = 1 + (rng() - 0.5) * grain * 2
      for (let k = 0; k < 3; k++) image.data[i + k] = image.data[i + k]! * n
    }
    c.putImageData(image, 0, 0)
  }
  const texture = new THREE.CanvasTexture(canvas)
  if (colour) texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 8
  return texture
}

const cache = new Map<string, THREE.Texture>()
const once = (key: string, make: () => THREE.Texture) => { let t = cache.get(key); if (!t) cache.set(key, (t = make())); return t }

/** Draws something at every copy of itself that wraps over an edge */
function wrapped(w: number, h: number, x: number, y: number, r: number, draw: (x: number, y: number) => void) {
  for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) if (x + dx > -r && x + dx < w + r && y + dy > -r && y + dy < h + r) draw(x + dx, y + dy)
}

const SOILS = {
  coir: { base: '#5a3a26', bits: ['#7a5236', '#41281a', '#8c6242', '#332015', '#664630'], strands: 260, flecks: 1500 },
  leafy: { base: '#3b291c', bits: ['#5b3f28', '#2a1c13', '#7a5431', '#1f150e', '#4e4025'], strands: 150, flecks: 1500 },
  sand: { base: '#b08a5b', bits: ['#caa676', '#967146', '#dcbd8d', '#80603c', '#bd9562'], strands: 20, flecks: 3200 },
}
export const soil = (kind: keyof typeof SOILS) => once(`soil-${kind}`, () => paint(768, 768, (c, w, h, rng) => {
  const { base, bits, strands, flecks } = SOILS[kind]
  c.fillStyle = base
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < flecks * 5; i++) {
    const r = 1 + rng() * rng() * 6, x = rng() * w, y = rng() * h, turn = rng() * 3
    c.fillStyle = bits[Math.floor(rng() * bits.length)]!
    c.globalAlpha = 0.35 + rng() * 0.6
    wrapped(w, h, x, y, r, (px, py) => { c.beginPath(); c.ellipse(px, py, r, r * (0.4 + (i % 5) * 0.12), turn, 0, 7); c.fill() })
  }
  for (let i = 0; i < strands * 3; i++) {
    const x = rng() * w, y = rng() * h, a = rng() * 6.3, l = 10 + rng() * 26
    c.strokeStyle = bits[Math.floor(rng() * bits.length)]!
    c.lineWidth = 0.7 + rng() * 1.2
    wrapped(w, h, x, y, l, (px, py) => { c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + Math.cos(a) * l * 0.5 + 4, py + Math.sin(a) * l * 0.5 - 4, px + Math.cos(a) * l, py + Math.sin(a) * l); c.stroke() })
  }
  c.globalAlpha = 1
}, 0.12))

export const bark = () => once('bark', () => paint(768, 768, (c, w, h, rng) => {
  c.fillStyle = '#51372a'
  c.fillRect(0, 0, w, h)
  // Overlapping scales, with a broken pale lip and a dark fissure underneath.
  for (let i = 0; i < 3400; i++) {
    const x = rng() * w, y = rng() * h, l = 6 + rng() ** 2 * 92, t = 2 + rng() * 14
    const colour = ['#573f31', '#78543c', '#423125', '#957053', '#6b4d36'][i % 5]!
    const offsets = Array.from({ length: 10 }, () => (rng() - 0.5) * t * 0.64)
    wrapped(w, h, x, y, l + t, (px, py) => {
      c.beginPath()
      for (let j = 0; j < 10; j++) {
        const k = j / 9
        c.lineTo(px + l * k, py + offsets[j]!)
      }
      c.lineJoin = 'round'
      c.strokeStyle = '#21130e'
      c.lineWidth = t + 3
      c.stroke()
      c.strokeStyle = colour
      c.lineWidth = t
      c.stroke()
      c.translate(0, -t * 0.36)
      c.strokeStyle = '#dcb28266'
      c.lineWidth = 1.5
      c.beginPath()
      for (let j = 1; j < 7; j++) c.lineTo(px + l * j / 9, py + offsets[j]!)
      c.stroke()
      c.translate(0, t * 0.36)
    })
  }
}, 0.22))

export const wood = () => once('wood', () => paint(1024, 256, (c, w, h, rng) => {
  c.fillStyle = '#b98352'
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 90; i++) {
    const y = rng() * h, amp = 2 + rng() * 7, f = Math.round(1 + rng() * 2), p = rng() * 6
    c.strokeStyle = rng() < 0.6 ? '#9d6a3e' : '#cc9a68'
    c.globalAlpha = 0.16 + rng() * 0.3
    c.lineWidth = 1 + rng() * 4
    c.beginPath()
    for (let x = 0; x <= w; x += 16) c.lineTo(x, y + Math.sin((x / w) * Math.PI * 2 * f + p) * amp)
    c.stroke()
  }
  c.globalAlpha = 1
}, 0.05))

/** Maureen's wallpaper: a trellis with a snail, a beetle or a moth in every gap */
export const wallpaper = () => once('wallpaper', () => paint(512, 512, (c, w, h) => {
  c.fillStyle = '#5f8f8c'
  c.fillRect(0, 0, w, h)
  c.lineCap = 'round'
  const leaf = (x: number, y: number, a: number, s: number, fill: string) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = fill; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(s * 0.5, -s * 0.42, s, 0); c.quadraticCurveTo(s * 0.5, s * 0.42, 0, 0); c.fill(); c.restore() }
  for (let i = -1; i < 3; i++) for (let j = -1; j < 3; j++) {
    const x = i * 256 + (j % 2 ? 128 : 0), y = j * 256
    for (const side of [1, -1]) {
      c.strokeStyle = '#4b7a78'
      c.lineWidth = 7
      c.beginPath()
      c.moveTo(x, y)
      c.bezierCurveTo(x + side * 20, y + 90, x + side * 108, y + 150, x + side * 128, y + 256)
      c.stroke()
      for (let k = 1; k < 7; k++) { const t = k / 7; leaf(x + side * (128 * t * t * 0.7 + 38 * t), y + 256 * t, (k % 2 ? 0.3 : 2.4) * side + (side < 0 ? Math.PI : 0), 32, k % 2 ? '#74a39c' : '#4f807c') }
    }
  }
  const motif = (x: number, y: number, kind: number) => {
    c.save()
    c.translate(x, y)
    c.strokeStyle = c.fillStyle = '#f0b9a0'
    c.lineWidth = 6
    if (kind === 0) {
      c.beginPath(); for (let a = 0; a < 14; a += 0.2) c.lineTo(Math.cos(a) * (26 - a * 1.7), Math.sin(a) * (26 - a * 1.7) - 4); c.stroke()
      c.beginPath(); c.moveTo(-34, 24); c.quadraticCurveTo(0, 30, 34, 22); c.lineTo(42, 4); c.stroke()
    } else if (kind === 1) {
      c.beginPath(); c.ellipse(0, 4, 19, 26, 0, 0, 7); c.fill()
      c.beginPath(); c.arc(0, -24, 11, 0, 7); c.fill()
      for (const s of [1, -1]) for (const [a, b] of [[-10, -20], [4, 6], [18, 30]] as const) { c.beginPath(); c.moveTo(s * 16, a); c.lineTo(s * 34, b); c.stroke() }
      c.strokeStyle = '#5f8f8c'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, -14); c.lineTo(0, 30); c.stroke()
    } else {
      for (const s of [1, -1]) { c.beginPath(); c.ellipse(s * 21, -8, 23, 16, s * -0.5, 0, 7); c.fill(); c.beginPath(); c.ellipse(s * 15, 14, 14, 11, s * 0.6, 0, 7); c.fill() }
      c.fillStyle = '#5f8f8c'; for (const s of [1, -1]) { c.beginPath(); c.arc(s * 24, -9, 6, 0, 7); c.fill() }
      c.fillStyle = '#f7d3bf'; c.beginPath(); c.ellipse(0, 2, 5, 22, 0, 0, 7); c.fill()
    }
    c.restore()
  }
  motif(128, 60, 0); motif(384, 60, 1); motif(256, 316, 2); motif(0, 316, 1); motif(512, 316, 1)
}, 0.03))

export const droplets = () => once('droplets', () => paint(512, 512, (c, w, h, rng) => {
  c.fillStyle = '#3c3c3c'
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 1900; i++) {
    const x = rng() * w, y = rng() * h, r = 1 + rng() ** 4 * 9
    const g = c.createRadialGradient(x - r * 0.2, y - r * 0.3, r * 0.1, x, y, r)
    g.addColorStop(0, '#fff'); g.addColorStop(0.6, '#a0a0a0'); g.addColorStop(1, '#3c3c3c00')
    c.fillStyle = g
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fill()
  }
}, 0, false))

/** The light through the window: four panes and a bit of tree */
export const windowLight = () => once('window', () => {
  const t = paint(256, 256, (c, w, h, rng) => {
    c.fillStyle = '#000'
    c.fillRect(0, 0, w, h)
    c.filter = 'blur(3px)'
    c.fillStyle = '#fff'
    for (const x of [30, 134]) for (const y of [26, 132]) c.fillRect(x, y, 92, 94)
    c.filter = 'blur(5px)'
    c.fillStyle = '#0009'
    for (let i = 0; i < 46; i++) { c.beginPath(); c.ellipse(170 + rng() * 80, 20 + rng() * 150, 7 + rng() * 9, 4 + rng() * 5, rng() * 3, 0, 7); c.fill() }
  }, 0)
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
  return t
})

/** Embossed label tape, as stuck on the front of the shelf */
export function labelTape(text: string, trouble: string | null): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 64
  const c = canvas.getContext('2d')!
  const font = '34px "Krona One", sans-serif'
  c.font = font
  c.letterSpacing = '4px'
  const words = text.toUpperCase()
  let size = 34
  while (c.measureText(words).width > 400 && size > 14) { size -= 2; c.font = font.replace('34', String(size)) }
  const wide = Math.min(512, c.measureText(words).width + 48)
  const x0 = (512 - wide) / 2
  const back = c.createLinearGradient(0, 4, 0, 60)
  const [a, b] = trouble ? ['#d9432f', '#b22c1c'] : ['#2f5fa8', '#214a89']
  back.addColorStop(0, a!); back.addColorStop(1, b!)
  c.fillStyle = back
  c.fillRect(x0, 4, wide, 56)
  c.fillStyle = '#ffffff30'
  c.fillRect(x0, 4, wide, 3)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = '#0005'
  c.fillText(words, 258, 36)
  c.fillStyle = '#fff'
  c.fillText(words, 256, 34)
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

export const gauge = () => once('gauge', () => paint(128, 128, (c) => {
  c.fillStyle = '#23211f'
  c.beginPath(); c.arc(64, 64, 63, 0, 7); c.fill()
  c.fillStyle = '#f6f1e6'
  c.beginPath(); c.arc(64, 64, 54, 0, 7); c.fill()
  c.lineWidth = 10
  for (const [from, to, colour] of [[0, 0.4, '#e0a04a'], [0.4, 0.8, '#58a673'], [0.8, 1, '#3f7fc4']] as const) {
    c.strokeStyle = colour
    c.beginPath(); c.arc(64, 64, 45, Math.PI * (0.75 + 1.5 * from), Math.PI * (0.75 + 1.5 * to)); c.stroke()
  }
  c.fillStyle = '#23211f'
  c.font = 'bold 20px sans-serif'
  c.textAlign = 'center'
  c.fillText('%', 64, 102)
}, 0))
