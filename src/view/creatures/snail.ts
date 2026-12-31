import { palette } from './colour.ts'
import * as THREE from 'three'
import { HOMES, topAt } from '../../game/decor.ts'
import { morphOf } from '../../game/species.ts'
import type { Animal } from '../../game/types.ts'
import { lumps, Sculpt, shared } from '../sculpt.ts'
import { Creature, ease, finish, tint, type Scene } from './creature.ts'
import { Trail } from './trail.ts'

const COATS = [
  { shell: '#c99a5b', stripe: '#4f2a17', skin: '#7d6552', rim: '#b39a80' },
  { shell: '#f0d28e', stripe: '#e0b465', skin: '#7d6552', rim: '#b39a80' },
  { shell: '#c99a5b', stripe: '#4f2a17', skin: '#ece0c8', rim: '#fff6e2' },
  { shell: '#f3dba0', stripe: '#e6c078', skin: '#f0e5cf', rim: '#fff8e8' },
]
const ROWS = 32, SIDES = 24
const p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), up = new THREE.Vector3(), along = new THREE.Vector3(), side = new THREE.Vector3(), centre = new THREE.Vector3()
const m = new THREE.Matrix4(), tilt = new THREE.Quaternion(), turned = new THREE.Quaternion(), scale = new THREE.Vector3()
const EYE = tint('#1a1412')

/** A shell that widens as it winds, with the point at +y */
function shell(animal: Pick<Animal, 'species' | 'genes'>) {
  const morph = morphOf(animal.genes)
  const paint = palette(animal)
  const c = COATS[morph]!
  return shared(`shell-${animal.species}-${morph}`, () => {
    const turns = 5.4, steps = 620, round = 32
    const at: number[] = [], colour: number[] = [], index: number[] = []
    const base = tint(paint?.[0] ?? c.shell), stripe = tint(paint?.[1] ?? c.stripe), out = new THREE.Color()
    for (let i = 0; i <= steps; i++) {
      const k = i / steps, a = -k * turns * Math.PI * 2
      const grow = Math.exp(-k * 3.5)
      const r = 0.155 * grow, h = (paint ? 0.26 : 0.52) * (1 - grow), tube = 0.185 * grow + 0.002
      for (let j = 0; j <= round; j++) {
        const b = (j / round) * Math.PI * 2
        const rib = Math.cos(a * 25 + Math.sin(b) * 1.4)
        const width = tube * (1 + 0.009 * rib + (i === 0 ? 0.045 : 0))
        const out1 = r + Math.cos(b) * width
        at.push(Math.cos(a) * out1, h + Math.sin(b) * width * 1.3, Math.sin(a) * out1)
        // Flames run across each turn, and bunch up towards the point
        const flame = lumps(a * 2.3 + Math.sin(b * 2) * 0.5, Math.sin(b) * 1.4, Math.cos(b) + 3) + 0.3 * Math.sin(a * 5.2 + Math.sin(b) * 1.2)
        out.copy(base).lerp(stripe, THREE.MathUtils.smoothstep(flame, 0.02, 0.22) * 0.94)
        if (animal.species === 'grove') out.copy(base).lerp(stripe, THREE.MathUtils.smoothstep(Math.cos(6 * b), 0.17, 0.82))
        if (animal.species === 'dune') out.copy(base).lerp(stripe, 0.74 * THREE.MathUtils.smoothstep(Math.cos(9 * b + flame), 0.78, 0.99))
        if (animal.species === 'roman') out.copy(base).lerp(stripe, 0.25 + 0.19 * Math.cos(4 * b) + 0.1 * flame)
        if (animal.species === 'whiteLip') out.copy(base).lerp(stripe, THREE.MathUtils.smoothstep(Math.cos(5 * b), 0.62, 0.93))
        if (animal.species === 'garden') out.lerp(stripe, 0.42 * Math.max(0, Math.cos(b * 5)))
        out.multiplyScalar(0.82 + 0.15 * rib)
        out.lerp(base, k * k * 0.6)
        if (i < 2) out.set(animal.species === 'whiteLip' ? '#fffdf3' : '#ebcc99')
        out.toArray(colour, colour.length)
      }
    }
    for (let i = 0; i < steps; i++) for (let j = 0; j < round; j++) { const q = i * (round + 1) + j, n = q + round + 1; index.push(q, q + 1, n, q + 1, n + 1, n) }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3))
    g.setIndex(index)
    g.computeVertexNormals()
    return g
  })
}

export class Snail extends Creature {
  private trail: Trail | null = null
  private long = 0
  private readonly body: THREE.Mesh
  private readonly shell: THREE.Mesh
  private readonly door: THREE.Mesh
  private readonly skin: THREE.Color
  private out = 1
  private eyes = 0

