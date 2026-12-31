import { palette } from './colour.ts'
import * as THREE from 'three'
import { groupOf, morphOf } from '../../game/species.ts'
import type { Animal } from '../../game/types.ts'
import { drawLeg, Leg, pairs, walk, type LegShape } from '../legs.ts'
import { lumps, Sculpt, shared } from '../sculpt.ts'
import { Creature, ease, eye, finish, tint, type Scene } from './creature.ts'

interface Coat { body: string; plate: string; edge: string; hair: string; leg: string; knee: string; band: string; spot?: string; fang?: string }
const RED_KNEES: Coat[] = [
  { body: '#221a19', plate: '#4a372c', edge: '#d9a878', hair: '#8d6a58', leg: '#231b1a', knee: '#e2571e', band: '#d99a63' },
  { body: '#35302f', plate: '#4d4847', edge: '#9d9794', hair: '#8f8a88', leg: '#3a3534', knee: '#8b8583', band: '#6f6967' },
  { body: '#6a4524', plate: '#9a6a34', edge: '#edc27c', hair: '#c79a5c', leg: '#714b28', knee: '#f2b544', band: '#e6c07e' },
  { body: '#8f8fa6', plate: '#b7b5c9', edge: '#eceaf4', hair: '#d5d3e4', leg: '#9a99b2', knee: '#efeaff', band: '#c5c3d8' },
]
const REGALS: Coat[] = [
  { body: '#17161a', plate: '#17161a', edge: '#17161a', hair: '#3c3a41', leg: '#1b1a1e', knee: '#26252a', band: '#d8d4cd', spot: '#f5f1ea', fang: '#19c48f' },
  { body: '#d4762c', plate: '#c96a26', edge: '#c96a26', hair: '#f0a45a', leg: '#b35c22', knee: '#d47a35', band: '#f3cf9c', spot: '#fff3dd', fang: '#d84ea8' },
  { body: '#8b8884', plate: '#7d7a77', edge: '#7d7a77', hair: '#c0bcb6', leg: '#73706d', knee: '#918d89', band: '#dcd8d1', spot: '#fbf8f2', fang: '#5aa7e8' },
  { body: '#efe6da', plate: '#eadfd1', edge: '#eadfd1', hair: '#ffffff', leg: '#dccfbe', knee: '#efe4d6', band: '#ffffff', spot: '#e8a35c', fang: '#a88bf0' },
]

const TARANTULA_LEGS: Omit<LegShape, 'side' | 'group'>[] = [
  { hip: [0.1, 0, 0.32], foot: [0.44, -0.18, 0.72], upper: 0.345, lower: 0.445 },
  { hip: [0.13, 0, 0.25], foot: [0.62, -0.18, 0.34], upper: 0.32, lower: 0.408 },
  { hip: [0.13, 0, 0.16], foot: [0.62, -0.18, -0.12], upper: 0.32, lower: 0.42 },
  { hip: [0.1, 0, 0.08], foot: [0.48, -0.18, -0.6], upper: 0.41, lower: 0.51 },
]
const JUMPER_LEGS: Omit<LegShape, 'side' | 'group'>[] = [
  { hip: [0.13, -0.05, 0.3], foot: [0.36, -0.18, 0.55], upper: 0.27, lower: 0.31 },
  { hip: [0.15, -0.05, 0.21], foot: [0.45, -0.18, 0.26], upper: 0.24, lower: 0.29 },
  { hip: [0.15, -0.05, 0.12], foot: [0.44, -0.18, -0.06], upper: 0.23, lower: 0.29 },
  { hip: [0.12, -0.05, 0.03], foot: [0.36, -0.18, -0.42], upper: 0.27, lower: 0.33 },
]

const h = new THREE.Vector3(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), p3 = new THREE.Vector3(), inverse = new THREE.Matrix4()
const PREY = tint('#8a6a3c'), FLY = tint('#3b2c26'), FANG = tint('#120c0c')

export class Spider extends Creature {
  private readonly legs: Leg[]
  private readonly palps: Leg[]
  private readonly head = new THREE.Group()
  private readonly rear = new THREE.Group()
  private readonly big: boolean
  private readonly coat: Record<'leg' | 'knee' | 'band' | 'fang' | 'edge', THREE.Color>
  private readonly husk: boolean
  private look = { yaw: 0, pitch: 0 }

