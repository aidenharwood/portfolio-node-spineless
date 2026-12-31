import { groupOf } from '../game/species.ts'
import * as THREE from 'three'
import { CORK, HOMES, perchPoints, soilAt, SLATE, STONES } from '../game/decor.ts'
import { makeRng } from '../game/rng.ts'
import type { Clutch, Decor, FoodItem, Mess, Tank } from '../game/types.ts'
import { lumps, Sculpt, shared } from './sculpt.ts'
import { bark } from './textures.ts'

const matt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide })
const leafy = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5, side: THREE.DoubleSide })
const shiny = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2 })
let barky: THREE.MeshStandardMaterial | null = null
const barkMaterial = () => (barky ??= new THREE.MeshStandardMaterial({ map: bark(), bumpMap: bark(), bumpScale: 2.5, roughness: 0.95, side: THREE.DoubleSide }))
const water = new THREE.MeshPhysicalMaterial({ color: '#558787', roughness: 0.09, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.1 })

const out = new THREE.Color()
type V = [number, number, number]

/** A flat leaf with a fold down the middle, pointing along +z */
function leaf(long: number, wide: number, droop: number, cup = 0.25, lobes = 0): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, lobes ? 10 : 4, lobes ? 28 : 10)
  const p = g.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 2, k = p.getY(i) + 0.5
    const edge = Math.sin(Math.min(1, k * 1.02) ** 0.75 * Math.PI) * (lobes ? 1 + 0.3 * Math.sin(k * Math.PI * 2 * lobes) : 1)
    p.setXYZ(i, x * wide * 0.5 * edge, (Math.abs(x) * cup + 0.065 * x * Math.sin(k * 8)) * wide * edge - droop * k * k * long, k * long)
  }
  g.computeVertexNormals()
  return g
}

function cork(): THREE.BufferGeometry {
  return shared('cork', () => {
    const across = 68, along = 54, at: number[] = [], uv: number[] = [], index: number[] = []
    const ring = (r: number, flip: boolean) => {
      const start = at.length / 3
      for (let i = 0; i <= along; i++) for (let j = 0; j <= across; j++) {
        const x = (i / along - 0.5) * CORK.length, a = (j / across) * Math.PI
        const rough = flip ? 0 : lumps(x * 6, a * 9, 1) * 0.043 + lumps(x * 19, a * 21, 4) * 0.021
          - 0.025 * Math.max(0, Math.cos(31 * a + 1.4 * Math.sin(x * 6 + a * 5))) ** 4
        const torn = (i === 0 || i === along) ? lumps(a * 7, i, 2) * 0.05 : 0
        at.push(x + torn, Math.sin(a) * (r + rough) - 0.03, Math.cos(a) * (r + rough) * (1 + Math.sin(a) * 0.04))
        uv.push(x * 0.83, a * 0.38)
      }
      for (let i = 0; i < along; i++) for (let j = 0; j < across; j++) { const a = start + i * (across + 1) + j, b = a + across + 1; index.push(...(flip ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b])) }
      return start
    }
    const outer = ring(CORK.r, false), inner = ring(CORK.r - 0.055, true)
    for (const i of [0, along]) for (let j = 0; j < across; j++) { const a = outer + i * (across + 1) + j, b = inner + i * (across + 1) + j; index.push(a, b, a + 1, a + 1, b, b + 1) }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(index)
    g.computeVertexNormals()
    return g
  })
}

