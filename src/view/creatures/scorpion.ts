import { palette } from './colour.ts'
import * as THREE from 'three'
import { morphOf } from '../../game/species.ts'
import type { Animal } from '../../game/types.ts'
import { drawLeg, Leg, pairs, walk } from '../legs.ts'
import { lumps, Sculpt, shared } from '../sculpt.ts'
import { Creature, ease, eye, finish, tint, type Scene } from './creature.ts'

const SHELLS = [
  { body: '#14161a', edge: '#2d3036', limb: '#1a1b1f', claw: '#221c1d' },
  { body: '#3a4024', edge: '#666c3c', limb: '#4b4f2c', claw: '#433f22' },
  { body: '#4e2114', edge: '#8a4122', limb: '#6b2e18', claw: '#7a2f16' },
  { body: '#17234f', edge: '#38508f', limb: '#1e2c5e', claw: '#22357a' },
]
const p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), p3 = new THREE.Vector3(), h = new THREE.Vector3()
const PALE = tint('#efe3cf'), MEAL = tint('#8a6a3c')

export class Scorpion extends Creature {
  private readonly legs: Leg[]
  private readonly claws: [Leg, Leg]
  private readonly hands: THREE.Mesh[]
  private readonly limb: THREE.Color
  private readonly claw: THREE.Color
  private curl = 0.5
  private gape = 0.2

  private readonly tail: THREE.Color

  constructor(a: Pick<Animal, 'species' | 'genes'>) {
    super()
    const morph = morphOf(a.genes)
    const paint = palette(a)
    const c = paint ? { body: paint[0], edge: paint[1], limb: paint[2], claw: paint[1] } : SHELLS[morph]!
    this.tail = tint(c.body)
    this.limb = tint(c.limb)
    this.claw = tint(c.claw)
    const body = new THREE.Mesh(shared(`${a.species}-${morph}`, () => {
      const s = new Sculpt()
      s.blob(0.115, 0.062, 0.13, c.body, { z: 0.17, bump: (n) => -0.18 * Math.max(0, n.z) * Math.exp(-n.x * n.x * 18) })
      // Seven plates, each tucked under the one in front
      for (let i = 0; i < 7; i++) {
        const k = i / 6, w = 0.122 - 0.05 * Math.max(0, k - 0.45)
        s.blob(w, 0.058 - k * 0.012, 0.048, (n, out) => {
          const ridge = Math.abs(Math.abs(n.x) - 0.54) < 0.08
          out.set(ridge || n.z < -0.4 ? c.edge : c.body)
          out.multiplyScalar(0.9 + 0.3 * lumps(n.x * 14, i, n.z * 7))
        }, {
          z: 0.075 - i * 0.05, y: 0.004, rx: 0.2, detail: 28,
          warp: (n, p) => {
            p.z -= 0.024 * n.x ** 4
            p.y += 0.005 * Math.cos(12 * n.x) * n.y
          },
        })
      }
      s.blob(0.03, 0.03, 0.05, c.body, { x: 0.03, y: -0.01, z: 0.3, detail: 10 }).blob(0.03, 0.03, 0.05, c.body, { x: -0.03, y: -0.01, z: 0.3, detail: 10 })
      return s.build()
    }), finish('glowing'))
    body.castShadow = body.receiveShadow = true
    this.object.add(body, eye(0.012, 0.012, 0.06, 0.19, false), eye(0.012, -0.012, 0.06, 0.19, false))
    this.legs = pairs([
      { hip: [0.075, -0.02, 0.2], foot: [0.27, -0.09, 0.33], upper: 0.17, lower: 0.2 },
      { hip: [0.085, -0.02, 0.15], foot: [0.34, -0.09, 0.16], upper: 0.19, lower: 0.23 },
      { hip: [0.085, -0.02, 0.1], foot: [0.35, -0.09, -0.04], upper: 0.2, lower: 0.25 },
      { hip: [0.075, -0.02, 0.05], foot: [0.31, -0.09, -0.27], upper: 0.23, lower: 0.28 },
    ])
    const arm = { hip: [0.075, 0, 0.26], foot: [0.22, 0, 0.46], upper: 0.17, lower: 0.17, group: 0 } as const
    this.claws = [new Leg({ ...arm, hip: [...arm.hip], foot: [...arm.foot], side: 1 }), new Leg({ ...arm, hip: [...arm.hip], foot: [...arm.foot], side: -1 })]
    // The hand of each claw, pointing along +z, with the fixed finger
    const hand = shared(`claw-${a.species}-${morph}`, () => new Sculpt()
      .blob(a.species === 'desert' ? 0.05 : a.species === 'gold' || a.species === 'forest' ? 0.096 : 0.078, 0.051, 0.111, (n, out) => {
        out.set(c.claw).multiplyScalar(1 + 0.36 * lumps(n.x * 13, n.y * 13, n.z * 14))
      }, { z: 0.06, detail: 32, bump: (n) => 0.04 * Math.cos(n.x * 16) + 0.035 * lumps(n.x * 13, n.y * 13, n.z * 14) })
      .tube([[0, 0.044, 0.005], [0.02, 0.051, 0.06], [0.036, 0.024, 0.14]], 0.007, 0.003, c.edge)
      .tube([[0.03, 0, 0.12], [0.045, 0, 0.19], [0.022, 0, 0.27]], 0.03, 0.006, c.claw).build())
    this.hands = [1, -1].map(() => { const m = new THREE.Mesh(hand, finish('glowing')); m.castShadow = true; m.matrixAutoUpdate = false; return m })
  }

