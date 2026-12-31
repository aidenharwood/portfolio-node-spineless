import { DECOR, HOMES, inside } from './decor.ts'
import { groupOf, scaleOf, SPECIES } from './species.ts'
import type { Animal, Mover, Tank, V3 } from './types.ts'
import { clamp } from './vec.ts'

type Point = [number, number]
type Block = { x: number; z: number; radius: number }
const width = { isopod: 0.43, millipede: 0.095, stick: 0.23, mantis: 0.36, snail: 0.39, jumper: 0.48, tarantula: 0.47, scorpion: 0.4 }

// Long bodies bend behind the head. Legs can tuck in against the glass.
export function clearance(m: Mover) {
  if (!('species' in m)) return 0.085
  const a = m as Animal
  return clamp(width[groupOf(a.species)] * SPECIES[a.species].size * scaleOf(a), 0.08, 0.59)
}

function visible([x, z]: Point, b: Point, blocks: Block[]) {
  const dx = b[0] - x, dz = b[1] - z, length2 = dx * dx + dz * dz
  return blocks.every(s => {
    const k = length2 ? clamp(((s.x - x) * dx + (s.z - z) * dz) / length2, 0, 1) : 0
    return (x + k * dx - s.x) ** 2 + (z + k * dz - s.z) ** 2 >= s.radius ** 2 - 1e-8
  })
}

const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** A visibility graph for the occasional obstructed walk. Check every chord,
 * including the last one, against every obstacle. No graph on open ground. */
export function floorPlan(t: Tank, pad: number) {
  const blocks: Block[] = []
  for (const d of t.decor) {
    const prop = DECOR[d.kind]
    if (prop.solid) blocks.push({ x: d.x, z: d.z, radius: prop.r + pad })
  }
  const bound = (x: number, z: number) => inside(t, x, z, pad)
  const free = (p: Point) => visible(p, p, blocks)
  let candidates: Point[] | undefined
  function corners() {
    if (candidates) return candidates
    const points: Point[] = []
    for (const s of blocks) {
      // Circumscribe each obstacle so neighbouring samples form safe tangents.
      const r = s.radius / Math.cos(Math.PI / 16) + 0.005
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8
        points.push(bound(s.x + r * Math.cos(a), s.z + r * Math.sin(a)))
      }
    }
    const { w, d } = HOMES[t.home]
    for (const x of [-w, w]) for (const z of [-d, d]) points.push(bound(x, z))
    candidates = points.filter(free)
    return candidates
  }
  function nearest(x: number, z: number): Point {
    const goal = bound(x, z)
    if (free(goal)) return goal
    return corners().reduce<Point | undefined>((best, p) =>
      !best || distance(p, goal) < distance(best, goal) ? p : best, undefined) ?? goal
  }
  function route(from: V3, target: V3): Point[] | null {
    const start: Point = [from[0], from[2]], end = nearest(target[0], target[2])
    if (visible(start, end, blocks)) return [end]
    const nodes = [start, end, ...corners()]
    const costs = nodes.map(() => Infinity), prev = nodes.map(() => -1)
    const closed = new Set<number>()
    costs[0] = 0
    while (true) {
      let i = -1, best = Infinity
      for (let j = 0; j < nodes.length; j++) {
        if (closed.has(j)) continue
        const score = costs[j]! + distance(nodes[j]!, end)
        if (score < best) { i = j; best = score }
      }
      if (i < 0) return null
      if (i === 1) {
        const path: Point[] = []
        for (; i > 0; i = prev[i]!) path.unshift(nodes[i]!)
        return path
      }
      closed.add(i)
      for (let j = 1; j < nodes.length; j++) {
        if (closed.has(j)) continue
        const cost = costs[i]! + distance(nodes[i]!, nodes[j]!)
        if (cost < costs[j]! && visible(nodes[i]!, nodes[j]!, blocks)) {
          costs[j] = cost
          prev[j] = i
        }
      }
    }
  }
  return { nearest, route, clear: (a: V3, b: V3) => visible([a[0], a[2]], [b[0], b[2]], blocks) }
}
