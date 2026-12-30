import type { V3 } from './types.ts'

export const UP: V3 = [0, 1, 0]
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2])
export const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
export const mix = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
export const norm = (a: V3): V3 => { const l = len(a); return l > 1e-6 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0] }
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
/** The part of `a` that lies flat on a surface facing `up` */
export const flat = (a: V3, up: V3): V3 => add(a, up, -dot(a, up))
export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))