function branch(points: V[], seed: number): THREE.Object3D {
  const group = new THREE.Group()
  const rng = makeRng(seed)
  const tube = (pts: V[], r0: number, r1: number) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)))
    const steps = 34, sides = 9
    const g = new THREE.TubeGeometry(curve, steps, 1, sides)
    const p = g.getAttribute('position') as THREE.BufferAttribute, uv = g.getAttribute('uv') as THREE.BufferAttribute
    const c = new THREE.Vector3(), v = new THREE.Vector3()
    for (let i = 0; i <= steps; i++) {
      const k = i / steps
      curve.getPointAt(k, c)
      const knot = 1 + 0.22 * Math.max(0, Math.sin(k * 19 + seed)) ** 6
      for (let j = 0; j <= sides; j++) {
        const n = i * (sides + 1) + j
        const r = (r0 + (r1 - r0) * k) * knot * (1 + 0.12 * Math.sin(j * 2.2 + k * 14))
        v.fromBufferAttribute(p, n).sub(c).multiplyScalar(r).add(c)
        p.setXYZ(n, v.x, v.y, v.z)
        uv.setXY(n, k * 2.4, j / sides)
      }
    }
    g.computeVertexNormals()
    const mesh = new THREE.Mesh(g, barkMaterial())
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
  }
  tube(points, 0.066, 0.034)
  for (const i of [3, 5, 6]) {
    const p = points[i]!, a = rng() * 6.28
    const tip: V = [p[0] + Math.cos(a) * 0.25, p[1] + 0.12 + rng() * 0.16, p[2] + Math.sin(a) * 0.2]
    tube([p, [(p[0] + tip[0]) / 2, (p[1] + tip[1]) / 2 + 0.02, (p[2] + tip[2]) / 2], tip], 0.026, 0.009)
  }
  return group
}

function fern(seed: number): THREE.BufferGeometry {
  return shared(`fern${seed % 4}`, () => {
    const s = new Sculpt(), rng = makeRng(seed % 4 + 40)
    for (let f = 0; f < 11; f++) {
      const turn = (f / 11) * 6.28 + rng() * 0.4, long = 0.5 + rng() * 0.32, rise = 0.9 + rng() * 0.8
      const point = (k: number): V => [Math.sin(turn) * long * k, (rise * k - rise * (0.56 + 0.38 * long) * k * k) * long * 1.75, Math.cos(turn) * long * k]
      s.tube([point(0), point(0.33), point(0.66), point(1)], 0.007, 0.002, '#5c7a34', 4, 8)
      for (let i = 2; i < 17; i++) {
        const k = i / 17, p = point(k)
        const l = 0.13 * Math.sin(k * 2.7 + 0.3) + 0.015
        for (const side of [1, -1]) s.add(leaf(l, l * 0.47, 0.2, 0.1), (_, c) => c.set(i % 2 ? '#347344' : '#508935').multiplyScalar(0.42 + k * 0.73), { x: p[0], y: p[1], z: p[2], ry: turn + side * 1.25 })
      }
    }
    return s.build()
  })
}

function pothos(seed: number): THREE.BufferGeometry {
  return shared(`ivy${seed % 4}`, () => {
    const s = new Sculpt(), rng = makeRng(seed % 4 + 80)
    for (let v = 0; v < 4; v++) {
      const turn = v * 1.6 + rng(), l = 0.4 + rng() * 0.4
      const pts: V[] = Array.from({ length: 6 }, (_, i) => { const k = i / 5; return [Math.sin(turn + k * 1.4) * l * k, Math.sin(k * 2.7) * 0.5 * (1 + v * 0.12) + 0.02, Math.cos(turn + k * 1.4) * l * k] })
      s.tube(pts, 0.011, 0.006, '#6f8b3a', 5, 16)
      pts.slice(1).forEach((p, i) => {
        const size = 0.21 + rng() * 0.09
        s.add(leaf(size, size * 0.82, 0.35, 0.12), (n, c) => c.set(lumps(n.x * 60, n.z * 50, v + i) > 0.35 ? '#c9d46a' : '#4c8a3e').multiplyScalar(0.85 + rng() * 0.02), { x: p[0], y: p[1], z: p[2], ry: turn + i * 2.1, rx: -0.25 })
      })
    }
    return s.build()
  })
}

function moss(seed: number): THREE.BufferGeometry {
  return shared(`moss${seed % 3}`, () => {
    const s = new Sculpt(), rng = makeRng(seed % 3 + 9)
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, r = Math.sqrt(i / 9) * 0.27, w = 0.11 + rng() * 0.05, x = Math.cos(a) * r, z = Math.sin(a) * r
      s.blob(w, 0.055 + rng() * 0.025, w, (n, c) => c.set('#436427').multiplyScalar(0.55 + 0.6 * Math.max(0, n.y)), { x, z, detail: 14, bump: (n) => lumps(n.x * 5, n.y * 5, n.z * 5 + i) * 0.09 })
      s.fuzz(w, 0.06, w, 620, 0.021, i % 3 ? '#668d30' : '#8eac46', { x, y: 0.005, z, lean: 0, thick: 0.0032, where: (n) => n.y > 0.05 })
    }
    return s.build()
  })
}

