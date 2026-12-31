import { palette } from './colour.ts'
import * as THREE from 'three'
import { morphOf } from '../../game/species.ts'
import type { Animal } from '../../game/types.ts'
import { drawLeg, Leg, pairs, walk } from '../legs.ts'
import { Sculpt, shared } from '../sculpt.ts'
import { Creature, ease, finish, tint, type Scene } from './creature.ts'

const TWIGS = [
  { body: '#6f9a3d', band: '#8cb455', foot: '#5b7a34', arm: '#b8473a' },
  { body: '#8a5f36', band: '#a67a4b', foot: '#6b4726', arm: '#b8473a' },
  { body: '#7d9a44', band: '#4b3a22', foot: '#4b3a22', arm: '#d9693f' },
  { body: '#3c2a1d', band: '#d6b27a', foot: '#2a1d14', arm: '#e08a4a' },
].map((c) => ({ body: tint(c.body), band: tint(c.band), foot: tint(c.foot), arm: tint(c.arm) }))

const p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), h = new THREE.Vector3()
/** Joints along the body from the tip of the tail to the head: where, and how thick */
const BODY: [number, number][] = [[-0.5, 0.009], [-0.42, 0.017], [-0.32, 0.021], [-0.2, 0.021], [-0.08, 0.02], [0.05, 0.018], [0.19, 0.016], [0.33, 0.017], [0.4, 0.021], [0.45, 0.015]]

export class Stick extends Creature {
  private readonly legs: Leg[]
  private readonly coat: (typeof TWIGS)[number]

  constructor(a: Pick<Animal, 'species' | 'genes'>) {
    super()
    const morph = morphOf(a.genes)
    const paint = palette(a)
    this.coat = paint ? { body: tint(paint[0]), band: tint(paint[1]), foot: tint(paint[2]), arm: tint(paint[2]) } : TWIGS[morph]!
    const head = shared(`stick-head-${a.species}-${morph}`, () => {
      const s = new Sculpt()
      s.blob(0.024, 0.021, 0.034, this.coat.body, { z: 0.433, detail: 16 })
      for (const side of [-1, 1]) {
        if (a.species === 'blackBeauty') s.blob(0.013, 0.009, 0.042, this.coat.band, { x: side * 0.014, y: 0.019, z: 0.16 })
        if (a.species === 'annam' || a.species === 'sunny') s.tube([[side * 0.012, 0.012, 0.433], [side * 0.021, 0.046, 0.451]], 0.008, 0.001, this.coat.foot)
        s.blob(0.0085, 0.009, 0.01, '#241e15', { x: side * 0.021, y: 0.006, z: 0.443, detail: 10 })
        s.tube([[side * 0.014, 0.013, 0.431], [side * 0.012, 0.011, 0.38], [side * 0.009, 0.012, 0.332]], 0.003, 0.001, this.coat.band)
      }
      return s.build()
    })
    const face = new THREE.Mesh(head, finish('satin'))
    face.castShadow = face.receiveShadow = true
    this.object.add(face)
    this.legs = pairs([
      { hip: [0.012, 0, 0.35], foot: [0.2, -0.1, 0.62], upper: 0.24, lower: 0.27 },
      { hip: [0.012, 0, 0.17], foot: [0.27, -0.1, 0.2], upper: 0.2, lower: 0.23 },
      { hip: [0.012, 0, 0.04], foot: [0.27, -0.1, -0.2], upper: 0.23, lower: 0.27 },
    ])
  }

  protected pose(a: Animal, s: Scene, dt: number) {
    const { act, t } = a
    const { lift, coat, size } = this
    const wave = Math.sin
    const still = act === 'still' || act === 'rest'
    const fallen = still && a.site.on === 'ground' && a.stress > 0.1
    const swaying = act === 'sway' || act === 'walk' || act === 'climb'
    lift.side = swaying ? wave((act === 'sway' ? t : s.time) * 3.1) * 0.05 : ease(lift.side, 0, dt)
    lift.roll = swaying ? wave((act === 'sway' ? t : s.time) * 3.1) * 0.32 : ease(lift.roll, 0, dt)
    lift.up = ease(lift.up, fallen ? -0.075 : still ? -0.045 : act === 'moult' ? 0.12 : 0, dt, 5)
    lift.pitch = ease(lift.pitch, act === 'moult' ? -0.7 : act === 'eat' ? -0.12 + wave(t * 1.6) * 0.1 : 0, dt, 4)
    this.settle(0.1)
    walk(this.legs, this.frame, size, this.surface, s.dt, s.pace, (i) => {
      const side = i % 2 ? -1 : 1
      // Arms out in front, like a longer stick
      if (still && i < 2) return h.set(side * 0.014, 0.004, 0.83)
      if (fallen) return h.set(side * 0.02, 0, i < 4 ? 0.0 : -0.42)
      return null
    })
    this.legs.forEach((leg, i) => { if (!a.lost.includes(i)) drawLeg(leg, s.smooth, size, 0.0095, [[0.25, 0.009, i < 2 ? coat.arm : coat.body], [0.96, 0.008, coat.body], [1.04, 0.01, coat.band], [2, 0.005, coat.foot]]) })
    // The abdomen hangs a little, and curls up in the young
    const spiny = a.species === 'spinyLeaf'
    const curl = spiny ? 0.94 : a.stage < 2 ? 0.55 : act === 'lay' ? 0.25 : 0.06
    for (let i = 0; i < BODY.length; i++) {
      const [z, r] = BODY[i]!
      const back = Math.max(0, -z)
      this.spot(swaying ? wave(s.time * 3.1 + z * 3) * 0.004 : 0, curl * back * back * 1.6, spiny ? z + back ** 3 * 1.55 : z, p2)
      if (i) {
        if (spiny && i <= 5) {
          const width = (0.025 + 0.03 * Math.sin(i / 6 * Math.PI)) * size
          s.smooth.add(p1, p2, width, width, coat.body)
          for (const side of [-1, 1]) {
            this.spot(side * 0.095, curl * back * back * 1.6 + 0.045, z + back ** 3 * 1.55 - 0.05, h)
            s.smooth.add(p2, h, 0.026 * size, 0.002 * size, coat.band)
          }
        } else s.smooth.add(p1, p2, BODY[i - 1]![1] * size, r * size, coat.body)
        s.smooth.add(p1, p1, BODY[i - 1]![1] * size * 1.07, BODY[i - 1]![1] * size * 1.07, coat.band)
      }
      p1.copy(p2)
    }
    for (const side of [1, -1]) {
      this.spot(side * 0.008, 0.008, 0.45, p1)
      this.spot(side * (still ? 0.008 : 0.09 + wave(s.time * 2 + side) * 0.02), still ? 0.006 : 0.05, still ? 0.72 : 0.68, p2)
      s.smooth.add(p1, p2, 0.004 * size, 0.0018 * size, coat.foot)
    }
  }
}