  constructor(a: Pick<Animal, 'species' | 'genes'>, husk = false) {
    super()
    this.big = groupOf(a.species) === 'tarantula'
    this.husk = husk
    const morph = morphOf(a.genes)
    const paint = palette(a)
    const wild: Coat | undefined = paint && {
      body: paint[0], plate: paint[0], edge: paint[2], hair: this.big ? paint[2] : paint[0],
      leg: paint[0], knee: a.species === 'chaco' || a.species === 'costaZebra' || a.species === 'zebraSpider' ? paint[1] : paint[0], band: a.species === 'curly' ? paint[0] : paint[1], spot: paint[1], fang: paint[2],
    }
    if (wild && paint && a.species === 'gbb') {
      wild.body = wild.plate = wild.edge = paint[1]
      wild.band = paint[0]
    }
    const c = husk ? { body: '#c9a57e', plate: '#d4b48c', edge: '#e4cba6', hair: '#d9bd98', leg: '#c8a47c', knee: '#dcb283', band: '#dfc49d', fang: '#8b6a4c' } : wild ?? (this.big ? RED_KNEES : REGALS)[morph]!
    this.coat = { leg: tint(c.leg), knee: tint(c.knee), band: tint(c.band), fang: tint(c.fang ?? '#120c0c'), edge: tint(c.edge) }
    this.legs = pairs(this.big ? TARANTULA_LEGS : JUMPER_LEGS)
    this.palps = pairs([this.big ? { hip: [0.06, -0.02, 0.38], foot: [0.15, -0.17, 0.62], upper: 0.17, lower: 0.2 } : { hip: [0.07, -0.08, 0.38], foot: [0.08, -0.17, 0.5], upper: 0.1, lower: 0.12 }])
    const key = `${a.species}${morph}${husk}`
    const add = (group: THREE.Group, name: string, make: (s: Sculpt) => void) => {
      const mesh = new THREE.Mesh(shared(key + name, () => { const s = new Sculpt(); make(s); return s.build() }), finish('furry'))
      mesh.castShadow = mesh.receiveShadow = true
      group.add(mesh)
    }
    if (this.big) {
      add(this.head, 'head', (s) => s
        .blob(0.194, 0.102, 0.212, (n, out) => {
          const r = Math.hypot(n.x, n.z)
          const ray = Math.cos(Math.atan2(n.x, n.z + 0.12) * 10)
          out.set(c.body).lerp(h2.set(c.plate), 0.5 + 0.45 * ray)
          out.lerp(h2.set(c.edge), THREE.MathUtils.smoothstep(r + 0.072 * ray, 0.58, 0.96))
          out.multiplyScalar(0.85 + 0.2 * lumps(n.x * 20, n.y * 10, n.z * 20))
        }, { detail: 56, bump: (n) => 0.038 * Math.cos(Math.atan2(n.x, n.z + 0.12) * 10) * n.y ** 2
          - 0.2 * Math.exp(-65 * (n.x ** 2 + (n.z + 0.12) ** 2)) })
        .fuzz(0.194, 0.102, 0.212, 1400, 0.022, c.edge, { where: (n) => Math.hypot(n.x, n.z) > 0.74, thick: 0.0013 })
        .blob(0.045, 0.03, 0.035, c.plate, { y: 0.075, z: 0.11, detail: 12 })
        .blob(0.06, 0.07, 0.09, c.body, { x: 0.052, y: -0.02, z: 0.2, rx: 0.3, detail: 14 })
        .blob(0.06, 0.07, 0.09, c.body, { x: -0.052, y: -0.02, z: 0.2, rx: 0.3, detail: 14 })
        .fuzz(0.12, 0.08, 0.1, 440, 0.032, c.hair, { y: -0.03, z: 0.21, where: (n) => n.z > 0.1, lean: -0.3 }))
      add(this.rear, 'rear', (s) => s
        .blob(0.21, 0.18, 0.27, (n, out) => {
          const mottling = lumps(n.x * 12, n.y * 13, n.z * 14)
          out.set(a.species === 'gbb' ? c.hair : c.body).lerp(h2.set(c.hair), 0.14 + 0.13 * mottling)
        }, { detail: 40, bump: (n) => -0.065 * n.z })
        .fuzz(0.21, 0.18, 0.27, 4100, a.species === 'curly' ? 0.083 : 0.046, c.hair, { lean: 0.68, thick: 0.0016 })
        .fuzz(0.21, 0.18, 0.27, 2600, 0.035, a.species === 'gbb' ? c.hair : c.body, { lean: 0.65, thick: 0.002 })
        .blob(0.022, 0.02, 0.06, c.body, { x: 0.035, y: -0.02, z: -0.27, ry: -0.3, detail: 8 })
        .blob(0.022, 0.02, 0.06, c.body, { x: -0.035, y: -0.02, z: -0.27, ry: 0.3, detail: 8 }))
      this.head.position.set(0, 0.02, 0.2)
      this.rear.position.set(0, 0.06, -0.24)
      if (!husk) for (const [ex, ey, r] of [[0.017, 0.105, 0.012], [-0.017, 0.105, 0.012], [0.035, 0.096, 0.009], [-0.035, 0.096, 0.009], [0.014, 0.102, 0.008], [-0.014, 0.102, 0.008], [0.031, 0.093, 0.007], [-0.031, 0.093, 0.007]] as const) this.head.add(eye(r, ex, ey, r < 0.009 ? 0.105 : 0.13, false))
    } else {
      add(this.head, 'head', (s) => s
        .blob(0.19, 0.165, 0.235, (n, out) => { out.set(c.plate); if (a.species === 'zebraSpider' ? Math.abs(n.z) < 0.22 : n.z < -0.2 && n.y > 0.45 && Math.abs(n.x) < 0.3) out.set(c.spot!) }, { bump: (n) => 0.1 * (Math.abs(n.x) ** 3 + Math.max(0, n.z) ** 4) })
        .fuzz(0.2, 0.17, 0.25, 1800, 0.041, c.hair, { lean: 0.35, thick: 0.0026, where: (n) => n.z < 0.72 })
        .fuzz(0.2, 0.17, 0.25, 300, 0.05, c.band, { lean: -0.4, thick: 0.0045, where: (n) => n.z > 0.45 && n.y < 0.05 && n.y > -0.4 })
        .fuzz(0.17, 0.16, 0.22, 70, 0.1, c.body, { lean: -0.2, thick: 0.004, where: (n) => n.y > 0.62 && n.z > 0.1 }))
      add(this.head, 'brows', (s) => {
        for (const side of [-1, 1]) {
          s.tube([[side * 0.014, 0.093, 0.186], [side * 0.077, 0.111, 0.19], [side * 0.151, 0.099, 0.151]], 0.012, 0.006, c.band)
        }
      })
      const jaws = new THREE.Mesh(shared(`${key}jaws`, () => new Sculpt().blob(0.055, 0.085, 0.05, c.fang!, { x: 0.052, detail: 16 }).blob(0.055, 0.085, 0.05, c.fang!, { x: -0.052, detail: 16 }).build()), JAWS)
      jaws.position.set(0, -0.12, 0.2)
      this.head.add(jaws)
      add(this.rear, 'rear', (s) => s
        .blob(0.18, 0.155, 0.255, (n, out) => {
          out.set(c.body)
          const dot = (px: number, pz: number, r: number) => n.y > 0.1 && Math.hypot(Math.abs(n.x) - px, n.z - pz) < r
          if (a.species === 'canopy') {
            if (dot(0.47, 0.27, 0.27) || dot(0.36, -0.29, 0.21) || dot(0, -0.71, 0.16)) out.set(c.spot!)
          } else if (a.species === 'redBack') {
            if (n.y > 0.18 && Math.abs(n.x) < 0.84) out.set(c.spot!)
          } else if (a.species === 'tan') {
            if (Math.abs(Math.abs(n.x) - 0.4 - 0.14 * Math.cos(n.z * 14)) < 0.13) out.set(c.spot!)
          } else if (a.species === 'zebraSpider') {
            if (Math.cos(n.z * 12 + Math.abs(n.x) * 2) > 0) out.set(c.spot!)
          } else if (a.species === 'bold') {
            if (dot(0, 0.05, 0.32) || dot(0.43, -0.55, 0.18)) out.set(c.spot!)
          } else if (dot(0, -0.02, 0.21) || dot(0.33, -0.42, 0.13) || dot(0.28, -0.72, 0.1) || (n.z > 0.72 && n.y > 0.15)) out.set(c.spot!)
        }, { detail: 34 })
        .fuzz(0.18, 0.155, 0.255, paint ? 450 : 1600, 0.036, c.hair, { lean: 0.6, thick: 0.0026, where: (n) => !(n.y > 0.1 && Math.hypot(n.x, n.z + 0.02) < 0.24) })
        .fuzz(0.18, 0.155, 0.255, paint ? 28 : 90, 0.09, c.body, { lean: 0.3, thick: 0.004 }))
      this.head.position.set(0, 0.03, 0.2)
      this.rear.position.set(0, 0.02, -0.24)
      for (const side of [1, -1]) {
        if (husk) break
        this.head.add(eye(0.073, side * 0.077, 0.035, 0.21), eye(0.04, side * 0.17, 0.055, 0.165), eye(0.014, side * 0.177, 0.086, 0.079, false), eye(0.028, side * 0.165, 0.11, -0.02, false))
      }
    }
    this.object.add(this.head, this.rear)
  }