const models: Partial<Record<Decor['kind'], () => THREE.BufferGeometry>> = {
  bromeliad: () => {
    const s = new Sculpt()
    for (let i = 0; i < 21; i++) {
      const t = i / 21
      s.add(leaf(0.42 - 0.14 * t, 0.105, 0.62 - 0.56 * t), (v, c) => {
        c.set(i < 12 ? '#427435' : '#cf2828').multiplyScalar(0.67 + v.z * 1.6)
        if (Math.abs(v.x) < 0.003) c.lerp(out.set('#ffdd68'), 0.25)
      }, { ry: i * 2.4, rx: -0.87 - t * 0.65, y: t * 0.15 })
    }
    return s.build()
  },
  rosette: () => {
    const s = new Sculpt()
    for (let i = 0; i < 25; i++) {
      const t = i / 25, a = i * 2.4, r = 0.114 * (1 - t)
      s.blob(0.059 - t * 0.03, 0.029, 0.115 - t * 0.062, (n, c) => {
        c.set('#73a494').lerp(out.set('#d5eabc'), 0.4 * Math.max(0, n.y))
        if (n.z > 0.81) c.set('#db8295')
      }, { detail: 12, x: r * Math.sin(a), z: r * Math.cos(a), y: 0.054 + t * 0.1, ry: a, rx: -0.35 - t,
        warp: (n, p) => { p.x *= 1 - n.z ** 4 * 0.8; p.y += 0.026 * n.z ** 2 } })
    }
    return s.build()
  },
  orchid: () => {
    const s = new Sculpt()
    for (let i = 0; i < 6; i++) s.add(leaf(0.27, 0.136, 0.52), '#44733a', { ry: i * 2.4, rx: -0.69 - i * 0.08 })
    s.tube([[0, 0, 0], [-0.05, 0.3, 0], [0, 0.53, 0], [0.24, 0.61, 0]], 0.012, 0.006, '#677437')
    for (const [x, y, scale] of [[-0.04, 0.43, 1], [0.055, 0.56, 0.84], [0.21, 0.61, 0.65]] as const) {
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * 0.4
        s.blob(0.049 * scale, 0.066 * scale, 0.017, (n, c) => c.set('#fff3fa').lerp(out.set('#c25791'), Math.max(0, -n.y)),
          { x: x - Math.sin(a) * 0.054 * scale, y: y + Math.cos(a) * 0.054 * scale, z: 0.018, rz: a, detail: 12 })
      }
      s.blob(0.033, 0.024, 0.035, '#c42c65', { x, y: y - 0.018, z: 0.04, detail: 12 })
        .blob(0.015, 0.015, 0.021, '#ffba36', { x, y, z: 0.06, detail: 10 })
    }
    return s.build()
  },
  sphagnum: () => {
    const s = new Sculpt(), rng = makeRng(473)
    s.blob(0.34, 0.085, 0.32, '#697339', { detail: 20 })
    for (let i = 0; i < 145; i++) {
      const a = i * 2.4, r = 0.33 * Math.sqrt(i / 145)
      s.blob(0.035, 0.045, 0.042, rng() < 0.3 ? '#c3b459' : '#93a638',
        { x: r * Math.sin(a), z: r * Math.cos(a), y: 0.072 - r * r * 0.48 + 0.025 * rng(), detail: 6, rz: a })
    }
    return s.build()
  },
  slate: () => {
    const s = new Sculpt()
    for (const [x, r, h] of SLATE) {
      s.add(new THREE.CylinderGeometry(r, r + 0.008, 0.095, 11), (p, c) => {
        c.set(p.y > 0 ? '#797d90' : '#394151').multiplyScalar(0.92 + 0.15 * lumps(p.x * 24, h * 32, p.z * 24))
      }, { x, y: h - 0.0325, ry: h * 9 })
    }
    return s.build()
  },
  amethyst: () => {
    const s = new Sculpt()
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, h = 0.44 - i * 0.039, r = Math.sqrt(i) * 0.055
      const crystal = new THREE.CylinderGeometry(0.068, 0.071, h, 6, 4)
      const p = crystal.getAttribute('position')
      for (let j = 0; j < p.count; j++) if (p.getY(j) > h * 0.45) p.setXYZ(j, 0, h * 0.5 + 0.04, 0)
      crystal.computeVertexNormals()
      s.add(crystal, (v, c) => c.set('#492683').lerp(out.set('#e1beff'), Math.min(1, 0.48 + v.y / h)),
        { x: Math.cos(a) * r, y: h * 0.42, z: Math.sin(a) * r, rz: -Math.cos(a) * r * 2, rx: Math.sin(a) * r * 2 })
    }
    return s.build()
  },
  lantern: () => {
    const s = new Sculpt()
    for (const [y, r, base, h] of [[0.05, 0.12, 0.17, 0.11], [0.17, 0.06, 0.075, 0.16], [0.26, 0.15, 0.1, 0.06], [0.49, 0.047, 0.22, 0.1]] as const) {
      s.add(new THREE.CylinderGeometry(r, base, h, 8), '#77796d', { y })
    }
    s.blob(0.044, 0.054, 0.044, '#646454', { y: 0.58, detail: 12 })
      .add(new THREE.BoxGeometry(0.174, 0.15, 0.174), '#ffc65c', { y: 0.365 })
    for (const x of [-0.09, 0.09]) for (const z of [-0.09, 0.09]) s.add(new THREE.BoxGeometry(0.036, 0.16, 0.036), '#484742', { x, z, y: 0.365 })
    return s.build()
  },
  cottage: () => {
    const s = new Sculpt()
    s.add(new THREE.CylinderGeometry(0.17, 0.209, 0.32, 20), '#ffdfab', { y: 0.155 })
      .blob(0.29, 0.21, 0.29, '#b63427', { y: 0.32, warp: (n, p) => { if (n.y < 0) p.y *= 0.16 } })
      .blob(0.086, 0.13, 0.027, '#397077', { y: 0.09, z: 0.192, detail: 16 })
      .blob(0.015, 0.015, 0.015, '#ffbb39', { x: 0.046, y: 0.1, z: 0.217, detail: 8 })
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4, r = 0.27 * Math.sqrt(i / 13)
      s.blob(0.034, 0.023, 0.034, '#fff4cd', { x: Math.sin(a) * r, z: Math.cos(a) * r, y: 0.32 + 0.21 * Math.sqrt(1 - (r / 0.29) ** 2), detail: 8 })
    }
    return s.build()
  },
  stones: () => { const s = new Sculpt(); for (const [i, [x, z, r, h]] of STONES.entries()) s.blob(r, h, r * 0.9, (n, c) => c.set(['#8b8a86', '#a39c8f', '#75777a'][i]!).multiplyScalar(0.85 + lumps(n.x * 6, n.y * 6, n.z * 6) * 0.2), { x, z, detail: 26, bump: (n) => lumps(n.x * 2.4 + i, n.y * 2.4, n.z * 2.4) * 0.07 }); return s.build() },
  mushroom: () => { const s = new Sculpt(); for (const [x, z, h, r, lean] of [[0, 0, 0.3, 0.11, 0.1], [0.12, 0.05, 0.19, 0.075, -0.2], [-0.08, 0.1, 0.14, 0.055, 0.25], [0.03, 0.14, 0.09, 0.04, 0]] as const) { s.tube([[x, 0, z], [x + lean * 0.1, h * 0.5, z], [x + lean * 0.14, h, z]], r * 0.24, r * 0.16, '#efe3cc', 8, 8).blob(r, r * 0.62, r, (n, c) => { c.set(n.y < 0 ? '#e7cfae' : '#c8452c'); if (n.y > 0.15 && lumps(n.x * 9, n.z * 9, x * 30) > 0.42) c.set('#fff3e0') }, { x: x + lean * 0.14, y: h, z, detail: 20, bump: (n) => (n.y < 0 ? -0.35 * -n.y : 0) }) } return s.build() },
  skull: () => { const s = new Sculpt(); s.blob(0.21, 0.2, 0.25, '#e9dfc9', { y: 0.27, z: -0.03, detail: 28, bump: (n) => -0.16 * Math.max(0, n.z) * Math.max(0, -n.y + 0.2) }).blob(0.13, 0.12, 0.12, '#e3d7be', { y: 0.12, z: 0.12, detail: 18 }); for (const x of [1, -1]) s.blob(0.062, 0.058, 0.05, '#2a211b', { x: x * 0.08, y: 0.24, z: 0.185, detail: 14 }); s.blob(0.024, 0.04, 0.03, '#2a211b', { y: 0.165, z: 0.215, detail: 8 }); for (let i = 0; i < 6; i++) s.blob(0.016, 0.028, 0.016, '#f5eddb', { x: (i - 2.5) * 0.031, y: 0.065, z: 0.215 - Math.abs(i - 2.5) * 0.012, detail: 8 }); return s.build() },
  castle: () => {
    const s = new Sculpt(), wall = '#b9a9c9', roof = '#d96a8a', dark = '#43384f'
    const tower = (x: number, z: number, r: number, h: number) => { s.add(new THREE.CylinderGeometry(r, r * 1.08, h, 14), wall, { x, y: h / 2, z }); s.add(new THREE.ConeGeometry(r * 1.35, r * 2, 14), roof, { x, y: h + r, z }); s.blob(r * 0.24, r * 0.4, r * 0.2, dark, { x, y: h * 0.72, z: z + r, detail: 8 }) }
    s.add(new THREE.BoxGeometry(0.42, 0.3, 0.34), wall, { y: 0.15 })
    for (let i = 0; i < 4; i++) s.add(new THREE.BoxGeometry(0.06, 0.06, 0.34), wall, { x: -0.18 + i * 0.12, y: 0.33 })
    s.blob(0.07, 0.13, 0.03, dark, { y: 0.06, z: 0.17, detail: 12 })
    tower(-0.21, 0.12, 0.095, 0.46); tower(0.21, 0.12, 0.095, 0.46); tower(0, -0.1, 0.12, 0.62)
    return s.build()
  },
  deckchair: () => {
    const s = new Sculpt(), w = 0.13
    for (const x of [w, -w]) s.tube([[x, 0, 0.22], [x, 0.46, -0.2]], 0.014, 0.014, '#c79255', 6, 2).tube([[x * 0.86, 0, -0.17], [x * 0.86, 0.25, 0.2]], 0.014, 0.014, '#b57f45', 6, 2)
    const g = new THREE.PlaneGeometry(0.24, 1, 12, 12), p = g.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) { const k = p.getY(i) + 0.5; p.setXYZ(i, p.getX(i), 0.23 + k * 0.23 - Math.sin(k * Math.PI) * 0.16, 0.2 - k * 0.4) }
    g.computeVertexNormals()
    s.add(g, (n, c) => c.set(Math.floor((n.x + 0.12) / 0.04) % 2 ? '#f6efe0' : '#2f8f8a'))
    return s.build()
  },
  gnome: () => new Sculpt()
    .blob(0.1, 0.13, 0.09, '#3f73b5', { y: 0.15, detail: 18 }).blob(0.045, 0.03, 0.06, '#5b3a22', { x: 0.05, y: 0.025, z: 0.03, detail: 10 }).blob(0.045, 0.03, 0.06, '#5b3a22', { x: -0.05, y: 0.025, z: 0.03, detail: 10 })
    .blob(0.068, 0.068, 0.065, '#efb995', { y: 0.3, detail: 16 }).blob(0.02, 0.02, 0.022, '#e08f70', { y: 0.3, z: 0.068, detail: 8 })
    .blob(0.075, 0.1, 0.05, '#f4f0e8', { y: 0.235, z: 0.045, detail: 16, bump: (n) => 0.1 * Math.sin(n.x * 12) }).add(new THREE.ConeGeometry(0.075, 0.24, 16), '#cf3b2f', { y: 0.45, rz: 0.12 })
    .blob(0.03, 0.03, 0.03, '#efb995', { x: 0.1, y: 0.17, z: 0.05, detail: 8 }).blob(0.03, 0.03, 0.03, '#efb995', { x: -0.1, y: 0.17, z: 0.05, detail: 8 })
    .blob(0.008, 0.01, 0.006, '#1c1512', { x: 0.024, y: 0.318, z: 0.062, detail: 6 }).blob(0.008, 0.01, 0.006, '#1c1512', { x: -0.024, y: 0.318, z: 0.062, detail: 6 }).build(),
  dish: () => { const s = new Sculpt(); s.add(new THREE.LatheGeometry([[0, 0.03], [0.22, 0.04], [0.255, 0.125], [0.29, 0.14], [0.325, 0.11], [0.35, -0.08]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 40), (n, c) => c.set('#b0623f').multiplyScalar(0.9 + lumps(n.x * 20, n.y * 30, n.z * 20) * 0.1)); return s.build() },
}

