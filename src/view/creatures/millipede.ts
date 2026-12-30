import { palette } from './colour.ts'
import * as THREE from 'three'
import { HOMES, soilAt, topAt } from '../../game/decor.ts'
import { morphOf } from '../../game/species.ts'
import type { Animal } from '../../game/types.ts'
import { Creature, ease, tint, type Scene } from './creature.ts'
import { Trail } from './trail.ts'

const RINGS = 46
const COATS = [
  { ring: '#1b1718', seam: '#3d2f2c', leg: '#6b3a2c' },
  { ring: '#4a2a1b', seam: '#7d4e31', leg: '#a86a40' },
  { ring: '#211a1b', seam: '#4a2a28', leg: '#e0442c' },
  { ring: '#1c1819', seam: '#f1b6c8', leg: '#f3d35c' },
].map((c) => ({ ring: tint(c.ring), seam: tint(c.seam), leg: tint(c.leg) }))
const PALE = tint('#d9c7ae'), EYE = tint('#0d0a0a')

const p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), foot = new THREE.Vector3(), up = new THREE.Vector3(), along = new THREE.Vector3(), side = new THREE.Vector3()

export class Millipede extends Creature {
  private trail: Trail | null = null
  private long = 0
  private readonly rings = Array.from({ length: RINGS + 1 }, () => new THREE.Vector3())
  private readonly ups = Array.from({ length: RINGS + 1 }, () => new THREE.Vector3(0, 1, 0))
  private readonly coat: (typeof COATS)[number]
  private coil = 0
  private stride = 0
  private readonly last = new THREE.Vector3()
  private readonly ring = new THREE.Color()

  constructor(a: Pick<Animal, 'genes' | 'species'>) {
    super()
    const paint = palette(a)
    this.coat = paint ? { ring: tint(paint[0]), seam: tint(paint[1]), leg: tint(paint[2]) } : COATS[morphOf(a.genes)]!
  }

