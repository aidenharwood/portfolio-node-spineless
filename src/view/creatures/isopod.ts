import { palette } from './colour.ts'
import * as THREE from 'three'
import { morphOf } from '../../game/species.ts'
import type { Animal } from '../../game/types.ts'
import { lumps, Sculpt, shared } from '../sculpt.ts'
import { Creature, ease, finish, tint, type Scene } from './creature.ts'

const COATS = [
  { plate: '#4a515d', edge: '#8b93a0', patch: null, leg: '#777b85' },
  { plate: '#ef7f22', edge: '#ffb469', patch: null, leg: '#e79a5a' },
  { plate: '#f3ece0', edge: '#fffaf1', patch: '#2c2826', leg: '#d9d0c3' },
  { plate: '#fff0dc', edge: '#fffaf1', patch: '#f0802a', leg: '#f0c9a0' },
] as const

const p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), p3 = new THREE.Vector3()


/** Seven plates over the body, then six small ones over the tail. `pattern` moves the patches about. */
function model(a: Pick<Animal, 'species' | 'genes'>, pattern: number, half: boolean) {
  const morph = morphOf(a.genes)
  const paint = palette(a)
  const c = COATS[morph]!
  return shared(`${a.species}-${morph}${pattern}${half}`, () => {
    const s = new Sculpt()
    const plate = tint(paint?.[0] ?? c.plate), edge = tint(paint?.[1] ?? c.edge), patch = !paint && c.patch ? tint(c.patch) : null, white = tint('#fbf6ec')
    const colour = (z: number) => (n: THREE.Vector3, out: THREE.Color) => {
      out.copy(plate)
      if (!patch) {
        const stripe = Math.abs(n.x) - (0.28 + pattern * 0.073)
        const flecks = lumps(n.x * 5, pattern * 1.6, z * 13)
        out.multiplyScalar(0.76 + pattern * 0.12)
        if (Math.abs(stripe) < 0.108 && flecks > -0.25) out.lerp(edge, 0.85)
      }
      if (patch && lumps(n.x * 1.9 + pattern * 3.1, pattern * 2.2 + n.y, z * 9 + n.z * 0.7) > 0.12) out.copy(patch)
      out.lerp(edge, THREE.MathUtils.smoothstep(Math.abs(n.x), 0.82, 1) * 0.7 + Math.max(0, -n.z - 0.6) * 0.8)
      const fleck = lumps(n.x * 12, n.z * 5, z * 26)
      out.multiplyScalar((0.78 + 0.22 * fleck) * (1 - 0.65 * THREE.MathUtils.smoothstep(n.z, 0.22, 0.85)))
      if (Math.abs(Math.abs(n.x) - 0.64) < 0.07 && n.y > 0.35) out.lerp(edge, 0.38)
      if (a.species === 'clown' && paint) {
        out.copy(plate)
        if (Math.abs(n.x) > 0.8) out.set(paint[2])
        else if (n.y > 0.35 && Math.hypot(Math.min(Math.abs(n.x), Math.abs(Math.abs(n.x) - 0.54)), n.z * 0.32) < 0.16) out.copy(edge)
      } else if (a.species === 'rough') {
        out.copy(plate).multiplyScalar(0.7 + fleck * 0.6)
        if (fleck > 0.36) out.lerp(edge, 0.9)
      } else if (a.species === 'powder') {
        out.copy(plate).lerp(edge, 0.38 * Math.abs(n.x) + 0.16 * n.y)
      } else if (a.species === 'zebraPod') {
        out.copy(plate).lerp(edge, THREE.MathUtils.smoothstep(-n.z + 0.24 * n.x ** 2, 0.1, 0.42))
      } else if (a.species === 'pillbug') {
        out.copy(plate).multiplyScalar(0.85 + 0.32 * fleck)
        if (fleck > 0.32 && n.y > 0.45) out.lerp(edge, 0.78)
      }
      if (half && z < 0.02) out.lerp(white, 0.85)
    }
    // Flatten each tergite into a vaulted shield, with swept-back lateral tips.
    for (let i = 0; i < 12; i++) {
      const tail = i >= 7
      const z = tail ? -0.35 - (i - 7) * 0.031 : 0.303 - i * 0.093
      const k = tail ? 0.75 - (i - 7) * 0.104 : 1 - (i - 3) ** 2 * 0.019
      s.blob(0.245 * k, 0.14 * k, tail ? 0.04 : 0.088, colour(z), {
        z, detail: tail ? 14 : 24,
        warp: (n, p) => {
          p.y = k * (0.104 - 0.153 * n.x ** 2 + 0.052 * n.y - 0.024 * n.z)
          if (paint) p.y += 0.046 * k * n.y
          p.z -= (tail ? 0.052 : 0.094) * n.x ** 4
        },
      })
    }
    s.blob(0.154, 0.09, 0.096, colour(0.4), { z: 0.377, y: 0.01, detail: 20 })
    for (const side of [1, -1]) {
      s.blob(0.026, 0.026, 0.032, '#0c0b10', { x: side * 0.127, y: 0.041, z: 0.421, detail: 12 })
      if (!paint || a.species === 'rough' || a.species === 'powder') s.tube([[side * 0.06, 0, -0.433], [side * 0.096, -0.018, -0.551]], 0.023, 0.004, c.edge, 6, 4)
      s.tube([[side * 0.025, -0.02, 0.452], [side * 0.055, -0.054, 0.488]], 0.014, 0.004, c.leg, 6, 3)
    }
    return s.build()
  })
}