/** A model for a piece of decor, standing at the origin unless it's a branch, which fits its tank */
export function decorModel(d: Decor, t: Tank): THREE.Object3D {
  const group = new THREE.Group()
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material) => { const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = true; group.add(x); return x }
  if (d.kind === 'branch') group.add(branch(perchPoints(t, d, 'branch'), d.id))
  else {
    if (d.kind === 'cork') mesh(cork(), barkMaterial())
    else if (d.kind === 'fern') mesh(fern(d.id), leafy)
    else if (d.kind === 'ivy') mesh(pothos(d.id), leafy)
    else if (d.kind === 'moss') mesh(moss(d.id), matt)
    else mesh(shared(d.kind, models[d.kind]!), d.kind === 'dish' || d.kind === 'gnome' || d.kind === 'amethyst' || d.kind === 'mushroom' ? shiny : matt)
    if (d.kind === 'dish') {
      const w = new THREE.Mesh(shared('water', () => new THREE.LatheGeometry([
        new THREE.Vector2(0.249, 0.007), new THREE.Vector2(0.237, 0.001), new THREE.Vector2(0.22, 0), new THREE.Vector2(0, 0),
      ], 48)), water)
      w.position.y = 0.105
      group.add(w)
    }
    group.position.set(d.x, soilAt(t, d.x, d.z) - 0.015, d.z)
    group.rotation.y = d.yaw
  }
  group.userData.decor = d.id
  return group
}