  protected pose(a: Animal, s: Scene, dt: number) {
    const { act, t } = a
    const { lift, big } = this
    const wave = Math.sin
    const flipped = act === 'moult' && big
    const tucked = act === 'hammock' || act === 'hide' || (act === 'moult' && !big)
    const struck = act === 'strike' ? Math.sin(Math.min(1, t / 0.32) * Math.PI) : 0
    lift.roll = ease(lift.roll, flipped ? Math.PI : 0, dt, 3)
    lift.pitch = ease(lift.pitch, { threat: 0.62, court: 0.22, drink: -0.24, hunt: big ? 0 : -0.06, strike: 0.16 }[act as string] ?? 0, dt, 9)
    lift.up = ease(lift.up, { threat: 0.13, court: 0.09, drink: 0.02, hunt: big ? 0 : -0.05, hammock: -0.04, moult: flipped ? 0.02 : -0.04 }[act as string] ?? wave(s.time * 1.3 + a.id) * 0.004, dt, 7)
    lift.along = ease(lift.along, struck * (big ? 0.42 : 0.1), dt, 30)
    lift.side = act === 'court' && a.sex === 'm' ? wave(t * 2.2) * 0.22 : ease(lift.side, 0, dt)
    // Wiggles before it pounces
    if (!big && act === 'hunt') lift.yaw = wave(t * 16) * 0.05
    else lift.yaw = ease(lift.yaw, 0, dt)
    this.gaze(a, s, dt)
    this.settle(0.18)
    this.rear.rotation.x = wave(s.time * 1.1 + a.id) * 0.012 + (act === 'threat' ? 0.25 : 0)
    if (act === 'kick') this.rear.rotation.z = wave(t * 34) * 0.05

    const held = (i: number): THREE.Vector3 | null => {
      const pair = i >> 1, side = i % 2 ? -1 : 1
      const spread = [0.3, 0.42, 0.42, 0.3][pair]!, ahead = [0.36, 0.2, 0, -0.2][pair]!
      if (flipped) return h.set(side * (spread + wave(s.time * 2.1 + i * 1.7) * 0.03), -0.34 + wave(s.time * 1.6 + i) * 0.04, ahead * 1.25)
      if (tucked) return h.set(side * spread * 0.62, -0.1, ahead * 0.95)
      if (a.leap) return pair < 2 ? h.set(side * 0.24, 0.1, 0.62 - pair * 0.1) : h.set(side * 0.3, -0.14, -0.5 + (3 - pair) * 0.15)
      if (act === 'threat' && pair < 2) return h.set(side * (0.42 + pair * 0.16), 0.5 - pair * 0.08 + wave(s.time * 9 + i) * 0.012, 0.5 - pair * 0.22)
      if (act === 'strike' && pair < 2) return h.set(side * 0.16, 0.06 - struck * 0.2, 0.55)
      if (act === 'court' && a.sex === 'm' && pair === 0) return h.set(side * 0.34, 0.36 + wave(t * 7 + (side > 0 ? 0 : 1.6)) * 0.14, 0.42)
      if (act === 'groom' && i === Math.floor(t / 2.2) % 4) return h.set(side * 0.05, -0.08 + wave(t * 7) * 0.05, 0.46 + wave(t * 7) * 0.06)
      if (act === 'kick' && pair === 3) return h.set(side * 0.1, 0.13 + wave(t * 34 + side) * 0.07, -0.34)
      return null
    }
    walk(this.legs, this.frame, this.size, this.surface, s.dt, s.pace, held)
    const busy = act === 'eat' || act === 'drink' || act === 'groom'
    walk(this.palps, this.frame, this.size, this.surface, s.dt, s.pace, (i) => {
      const side = i % 2 ? -1 : 1
      if (flipped || tucked) return h.set(side * 0.07, -0.13, 0.42)
      if (busy) return h.set(side * 0.05, -0.12 + wave(s.time * 11 + i * 2) * 0.03, 0.47)
      return big ? null : h.set(side * 0.085, -0.13 + Math.max(0, wave(s.time * 5 + i * 1.5)) * 0.045, 0.48)
    })

    const { coat, size } = this
    const thick = a.species === 'chaco' ? 0.052 : big ? 0.042 : 0.052
    this.legs.forEach((leg, i) => {
      if (a.lost.includes(i)) { leg.at(0.25, p1); s.hairy.add(leg.hip, p1, thick * size, thick * size * 0.7, coat.leg); return }
      const front = !big && i < 2 ? 1.25 : 1
      drawLeg(leg, s.hairy, size, thick * front, big
        ? [[0.25, 0.052, coat.leg], [a.species === 'chaco' ? 0.57 : 0.72, 0.042, coat.leg], [1, 0.049, coat.knee], [1.08, 0.036, coat.band], [1.45, 0.036, coat.leg], [1.53, 0.03, coat.band], [1.83, 0.022, coat.leg], [2, 0.026, coat.leg]]
        : [[0.6, 0.052 * front, coat.leg], [1, 0.045 * front, coat.knee], [1.45, 0.039 * front, coat.leg], [1.55, 0.034, coat.band], [2, 0.022, coat.leg]])
    })
    for (const palp of this.palps) drawLeg(palp, s.hairy, size, big ? 0.03 : 0.034, big ? [[0.9, 0.028, coat.leg], [1.1, 0.027, coat.knee], [2, 0.02, coat.leg]] : [[1, 0.034, coat.band], [2, 0.03, coat.band]])

    // Fangs, and whatever's on the end of them
    const open = act === 'threat' || act === 'strike' ? 1 : 0
    if (big) for (const side of [1, -1]) {
      this.spot(side * 0.05, -0.07, 0.44, p1)
      this.spot(side * 0.045, -0.13 - open * 0.02, 0.44 + open * 0.07, p2)
      s.smooth.add(p1, p2, 0.014 * size, 0.004 * size, FANG)
    }
    if (a.carry && (act === 'eat' || act === 'hunt')) this.meal(a, s)
  }

