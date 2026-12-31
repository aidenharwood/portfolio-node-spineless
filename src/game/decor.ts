import { makeRng } from './rng.ts'
import type { Decor, DecorId, GroundId, HomeId, Tank, V3 } from './types.ts'
import { clamp, cross, flat, norm, sub, UP } from './vec.ts'

export interface DecorKind {
  name: string
  price: number
  about: string
  /** How far round it takes up, for keeping things apart and walking round it */
  r: number
  solid?: boolean
  silly?: boolean
}

export const DECOR: Record<DecorId, DecorKind> = {
  cork: { name: 'Cork bark', price: 3, about: 'A hide. Nearly everybody wants one.', r: 0.5 },
  branch: { name: 'Branch', price: 4, about: 'Something to climb, and to hang from while moulting.', r: 0.3 },
  moss: { name: 'Moss', price: 2, about: 'Holds water, so the tank dries out more slowly.', r: 0.35 },
  dish: { name: 'Water dish', price: 2, about: 'A drink, and a little more damp in the air.', r: 0.32 },
  fern: { name: 'Fern', price: 4, about: 'Cover. Shy animals settle better with some.', r: 0.3 },
  ivy: { name: 'Pothos', price: 5, about: 'Hard to kill, which puts it ahead of the fern.', r: 0.25 },
  stones: { name: 'Stones', price: 2, about: 'Stones. They’re good, though.', r: 0.32 },
  mushroom: { name: 'Mushrooms', price: 3, about: 'Resin. The real ones come free if you leave the vents shut.', r: 0.22, solid: true },
  skull: { name: 'Resin skull', price: 6, about: 'Every shop sells one, so somebody must want it.', r: 0.32, solid: true, silly: true },
  castle: { name: 'Small castle', price: 7, about: 'Meant for goldfish. Nobody has complained.', r: 0.4, solid: true, silly: true },
  deckchair: { name: 'Tiny deckchair', price: 6, about: 'Not one animal has ever used it.', r: 0.28, solid: true, silly: true },
  gnome: { name: 'Gnome', price: 8, about: 'Keeps an eye on things.', r: 0.18, solid: true, silly: true },
  bromeliad: { name: 'Bromeliad', price: 6, about: 'A scarlet crown above a fan of arching leaves.', r: 0.34 },
  rosette: { name: 'Echeveria', price: 4, about: 'A blue-green succulent with pink tips.', r: 0.24 },
  orchid: { name: 'Moth orchid', price: 7, about: 'A spray of pale flowers on a curved stem.', r: 0.28 },
  sphagnum: { name: 'Sphagnum', price: 3, about: 'Counts as moss and slows drying.', r: 0.35 },
  slate: { name: 'Slate steps', price: 4, about: 'Three walkable terraces of blue-grey slate.', r: 0.38 },
  amethyst: { name: 'Amethyst', price: 6, about: 'A cluster of violet crystals.', r: 0.24, solid: true },
  lantern: { name: 'Stone lantern', price: 7, about: 'A miniature garden lantern with amber windows.', r: 0.23, solid: true },
  cottage: { name: 'Fairy cottage', price: 8, about: 'A round door under a mushroom cap. No rent due.', r: 0.31, solid: true, silly: true },
}
export const DECOR_ORDER = Object.keys(DECOR) as DecorId[]

export interface HomeKind { name: string; price: number; about: string; w: number; h: number; d: number; most: number }
/** Inside measurements, in units of about 10 cm */
export const HOMES: Record<HomeId, HomeKind> = {
  tub: { name: 'Tub', price: 8, about: 'A clear plastic box with holes in the lid. Fine for a colony, or something small.', w: 2.3, h: 1.35, d: 1.7, most: 5 },
  tank: { name: 'Tank', price: 16, about: 'Wide, with room for deep soil. For anything that walks or digs.', w: 3.1, h: 2.0, d: 1.95, most: 10 },
  tower: { name: 'Tower', price: 18, about: 'Tall, for anything that climbs or has to hang to moult.', w: 2.1, h: 2.95, d: 1.95, most: 8 },
}