  protected pose(a: Animal, s: Scene, dt: number) {
    const { act, t } = a
    const { lift } = this
    const wave = Math.sin
    const angry = act === 'threat' || act === 'strike'
    lift.pitch = ease(lift.pitch, act === 'threat' ? 0.24 : act === 'dig' ? -0.2 : act === 'drink' ? -0.12 : 0, dt)
    lift.up = ease(lift.up, act === 'threat' ? 0.05 : act === 'hide' || act === 'moult' ? -0.03 : 0, dt)
    lift.along = act === 'strike' ? Math.sin(Math.min(1, t / 0.32) * Math.PI) * 0.2 : act === 'court' ? wave(t * 0.9) * 0.16 : act === 'dig' ? wave(t * 3) * 0.02 : ease(lift.along, 0, dt)
    this.settle(0.095)
    walk(this.legs, this.frame, this.size, this.surface, s.dt, s.pace, (i) => {
      const side = i % 2 ? -1 : 1
      if (act === 'dig' && i < 4 && Math.floor(t / 2.4) % 2 === (i >> 1)) return h.set(side * (0.12 + wave(t * 13) * 0.05), -0.08 + Math.max(0, wave(t * 13)) * 0.05, 0.3 - i * 0.03)
      return null
    })
    this.legs.forEach((leg, i) => { if (!a.lost.includes(i)) drawLeg(leg, s.smooth, this.size, 0.022, [[1, 0.02, this.limb], [1.5, 0.014, this.limb], [2, 0.006, this.limb]], 1) })

    // Claws
    this.gape = ease(this.gape, angry ? 0.75 : act === 'eat' ? 0.1 : 0.25 + 0.1 * wave(s.time * 0.8 + a.id), dt, 10)
    this.claws.forEach((arm, i) => {
      const side = i ? -1 : 1
      const [x, y, z] = act === 'threat' ? [0.3, 0.17, 0.42] : act === 'strike' ? [0.09, 0.02, 0.52] : act === 'eat' ? [0.09 + wave(t * 3 + i) * 0.02, 0, 0.36] : act === 'court' ? [0.17, 0.05, 0.5] : act === 'dig' ? [0.24, 0, 0.36] : [0.22 + wave(s.time * 0.6 + i * 2) * 0.012, 0.015, 0.46]
      arm.update(this.frame, this.size, (p, out) => out.copy(p), s.dt, false, h.set(side * x, y, z), s.pace)
      drawLeg(arm, s.smooth, this.size, 0.026, [[1, 0.03, this.limb], [2, 0.028, this.claw]], 1)
      const hand = this.hands[i]!
      const inward = act === 'eat' ? -1.1 : angry ? -0.15 : -0.35
      this.spot(side * (x + Math.sin(inward) * 0.3), y + (act === 'threat' ? 0.12 : -0.01), z + Math.cos(inward) * 0.3, p1)
      up.setFromMatrixColumn(this.frame, 1)
      look.lookAt(p1, arm.foot, up)
      hand.matrix.compose(arm.foot, turned.setFromRotationMatrix(look), scale.set(this.size * side, this.size, this.size))
      if (!hand.parent && this.object.parent) this.object.parent.add(hand)
      // The finger that moves
      const finger = (px: number, pz: number, out: THREE.Vector3) => out.set(px, 0.004, pz).applyMatrix4(hand.matrix)
      const g = this.gape * 0.09
      finger(-0.03, 0.11, p1); finger(-0.045 - g, 0.19, p2); finger(-0.004 - g * 0.9, 0.262, p3)
      s.smooth.add(p1, p2, 0.026 * this.size, 0.017 * this.size, this.claw, 1)
      s.smooth.add(p2, p3, 0.017 * this.size, 0.005 * this.size, this.claw, 1)
    })

    // The tail, a joint at a time
    this.curl = ease(this.curl, act === 'threat' ? 1 : act === 'strike' ? 1.06 : act === 'hide' || act === 'moult' ? 0.12 : act === 'walk' ? 0.55 : 0.4, dt, 6)
    let angle = Math.PI - 0.12 - this.curl * 0.55
    let ty = 0.01, tz = -0.25
    const side = (1 - this.curl) * 0.5
    let tx = 0, bend = 0
    this.spot(tx, ty, tz, p1)
    for (let i = 0; i < 5; i++) {
      const l = [0.075, 0.08, 0.085, 0.09, 0.105][i]! * (a.species === 'desert' ? 1.26 : 1)
      tz += Math.cos(angle) * l
      ty += Math.sin(angle) * l
      tx += Math.sin(bend) * l * side
      bend += 0.35
      angle -= this.curl * 0.62 + wave(s.time * 1.2 + i * 0.5) * 0.012
      this.spot(tx, ty, tz, p2)
      const r = (0.041 - i * 0.002) * this.size
      const darkTail = a.species === 'yellowTail'
      p3.lerpVectors(p1, p2, 0.56)
      s.smooth.add(p1, p3, r * 0.65, r, darkTail ? this.tail : this.limb, 1)
      s.smooth.add(p3, p2, r, r * 0.58, darkTail ? this.tail : this.claw, 1)
      p1.copy(p2)
    }
    this.spot(tx, ty + Math.sin(angle) * 0.05, tz + Math.cos(angle) * 0.05, p2)
    s.smooth.add(p1, p2, 0.024 * this.size, 0.034 * this.size, this.claw, 1)
    this.spot(tx, ty + Math.sin(angle - 0.7) * 0.11, tz + Math.cos(angle - 0.7) * 0.11, p3)
    p1.lerpVectors(p2, p3, 0.5)
    p1.addScaledVector(up.setFromMatrixColumn(this.frame, 1), 0.014 * this.size)
    s.smooth.add(p2, p1, 0.017 * this.size, 0.009 * this.size, this.limb, 1)
    s.smooth.add(p1, p3, 0.009 * this.size, 0.001 * this.size, this.limb, 1)

    // Young, riding
    if (a.riders) for (let i = 0; i < 9; i++) {
      const rx = ((i % 3) - 1) * 0.062, rz = 0.16 - Math.floor(i / 3) * 0.1 + (i % 2) * 0.02, turn = i * 1.9 + wave(s.time * 0.7 + i) * 0.15
      const sx = Math.sin(turn) * 0.026, sz = Math.cos(turn) * 0.026
      this.spot(rx - sx, 0.075, rz - sz, p1); this.spot(rx + sx, 0.078, rz + sz, p2)
      s.smooth.add(p1, p2, 0.017 * this.size, 0.02 * this.size, PALE, 0.4)
      this.spot(rx - sx * 2, 0.1, rz - sz * 2, p3)
      s.smooth.add(p1, p3, 0.009 * this.size, 0.005 * this.size, PALE, 0.4)
      for (const k of [1, -1]) { this.spot(rx + sx * 1.7 + sz * k, 0.08, rz + sz * 1.7 - sx * k, p3); s.smooth.add(p2, p3, 0.008 * this.size, 0.009 * this.size, PALE, 0.4) }
    }
    if (a.carry && act === 'eat') { this.spot(-0.04, -0.01, 0.36, p1); this.spot(0.04, 0, 0.37, p2); s.smooth.add(p1, p2, 0.05, 0.036, MEAL) }
  }

  dispose() { for (const hand of this.hands) hand.removeFromParent() }
}
const up = new THREE.Vector3(), look = new THREE.Matrix4(), turned = new THREE.Quaternion(), scale = new THREE.Vector3()
