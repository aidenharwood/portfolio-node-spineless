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
const LEGS = COATS.map((c) => tint(c.leg))

/** Seven plates over the body, then six small ones over the tail. `pattern` moves the patches about. */
function model(morph: number, pattern: number, half: boolean) {
  const c = COATS[morph]!
  return shared(`isopod${morph}${c.patch ? pattern : 0}${half}`, () => {
    const s = new Sculpt()
    const plate = tint(c.plate), edge = tint(c.edge), patch = c.patch ? tint(c.patch) : null, white = tint('#fbf6ec')
    const colour = (z: number) => (n: THREE.Vector3, out: THREE.Color) => {
      out.copy(plate)
      if (patch && lumps(n.x * 1.9 + pattern * 3.1, pattern * 2.2 + n.y, z * 9 + n.z * 0.7) > 0.12) out.copy(patch)
      out.lerp(edge, THREE.MathUtils.smoothstep(Math.abs(n.x), 0.82, 1) * 0.7 + Math.max(0, -n.z - 0.6) * 0.8)
      if (half && z < 0.02) out.lerp(white, 0.85)
    }
    for (let i = 0; i < 7; i++) {
      const z = 0.31 - i * 0.098, k = 1 - Math.abs(i - 2.6) * 0.045
      s.blob(0.235 * k, 0.15 * k, 0.085, colour(z), { z, y: 0.02, rx: 0.16, detail: 16 })
    }
    for (let i = 0; i < 5; i++) { const z = -0.36 - i * 0.03; s.blob(0.165 - i * 0.026, 0.1 - i * 0.014, 0.045, colour(z), { z, y: 0.005, rx: 0.12, detail: 12 }) }
    s.blob(0.125, 0.085, 0.07, colour(0.4), { z: 0.38, y: 0.005, detail: 14 })
    for (const side of [1, -1]) s.blob(0.024, 0.028, 0.03, '#17130f', { x: side * 0.105, y: 0.03, z: 0.39, detail: 8 }).tube([[side * 0.05, -0.02, -0.46], [side * 0.075, -0.03, -0.55]], 0.018, 0.006, c.edge, 6, 4)
    return s.build()
  })
}

export class Isopod extends Creature {
  private readonly body: THREE.Mesh
  private readonly morph: number
  private readonly pattern: number
  private half = false

  constructor(a: Pick<Animal, 'species' | 'genes' | 'id'>) {
    super()
    this.morph = morphOf(a.genes)
    this.pattern = a.id % 5
    this.body = new THREE.Mesh(model(this.morph, this.pattern, false), finish('satin'))
    this.body.castShadow = this.body.receiveShadow = true
    this.object.add(this.body)
  }

  protected pose(a: Animal, s: Scene, dt: number) {
    const half = a.act === 'moult'
    if (half !== this.half) { this.half = half; this.body.geometry = model(this.morph, this.pattern, half) }
    const moving = a.path.length > 0
    this.lift.up = ease(this.lift.up, a.act === 'huddle' ? -0.05 : 0, dt)
    this.lift.pitch = a.act === 'eat' ? Math.sin(s.time * 5 + a.id) * 0.03 - 0.05 : moving ? Math.sin(s.time * 13 + a.id) * 0.012 : 0
    this.settle(0.1)
    if (!s.near) return
    const { size } = this
    const leg = LEGS[this.morph]!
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
        this.spot(side * 0.265, -0.1 + Math.max(0, swing) * 0.03, 0.31 - i * 0.105 + swing * 0.045, p2)
        s.smooth.add(p1, p2, 0.015 * size, 0.007 * size, leg)
      }
    }
  }
}