export const GROUNDS: Record<GroundId, { name: string; about: string }> = {
  coir: { name: 'Coir', about: 'Plain and dependable' },
  leafy: { name: 'Leaf mould', about: 'Stays damp longer' },
  sand: { name: 'Sandy soil', about: 'Dries out faster' },
}

export const WALL_LID = 4
export const CORK = { length: 1.15, r: 0.36 }
const wave = (n: number) => Math.sin(n) * 0.5 + Math.sin(n * 2.3 + 1.7) * 0.3 + Math.sin(n * 4.1 + 0.4) * 0.2

export function soilDepth(t: Pick<Tank, 'deep' | 'home'>) { return (t.deep ? 0.72 : 0.34) * (t.home === 'tub' ? 0.72 : 1) }

/** Height of the soil itself, banked up towards the back */
export function soilAt(t: Tank, x: number, z: number): number {
  const { d } = HOMES[t.home]
  const s = t.id * 7.13
  return soilDepth(t) + (0.5 - z / d) * 0.2 + wave(x * 2.1 + s) * 0.05 + wave(z * 2.7 + s * 1.3 + x) * 0.04
}

/** Where a point is, seen from a piece of decor: along it, and across it */
export function toLocal(d: Decor, x: number, z: number): [number, number] {
  const c = Math.cos(d.yaw), s = Math.sin(d.yaw), dx = x - d.x, dz = z - d.z
  return [dx * c - dz * s, dx * s + dz * c]
}
export function toWorld(d: Decor, x: number, z: number): [number, number] {
  const c = Math.cos(d.yaw), s = Math.sin(d.yaw)
  return [d.x + x * c + z * s, d.z - x * s + z * c]
}

export const isMoss = (kind: DecorId) => kind === 'moss' || kind === 'sphagnum'
// Local x, radius and top. Shared by the collision surface and the model.
export const SLATE = [[0, 0.34, 0.08], [-0.06, 0.25, 0.16], [-0.12, 0.16, 0.24]] as const

/** Height of whatever you'd be standing on */
export function topAt(t: Tank, x: number, z: number): number {
  let y = soilAt(t, x, z)
  for (const d of t.decor) {
    if (d.kind === 'cork') {
      const [lx, lz] = toLocal(d, x, z)
      if (Math.abs(lx) < CORK.length / 2 && Math.abs(lz) < CORK.r) y = Math.max(y, soilAt(t, d.x, d.z) + Math.sqrt(CORK.r ** 2 - lz ** 2) * 0.92)
    } else if (d.kind === 'stones') {
      for (const [sx, sz, r, h] of STONES) {
        const [lx, lz] = toLocal(d, x, z)
        const k = 1 - ((lx - sx) ** 2 + (lz - sz) ** 2) / (r * r)
        if (k > 0) y = Math.max(y, soilAt(t, d.x, d.z) + Math.sqrt(k) * h)
      }
    } else if (d.kind === 'slate') {
      const [lx, lz] = toLocal(d, x, z)
      for (const [offset, r, h] of SLATE) {
        if ((lx - offset) ** 2 + lz ** 2 < r * r) y = Math.max(y, soilAt(t, d.x, d.z) + h)
      }
    } else if (isMoss(d.kind)) {
      const k = 1 - ((x - d.x) ** 2 + (z - d.z) ** 2) / 0.13
      if (k > 0) y += Math.sqrt(k) * 0.07
    } else if (d.kind === 'dish') {
      const r = Math.hypot(x - d.x, z - d.z)
      if (r < 0.33) y = soilAt(t, d.x, d.z) + (r > 0.24 ? 0.12 : 0.09)
    }
  }
  return y
}
/** Each stone in a pile: across, along, how wide, how high */
export const STONES: [number, number, number, number][] = [[0, 0, 0.24, 0.19], [0.24, 0.12, 0.15, 0.1], [-0.12, 0.23, 0.12, 0.08]]

export function normalAt(t: Tank, x: number, z: number, height = topAt): V3 {
  const e = 0.05
  return norm([height(t, x - e, z) - height(t, x + e, z), 2 * e, height(t, x, z - e) - height(t, x, z + e)])
}

/** A line to climb. Each point has the way up from it, square to the wood. */
export interface Perch { key: string; pts: V3[]; ups: V3[]; r: number; top: number }

