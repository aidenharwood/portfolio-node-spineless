import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { makeRng } from '../game/rng.ts'

type Tint = THREE.ColorRepresentation | ((n: THREE.Vector3, out: THREE.Color) => void)
interface Shape { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; detail?: number; warp?: (unit: THREE.Vector3, point: THREE.Vector3) => void; bump?: (n: THREE.Vector3) => number }

const euler = new THREE.Euler()

/** Models bodies out of coloured blobs and hairs, all merged into one mesh */
export class Sculpt {
  private readonly parts: THREE.BufferGeometry[] = []

  add(geometry: THREE.BufferGeometry, tint: Tint, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0 }: Shape = {}): this {
    // Preserve shared vertices through colouring, transformation and merging.
    // Hand-built triangles (including fur) need indices too for a mixed mesh.
    const g = geometry
    if (!g.index) {
      const count = g.getAttribute('position').count
      const indices = count > 65535 ? new Uint32Array(count) : new Uint16Array(count)
      for (let i = 0; i < count; i++) indices[i] = i
      g.setIndex(new THREE.BufferAttribute(indices, 1))
    }
    const n = g.getAttribute('position').count
    if (!g.getAttribute('color')) {
      const colours = new Float32Array(n * 3)
      const c = new THREE.Color(), v = new THREE.Vector3()
      const at = g.getAttribute('unit') ?? g.getAttribute('position')
      for (let i = 0; i < n; i++) {
        if (typeof tint === 'function') tint(v.fromBufferAttribute(at, i), c)
        else if (i === 0) c.set(tint)
        c.toArray(colours, i * 3)
      }
      g.setAttribute('color', new THREE.BufferAttribute(colours, 3))
    }
    g.deleteAttribute('uv')
    g.deleteAttribute('unit')
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(euler.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1)))
    this.parts.push(g)
    return this
  }

  /** An ellipsoid, coloured and dented by which way each point faces */
  blob(a: number, b: number, c: number, tint: Tint, shape: Shape = {}): this {
    const seg = shape.detail ?? 24
    const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7))
    const p = g.getAttribute('position') as THREE.BufferAttribute
    g.setAttribute('unit', p.clone())
    const v = new THREE.Vector3(), point = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      const k = 1 + (shape.bump?.(v) ?? 0)
      point.set(v.x * a * k, v.y * b * k, v.z * c * k)
      shape.warp?.(v, point)
      p.setXYZ(i, point.x, point.y, point.z)
    }
    g.computeVertexNormals()
    // Closes the seam that new normals leave down the back of a sphere
    const normal = g.getAttribute('normal') as THREE.BufferAttribute
    const rows = Math.round(seg * 0.7)
    for (let r = 0; r <= rows; r++) { const i = r * (seg + 1), j = i + seg; normal.setXYZ(j, normal.getX(i), normal.getY(i), normal.getZ(i)) }
    // And the poles, where the triangles have no area to take one from
    for (let k = 0; k <= seg; k++) { normal.setXYZ(k, 0, 1, 0); normal.setXYZ(rows * (seg + 1) + k, 0, -1, 0) }
    return this.add(g, tint, shape)
  }

  /** Hairs standing off an ellipsoid. `where` picks the parts that have them. */
  fuzz(a: number, b: number, c: number, n: number, length: number, tint: THREE.ColorRepresentation, shape: Shape & { thick?: number; lean?: number; where?: (n: THREE.Vector3) => boolean } = {}): this {
    const rng = makeRng(n + Math.round(length * 1e4))
    const at: number[] = [], normal: number[] = []
    const dir = new THREE.Vector3(), root = new THREE.Vector3(), tip = new THREE.Vector3(), side = new THREE.Vector3(), other = new THREE.Vector3()
    for (let i = 0; i < n; i++) {
      const y = 1 - 2 * ((i + 0.5) / n), r = Math.sqrt(1 - y * y), t = i * 2.39996 + rng() * 0.5
      dir.set(Math.cos(t) * r, y, Math.sin(t) * r)
      if (shape.where && !shape.where(dir)) continue
      root.set(dir.x * a, dir.y * b, dir.z * c).multiplyScalar(0.97)
      const l = length * (0.55 + rng() * 0.7)
      tip.copy(root).addScaledVector(dir, l).add(side.set((rng() - 0.5) * l * 0.5, (rng() - 0.5) * l * 0.5, -(shape.lean ?? 0.5) * l))
      side.crossVectors(dir, other.set(0.31, 0.72, 0.6)).normalize().multiplyScalar(shape.thick ?? length * 0.07)
      other.crossVectors(dir, side).normalize().multiplyScalar(shape.thick ?? length * 0.07)
      for (const w of [side, other]) {
        at.push(root.x - w.x, root.y - w.y, root.z - w.z, root.x + w.x, root.y + w.y, root.z + w.z, tip.x, tip.y, tip.z)
        for (let k = 0; k < 3; k++) normal.push(dir.x, dir.y, dir.z)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
    return this.add(g, tint, shape)
  }

  /** A bent tube through these points, tapering from one width to the other */
  tube(points: [number, number, number][], r0: number, r1: number, tint: Tint, sides = 8, steps = 20): this {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
    const g = new THREE.TubeGeometry(curve, steps, 1, sides)
    const p = g.getAttribute('position') as THREE.BufferAttribute
    const c = new THREE.Vector3(), v = new THREE.Vector3()
    for (let i = 0; i <= steps; i++) {
      curve.getPointAt(i / steps, c)
      const r = r0 + (r1 - r0) * (i / steps)
      for (let k = 0; k <= sides; k++) { const n = i * (sides + 1) + k; v.fromBufferAttribute(p, n).sub(c).multiplyScalar(r).add(c); p.setXYZ(n, v.x, v.y, v.z) }
    }
    g.computeVertexNormals()
    return this.add(g, tint)
  }

  build(): THREE.BufferGeometry { return mergeGeometries(this.parts)! }
  mesh(material: THREE.Material): THREE.Mesh {
    const mesh = new THREE.Mesh(this.build(), material)
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
}

/** Smooth lumpy noise from -1 to 1, for patches and dents */
export function lumps(x: number, y: number, z: number): number {
  return (Math.sin(x * 1.7 + Math.sin(y * 2.3 + 1.1) * 1.3) + Math.sin(y * 2.1 + Math.sin(z * 1.9 + 0.4) * 1.4) + Math.sin(z * 2.4 + Math.sin(x * 2.6 + 2.2) * 1.2)) / 3
}

const geometries = new Map<string, THREE.BufferGeometry>()
/** Makes each model once and shares it */
export function shared(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geometries.get(key)
  if (!g) geometries.set(key, (g = make()))
  return g
}
