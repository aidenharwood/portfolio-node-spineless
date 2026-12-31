import { palette } from './colour.ts'
import * as THREE from 'three'
import { isAdult, morphOf } from '../../game/species.ts'
import type { Animal } from '../../game/types.ts'
import { drawLeg, Leg, pairs, walk } from '../legs.ts'
import { Sculpt, shared } from '../sculpt.ts'
import { Creature, ease, finish, tint, type Scene } from './creature.ts'

const PETALS = [
  { body: '#f6d3de', deep: '#e88fb0', limb: '#f3c3d2', eye: '#d98aa6', mark: '#7e9a52' },
  { body: '#fbf6ee', deep: '#e9dccb', limb: '#f6efe4', eye: '#cbb89f', mark: '#8ea865' },
  { body: '#fbdcbb', deep: '#f0a970', limb: '#f7cda4', eye: '#d98f55', mark: '#8f9a4b' },
  { body: '#f7a98f', deep: '#d9487c', limb: '#f28f86', eye: '#9b2f63', mark: '#b04a52' },
]
const p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), p3 = new THREE.Vector3(), h = new THREE.Vector3(), up = new THREE.Vector3(), inverse = new THREE.Matrix4()
const look = new THREE.Matrix4(), turned = new THREE.Quaternion(), scale = new THREE.Vector3()
const FLY = tint('#3b2c26'), PUPIL = tint('#1d1216')

export class Mantis extends Creature {
  private readonly legs: Leg[]
  private readonly arms: [Leg, Leg]
  private readonly head = new THREE.Group()
  private readonly wings: THREE.Mesh
  private readonly petals: THREE.Mesh[]
  private readonly limb: THREE.Color
  private readonly deep: THREE.Color
  private look = { yaw: 0, pitch: 0 }

  constructor(a: Pick<Animal, 'species' | 'genes'>) {
    super()
    const morph = morphOf(a.genes)
    const paint = palette(a)
    const c = paint ? { body: paint[0], deep: paint[1], limb: paint[2], eye: paint[2], mark: paint[1] } : PETALS[morph]!
    this.limb = tint(c.limb)
    this.deep = tint(c.deep)
    const part = (name: string, make: (s: Sculpt) => void) => {
      const m = new THREE.Mesh(shared(`${a.species}-${morph}${name}`, () => { const s = new Sculpt(); make(s); return s.build() }), finish('petal'))
      m.castShadow = m.receiveShadow = true
      return m
    }
    const pink = tint(c.deep), pale = tint(c.body)
    this.object.add(part('body', (s) => {
      s.tube([[0, 0, -0.06], [0, 0.07, 0.1], [0, 0.17, 0.27]], 0.042, 0.03, (_, out) => out.copy(pale), 10)
      s.blob(0.07, 0.03, 0.055, c.mark, { y: 0.115, z: 0.17, rx: -0.6, detail: 14 })
      // The abdomen curls up behind, in bands
      for (let i = 0; i < 7; i++) {
        const k = i / 6
        s.blob(0.085 + 0.05 * Math.sin(k * 2.6), 0.045 + 0.02 * Math.sin(k * 3), 0.055, (n, out) => out.copy(pale).lerp(pink, Math.max(0, -n.z) * 0.7 + k * 0.15), { z: -0.08 - k * 0.24, y: 0.01 + k * k * 0.17, rx: 0.15 + k * 0.95, detail: 16 })
      }
    }))
    this.wings = part('wings', (s) => {
      for (const side of [1, -1]) {
        s.blob(0.092, 0.015, 0.27, (n, out) => {
          const vein = Math.max(0, Math.cos(28 * (n.z + 0.42 * Math.abs(n.x)))) ** 6
          const edge = 1 - Math.abs(n.y)
          out.copy(pale).lerp(pink, 0.38 * vein + 0.55 * edge)
          if (a.species === 'lined' && Math.abs(n.x) > 0.78) out.set(c.mark)
          if (a.species === 'jewel') {
            const r = Math.hypot(n.x - side * 0.25, (n.z - 0.12) * 2.8)
            if (r < 0.55) out.set(r < 0.36 ? c.limb : '#271e32')
          }
        }, {
          x: side * 0.046, y: 0.1, z: -0.2, rx: 0.32, rz: side * -0.35, detail: 44,
          warp: (n, p) => {
            p.x *= 1 + 0.32 * n.z
            p.y -= 0.024 * n.x ** 2
          },
        })
      }
    })
    this.object.add(this.wings)
    const eyes = tint(c.eye)
    this.head.add(part('head', (s) => {
      if (a.species === 'ghost') {
        s.tube([[0, 0.028, 0], [-0.023, 0.102, 0], [0.015, 0.162, -0.02]], 0.028, 0.004, c.mark)
        s.blob(0.035, 0.054, 0.008, c.body, { y: 0.104, x: -0.012, rz: -0.45 })
      }
      s.blob(0.062, 0.055, 0.036, (_, out) => out.copy(pale), { detail: 24, warp: (n, p) => { p.x *= 1 + 0.51 * n.y } }).blob(0.022, 0.034, 0.022, (_, out) => out.copy(pink), { y: -0.045, z: 0.012, detail: 10 })
      for (const side of [1, -1]) s.blob(0.03, 0.052, 0.034, (n, out) => { out.copy(eyes).lerp(pale, Math.max(0, n.y) * 0.5); if (Math.hypot(n.x * side - 0.25, n.y - 0.1) < 0.26 && n.z > 0) out.copy(PUPIL) }, { x: side * 0.062, y: 0.02, z: 0.004, rz: side * -0.42, detail: 32 })
    }))
    this.head.position.set(0, 0.215, 0.325)
    this.object.add(this.head)
    this.legs = pairs([
      { hip: [0.035, -0.01, 0.0], foot: [0.34, -0.19, 0.16], upper: 0.27, lower: 0.31 },
      { hip: [0.035, -0.01, -0.06], foot: [0.34, -0.19, -0.3], upper: 0.29, lower: 0.35 },
    ])
    const arm = { upper: 0.2, lower: 0.2, group: 0 } as const
    this.arms = [1, -1].map((side) => new Leg({ ...arm, side: side as 1 | -1, hip: [0.035, 0.13, 0.25], foot: [0.05, 0.05, 0.4] })) as [Leg, Leg]
    // The lobes on its thighs that make it a flower
    this.petals = [0, 1, 2, 3].map(() => { const m = part('petal', (s) => s.blob(0.013, 0.078, 0.105, (n, out) => out.copy(pale).lerp(pink, Math.max(0, -n.y) * 0.8), { y: -0.035, detail: 18 })); m.matrixAutoUpdate = false; return m })
  }

