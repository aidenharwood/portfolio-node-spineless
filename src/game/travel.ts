import { corkMouth, DECOR, HOMES, inside, normalAt, onWall, perches, soilAt, topAt, wallNormal, WALL_LID, type Perch } from './decor.ts'
import type { Mover, Site, Step, Tank, V3 } from './types.ts'
import { add, clamp, cross, dist, dot, flat, mix, norm, sub, UP } from './vec.ts'

export type Place =
  | { on: 'ground'; x: number; z: number }
  | { on: 'under'; decor: number; spot?: [number, number] }
  | { on: 'soil'; x: number; z: number; down: number }
  | { on: 'wall'; wall: number; u: number; y: number }
  | { on: 'lid'; x: number; z: number }
  | { on: 'perch'; perch: Perch; i: number }

const GROUND: Site = { on: 'ground' }

/** Hangs from the underside of whatever it climbs */
export interface Gait { hangs?: boolean }

const perchStep = (p: Perch, i: number, hangs?: boolean): Step => {
  const up = hangs ? (p.ups[i]!.map((v) => -v) as V3) : p.ups[i]!
  return { p: add(p.pts[i]!, up, p.r), up, site: { on: 'perch', key: p.key, i } }
}

/** The way back down to the soil from wherever it's standing */
function leave(m: Mover, t: Tank, gait: Gait): Step[] {
  const { site, at } = m
  if (site.on === 'under') {
    const cork = t.decor.find((d) => `d${d.id}` === site.key)
    if (!cork) return []
    const ends = ([1, -1] as const).map((end) => inside(t, ...corkMouth(cork, end)))
    const [x, z] = ends.sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0]!
    return [{ p: [x, 0, z], up: UP, site: GROUND, follow: 'soil' }]
  }
  if (site.on === 'soil') return [{ p: [at[0], soilAt(t, at[0], at[2]), at[2]], up: UP, site: GROUND }]
  if (site.on === 'wall') {
    let wall = site.wall!
    const steps: Step[] = []
    const { w, h, d } = HOMES[t.home]
    let p = at
    if (wall === WALL_LID) {
      wall = Math.abs(at[0]) / w > Math.abs(at[2]) / d ? (at[0] > 0 ? 1 : 3) : 0
      const u = wall === 0 ? at[0] / (w / 2) : at[2] / (d / 2)
      p = onWall(t, wall, clamp(u, -1, 1), h - 0.04)
      steps.push({ p, up: wallNormal(WALL_LID), site: { on: 'wall', wall: WALL_LID } })
    }
    steps.push(...footOf(t, wall, p).reverse())
    return steps
  }
  if (site.on === 'perch') {
    const perch = perches(t).find((p) => p.key === site.key)
    if (!perch) return []
    const steps: Step[] = []
    for (let i = (site.i ?? 0) - 1; i >= 0; i--) steps.push(perchStep(perch, i, gait.hangs))
    return steps
  }
  return []
}

/** The ground beside the glass, then the glass just above it */
function footOf(t: Tank, wall: number, p: V3): Step[] {
  const n = wallNormal(wall)
  const near = add(p, n, 0.14)
  const y = topAt(t, near[0], near[2])
  return [
    { p: near, up: UP, site: GROUND, follow: 'top' },
    { p: [p[0], y + 0.1, p[2]], up: n, site: { on: 'wall', wall } },
  ]
}

