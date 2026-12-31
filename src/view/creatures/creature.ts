import * as THREE from 'three'
import { DECOR, HOMES, topAt } from '../../game/decor.ts'
import { bodyLength } from '../../game/mind.ts'
import type { Animal, Tank } from '../../game/types.ts'
import type { Surface } from '../legs.ts'
import type { Limbs } from '../limbs.ts'
import { glows } from '../uv.ts'

export interface Scene {
  /** Seconds since the last frame at the animals' own pace, and since the start */
  dt: number
  time: number
  /** How fast time is going */
  pace: number
  smooth: Limbs
  hairy: Limbs
  tank: Tank
  /** Where the pointer is in the tank, for anything with good eyes */
  gaze: THREE.Vector3 | null
  /** Close enough to bother with feet */
  near: boolean
  below?: boolean
}

const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion()

/** Something with a body that's drawn from what the simulation says it's doing */
export abstract class Creature {
  readonly object = new THREE.Group()
  /** Position and turn, smoothed, with +z ahead and +y away from the surface */
  readonly at = new THREE.Vector3(NaN)
  readonly turn = new THREE.Quaternion()
  /** Set by poses: how far up, along and tipped the body is, in body lengths and radians */
  readonly lift = { up: 0, along: 0, side: 0, pitch: 0, roll: 0, yaw: 0 }
  readonly frame = new THREE.Matrix4()
  size = 1
  readonly surface: Surface
  protected scene!: Scene

  constructor() {
    this.object.matrixAutoUpdate = false
    const n = new THREE.Vector3()
    this.surface = (p, out) => {
      // On the flat, feet follow every bump. On glass and bark they meet the plane it's standing on.
      if (this.level) {
        const { tank } = this.scene
        const { w, d } = HOMES[tank.home]
        let px = p.x, pz = p.z
        for (const piece of tank.decor) {
          const prop = DECOR[piece.kind]
          if (!prop.solid) continue
          const dx = px - piece.x, dz = pz - piece.z, r = prop.r + 0.025
          if (dx * dx + dz * dz >= r * r) continue
          // Plant against the near face instead of reaching through it.
          const angle = Math.atan2(this.at.z - piece.z, this.at.x - piece.x)
          px = piece.x + Math.cos(angle) * r
          pz = piece.z + Math.sin(angle) * r
        }
        px = THREE.MathUtils.clamp(px, 0.025 - w / 2, w / 2 - 0.025)
        pz = THREE.MathUtils.clamp(pz, 0.025 - d / 2, d / 2 - 0.025)
        return out.set(px, topAt(tank, px, pz), pz)
      }
      n.set(0, 1, 0).applyQuaternion(this.turn)
      return out.copy(p).addScaledVector(n, -n.dot(z.subVectors(p, this.at)))
    }
  }
  private level = true

  update(a: Animal, s: Scene) {
    this.scene = s
    this.size = bodyLength(a)
    this.level = a.site.on === 'ground' && !a.leap && a.path[0]?.follow !== 'soil'
    const dt = s.dt * s.pace
    const jumpy = a.leap || a.act === 'strike' ? 40 : 14
    z.set(...a.at)
    const first = !Number.isFinite(this.at.x)
    if (first || this.at.distanceTo(z) >= 1.2) this.at.copy(z)
    this.at.lerp(z, 1 - Math.exp(-dt * jumpy))
    if (this.level) {
      this.at.y = Math.max(this.at.y, topAt(s.tank, this.at.x, this.at.z))
    }
    y.set(...a.up).normalize()
    z.set(...a.dir)
    z.addScaledVector(y, -z.dot(y))
    if (z.lengthSq() < 1e-4) z.set(0.01, 0, 1)
    z.normalize()
    x.crossVectors(y, z)
    q.setFromRotationMatrix(m.makeBasis(x, y, z))
    if (first) this.turn.copy(q)
    else this.turn.slerp(q, 1 - Math.exp(-dt * 11))
    this.pose(a, s, dt)
  }

  /** The body's own frame, after leaning and lifting */
  protected settle(ride: number) {
    const { up, along, side, pitch, roll, yaw } = this.lift
    q.setFromEuler(EULER.set(-pitch, yaw, roll, 'YXZ'))
    m.compose(this.at, this.turn, ONE)
    this.frame.compose(z.set(side * this.size, (ride + up) * this.size, along * this.size), q, ONE).premultiply(m)
    this.object.matrix.copy(this.frame).scale(x.setScalar(this.size))
    this.object.matrixWorldNeedsUpdate = true
  }

  protected abstract pose(a: Animal, s: Scene, dt: number): void

  /** A point in body lengths, in the tank */
  protected spot(px: number, py: number, pz: number, out: THREE.Vector3): THREE.Vector3 { return out.set(px, py, pz).multiplyScalar(this.size).applyMatrix4(this.frame) }
  dispose() {}
}
const EULER = new THREE.Euler()
const ONE = new THREE.Vector3(1, 1, 1)

/** Eases a number towards another */
export const ease = (from: number, to: number, dt: number, rate = 8) => from + (to - from) * (1 - Math.exp(-dt * rate))

const materials = new Map<string, THREE.MeshPhysicalMaterial>()
/** Body materials, shared by every animal that uses the same finish */
export function finish(kind: 'furry' | 'glossy' | 'satin' | 'petal' | 'wet' | 'glowing'): THREE.MeshPhysicalMaterial {
  let mat = materials.get(kind)
  if (mat) return mat
  const settings: Record<string, THREE.MeshPhysicalMaterialParameters> = {
    furry: { roughness: 0.92, sheen: 0.25, sheenRoughness: 0.4, sheenColor: new THREE.Color('#7a5c4a'), side: THREE.DoubleSide },
    glossy: { roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2 },
    satin: { roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.45 },
    petal: { roughness: 0.6, sheen: 0.5, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.6 },
    wet: { roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.22 },
    glowing: { roughness: 0.4, clearcoat: 0.45, clearcoatRoughness: 0.18 },
  }
  mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, ...settings[kind] })
  if (kind === 'glowing') mat.onBeforeCompile = (shader) => glows(shader, '1.0')
  materials.set(kind, mat)
  return mat
}

const EYE = new THREE.MeshPhysicalMaterial({ color: '#070606', roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2 })
const GLINT = new THREE.MeshBasicMaterial({ color: '#ffffff' })
/** A dark wet eye that always catches the light */
export function eye(r: number, px: number, py: number, pz: number, glint = true): THREE.Object3D {
  const g = new THREE.Group()
  const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), EYE)
  g.add(ball)
  if (glint) {
    const spark = new THREE.Mesh(new THREE.SphereGeometry(r * 0.2, 8, 6), GLINT)
    spark.position.set(r * 0.32, r * 0.5, r * 0.78)
    g.add(spark)
  }
  g.position.set(px, py, pz)
  return g
}
export const tint = (c: string) => new THREE.Color(c)