  protected pose(a: Animal, s: Scene, dt: number) {
    const { act, t } = a
    const { lift } = this
    const wave = Math.sin
    this.wings.visible = isAdult(a)
    const moulting = act === 'moult'
    lift.side = act === 'sway' ? wave(t * 1.9) * 0.07 : act === 'walk' || act === 'climb' ? wave(s.time * 5) * 0.03 : ease(lift.side, 0, dt)
    lift.roll = act === 'sway' ? wave(t * 1.9 + 0.4) * -0.1 : ease(lift.roll, 0, dt)
    lift.pitch = ease(lift.pitch, act === 'threat' ? 0.55 : act === 'hunt' ? 0.12 : moulting ? -0.5 + wave(t * 1.4) * 0.05 : act === 'lay' ? 0.15 + wave(t * 2.5) * 0.03 : 0, dt)
    lift.up = ease(lift.up, moulting ? 0.1 : 0, dt, 2)
    lift.along = act === 'strike' ? Math.sin(Math.min(1, t / 0.32) * Math.PI) * 0.16 : ease(lift.along, 0, dt)
    this.settle(0.19)
    walk(this.legs, this.frame, this.size, this.surface, s.dt, s.pace, () => null)

    let yaw = wave(s.time * 0.5 + a.id) * 0.5, pitch = 0
    const prey = s.tank.prey.find((x) => x.id === a.target && (act === 'hunt' || act === 'strike'))
    const target = prey ? p3.set(...prey.at) : s.gaze && this.at.distanceTo(s.gaze) < 2.4 ? p3.copy(s.gaze) : null
    if (target && !moulting && act !== 'eat' && act !== 'groom') {
      target.applyMatrix4(inverse.copy(this.frame).invert())
      yaw = THREE.MathUtils.clamp(Math.atan2(target.x, target.z), -1.3, 1.3)
      pitch = THREE.MathUtils.clamp(Math.atan2(target.y - 0.2 * this.size, Math.hypot(target.x, target.z)), -0.8, 0.8)
    }
    this.look.yaw = ease(this.look.yaw, yaw, dt, 7)
    this.look.pitch = ease(this.look.pitch, act === 'eat' || act === 'groom' ? -0.35 : pitch, dt, 7)
    this.head.rotation.set(-this.look.pitch, this.look.yaw, act === 'groom' ? wave(t * 3) * 0.25 : 0)

    const { limb, deep, size } = this
    this.arms.forEach((arm, i) => {
      const side = i ? -1 : 1
      const washing = act === 'groom' && i === Math.floor(t / 3.2) % 2
      const [x, y, z] = act === 'strike' ? [0.03, 0.02, 0.56 - 0.1 * Math.min(1, t / 0.3)]
        : act === 'threat' ? [0.3, 0.32, 0.26]
        : act === 'eat' ? [0.03, 0.15 + wave(t * 4 + i) * 0.012, 0.385]
        : washing ? [0.02, 0.18 + wave(t * 3.6) * 0.035, 0.37]
        : moulting ? [0.05, 0.12, 0.36] : [0.045, 0.13 + wave(s.time * 0.9 + i) * 0.006, 0.335]
      arm.update(this.frame, size, (p, out) => out.copy(p), s.dt, false, h.set(side * x, y, z), s.pace)
      // Folded: thigh hangs forward, shin tucks back against it
      const reach = act === 'strike' || act === 'threat'
      this.spot(side * 0.035, 0.13, 0.25, p1)
      this.spot(side * (reach ? x * 0.35 : 0.055), reach ? 0.06 : 0.02, reach ? 0.34 : 0.3, p2)
      s.smooth.add(p1, p2, 0.022 * size, 0.019 * size, limb)
      this.spot(side * (reach ? x * 0.7 : 0.052), reach ? y * 0.7 + 0.03 : -0.005, reach ? (z + 0.34) / 2 : 0.44, p3)
      s.smooth.add(p2, p3, 0.034 * size, 0.022 * size, deep)
      s.smooth.add(p3, arm.foot, 0.017 * size, 0.005 * size, limb)
      // Teeth face inward along the folding forearm.
      for (let tooth = 1; tooth <= 5; tooth++) {
        p1.lerpVectors(p3, arm.foot, tooth / 7)
        h.copy(p1).lerp(p2, tooth % 2 ? 0.23 : 0.16)
        s.smooth.add(p1, h, 0.006 * size, 0.001 * size, deep)
      }
    })
    if (a.carry && act === 'eat') { this.spot(-0.05, 0.155, 0.4, p1); this.spot(0.05, 0.15, 0.4, p2); s.smooth.add(p1, p2, 0.024, 0.018, FLY) }

    this.legs.forEach((leg, i) => {
      const petal = this.petals[i]!
      const gone = a.lost.includes(i + 2)
      petal.visible = !gone && a.species !== 'asian'
      if (gone) return
      drawLeg(leg, s.smooth, size, 0.016, [[1, 0.013, limb], [1.6, 0.009, limb], [2, 0.006, deep]])
      if (!petal.visible) return
      if (!petal.parent && this.object.parent) this.object.parent.add(petal)
      leg.at(0.6, p1)
      up.setFromMatrixColumn(this.frame, 1)
      look.lookAt(leg.knee, leg.hip, up)
      petal.matrix.compose(p1, turned.setFromRotationMatrix(look), scale.setScalar(size))
    })
    for (const side of [1, -1]) {
      this.head.updateMatrix()
      p1.set(side * 0.02, 0.045, 0.02).applyMatrix4(this.head.matrix).multiplyScalar(size).applyMatrix4(this.frame)
      p2.set(side * (0.07 + wave(s.time * 2.3 + side) * 0.02), 0.2, 0.1 + wave(s.time * 1.7 + side * 2) * 0.03).applyMatrix4(this.head.matrix).multiplyScalar(size).applyMatrix4(this.frame)
      s.smooth.add(p1, p2, 0.004 * size, 0.0015 * size, deep)
    }
  }

  dispose() { for (const p of this.petals) p.removeFromParent() }
}