  constructor(a: Pick<Animal, 'genes' | 'species'>) {
    super()
    const morph = morphOf(a.genes)
    const c = COATS[morph]!
    this.skin = tint(palette(a)?.[2] ?? c.skin)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((ROWS + 1) * (SIDES + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage))
    const colour = new Float32Array((ROWS + 1) * (SIDES + 1) * 3), rim = tint(c.rim), mix = new THREE.Color()
    const index: number[] = []
    for (let i = 0; i <= ROWS; i++) for (let j = 0; j <= SIDES; j++) {
      const b = j / SIDES, n = i * (SIDES + 1) + j
      // Knobbly on top, paler round the edge of the foot
      const knob = Math.sin(i * 2.9 + (j % 2) * 1.5) * 0.12 + lumps(i, j, 2) * 0.1
      mix.copy(this.skin).lerp(rim, THREE.MathUtils.smoothstep(Math.abs(b - 0.32) * 2, 0.55, 0.75) * 0.8).multiplyScalar(1 + knob)
      mix.toArray(colour, n * 3)
      if (i < ROWS && j < SIDES) index.push(n, n + SIDES + 1, n + 1, n + 1, n + SIDES + 1, n + SIDES + 2)
    }
    g.setAttribute('color', new THREE.BufferAttribute(colour, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(colour.length), 3).setUsage(THREE.DynamicDrawUsage))
    g.setIndex(index)
    this.body = new THREE.Mesh(g, SLIMY)
    this.body.frustumCulled = false
    this.body.matrixAutoUpdate = false
    this.shell = new THREE.Mesh(shell(a), SHELL)
    this.shell.matrixAutoUpdate = false
    this.door = new THREE.Mesh(shared('door', () => new Sculpt().blob(0.165, 0.21, 0.02, '#efe6d2', { detail: 16 }).build()), finish('satin'))
    this.door.position.set(0.155, 0, 0.012)
    this.shell.add(this.door)
    for (const x of [this.body, this.shell]) x.castShadow = x.receiveShadow = true
  }

