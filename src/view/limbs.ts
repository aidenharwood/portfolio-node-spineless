import * as THREE from 'three'
import { makeRng } from '../game/rng.ts'
import { glows } from './uv.ts'

/**
 * Every leg, feeler and tail in a tank, drawn in one go. Each limb is a capsule between two points,
 * shaped on the graphics card from its ends, its two radii and its colour.
 */
export class Limbs {
  readonly mesh: THREE.Mesh
  private readonly geometry = new THREE.InstancedBufferGeometry()
  private readonly ends: THREE.InstancedBufferAttribute
  private readonly tips: THREE.InstancedBufferAttribute
  private readonly radii: THREE.InstancedBufferAttribute
  private readonly tint: THREE.InstancedBufferAttribute
  private readonly most: number
  private n = 0

  constructor(most: number, kind: 'smooth' | 'hairy') {
    this.most = most
    const base = kind === 'hairy' ? hairy() : capsule(8)
    this.geometry.index = base.index
    for (const name of ['position', 'normal', 'aT', 'aShade']) this.geometry.setAttribute(name, base.getAttribute(name))
    const make = (size: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * size), size); a.setUsage(THREE.DynamicDrawUsage); return a }
    this.ends = make(3)
    this.tips = make(3)
    this.radii = make(3)
    this.tint = make(3)
    this.geometry.setAttribute('aFrom', this.ends)
    this.geometry.setAttribute('aTo', this.tips)
    this.geometry.setAttribute('aR', this.radii)
    this.geometry.setAttribute('color', this.tint)
    this.geometry.instanceCount = 0
    this.mesh = new THREE.Mesh(this.geometry, kind === 'hairy' ? HAIRY : SMOOTH)
    this.mesh.customDepthMaterial = DEPTH
    this.mesh.frustumCulled = false
    this.mesh.castShadow = this.mesh.receiveShadow = true
  }

  private bounds?: { w: number; h: number; d: number }

  start(bounds?: { w: number; h: number; d: number }) {
    this.n = 0
    this.bounds = bounds
  }

  add(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, c: THREE.Color, glow = 0) {
    if (this.n >= this.most) return
    const i = this.n++ * 3
    const from = this.ends.array, to = this.tips.array, r = this.radii.array, t = this.tint.array
    // Fold feet, antennae and animated tail segments against the inside
    // of the glass. Keep the capsule radius inside too, even at full stretch.
    if (this.bounds) {
      const { w, h, d } = this.bounds
      const clamp = THREE.MathUtils.clamp
      from[i] = clamp(a.x, r0 - w / 2, w / 2 - r0)
      from[i + 1] = clamp(a.y, r0, h - r0)
      from[i + 2] = clamp(a.z, r0 - d / 2, d / 2 - r0)
      to[i] = clamp(b.x, r1 - w / 2, w / 2 - r1)
      to[i + 1] = clamp(b.y, r1, h - r1)
      to[i + 2] = clamp(b.z, r1 - d / 2, d / 2 - r1)
    } else {
      a.toArray(from, i)
      b.toArray(to, i)
    }
    r[i] = r0; r[i + 1] = r1; r[i + 2] = glow
    t[i] = c.r; t[i + 1] = c.g; t[i + 2] = c.b
  }

  finish() {
    this.geometry.instanceCount = this.n
    this.mesh.visible = this.n > 0
    for (const a of [this.ends, this.tips, this.radii, this.tint]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 3); a.needsUpdate = true }
  }

  dispose() { this.geometry.dispose() }
}

function capsule(sides: number): THREE.BufferGeometry {
  const rows: [number, number][] = [[0, -Math.PI / 2], [0, -0.7], [0, 0], [0.5, 0], [1, 0], [1, 0.7], [1, Math.PI / 2]]
  const at: number[] = [], t: number[] = [], index: number[] = []
  for (const [along, lat] of rows) for (let k = 0; k <= sides; k++) {
    const a = (k / sides) * Math.PI * 2
    at.push(Math.cos(a) * Math.cos(lat), Math.sin(lat), Math.sin(a) * Math.cos(lat))
    t.push(along)
  }
  for (let r = 0; r < rows.length - 1; r++) for (let k = 0; k < sides; k++) {
    const i = r * (sides + 1) + k, j = i + sides + 1
    index.push(i, j, i + 1, i + 1, j, j + 1)
  }
  return pack(at, at.slice(), t, t.map(k => 0.7 + 0.35 * Math.sin(k * Math.PI)), index)
}

/** A capsule with bristles, for the sort of legs that have them */
function hairy(): THREE.BufferGeometry {
  const g = capsule(10)
  const at = [...g.getAttribute('position').array], normal = [...g.getAttribute('normal').array], t = [...g.getAttribute('aT').array], shade = t.map(k => 0.7 + 0.35 * Math.sin(k * Math.PI)), index = [...g.index!.array]
  const rng = makeRng(12)
  for (let i = 0; i < 104; i++) {
    const a = i * 2.39996, along = (i + 0.5) / 104, x = Math.cos(a), z = Math.sin(a), n = at.length / 3
    const long = 1.24 + rng() ** 2 * 0.62, thin = 0.06, lean = 0.14 + rng() * 0.21
    at.push(x * 0.9 - z * thin, 0, z * 0.9 + x * thin, x * 0.9 + z * thin, 0, z * 0.9 - x * thin, x * long, 0, z * long)
    for (let k = 0; k < 3; k++) normal.push(x, 0.2, z)
    t.push(along, along, Math.min(1.05, along + lean))
    shade.push(1, 1, 1.75)
    index.push(n, n + 1, n + 2)
  }
  return pack(at, normal, t, shade, index)
}

function pack(at: ArrayLike<number> & number[], normal: number[], t: number[], shade: number[], index: number[]) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  g.setAttribute('aT', new THREE.Float32BufferAttribute(t, 1))
  g.setAttribute('aShade', new THREE.Float32BufferAttribute(shade, 1))
  g.setIndex(index)
  return g
}

const DECLARE = `
attribute vec3 aFrom; attribute vec3 aTo; attribute vec3 aR; attribute float aT; attribute float aShade;
varying float vGlow;
mat3 limbBasis() {
  vec3 axis = aTo - aFrom;
  float l = length(axis);
  axis = l > 1e-5 ? axis / l : vec3(0.0, 1.0, 0.0);
  vec3 side = normalize(abs(axis.y) < 0.9 ? cross(axis, vec3(0.0, 1.0, 0.0)) : cross(axis, vec3(1.0, 0.0, 0.0)));
  return mat3(side, axis, cross(side, axis));
}`
const PLACE = `vec3 transformed = aFrom + limbBasis() * (position * mix(aR.x * 0.94, aR.y, aT)) + (aTo - aFrom) * aT;
vGlow = aR.z;`

function limbMaterial(settings: THREE.MeshPhysicalMaterialParameters): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, ...settings })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${DECLARE}`)
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= aShade;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = limbBasis() * normal;')
      .replace('#include <begin_vertex>', PLACE)
    glows(shader, 'vGlow', 'varying float vGlow;')
  }
  return m
}
const SMOOTH = limbMaterial({ roughness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.25 })
const HAIRY = limbMaterial({ roughness: 0.9, sheen: 0.25, sheenRoughness: 0.4, sheenColor: new THREE.Color('#7a5c4a'), side: THREE.DoubleSide })
const DEPTH = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })
DEPTH.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>${DECLARE}`).replace('#include <begin_vertex>', PLACE)
}