  private meal(a: Animal, s: Scene) {
    const l = a.carry === 'cricket' ? 0.13 : 0.05
    const shrink = Math.max(0.35, 1 - a.t / 26)
    this.spot(-l * 0.5 / this.size, -0.15, 0.47, p1)
    this.spot(l * 0.5 / this.size, -0.14, 0.49, p2)
    s.smooth.add(p1, p2, l * 0.42 * shrink, l * 0.3 * shrink, a.carry === 'cricket' ? PREY : FLY)
  }

  /** Jumping spiders turn to look at you. Tarantulas can't tell you're there. */
  private gaze(a: Animal, s: Scene, dt: number) {
    if (this.big) return
    let yaw = Math.sin(s.time * 0.7 + a.id) > 0.6 ? 0.35 : 0, pitch = 0
    const awake = a.act !== 'hammock' && a.act !== 'moult' && a.act !== 'eat'
    if (s.gaze && awake && this.at.distanceTo(s.gaze) < 3.4) {
      p3.copy(s.gaze).applyMatrix4(inverse.copy(this.frame).invert())
      yaw = THREE.MathUtils.clamp(Math.atan2(p3.x, p3.z), -1.1, 1.1)
      pitch = THREE.MathUtils.clamp(Math.atan2(p3.y, Math.hypot(p3.x, p3.z)), -0.4, 0.7)
    }
    this.look.yaw = ease(this.look.yaw, yaw, dt, 9)
    this.look.pitch = ease(this.look.pitch, pitch, dt, 9)
    // Turns its whole body if its head won't go that far
    this.lift.yaw += this.look.yaw * 0.45
    this.lift.pitch += this.look.pitch * 0.12
    this.head.rotation.set(-this.look.pitch * 0.6, this.look.yaw * 0.55, 0)
  }

  /** Draws the empty skin once, curled where it was left */
  leave(at: THREE.Vector3, yaw: number, size: number, s: Scene) {
    if (!this.husk) return
    this.scene = s
    this.size = size
    this.at.copy(at)
    this.turn.setFromAxisAngle(h.set(0, 1, 0), yaw)
    this.lift.up = -0.09
    this.settle(0.18)
    this.rear.scale.set(0.8, 0.45, 0.85)
    this.head.rotation.x = 0.5
    walk(this.legs, this.frame, size, (p, out) => out.copy(p), 1, 1, (i) => h.set((i % 2 ? -1 : 1) * [0.2, 0.3, 0.3, 0.22][i >> 1]!, -0.02 + lumps(i, 1, 2) * 0.05, [0.42, 0.24, 0, -0.2][i >> 1]!))
    for (const leg of this.legs) drawLeg(leg, s.hairy, size, 0.03, [[1, 0.026, this.coat.knee], [2, 0.012, this.coat.leg]])
  }
}
const h2 = new THREE.Color()
const JAWS = new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.22, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6 })