const OAK = ['#a8692f', '#8a5226', '#c28b45', '#6e4422', '#b77a3a']
export const oakLeaf = () => shared('oak', () => new Sculpt()
  .add(leaf(0.31, 0.176, 0.045, 0.18, 3.5), (n, c) => {
    const grain = lumps(n.x * 80, n.z * 70, 1)
    const veins = Math.cos((n.z - Math.abs(n.x) * 0.59) * 138)
    c.setScalar(0.63 + grain * 0.26 + Math.max(0, veins) ** 4 * 0.3)
  })
  .tube([[0, 0, -0.043], [0, 0.002, 0], [0, -0.002, 0.15], [0, -0.012, 0.3]], 0.0034, 0.0008, '#ffe7c3', 4, 8)
  .build())

export function foodModel(f: FoodItem, t: Tank): THREE.Object3D {
  const group = new THREE.Group()
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material) => { const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = true; group.add(x) }
  if (f.kind === 'bramble') {
    const pts = perchPoints(t, { id: f.id, x: f.at[0], z: f.at[2], yaw: f.yaw }, 'bramble'), rng = makeRng(f.id)
    const s = new Sculpt().tube(pts, 0.021, 0.01, '#7d5a3f', 6, 26)
    for (let i = 2; i < pts.length; i++) for (let k = 0; k < 3; k++) {
      const p = pts[i]!, turn = i * 1.9 + k * 2.1, size = 0.24 + rng() * 0.09
      s.add(leaf(size, size * 0.72, 0.5, 0.14, 4), (n, c) => c.set(k ? '#4f8236' : '#5f9340').multiplyScalar(0.9 + n.z * 0.7), { x: p[0], y: p[1], z: p[2], ry: turn, rx: -0.45 + rng() * 0.5 })
    }
    mesh(s.build(), leafy)
    return group
  }
  if (f.kind === 'veg') {
    const disc = shared('veg', () => {
      const s = new Sculpt()
      s.add(new THREE.CylinderGeometry(0.17, 0.17, 0.045, 28), '#3f7d34')
      s.add(new THREE.CylinderGeometry(0.155, 0.155, 0.05, 28), '#dff0b8')
      s.add(new THREE.CylinderGeometry(0.085, 0.085, 0.054, 22), '#c3e08a')
      for (let i = 0; i < 9; i++) s.blob(0.008, 0.006, 0.02, '#f5f6d8', { x: Math.sin(i * 0.698) * 0.066, y: 0.028, z: Math.cos(i * 0.698) * 0.066, ry: i * 0.698, detail: 6 })
      return s.build()
    })
    mesh(disc, shiny)
    group.position.set(f.at[0], f.at[1] + 0.03, f.at[2])
    group.rotation.set(0.05, f.yaw, 0.08)
  } else {
    const rng = makeRng(f.id)
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(oakLeaf(), new THREE.MeshStandardMaterial({ color: OAK[i % OAK.length]!, vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }))
      m.position.set((rng() - 0.5) * 0.4, 0.03 + i * 0.012, (rng() - 0.5) * 0.4)
      m.rotation.set((rng() - 0.5) * 0.5, rng() * 6.28, (rng() - 0.5) * 0.5)
      m.castShadow = m.receiveShadow = true
      group.add(m)
    }
    group.position.set(...f.at)
  }
  return group
}