function arrive(t: Tank, to: Place, gait: Gait): Step[] {
  switch (to.on) {
    case 'ground': { const [x, z] = inside(t, to.x, to.z, 0.14); return [{ p: [x, 0, z], up: UP, site: GROUND, follow: 'top' }] }
    case 'soil': return [
      { p: [to.x, 0, to.z], up: UP, site: GROUND, follow: 'top' },
      { p: [to.x, soilAt(t, to.x, to.z) - to.down, to.z], up: UP, site: { on: 'soil' } },
    ]
    case 'under': {
      const cork = t.decor.find((d) => d.id === to.decor)!
      const ends = ([1, -1] as const).map((end) => inside(t, ...corkMouth(cork, end)))
      const [x, z] = ends.sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0]!
      const [cx, cz] = to.spot ?? [cork.x, cork.z]
      return [{ p: [x, 0, z], up: UP, site: GROUND, follow: 'top' }, { p: [cx, 0, cz], up: UP, site: { on: 'under', key: `d${cork.id}` }, follow: 'soil' }]
    }
    case 'wall': {
      const p = onWall(t, to.wall, to.u, to.y)
      return [...footOf(t, to.wall, p), { p, up: wallNormal(to.wall), site: { on: 'wall', wall: to.wall } }]
    }
    case 'lid': {
      const { w, h, d } = HOMES[t.home]
      const wall = Math.abs(to.x) / w > Math.abs(to.z) / d ? (to.x > 0 ? 1 : 3) : 0
      const top = onWall(t, wall, clamp(wall === 0 ? to.x / (w / 2) : to.z / (d / 2), -1, 1), h - 0.06)
      const up = wallNormal(WALL_LID)
      return [...footOf(t, wall, top), { p: top, up: wallNormal(wall), site: { on: 'wall', wall } }, { p: [to.x, h - 0.02, to.z], up, site: { on: 'wall', wall: WALL_LID } }]
    }
    case 'perch': {
      const steps: Step[] = [{ p: [to.perch.pts[0]![0], 0, to.perch.pts[0]![2]], up: UP, site: GROUND, follow: 'top' }]
      for (let i = 0; i <= to.i; i++) steps.push(perchStep(to.perch, i, gait.hangs))
      return steps
    }
  }
}

/** Sends it somewhere, by whatever it has to climb down and up again on the way */
export function go(m: Mover, t: Tank, to: Place, gait: Gait = {}): void {
  m.leap = null
  const here = m.site
  if (to.on === 'perch' && here.on === 'perch' && here.key === to.perch.key) {
    m.path = []
    const from = here.i ?? 0, by = Math.sign(to.i - from)
    for (let i = from; i !== to.i; i += by) m.path.push(perchStep(to.perch, i + by, gait.hangs))
    return
  }
  if (to.on === 'wall' && here.on === 'wall' && here.wall === to.wall) {
    m.path = arrive(t, to, gait).slice(-1)
    return
  }
  m.path = roundSolids(t, m.at, [...leave(m, t, gait), ...arrive(t, to, gait)])
}

/** One jump, straight there */
export function leapTo(m: Mover, t: Tank, to: Place, gait: Gait = {}): void {
  const last = arrive(t, to, gait).at(-1)!
  if (last.follow) last.p[1] = topAt(t, last.p[0], last.p[2])
  m.leap = null
  m.path = [{ ...last, jump: true }]
}

/** Steps aside for castles and gnomes */
function roundSolids(t: Tank, from: V3, steps: Step[]): Step[] {
  const solids = t.decor.filter((d) => DECOR[d.kind].solid)
  if (!solids.length) return steps
  const out: Step[] = []
  let at = from
  for (const step of steps) {
    if (step.follow) for (const s of solids) {
      const r = DECOR[s.kind].r + 0.16
      const dx = step.p[0] - at[0], dz = step.p[2] - at[2], l = Math.hypot(dx, dz)
      if (l < 0.01) continue
      const along = ((s.x - at[0]) * dx + (s.z - at[2]) * dz) / l
      const off = ((s.x - at[0]) * dz - (s.z - at[2]) * dx) / l
      if (along < 0 || along > l || Math.abs(off) > r) continue
      const side = off > 0 ? -1 : 1
      const [x, z] = inside(t, s.x + (dz / l) * side * r, s.z - (dx / l) * side * r)
      out.push({ p: [x, 0, z], up: UP, site: GROUND, follow: step.follow })
    }
    out.push(step)
    at = step.p
  }
  return out
}

/** Turns `dir` towards `want` by at most `angle`, both flat on the surface */
export function turn(dir: V3, want: V3, up: V3, angle: number): V3 {
  const a = norm(flat(dir, up)), b = norm(flat(want, up))
  const gap = Math.acos(clamp(dot(a, b), -1, 1))
  if (gap <= angle || gap < 1e-3) return b
  const side = cross(up, a)
  const way = dot(side, b) >= 0 ? 1 : -1
  return norm(add([a[0] * Math.cos(angle), a[1] * Math.cos(angle), a[2] * Math.cos(angle)], side, Math.sin(angle) * way))
}

