import * as THREE from 'three'
import type { Prey } from '../../game/types.ts'
import type { Limbs } from '../limbs.ts'
import { tint } from './creature.ts'

const BODY = tint('#a07a42'), DARK = tint('#5f4524'), LEG = tint('#8a6636'), FLY = tint('#6b4a2c'), RED = tint('#b3261e')
const at = new THREE.Vector3(), up = new THREE.Vector3(), dir = new THREE.Vector3(), side = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()

/** Crickets and flies are small enough to be nothing but limbs */
export function drawPrey(p: Prey, into: Limbs, time: number) {
  at.set(...p.at)
  up.set(...p.up)
  dir.set(...p.dir).normalize()
  side.crossVectors(up, dir).normalize()
  const put = (x: number, y: number, z: number, out: THREE.Vector3) => out.copy(at).addScaledVector(side, x).addScaledVector(up, y).addScaledVector(dir, z)
  const moving = p.path.length > 0
  if (p.kind === 'fly') {
    put(0, 0.022, -0.02, a); put(0, 0.022, 0.012, b)
    into.add(a, b, 0.012, 0.013, FLY)
    put(0, 0.026, 0.028, a)
    into.add(a, a, 0.011, 0.011, RED)
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) {
      const step = moving ? Math.sin(time * 26 + i * 2 + s) * 0.007 : 0
      put(0, 0.018, 0.008 - i * 0.008, a); put(s * 0.03, 0, 0.022 - i * 0.02 + step, b)
      into.add(a, b, 0.003, 0.0015, FLY)
    }
    return
  }
  put(0, 0.06, -0.085, a); put(0, 0.07, 0.03, b); put(0, 0.068, 0.085, c)
  into.add(a, b, 0.026, 0.033, BODY)
  into.add(b, c, 0.031, 0.03, DARK)
  for (const s of [1, -1]) {
    // The big back legs, folded up like deckchairs
    put(s * 0.025, 0.06, -0.01, a); put(s * 0.05, 0.13, -0.085, b); put(s * 0.055, 0, -0.13, c)
    if (p.leap) c.addScaledVector(dir, -0.06)
    into.add(a, b, 0.018, 0.008, BODY)
    into.add(b, c, 0.007, 0.004, LEG)
    for (let i = 0; i < 2; i++) {
      const step = moving ? Math.sin(time * 20 + i * 2.4 + s) * 0.02 : 0
      put(s * 0.022, 0.05, 0.03 + i * 0.03, a); put(s * 0.07, 0.055, 0.04 + i * 0.045, b); put(s * 0.09, 0, 0.045 + i * 0.06 + step, c)
      into.add(a, b, 0.007, 0.005, LEG); into.add(b, c, 0.005, 0.003, LEG)
    }
    const feel = Math.sin(time * 4 + s + p.id) * 0.03
    put(s * 0.012, 0.085, 0.105, a); put(s * 0.07 + feel, 0.14, 0.23, b)
    into.add(a, b, 0.003, 0.001, DARK)
  }
}