export function messModel(m: Mess): THREE.Object3D {
  const g = shared(`mess-${m.kind}`, () => {
    const s = new Sculpt()
    if (m.kind === 'mould') for (let i = 0; i < 10; i++) { const a = i * 2.4, r = Math.sqrt(i / 10) * 0.12; s.fuzz(0.05, 0.035, 0.05, 90, 0.05, i % 3 ? '#dfe5dc' : '#a9c0ae', { x: Math.cos(a) * r, z: Math.sin(a) * r, lean: 0, thick: 0.002, where: (n) => n.y > 0 }).blob(0.045, 0.02, 0.045, '#c5d1c5', { x: Math.cos(a) * r, z: Math.sin(a) * r, detail: 8 }) }
    else if (m.kind === 'scraps') for (let i = 0; i < 7; i++) s.blob(0.022, 0.014, 0.034, ['#4a3420', '#6d4d2b', '#33241a'][i % 3]!, { x: Math.sin(i * 2.1) * 0.05, y: 0.012, z: Math.cos(i * 1.7) * 0.05, ry: i, detail: 8 })
    else for (let i = 0; i < 3; i++) s.blob(0.03, 0.02, 0.026, i ? '#efe9dc' : '#3a2a20', { x: (i - 1) * 0.034, y: 0.014, z: (i % 2) * 0.02, detail: 8 })
    return s.build()
  })
  const mesh = new THREE.Mesh(g, matt)
  mesh.castShadow = mesh.receiveShadow = true
  mesh.position.set(...m.at)
  mesh.rotation.y = m.yaw
  mesh.scale.setScalar(m.size)
  return mesh
}

