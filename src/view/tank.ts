import { groupOf } from '../game/species.ts'
import * as THREE from 'three'
import { HOMES, soilAt, soilDepth } from '../game/decor.ts'
import type { Animal, SpeciesId, Tank } from '../game/types.ts'
import { bodyLength } from '../game/mind.ts'
import { makeCreature, Spider } from './creatures/index.ts'
import type { Creature, Scene } from './creatures/creature.ts'
import { drawPrey } from './creatures/prey.ts'
import { Limbs } from './limbs.ts'
import { clutchModel, decorModel, foodModel, grit, litter, messModel } from './props.ts'
import { droplets, gauge, labelTape, soil } from './textures.ts'

const plastic = new THREE.MeshStandardMaterial({ color: '#26282b', roughness: 0.55 })
const clear = new THREE.MeshStandardMaterial({ color: '#dfeeee', roughness: 0.2, transparent: true, opacity: 0.32 })
const lamp = new THREE.MeshBasicMaterial({ color: '#fff3dc' })
const seam = new THREE.MeshStandardMaterial({ color: '#c8d6d4', roughness: 0.25, transparent: true, opacity: 0.4 })
// Black, so that all it adds is reflections
const pane = new THREE.MeshPhysicalMaterial({ color: '#000000', roughness: 0.03, transparent: true, opacity: 0.045, envMapIntensity: 1.2, side: THREE.DoubleSide, depthWrite: false })
const silk = new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, roughness: 0.9, side: THREE.DoubleSide, depthWrite: false })
const needleMaterial = new THREE.MeshBasicMaterial({ color: '#c3352a' })

const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b }

/** Keeps a set of models in step with a list of things that have ids */
class Pool<T extends { id: number }> {
  private readonly made = new Map<number, { model: THREE.Object3D; key: string }>()
  private readonly parent: THREE.Object3D
  private readonly make: (x: T) => THREE.Object3D
  private readonly key: (x: T) => string
  constructor(parent: THREE.Object3D, make: (x: T) => THREE.Object3D, key: (x: T) => string) { this.parent = parent; this.make = make; this.key = key }
  sync(list: T[], each?: (x: T, model: THREE.Object3D) => void) {
    const seen = new Set<number>()
    for (const x of list) {
      seen.add(x.id)
      const key = this.key(x)
      let entry = this.made.get(x.id)
      if (!entry || entry.key !== key) { entry?.model.removeFromParent(); entry = { model: this.make(x), key }; this.parent.add(entry.model); this.made.set(x.id, entry) }
      each?.(x, entry.model)
    }
    for (const [id, { model }] of this.made) if (!seen.has(id)) { model.removeFromParent(); this.made.delete(id) }
  }
  models() { return [...this.made.values()].map((m) => m.model) }
}

export class TankView {
  readonly object = new THREE.Group()
  readonly size: (typeof HOMES)[Tank['home']]
  readonly soil: THREE.Mesh
  /** The rim and the lamp, which come off when you look in from above */
  readonly lid = new THREE.Group()
  private readonly t: Tank
  private readonly soilMaterial = new THREE.MeshStandardMaterial({ roughness: 1 })
  private readonly fog: THREE.MeshStandardMaterial
  private readonly strip: THREE.Mesh
  private readonly needle: THREE.Object3D
  private readonly label: THREE.Mesh
  private readonly smooth = new Limbs(1700, 'smooth')
  private readonly hairy = new Limbs(256, 'hairy')
  private readonly creatures = new Map<number, Creature>()
  private readonly husks = new Map<number, Spider>()
  private readonly decor: Pool<Tank['decor'][number]>
  private readonly food: Pool<Tank['food'][number]>
  private readonly mess: Pool<Tank['mess'][number]>
  private readonly clutches: Pool<Tank['clutches'][number]>
  private chips?: THREE.InstancedMesh
  private leaves: THREE.InstancedMesh | null = null
  private readonly web: THREE.Mesh
  private readonly mist: THREE.Points
  private readonly mistLife = new Float32Array(260)
  private readonly mistSpeed = new Float32Array(260 * 3)
  private openCork?: string
  private below = false
  private calm = false
  private soilKey = ''
  private labelKey = ''