  protected pose(a: Animal, s: Scene, dt: number) {
    const { size, at } = this
    const { tank } = s
    const { w, d } = HOMES[tank.home]
    up.set(0, 1, 0).applyQuaternion(this.turn)
    if (!this.trail || Math.abs(this.long - size) > 0.01) {
      this.trail = new Trail(size)
      this.long = size
      along.set(0, 0, -1).applyQuaternion(this.turn)
      this.trail.fill(at, along, up, (p) => {
        p.x = THREE.MathUtils.clamp(p.x, -w / 2 + 0.12, w / 2 - 0.12)
        p.z = THREE.MathUtils.clamp(p.z, -d / 2 + 0.12, d / 2 - 0.12)
        if (a.site.on === 'ground') p.y = topAt(tank, p.x, p.z)
      })
      this.last.copy(at)
    }
    this.trail.push(at, up)
    this.stride += this.last.distanceTo(at) * 15
    this.last.copy(at)
    this.object.matrixAutoUpdate = false
    this.settle(0)

    const curled = a.act === 'coil' || a.act === 'moult'
    this.coil = ease(this.coil, curled ? 1 : 0, dt, curled ? 3 : 1.2)
    const r = size * (a.species === 'bumblebee' ? 0.044 : a.species === 'ivory' ? 0.039 : 0.034)
    const gap = size / RINGS
    // Tail outermost, head tucked in the middle
    let angle = 0, radius = r * 1.6
    this.trail.sample(size * 0.3, at, p2)
    const cx = p2.x, cz = p2.z
    for (let i = 0; i <= RINGS; i++) {
      this.trail.sample(i * gap, at, this.rings[i]!, this.ups[i]!)
      if (this.coil > 0.01) {
        // Uncoils from the head back
        const mine = THREE.MathUtils.clamp(curled ? this.coil * 1.6 - (i / RINGS) * 0.6 : this.coil * 1.6 - (1 - i / RINGS) * 0.6, 0, 1)
        p1.set(cx + Math.cos(angle) * radius, 0, cz + Math.sin(angle) * radius)
        p1.y = topAt(tank, p1.x, p1.z)
        this.rings[i]!.lerp(p1, THREE.MathUtils.smoothstep(mine, 0, 1))
        angle += gap / radius
        radius += (r * 2.15 * gap) / (radius * Math.PI * 2)
      }
    }
    if (a.act === 'court') for (let i = 0; i <= RINGS; i++) {
      along.subVectors(this.rings[Math.min(RINGS, i + 1)]!, this.rings[Math.max(0, i - 1)]!).normalize()
      side.crossVectors(this.ups[i]!, along)
      const turn = i * 0.42 + a.t * 0.5 + (a.sex === 'm' ? Math.PI : 0)
      this.rings[i]!.addScaledVector(side, Math.cos(turn) * r * 1.1).addScaledVector(this.ups[i]!, Math.max(0, Math.sin(turn)) * r * 1.9)
    }

    const { coat } = this
    this.ring.copy(coat.ring)
    if (a.act === 'moult' || a.moult?.phase === 'soft') this.ring.lerp(PALE, 0.75)
    for (let i = 0; i < RINGS; i++) {
      const a0 = this.rings[i]!, a1 = this.rings[i + 1]!
      const k = i / RINGS
      const thick = r * (i === 0 ? 0.86 : k > 0.93 ? 1 - (k - 0.93) * 8 : 1)
      const u = this.ups[i]!
      p1.copy(a0).addScaledVector(u, r * 1.35)
      p2.copy(a1).addScaledVector(u, r * 1.35)
      const deep = p1.y < soilAt(tank, p1.x, p1.z) - r * 1.6
      if (deep && !s.below) continue
      s.smooth.add(p1, p2, thick, thick * 0.93, this.ring)
      along.subVectors(a0, a1).normalize()
      p2.lerpVectors(p1, p2, 0.5)
      foot.copy(p2).addScaledVector(along, gap * 0.13)
      const rim = thick * (a.species === 'ivory' ? 0.99 : a.species === 'bumblebee' ? 1 : 1.035)
      s.smooth.add(p2, foot, rim, rim, coat.seam)
      if (i < 2 || k > 0.95 || (!s.near && i % 2)) continue
      side.crossVectors(u, along).normalize()
      for (const sd of [1, -1]) for (const half of [0.2, 0.7]) {
        const beat = Math.sin(this.stride - (i + half) * 0.62)
        const tucked = this.coil > 0.5 ? 0.35 : 1
        p1.copy(a0).lerp(a1, half).addScaledVector(u, r * 0.75).addScaledVector(side, sd * r * 0.5)
        foot.copy(a0).lerp(a1, half).addScaledVector(side, sd * r * (0.9 + 1.15 * tucked)).addScaledVector(along, beat * gap * 0.85).addScaledVector(u, Math.max(0, Math.cos(this.stride - (i + half) * 0.62)) * r * 0.45 + r * 0.05)
        s.smooth.add(p1, foot, r * 0.15, r * 0.07, coat.leg)
      }
    }
    // Face
    along.subVectors(this.rings[0]!, this.rings[1]!).normalize()
    side.crossVectors(this.ups[0]!, along).normalize()
    p1.copy(this.rings[0]!).addScaledVector(this.ups[0]!, r * 1.2)
    p2.copy(p1).addScaledVector(along, r * 0.55)
    s.smooth.add(p1, p2, r * 0.9, r * 0.72, this.ring)
    for (const sd of [1, -1]) {
      const feel = Math.sin(s.time * 6 + sd)
      p1.copy(p2).addScaledVector(side, sd * r * 0.67).addScaledVector(this.ups[0]!, r * 0.32)
      foot.copy(p1).addScaledVector(side, sd * r * 1.1).addScaledVector(along, r * (1.4 + feel * 0.25)).addScaledVector(this.ups[0]!, r * (-0.6 + feel * 0.35))
      const elbow = up.lerpVectors(p1, foot, 0.55).addScaledVector(this.ups[0]!, r * 0.34)
      s.smooth.add(p1, elbow, r * 0.17, r * 0.13, coat.leg)
      s.smooth.add(elbow, foot, r * 0.13, r * 0.09, coat.leg)
      s.smooth.add(foot, foot, r * 0.14, r * 0.14, coat.leg)
      s.smooth.add(p1, p1, r * 0.17, r * 0.17, EYE)
    }
  }
}