/** Egg cases, piles and sacs */
export function clutchModel(c: Clutch): THREE.Object3D {
  const g = shared(`clutch-${c.species}`, () => {
    const s = new Sculpt()
    if (groupOf(c.species) === 'stick') s.blob(0.022, 0.026, 0.022, '#5e4126', { y: 0.022, detail: 10 }).blob(0.009, 0.008, 0.009, '#d8b25a', { y: 0.05, detail: 8 })
    else if (groupOf(c.species) === 'snail') for (let i = 0; i < 19; i++) { const a = i * 2.4, r = Math.sqrt(i / 19) * 0.13; s.blob(0.034, 0.028, 0.03, '#fbf4e0', { x: Math.cos(a) * r, y: 0.024 + (i < 7 ? 0.03 : 0), z: Math.sin(a) * r, ry: i, detail: 10 }) }
    else if (groupOf(c.species) === 'mantis') s.blob(0.06, 0.055, 0.16, (n, k) => k.set('#e4cfa4').multiplyScalar(0.85 + 0.25 * Math.sin(n.z * 24)), { y: 0.05, detail: 26, bump: (n) => 0.07 * Math.sin(n.z * 24) })
    else if (groupOf(c.species) === 'millipede') for (let i = 0; i < 12; i++) { const a = i * 2.4, r = Math.sqrt(i / 12) * 0.09; s.blob(0.022, 0.022, 0.022, '#f3ead2', { x: Math.cos(a) * r, y: 0.016, z: Math.sin(a) * r, detail: 8 }) }
    else s.blob(0.13, 0.1, 0.13, '#f2ede2', { y: 0.08, detail: 22, bump: (n) => lumps(n.x * 4, n.y * 4, n.z * 4) * 0.06 }).fuzz(0.13, 0.1, 0.13, 320, 0.05, '#ffffff', { y: 0.08, lean: 0, thick: 0.0016 })
    return s.build()
  })
  const mesh = new THREE.Mesh(g, groupOf(c.species) === 'snail' || groupOf(c.species) === 'stick' ? shiny : matt)
  mesh.castShadow = mesh.receiveShadow = true
  mesh.position.set(...c.at)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...c.up))
  if (groupOf(c.species) === 'jumper') mesh.scale.setScalar(0.6)
  return mesh
}