  protected pose(a: Animal, s: Scene, dt: number) {
    const { size, at } = this
    if (!this.body.parent && this.object.parent) this.object.parent.add(this.body, this.shell)
    const { w, d, h } = HOMES[s.tank.home]
    const long = size * 1.05
    up.set(0, 1, 0).applyQuaternion(this.turn)
    along.set(0, 0, 1).applyQuaternion(this.turn)
    if (!this.trail || Math.abs(this.long - long) > 0.02) {
      this.trail = new Trail(long + 0.1, 0.02)
      this.long = long
      this.trail.fill(at, along.clone().negate(), up, p => {
        const pad = size * 0.17
        p.x = THREE.MathUtils.clamp(p.x, pad - w / 2, w / 2 - pad)
        p.z = THREE.MathUtils.clamp(p.z, pad - d / 2, d / 2 - pad)
        p.y = THREE.MathUtils.clamp(p.y, topAt(s.tank, p.x, p.z), h - 0.025)
      })
    }
    this.trail.push(at, up)
    const { act, t } = a
    const shut = act === 'sealed' || act === 'shy'
    this.out = ease(this.out, shut ? 0 : 1, dt, shut ? 5 : 0.9)
    this.eyes = ease(this.eyes, shut ? 0 : act === 'rest' ? 0.35 : act === 'eat' ? 0.55 : 1, dt, 1.6)
    this.door.visible = act === 'sealed' && this.out < 0.2
    this.settle(0)

    // The body: a soft wedge along where it's been, rippling underneath
    const { out } = this
    const pos = this.body.geometry.getAttribute('position') as THREE.BufferAttribute
    const raised = act === 'stare' ? 0.17 + Math.sin(s.time * 0.7) * 0.03 : act === 'eat' ? 0.03 + Math.sin(t * 5) * 0.012 : 0.05
    const mid = 0.52
    for (let i = 0; i <= ROWS; i++) {
      const k = i / ROWS
      const back = mid + (k - mid) * (0.12 + 0.88 * out)
      this.trail.sample(back * long, at, centre, up)
      this.trail.sample(Math.min(1, back + 0.03) * long, at, p2)
      along.subVectors(centre, p2)
      if (along.lengthSq() < 1e-8) along.set(0, 0, 1).applyQuaternion(this.turn)
      along.normalize()
      side.crossVectors(up, along).normalize()
      const neck = Math.max(0, 1 - k / 0.3)
      const wide = size * (0.055 + 0.105 * Math.sin(Math.min(1, k * 1.25 + 0.16) * Math.PI) ** 0.7) * (k > 0.97 ? 0.35 : 1) * (0.35 + 0.65 * out) * (i === 0 ? 0.45 : 1)
      const tall = size * (0.05 + 0.115 * Math.sin(Math.min(1, k * 1.05 + 0.22) * Math.PI)) * (0.3 + 0.7 * out) * (i === 0 ? 0.5 : 1)
      const sway = Math.sin(s.time * 0.9 + a.id) * 0.03 * neck * size * out
      centre.addScaledVector(up, raised * size * neck * neck * out).addScaledVector(side, sway)
      const ripple = Math.sin(k * 34 + s.time * 5) * 0.004 * size
      for (let j = 0; j <= SIDES; j++) {
        const b = (j / SIDES) * Math.PI * 2
        // Flat underneath, round on top
        const x = Math.cos(b), y = Math.sin(b)
        const lift = y > 0 ? y ** 0.85 * tall * (1 + 0.036 * Math.cos(2.8 * i + (j % 2) * 2.1)) : y * 0.012 * size + ripple
        p1.copy(centre).addScaledVector(side, -x * wide * (y > 0 ? 1 - y * 0.12 : 1.06)).addScaledVector(up, lift + 0.014 * size)
        pos.setXYZ(i * (SIDES + 1) + j,
          THREE.MathUtils.clamp(p1.x, -w / 2, w / 2),
          THREE.MathUtils.clamp(p1.y, 0, h),
          THREE.MathUtils.clamp(p1.z, -d / 2, d / 2))
      }
    }
    pos.needsUpdate = true
    this.body.geometry.computeVertexNormals()

    // The shell rides over the middle, dragged a little behind each heave
    this.trail.sample(mid * long, at, centre, up)
    this.trail.sample((mid + 0.08) * long, at, p2)
    along.subVectors(centre, p2).normalize()
    side.crossVectors(up, along).normalize()
    m.makeBasis(side, up, along)
    turned.setFromRotationMatrix(m)
    tilt.setFromEuler(TILT.set(-1.2 + Math.sin(s.time * 1.4 + a.id) * 0.02 * out, Math.PI + 0.5, 0))
    centre.addScaledVector(up, size * (0.185 + 0.03 * out)).addScaledVector(along, size * 0.12)
    const margin = size * 0.26
    centre.x = THREE.MathUtils.clamp(centre.x, margin - w / 2, w / 2 - margin)
    centre.z = THREE.MathUtils.clamp(centre.z, margin - d / 2, d / 2 - margin)
    centre.y = Math.min(centre.y, h - margin)
    this.shell.matrix.compose(centre, turned.multiply(tilt), scale.setScalar(size * 0.94))
    this.shell.matrixWorldNeedsUpdate = true

    // Tentacles, long pair and short pair
    if (this.out < 0.4) return
    this.trail.sample(0.03 * long, at, centre, up)
    along.set(0, 0, 1).applyQuaternion(this.turn)
    side.crossVectors(up, along).normalize()
    centre.addScaledVector(up, (raised + 0.075) * size)
    for (const sd of [1, -1]) {
      const feel = Math.sin(s.time * 0.8 + sd * 1.4 + a.id)
      const l = (0.05 + 0.2 * this.eyes) * size
      p1.copy(centre).addScaledVector(side, sd * 0.03 * size)
      p2.copy(p1).addScaledVector(up, l * 0.85).addScaledVector(along, l * (0.55 + feel * 0.12)).addScaledVector(side, sd * l * (0.34 + feel * 0.08))
      s.smooth.add(p1, p2, 0.02 * size, 0.011 * size, this.skin)
      s.smooth.add(p2, p2, 0.017 * size, 0.017 * size, this.skin)
      p1.copy(p2).addScaledVector(up, 0.009 * size).addScaledVector(along, 0.005 * size)
      s.smooth.add(p1, p1, 0.011 * size, 0.011 * size, EYE)
      p1.copy(centre).addScaledVector(up, -0.055 * size).addScaledVector(side, sd * 0.03 * size).addScaledVector(along, 0.02 * size)
      p2.copy(p1).addScaledVector(along, 0.075 * size * (0.6 + 0.4 * this.eyes)).addScaledVector(up, (-0.025 + feel * 0.015) * size).addScaledVector(side, sd * 0.02 * size)
      s.smooth.add(p1, p2, 0.012 * size, 0.009 * size, this.skin)
    }
  }

  dispose() { this.body.removeFromParent(); this.shell.removeFromParent(); this.body.geometry.dispose() }
}
const TILT = new THREE.Euler()
const SLIMY = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.6, clearcoat: 0.45, clearcoatRoughness: 0.3, side: THREE.DoubleSide })
const SHELL = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.25, side: THREE.DoubleSide })