/** Moves it along its path. True once it has arrived. */
export function advance(m: Mover, t: Tank, speed: number, dt: number, agile = 5): boolean {
  let left = speed * dt
  for (let guard = 0; m.path.length && guard < 12; guard++) {
    const step = m.path[0]!
    if (step.jump) {
      const leap = (m.leap ??= { from: [...m.at], t: 0 })
      const span = Math.max(0.2, dist(leap.from, step.p))
      leap.t = Math.min(1, leap.t + dt / (0.16 + span * 0.17))
      const k = leap.t
      m.at = mix(leap.from, step.p, k)
      m.at[1] += 4 * k * (1 - k) * span * 0.28
      const up = norm(mix(m.up, step.up, k * k))
      const ahead = flat(sub(step.p, leap.from), up)
      if (Math.hypot(...ahead) > 0.02) m.dir = norm(ahead)
      m.up = up
      if (k >= 1) { m.at = [...step.p]; m.up = [...step.up]; m.site = step.site; m.leap = null; m.path.shift() }
      return !m.path.length
    }
    const to: V3 = step.follow ? [step.p[0], m.at[1], step.p[2]] : step.p
    const height = step.follow === 'soil' ? soilAt : topAt
    const wantUp = step.follow ? normalAt(t, m.at[0], m.at[2], height) : step.up
    const gap = dist(m.at, to)
    m.up = norm(mix(m.up, wantUp, 1 - Math.exp(-dt * 2 - left * 14)))
    if (gap > 0.02) {
      const want = norm(sub(to, m.at))
      m.dir = turn(m.dir, Math.hypot(...flat(want, m.up)) > 0.05 ? want : m.dir, m.up, agile * dt)
      // Turns on the spot before setting off
      const facing = clamp((dot(m.dir, norm(flat(want, m.up))) + 0.25) / 1.25, 0.08, 1)
      left *= facing
    }
    if (gap <= left + 0.004) {
      m.at = [to[0], step.follow ? height(t, to[0], to[2]) : to[1], to[2]]
      m.site = step.site
      m.path.shift()
      left -= gap
      if (left <= 0) break
    } else {
      m.at = add(m.at, norm(sub(to, m.at)), left)
      if (step.follow) m.at[1] += (height(t, m.at[0], m.at[2]) - m.at[1]) * Math.min(1, left * 16)
      break
    }
  }
  return !m.path.length
}

/** Puts it back on the ground if what it was standing on has gone */
export function settle(m: Mover, t: Tank): void {
  const { on, key } = m.site
  const gone = (on === 'perch' && !perches(t).some((p) => p.key === key)) || (on === 'under' && !t.decor.some((d) => `d${d.id}` === key))
  if (gone) { m.site = GROUND; m.path = []; m.leap = null }
  if (m.site.on === 'ground' && !m.path.length) {
    const [x, z] = inside(t, m.at[0], m.at[2])
    m.at = [x, topAt(t, x, z), z]
    m.up = normalAt(t, x, z)
  }
  if (m.site.on === 'under') m.at[1] = soilAt(t, m.at[0], m.at[2])
}

/** Somewhere on the ground with nothing solid on it */
export function spot(t: Tank, rng: () => number, near?: V3, range = 9): [number, number] {
  const { w, d } = HOMES[t.home]
  for (let i = 0; i < 8; i++) {
    const [x, z] = near
      ? inside(t, near[0] + (rng() - 0.5) * range * 2, near[2] + (rng() - 0.5) * range * 2, 0.28)
      : inside(t, (rng() - 0.5) * w, (rng() - 0.5) * d, 0.28)
    if (!t.decor.some((q) => DECOR[q.kind].solid && Math.hypot(q.x - x, q.z - z) < DECOR[q.kind].r + 0.12)) return [x, z]
  }
  return near ? inside(t, near[0], near[2]) : [0, 0]
}