/** Loose leaves scattered over leaf mould */
export function litter(t: Tank): THREE.InstancedMesh {
  const { w, d } = HOMES[t.home]
  const n = Math.round(w * d * 12), rng = makeRng(t.id * 13)
  const mesh = new THREE.InstancedMesh(oakLeaf(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide }), n)
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler()
  for (let i = 0; i < n; i++) {
    const x = (rng() - 0.5) * (w - 0.3), z = (rng() - 0.5) * (d - 0.3)
    q.setFromEuler(e.set((rng() - 0.5) * 0.18, rng() * 6.28, (rng() - 0.5) * 0.24))
    m.compose(new THREE.Vector3(x, soilAt(t, x, z) + 0.006 + rng() * 0.01, z), q, new THREE.Vector3().setScalar(0.6 + rng() * 0.5))
    mesh.setMatrixAt(i, m)
    mesh.setColorAt(i, out.set(OAK[Math.floor(rng() * OAK.length)]!).multiplyScalar(0.55 + rng() * 0.5))
  }
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}


const gritMaterial = new THREE.MeshStandardMaterial({ flatShading: true, roughness: 1 })
const gritColours = {
  coir: ['#371e14', '#633920', '#88603a', '#4e3227'],
  leafy: ['#251912', '#5a3924', '#69502e', '#38261f'],
  sand: ['#a3754b', '#dbc395', '#785537', '#bea47d'],
}

/** Broken chips and grit follow the same surface the feet walk on. One batch per tank. */
export function grit(t: Tank) {
  const { w, d } = HOMES[t.home]
  const rng = makeRng(t.id * 73 + 31)
  const mesh = new THREE.InstancedMesh(shared('grit', () => new THREE.IcosahedronGeometry(1)), gritMaterial, Math.round(w * d * 320))
  const chip = new THREE.Object3D()
  for (let i = 0; i < mesh.count; i++) {
    const x = (rng() - 0.5) * (w - 0.1), z = (rng() - 0.5) * (d - 0.1)
    const r = (0.004 + rng() ** 3 * 0.018) * (t.ground === 'sand' ? 0.67 : 1)
    chip.position.set(x, soilAt(t, x, z), z)
    chip.rotation.set(rng() * 0.42, rng() * 6.28, rng() * 0.47, 'YXZ')
    chip.scale.set(r, r * (0.28 + rng() * 0.48), r * (0.7 + rng() * 1.55))
    chip.updateMatrix()
    mesh.setMatrixAt(i, chip.matrix)
    mesh.setColorAt(i, out.set(gritColours[t.ground][i % 4]!))
  }
  mesh.receiveShadow = true
  return mesh
}