export function perchPoints(t: Tank, d: { id: number; x: number; z: number; yaw: number }, kind: 'branch' | 'bramble'): V3[] {
  const { w, h, d: depth } = HOMES[t.home]
  const rng = makeRng(d.id * 97 + 5)
  const base = soilAt(t, d.x, d.z)
  const n = 9
  const reach = kind === 'branch' ? Math.min(w, 2.6) * 0.78 : 0.3
  const rise = (kind === 'branch' ? h * 0.86 : h * 0.55) - base
  const bend = (rng() - 0.5) * 0.4, wobble = rng() * 6
  // Leans to whichever side has room for it
  const turn = kind === 'branch' && Math.cos(d.yaw) * d.x > 0 ? d.yaw + Math.PI : d.yaw
  const c = Math.cos(turn), s = Math.sin(turn)
  return Array.from({ length: n }, (_, i): V3 => {
    const k = i / (n - 1)
    const out = reach * (k ** 0.9), side = Math.sin(k * 3 + wobble) * 0.09 + bend * k * k
    return [
      clamp(d.x + out * c + side * s, -w / 2 + 0.12, w / 2 - 0.12),
      base - 0.04 + rise * (kind === 'branch' ? k ** 1.15 : k),
      clamp(d.z - out * s * 0.6 + side * c, -depth / 2 + 0.12, depth / 2 - 0.12),
    ]
  })
}

export function perches(t: Tank): Perch[] {
  const list: Perch[] = []
  const put = (key: string, pts: V3[], r: number) => {
    const ups = pts.map((_, i) => {
      const along = norm(sub(pts[Math.min(i + 1, pts.length - 1)]!, pts[Math.max(i - 1, 0)]!))
      const up = flat(UP, along)
      return up[0] ** 2 + up[1] ** 2 + up[2] ** 2 > 0.02 ? norm(up) : norm(cross(along, [0, 0, 1]))
    })
    list.push({ key, pts, ups, r, top: pts[pts.length - 1]![1] })
  }
  for (const d of t.decor) if (d.kind === 'branch') put(`d${d.id}`, perchPoints(t, d, 'branch'), 0.055)
  for (const f of t.food) if (f.kind === 'bramble') put(`f${f.id}`, perchPoints(t, { id: f.id, x: f.at[0], z: f.at[2], yaw: f.yaw }, 'bramble'), 0.02)
  return list
}

/** As near to here as this fits without poking through the glass */
export function fitDecor(t: Tank, kind: DecorId, x: number, z: number, yaw: number): [number, number] {
  const { w, d } = HOMES[t.home]
  const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)), { r } = DECOR[kind]
  const [px, pz] = kind === 'cork' ? [c * CORK.length / 2 + s * CORK.r, s * CORK.length / 2 + c * CORK.r] : [r * 0.9, r * 0.9]
  const lx = Math.max(0, w / 2 - px - 0.06), lz = Math.max(0, d / 2 - pz - 0.06)
  return [clamp(x, -lx, lx), clamp(z, -lz, lz)]
}

/** The two ends of a cork tube, and the middle of it */
export function corkMouth(d: Decor, end: 1 | -1): [number, number] { return toWorld(d, end * (CORK.length / 2 + 0.22), 0) }

export function wallNormal(wall: number): V3 {
  return ([[0, 0, 1], [-1, 0, 0], [0, 0, -1], [1, 0, 0], [0, -1, 0]] as V3[])[wall]!
}
/** A point on the inside of the glass, `u` from -1 to 1 along it */
export function onWall(t: Tank, wall: number, u: number, y: number): V3 {
  const { w, d } = HOMES[t.home]
  const a = u * (w / 2 - 0.15), b = u * (d / 2 - 0.15)
  return ([[a, y, -d / 2], [w / 2, y, b], [a, y, d / 2], [-w / 2, y, b]] as V3[])[wall]!
}

export const inside = (t: Tank, x: number, z: number, pad = 0.2): [number, number] => {
  const { w, d } = HOMES[t.home]
  return [clamp(x, -w / 2 + pad, w / 2 - pad), clamp(z, -d / 2 + pad, d / 2 - pad)]
}