export class Isopod extends Creature {
  private readonly body: THREE.Mesh
  private readonly leg: THREE.Color
  private readonly pattern: number
  private half = false

  constructor(a: Pick<Animal, 'species' | 'genes' | 'id'>) {
    super()
    this.leg = tint(palette(a)?.[2] ?? COATS[morphOf(a.genes)]!.leg)
    this.pattern = a.id % 5
    this.body = new THREE.Mesh(model(a, this.pattern, false), finish('satin'))
    this.body.castShadow = this.body.receiveShadow = true
    this.object.add(this.body)
  }

  protected pose(a: Animal, s: Scene, dt: number) {
    const half = a.act === 'moult'
    if (half !== this.half) { this.half = half; this.body.geometry = model(a, this.pattern, half) }
    const moving = a.path.length > 0
    this.lift.up = ease(this.lift.up, a.act === 'huddle' ? -0.05 : 0, dt)
    this.lift.pitch = a.act === 'eat' ? Math.sin(s.time * 5 + a.id) * 0.03 - 0.05 : moving ? Math.sin(s.time * 13 + a.id) * 0.012 : 0
    this.settle(0.1)
    if (!s.near) return
    const { size } = this
    const leg = this.leg
    for (const side of [1, -1]) {
      const feel = Math.sin(s.time * (moving ? 7 : 2.2) + side + a.id)
      this.spot(side * 0.06, 0.0, 0.42, p1)
      this.spot(side * 0.17, 0.09 + feel * 0.02, 0.5 + feel * 0.03, p2)
      this.spot(side * (0.2 + feel * 0.04), -0.03 + feel * 0.02, 0.66, p3)
      s.smooth.add(p1, p2, 0.017 * size, 0.014 * size, leg)
      s.smooth.add(p2, p3, 0.013 * size, 0.005 * size, leg)
      const pairs = a.stage === 0 ? 6 : 7
      for (let i = 0; i < pairs; i++) {
        const swing = moving ? Math.sin(s.time * 15 + i * 0.95 + (side > 0 ? 0 : Math.PI)) : 0
        this.spot(side * 0.12, -0.02, 0.29 - i * 0.092, p1)
        this.spot(side * 0.224, -0.031, 0.28 - i * 0.096 + swing * 0.024, p3)
        this.spot(side * 0.265, -0.1 + Math.max(0, swing) * 0.03, 0.31 - i * 0.105 + swing * 0.045, p2)
        s.smooth.add(p1, p3, 0.018 * size, 0.013 * size, leg)
        s.smooth.add(p3, p2, 0.013 * size, 0.004 * size, leg)
      }
    }
  }
}