  constructor(t: Tank) {
    this.t = t
    this.size = HOMES[t.home]
    const { w, h, d } = this.size
    const g = this.object
    const tub = t.home === 'tub'
    const wall = 0.035
    // Base, uprights and lid
    g.add(box(w + 0.12, 0.06, d + 0.12, 0, -0.03, 0, tub ? clear : plastic))
    for (const x of [1, -1]) for (const z of [1, -1]) g.add(box(0.03, h, 0.03, x * (w / 2 + wall / 2), h / 2, z * (d / 2 + wall / 2), seam))
    const rim = tub ? clear : plastic
    g.add(this.lid)
    for (const z of [1, -1]) this.lid.add(box(w + 0.14, 0.09, 0.09, 0, h, z * (d / 2 + 0.03), rim))
    for (const x of [1, -1]) this.lid.add(box(0.09, 0.09, d + 0.05, x * (w / 2 + 0.03), h, 0, rim))
    if (tub) for (let i = 0; i < 7; i++) this.lid.add(box(0.05, 0.01, 0.05, (i - 3) * 0.22, h + 0.03, 0.3, plastic))
    this.strip = box(w * 0.72, 0.05, 0.2, 0, h + 0.05, -0.1, lamp)
    this.lid.add(this.strip, box(w * 0.78, 0.08, 0.28, 0, h + 0.11, -0.1, plastic))

    // Glass, and the damp on it
    for (const [pw, x, z, turn] of [[w, 0, d / 2 + wall, 0], [d, w / 2 + wall, 0, Math.PI / 2], [d, -w / 2 - wall, 0, -Math.PI / 2]] as const) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(pw, h), pane)
      p.position.set(x, h / 2, z)
      p.rotation.y = turn
      p.renderOrder = 5
      g.add(p)
    }
    const drops = droplets()
    this.fog = new THREE.MeshStandardMaterial({ color: '#eef6f5', alphaMap: drops, transparent: true, opacity: 0, roughness: 0.3, depthWrite: false })
    const fogged = (pw: number, x: number, z: number, turn: number) => {
      const geometry = new THREE.PlaneGeometry(pw, h * 0.98)
      const uv = geometry.getAttribute('uv') as THREE.BufferAttribute
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * pw * 0.5 + x, uv.getY(i) * h * 0.5)
      const m = new THREE.Mesh(geometry, this.fog)
      m.position.set(x, h / 2, z)
      m.rotation.y = turn
      m.renderOrder = 4
      g.add(m)
    }
    fogged(w, 0, d / 2 + 0.012, 0)
    fogged(d, w / 2 + 0.012, 0, Math.PI / 2)
    fogged(d, -w / 2 - 0.012, 0, -Math.PI / 2)

    this.soilMaterial.bumpScale = 3
    this.soil = new THREE.Mesh(new THREE.BufferGeometry(), this.soilMaterial)
    this.soil.receiveShadow = true
    g.add(this.soil)

    // Damp gauge, stuck inside the glass at the back
    const dial = new THREE.Group()
    dial.add(new THREE.Mesh(new THREE.CircleGeometry(0.15, 32), new THREE.MeshStandardMaterial({ map: gauge(), roughness: 0.4 })))
    this.needle = new THREE.Group()
    this.needle.add(box(0.012, 0.11, 0.004, 0, 0.045, 0.006, needleMaterial))
    dial.add(this.needle)
    dial.position.set(w / 2 - 0.26, h - 0.27, -d / 2 + 0.02)
    if (t.home !== 'tub') g.add(dial)

    this.label = new THREE.Mesh(new THREE.PlaneGeometry(1.76, 0.22), new THREE.MeshPhysicalMaterial({ transparent: true, roughness: 0.35, clearcoat: 0.6 }))
    this.label.position.set(0, -0.19, 1.462)
    g.add(this.label)

    this.web = new THREE.Mesh(new THREE.SphereGeometry(0.29, 24, 16).scale(1, 0.74, 0.62), silk)
    this.web.visible = false
    g.add(this.web, this.smooth.mesh, this.hairy.mesh)

    const points = new THREE.BufferGeometry()
    points.setAttribute('position', new THREE.BufferAttribute(new Float32Array(260 * 3).fill(-99), 3).setUsage(THREE.DynamicDrawUsage))
    this.mist = new THREE.Points(points, new THREE.PointsMaterial({ color: '#f3fbff', size: 0.024, transparent: true, opacity: 0.75, depthWrite: false }))
    this.mist.frustumCulled = false
    g.add(this.mist)

    this.decor = new Pool(g, (x) => decorModel(x, t), (x) => `${x.x.toFixed(3)},${x.z.toFixed(3)},${x.yaw.toFixed(3)},${t.deep}`)
    this.food = new Pool(g, (x) => foodModel(x, t), () => String(t.deep))
    this.mess = new Pool(g, messModel, (x) => x.at[1].toFixed(2))
    this.clutches = new Pool(g, clutchModel, (x) => x.at[1].toFixed(2))
  }

  /** Soil you can see the side of through the glass */
  private buildSoil() {
    const { t } = this
    const { w, d } = this.size
    const nx = 44, nz = 30
    const at: number[] = [], uv: number[] = [], colour: number[] = [], index: number[] = []
    const put = (x: number, y: number, z: number, u: number, v: number, shade: number) => { at.push(x, y, z); uv.push(u, v); colour.push(shade, shade, shade); return at.length / 3 - 1 }
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = (i / nx - 0.5) * w, z = (j / nz - 0.5) * d
      put(x, soilAt(t, x, z), z, x * 0.42, z * 0.42, 1)
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; index.push(a, b, a + 1, a + 1, b, b + 1) }
    const side = (n: number, point: (k: number) => [number, number], flip: boolean) => {
      for (let i = 0; i <= n; i++) {
        const [x, z] = point(i / n), y = soilAt(t, x, z), u = (x + z) * 0.42
        // Darker where it's packed down, with a gravel layer at the bottom
        const start = put(x, y, z, u, y * 0.42, 0.82)
        put(x, y * 0.45, z, u, y * 0.19, 0.6)
        put(x, 0, z, u, 0, 0.42)
        if (i < n) for (const k of [0, 1]) { const a = start + k, b = a + 3; index.push(...(flip ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1])) }
      }
    }
    side(nx, (k) => [(k - 0.5) * w, d / 2], true)
    side(nz, (k) => [w / 2, (k - 0.5) * d], false)
    side(nz, (k) => [-w / 2, (k - 0.5) * d], true)
    side(nx, (k) => [(k - 0.5) * w, -d / 2], false)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3))
    g.setIndex(index)
    g.computeVertexNormals()
    this.soil.geometry.dispose()
    this.soil.geometry = g
    const map = soil(t.ground)
    Object.assign(this.soilMaterial, { map, bumpMap: map, vertexColors: true, needsUpdate: true })
    this.chips?.removeFromParent()
    this.chips?.dispose()
    this.object.add((this.chips = grit(t)))
    this.leaves?.removeFromParent()
    this.leaves?.dispose()
    this.leaves = null
    if (t.ground === 'leafy') this.object.add((this.leaves = litter(t)))
  }

  inspect(cork: number | null, subject: Animal | undefined, calm: boolean) {
    this.openCork = subject?.site.on === 'under' ? subject.site.key : cork === null ? undefined : 'd' + cork
    this.below = subject?.site.on === 'soil'
    this.calm = calm
  }

  update(s: Omit<Scene, 'smooth' | 'hairy' | 'tank'>, day: number, name: string, trouble: string | null) {
    const { t } = this
    const key = `${t.ground}${t.deep}`
    if (key !== this.soilKey) { this.soilKey = key; this.buildSoil() }
    if (this.chips) this.chips.visible = s.near && !this.below
    if (this.leaves) this.leaves.visible = !this.below && !this.openCork
    if (this.soilMaterial.transparent !== this.below) {
      this.soilMaterial.transparent = this.below
      this.soilMaterial.depthWrite = !this.below
      this.soilMaterial.opacity = this.below ? 0.28 : 1
      this.soilMaterial.needsUpdate = true
    }
    const tape = `${name}|${trouble}`
    if (tape !== this.labelKey) {
      this.labelKey = tape
      const m = this.label.material as THREE.MeshPhysicalMaterial
      m.map?.dispose()
      m.map = labelTape(trouble ?? name, trouble)
      m.needsUpdate = true
    }
    // Wet soil is darker, and the glass clouds over
    const wet = THREE.MathUtils.smoothstep(t.humidity, 40, 92)
    this.soilMaterial.color.setScalar(0.95 - wet * 0.4)
    this.soilMaterial.roughness = 1 - wet * 0.35
    this.fog.opacity = THREE.MathUtils.smoothstep(t.humidity, 76, 99) * 0.34
    this.fog.visible = this.fog.opacity > 0.004
    this.needle.rotation.z = -Math.PI * (0.75 - 1.5 * (1 - t.humidity / 100)) 
    lamp.color.setRGB(0.12 + 1.6 * day, 0.13 + 1.5 * day, 0.16 + 1.28 * day)

    this.decor.sync(t.decor, (d, model) => {
      if (d.kind !== 'cork') return
      const shell = model.children[0]!
      const target = 'd' + d.id === this.openCork ? 1 : 0
      const amount = THREE.MathUtils.clamp(shell.position.y + Math.sign(target - shell.position.y) * (this.calm ? 1 : s.dt * 3.6), 0, 1)
      shell.position.y = amount
      shell.rotation.x = -amount * 0.45
      shell.visible = amount < 1
    })
    this.food.sync(t.food, (f, m) => { if (f.kind !== 'bramble') m.scale.setScalar(0.35 + 0.65 * Math.max(0, f.left)); else m.visible = true })
    this.mess.sync(t.mess.filter((m) => m.kind !== 'skin' || !this.spidery(m.of?.species)))
    this.clutches.sync(t.clutches)

    this.smooth.start(HOMES[t.home])
    this.hairy.start(HOMES[t.home])
    const scene: Scene = { ...s, below: this.below, smooth: this.smooth, hairy: this.hairy, tank: t }
    const here = new Set<number>()
    for (const a of t.animals) {
      here.add(a.id)
      let c = this.creatures.get(a.id)
      if (!c) { c = makeCreature(a); this.object.add(c.object); this.creatures.set(a.id, c) }
      c.update(a, scene)
    }
    for (const [id, c] of this.creatures) if (!here.has(id)) { c.dispose(); c.object.removeFromParent(); this.creatures.delete(id) }
    for (const p of t.prey) drawPrey(p, this.smooth, s.time)

    const skins = t.mess.filter((m) => m.kind === 'skin' && this.spidery(m.of?.species))
    for (const m of skins) {
      let husk = this.husks.get(m.id)
      if (!husk) { husk = new Spider({ species: m.of!.species, genes: [[0, 0], [0, 0]] }, true); this.object.add(husk.object); this.husks.set(m.id, husk) }
      const size = bodyLength({ species: m.of!.species, stage: m.of!.stage, growth: 0, sex: 'f' } as Animal)
      husk.leave(new THREE.Vector3(...m.at), m.yaw, size, scene)
    }
    for (const [id, husk] of this.husks) if (!skins.some((m) => m.id === id)) { husk.object.removeFromParent(); this.husks.delete(id) }
    this.smooth.finish()
    this.hairy.finish()

    const spun = t.hammock && t.animals.some((a) => groupOf(a.species) === 'jumper')
    this.web.visible = !!spun
    if (spun) this.web.position.set(...t.hammock!)
    this.fall(s.dt)
  }

  private spidery(id?: SpeciesId) { return !!id && (groupOf(id) === 'tarantula' || groupOf(id) === 'jumper') }

  creature(id: number) { return this.creatures.get(id) }
  decorModels() { return this.decor.models() }

  /** A puff of spray from the top front corner towards wherever you're pointing */
  spray(at: THREE.Vector3) {
    const p = this.mist.geometry.getAttribute('position') as THREE.BufferAttribute
    let made = 0
    for (let i = 0; i < 260 && made < 9; i++) {
      if (this.mistLife[i]! > 0) continue
      made++
      this.mistLife[i] = 0.9 + Math.random() * 0.8
      p.setXYZ(i, at.x + (Math.random() - 0.5) * 0.3, this.size.h - 0.12, this.size.d * 0.36 + (Math.random() - 0.5) * 0.15)
      this.mistSpeed.set([(Math.random() - 0.5) * 1.1, -0.35 - Math.random() * 0.5, (at.z - this.size.d * 0.36) * 0.9 + (Math.random() - 0.5) * 0.7], i * 3)
    }
  }
  private fall(dt: number) {
    const p = this.mist.geometry.getAttribute('position') as THREE.BufferAttribute
    let any = false
    for (let i = 0; i < 260; i++) {
      if (this.mistLife[i]! <= 0) continue
      any = true
      this.mistLife[i]! -= dt
      const v = this.mistSpeed
      v[i * 3]! *= 0.97; v[i * 3 + 2]! *= 0.97; v[i * 3 + 1]! -= dt * 0.6
      if (this.mistLife[i]! <= 0 || p.getY(i) < soilDepth(this.t)) { this.mistLife[i] = 0; p.setXYZ(i, 0, -99, 0) }
      else p.setXYZ(i, p.getX(i) + v[i * 3]! * dt, p.getY(i) + v[i * 3 + 1]! * dt, p.getZ(i) + v[i * 3 + 2]! * dt)
    }
    if (any) p.needsUpdate = true
  }

  dispose() {
    for (const c of this.creatures.values()) c.dispose()
    this.chips?.dispose()
    this.leaves?.dispose()
    this.smooth.dispose()
    this.hairy.dispose()
    this.object.removeFromParent()
  }
}
