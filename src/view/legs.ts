import * as THREE from 'three'
import type { Limbs } from './limbs.ts'

export interface LegShape {
  /** Where it joins the body and where the foot rests, in body lengths, for the right-hand side */
  hip: [number, number, number]
  foot: [number, number, number]
  /** Lengths above and below the knee, in body lengths */
  upper: number
  lower: number
  /** Legs in the same group step together */
  group: 0 | 1
  side: 1 | -1
}

export type Surface = (p: THREE.Vector3, out: THREE.Vector3) => THREE.Vector3

const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), up = new THREE.Vector3()

/** Plants a foot, leaves it there while the body moves on, then steps to catch up */
export class Leg {
  readonly hip = new THREE.Vector3()
  readonly knee = new THREE.Vector3()
  readonly foot = new THREE.Vector3()
  private readonly planted = new THREE.Vector3(Infinity)
  private readonly from = new THREE.Vector3()
  private readonly to = new THREE.Vector3()
  /** Held in the air: where, in body space, and how firmly */
  private readonly air = new THREE.Vector3()
  private hold = 0
  stepping = 0
  readonly shape: LegShape

  constructor(shape: LegShape) { this.shape = shape }

  /** `held` lifts the foot to a point in body space instead of standing on it */
  update(frame: THREE.Matrix4, size: number, surface: Surface, dt: number, free: boolean, held: THREE.Vector3 | null, pace: number) {
    const { shape: s } = this
    a.set(s.hip[0] * s.side, s.hip[1], s.hip[2]).multiplyScalar(size).applyMatrix4(frame)
    this.hip.copy(a)
    b.set(s.foot[0] * s.side, s.foot[1], s.foot[2]).multiplyScalar(size).applyMatrix4(frame)
    surface(b, b)
    const stride = size * 0.17
    const behind = this.planted.distanceTo(b)
    if (!(behind < stride * 7)) { this.planted.copy(b); this.stepping = 0 }
    else if (this.stepping > 0) {
      this.stepping = Math.min(1, this.stepping + (dt * pace) / 0.13)
      this.to.lerp(b, 0.4)
      this.planted.lerpVectors(this.from, this.to, this.stepping)
      up.setFromMatrixColumn(frame, 1)
      this.planted.addScaledVector(up, Math.sin(this.stepping * Math.PI) * size * 0.1)
      if (this.stepping >= 1) this.stepping = 0
    } else if (behind > stride * (free ? 1 : 1.9)) {
      this.stepping = 0.01
      this.from.copy(this.planted)
      this.to.copy(b).add(c.subVectors(b, this.planted).multiplyScalar(0.55))
    }
    this.hold += ((held ? 1 : 0) - this.hold) * (1 - Math.exp(-dt * 9))
    if (held) this.air.lerp(held, 1 - Math.exp(-dt * 22))
    this.foot.copy(this.planted)
    if (this.hold > 0.01) this.foot.lerp(c.copy(this.air).multiplyScalar(size).applyMatrix4(frame), this.hold)
    this.bend(frame, size)
  }

  private bend(frame: THREE.Matrix4, size: number) {
    const { upper, lower, side } = this.shape
    const l1 = upper * size, l2 = lower * size
    a.subVectors(this.foot, this.hip)
    const far = Math.min(a.length(), (l1 + l2) * 0.995)
    a.normalize()
    // Knees go up and out
    up.setFromMatrixColumn(frame, 1)
    b.setFromMatrixColumn(frame, 0).multiplyScalar(side * 0.25).add(up)
    b.addScaledVector(a, -b.dot(a)).normalize()
    const along = (l1 * l1 - l2 * l2 + far * far) / (2 * far || 1)
    const high = Math.sqrt(Math.max(0, l1 * l1 - along * along))
    this.knee.copy(this.hip).addScaledVector(a, along).addScaledVector(b, high)
    this.foot.copy(this.hip).addScaledVector(a, far)
  }

  /** A point part-way down, from 0 at the hip to 1 at the knee to 2 at the foot, with a little curve below the knee */
  at(k: number, out: THREE.Vector3): THREE.Vector3 {
    if (k <= 1) return out.lerpVectors(this.hip, this.knee, k)
    out.lerpVectors(this.knee, this.foot, k - 1)
    const length = this.knee.distanceTo(this.foot)
    // A raised ankle lets the final segment reach out along the ground.
    const arch = k < 1.8 ? (k - 1) / 0.8 : (2 - k) / 0.2
    out.addScaledVector(c.subVectors(this.knee, this.hip).normalize(), Math.sin((k - 1) * Math.PI) * length * 0.12)
    return out.addScaledVector(c.subVectors(this.knee, this.foot).normalize(), arch * length * 0.045)
  }
}

const p = new THREE.Vector3(), q = new THREE.Vector3()
/** Draws a leg in stages: where each stage ends, how thick it is there, and its colour */
export function drawLeg(leg: Leg, into: Limbs, size: number, start: number, stages: readonly (readonly [number, number, THREE.Color])[], glow = 0) {
  leg.at(0, p)
  let r = start * size
  for (const [k, thick, colour] of stages) {
    leg.at(k, q)
    into.add(p, q, r, thick * size, colour, glow)
    p.copy(q)
    r = thick * size
  }
}

/** Two sets of legs that take turns */
export function walk(legs: Leg[], frame: THREE.Matrix4, size: number, surface: Surface, dt: number, pace: number, held: (i: number) => THREE.Vector3 | null) {
  const busy = [legs.some((l) => l.shape.group === 0 && l.stepping > 0), legs.some((l) => l.shape.group === 1 && l.stepping > 0)]
  legs.forEach((leg, i) => leg.update(frame, size, surface, dt, !busy[1 - leg.shape.group], held(i), pace))
}

export function pairs(shapes: Omit<LegShape, 'side' | 'group'>[]): Leg[] {
  return shapes.flatMap((s, i) => ([1, -1] as const).map((side, k) => new Leg({ ...s, side, group: ((i + k) % 2) as 0 | 1 })))
}
