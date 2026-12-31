import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { HOMES, soilAt, soilDepth } from '../game/decor.ts'
import { Game } from '../game/game.ts'
import { bodyLength } from '../game/mind.ts'
import { groupOf, adultStage, SPECIES } from '../game/species.ts'
import type { Animal, Decor, DecorId, HomeId, SpeciesId, Tank } from '../game/types.ts'
import { makeCreature } from './creatures/index.ts'
import { Lens } from './lens.ts'
import { Limbs } from './limbs.ts'
import { decorModel } from './props.ts'
import { BAY, Room, SHELF, slotAt } from './room.ts'
import { TankView } from './tank.ts'
import { windowLight } from './textures.ts'
import { torch } from './uv.ts'

const v = new THREE.Vector3(), u = new THREE.Vector3()
const damp = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-rate * dt))

export interface Insets { top: number; right: number; bottom: number; left: number }

export class Stage {
  readonly renderer: THREE.WebGLRenderer
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(32, 1, 0.08, 90)
  readonly room = new Room()
  private readonly game: Game
  private readonly views = new Map<number, TankView>()
  private readonly mobile = matchMedia('(pointer: coarse)').matches
  private readonly lens = new Lens(this.mobile)
  private readonly sky = new THREE.HemisphereLight('#fff4e4', '#6a5a52', 1)
  private readonly sun = new THREE.SpotLight('#ffe2b8', 0, 40, 0.42, 0.25, 0)
  private readonly lampLight = new THREE.SpotLight('#ffedd2', 0, 9, 1.12, 0.85, 1.5)
  private readonly beam = new THREE.SpotLight('#5a2bff', 0, 14, 0.13, 0.7, 0)
  private readonly glow: THREE.PointLight[] = []
  private readonly ray = new THREE.Raycaster()
  private readonly pointer = new THREE.Vector2()
  private width = 1
  private height = 1
  private ratio: number
  private slow = 0
  private frames = 0
  private time = 0
  private insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 }
  private readonly shown: Insets = { top: 0, right: 0, bottom: 0, left: 0 }

  /** The tank being looked into, and the animal being followed */
  tank: Tank | null = null
  follow: number | null = null
  peek: number | null = null
  private surface = ''
  private readonly aim = { x: 0, y: 4, z: 0, turn: 0, tip: 0.05, far: 22 }
  private readonly now = { x: 0, y: 4, z: 0, turn: 0.25, tip: 0.1, far: 27 }
  private pan = 0
  private readonly drift = new THREE.Vector2()
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  /** Where the pointer is inside the tank */
  readonly touch = new THREE.Vector3()
  touching = false
  uv = false
  darkness = 0

  constructor(canvas: HTMLCanvasElement, game: Game) {
    this.game = game
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' })
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.ratio = Math.min(devicePixelRatio, this.mobile ? 1.5 : 2)
    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture
    this.scene.background = new THREE.Color('#2c4442')
    this.scene.add(this.room.object, this.sky)

    this.sun.position.set(-13, 15, 15)
    this.sun.target.position.set(1, 3.4, -1)
    this.sun.map = windowLight()
    this.sun.castShadow = true
    this.sun.shadow.mapSize.setScalar(this.mobile ? 1024 : 2048)
    this.sun.shadow.bias = -0.0004
    this.sun.shadow.normalBias = 0.03
    this.sun.shadow.camera.near = 5
    this.sun.shadow.radius = 3
    this.lampLight.castShadow = true
    this.lampLight.shadow.mapSize.setScalar(this.mobile ? 1024 : 1536)
    this.lampLight.shadow.bias = -0.0006
    this.lampLight.shadow.normalBias = 0.012
    this.lampLight.shadow.camera.near = 0.1
    this.lampLight.shadow.radius = 4
    this.scene.add(this.sun, this.sun.target, this.lampLight, this.lampLight.target, this.beam, this.beam.target)
    for (let i = 0; i < 8; i++) {
      const p = new THREE.PointLight('#ffe7c4', 0, 4.4, 1.6)
      slotAt(i, p.position).add(v.set(0, 2.5, 0.35))
      this.glow.push(p)
      this.scene.add(p)
    }
    this.resize()
  }

  resize() {
    this.width = innerWidth
    this.height = innerHeight
    const w = Math.round(this.width * this.ratio), h = Math.round(this.height * this.ratio)
    this.renderer.setSize(w, h, false)
    this.lens.setSize(w, h)
    this.camera.aspect = this.width / this.height
    this.camera.updateProjectionMatrix()
  }

  /** Room taken by panels, so the subject sits in the middle of what's left */
  setInsets(i: Partial<Insets>) { Object.assign(this.insets, i) }

  view(t: Tank) { return this.views.get(t.id) }

  look(t: Tank | null) {
    this.peek = null
    this.tank = t
    this.follow = null
    this.touching = false
    if (t) this.reframe()
    else { this.aim.turn = 0; this.aim.tip = 0.05 }
  }

  private room4() {
    const { insets: i } = this
    return { w: Math.max(200, this.width - i.left - i.right), h: Math.max(200, this.height - i.top - i.bottom) }
  }

  /** How far back to stand for something this big to fit */
  private distanceFor(w: number, h: number) {
    const space = this.room4()
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
    return Math.max(h / 2 / tan / (space.h / this.height), w / 2 / tan / (space.w / this.height))
  }

  reframe() {
    const t = this.tank
    if (!t) return
    const { w, h, d } = HOMES[t.home]
    this.aim.turn = 0.12
    this.aim.tip = 0.2
    this.aim.far = this.distanceFor(w * 1.12, h * 1.14) + d / 2
  }

  orbit(dx: number, dy: number) {
    if (!this.tank) {
      const reach = Math.max(0, SHELF.w / 2 - this.viewWidth() / 2 + 0.4)
      this.pan = THREE.MathUtils.clamp(this.pan - (dx / this.width) * this.viewWidth(), -reach, reach)
      return
    }
    this.aim.turn = THREE.MathUtils.clamp(this.aim.turn - dx * 0.005, -1.25, 1.25)
    this.aim.tip = THREE.MathUtils.clamp(this.aim.tip + dy * 0.004, -0.06, 1.05)
  }
  private viewWidth() { return 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.now.far * this.camera.aspect }

  zoom(by: number) {
    if (!this.tank) return
    const { w, h, d } = HOMES[this.tank.home]
    const most = this.distanceFor(w * 1.3, h * 1.3) + d / 2
    this.aim.far = THREE.MathUtils.clamp(this.aim.far * by, this.follow === null ? 1.15 : 0.72, most)
  }

  exposed(a: Animal) {
    if (a.site.on === 'soil') return this.subject?.site.on === 'soil'
    if (a.site.on === 'under') return a.site.key === 'd' + this.peek || a.site.key === this.subject?.site.key
    return true
  }

  /** Inspect the shelter in place, without moving it in the simulation. */
  lookUnder(cork: Decor) {
    this.follow = null
    this.peek = cork.id
    this.aim.turn = THREE.MathUtils.clamp(cork.yaw, -0.5, 0.5)
    this.aim.tip = 0.91
    this.aim.far = this.distanceFor(1.48, 1.05) + 0.24
  }

  get subject() { return this.tank?.animals.find(a => a.id === this.follow) }

  /** Goes in close and stays with it */
  chase(a: Animal | null) {
    this.peek = null
    this.follow = a?.id ?? null
    if (!a) return
    // Long animals are tracked at the head. Keep more of their trail in view.
    const size = bodyLength(a) * (groupOf(a.species) === 'millipede' ? 0.74 : 1)
    this.aim.far = Math.max(0.72, this.distanceFor(size * 1.95, size * 1.62) + 0.2)
    this.faceSurface(a)
  }

  private faceSurface(a: Animal) {
    const { on, wall } = a.site
    this.surface = on + (wall ?? '')
    this.aim.tip = on === 'under' || on === 'soil' ? 0.85 : on === 'ground' ? 0.48 : 0.08
    if (on === 'wall' && wall! % 2) this.aim.turn = wall === 1 ? -0.7 : 0.7
    else this.aim.turn = 0.16
  }

  get day() {
    const h = this.game.hour
    return THREE.MathUtils.smoothstep(h, 6.6, 7.6) * (1 - THREE.MathUtils.smoothstep(h, 19.4, 20.4))
  }

  private light(dt: number) {
    const day = this.day, h = this.game.hour
    const lowSun = 1 - Math.min(1, Math.abs(h - 13) / 6.5)
    const night = 1 - day
    this.sky.intensity = 0.38 + 0.22 * day
    this.sky.color.setRGB(0.42 + 0.58 * day, 0.55 + 0.38 * day, 0.95 - 0.1 * day)
    this.sky.groundColor.setRGB(0.12 + 0.4 * day, 0.13 + 0.3 * day, 0.24 + 0.05 * day)
    this.sun.intensity = 0.95 * night + day * (2.6 + 1.6 * lowSun)
    this.sun.color.setRGB(0.5 * night + day, 0.66 * night + day * (0.72 + 0.2 * lowSun), night + day * (0.42 + 0.34 * lowSun))
    this.sun.position.x = -13 + (h - 13) * 0.5
    this.scene.environmentIntensity = 0.1 + 0.2 * day
    const { tank } = this
    // A close-up at night gets a little moonlight of its own, or there'd be nothing to see
    this.lampLight.intensity = damp(this.lampLight.intensity, tank ? 6 * night + 15 * day : 0, 6, dt)
    this.lampLight.color.setRGB(0.5 * night + day, 0.68 * night + 0.9 * day, 1 * night + 0.74 * day)
    if (this.uv && night) this.lampLight.intensity *= 1 - 0.55 * night
    if (tank) {
      const { h: top, d } = HOMES[tank.home]
      slotAt(tank.slot, v)
      this.lampLight.position.set(v.x - 0.68, v.y + top + 0.55, d * 0.37)
      this.lampLight.target.position.set(v.x - 0.05, v.y, -0.05)
    }
    for (const g of this.glow) g.intensity = 0
    for (const t of this.game.s.tanks) {
      const g = this.glow[t.slot]!
      g.position.y = slotAt(t.slot, v).y + HOMES[t.home].h - 0.15
      g.intensity = (t === tank ? 0.65 : 9) * day + 0.35 * night
    }
    // UV torch, held just by the camera
    const on = this.uv && tank && this.touching
    this.beam.intensity = damp(this.beam.intensity, on ? 5 + 7 * night : 0, 16, dt)
    torch.uTorchOn.value = damp(torch.uTorchOn.value, on ? 0.12 + 1.1 * night : 0, 16, dt)
    if (tank) {
      slotAt(tank.slot, v).add(this.touch)
      torch.uTorch.value.set(v.x, v.y, v.z, 1.15)
      this.beam.target.position.copy(v)
      this.beam.position.copy(this.camera.position).add(u.set(0.5, -0.3, 0))
    }
  }

  private moveCamera(dt: number) {
    const { aim, now, tank } = this
    let quick = 4.2
    if (tank) {
      const { h } = HOMES[tank.home]
      slotAt(tank.slot, v)
      const who = this.subject
      const cork = tank.decor.find(d => d.id === this.peek)
      if ((this.follow !== null && !who) || (this.peek !== null && !cork)) {
        this.chase(null)
        this.reframe()
      }
      if (who) {
        if (this.surface !== who.site.on + (who.site.wall ?? '')) this.faceSurface(who)
        const size = bodyLength(who)
        const back = size * (groupOf(who.species) === 'snail' ? 0.33 : groupOf(who.species) === 'millipede' ? 0.18 : 0)
        v.x += who.at[0] - who.dir[0] * back
        v.y += who.at[1] + who.up[1] * size * 0.12 - who.dir[1] * back
        v.z += who.at[2] - who.dir[2] * back
        quick = 3
      } else if (cork) {
        v.x += cork.x
        v.y += soilAt(tank, cork.x, cork.z) + 0.06
        v.z += cork.z
      } else {
        // Pulls towards the soil as you go in, since that's where most of it happens
        const close = 1 - THREE.MathUtils.clamp((aim.far - 1.5) / 5, 0, 1)
        v.y += THREE.MathUtils.lerp(h * 0.47, soilDepth(tank) + 0.25, close)
      }
      aim.x = v.x; aim.y = v.y; aim.z = v.z
    } else {
      // The whole shelf if it fits, or its full height with some room to slide along
      const tall = this.distanceFor(1, BAY.h * 2 + 1.9) + SHELF.d / 2
      const all = Math.max(tall, this.distanceFor(SHELF.w + 0.6, 1) + SHELF.d / 2)
      aim.far = all < tall * 1.3 ? all : tall
      if (aim.far === all) this.pan = 0
      aim.x = this.pan
      aim.y = BAY.h + 0.42
      aim.z = 0
      if (!this.calm) { aim.turn = this.drift.x * 0.05; aim.tip = 0.05 + this.drift.y * 0.03 }
    }
    const rate = this.calm ? 40 : quick
    for (const k of ['x', 'y', 'z', 'turn', 'tip', 'far'] as const) now[k] = damp(now[k], aim[k], rate, dt)
    for (const k of ['top', 'right', 'bottom', 'left'] as const) this.shown[k] = damp(this.shown[k], this.insets[k], rate, dt)
    const { x, y, z, turn, tip, far } = now
    this.camera.position.set(x + Math.sin(turn) * Math.cos(tip) * far, y + Math.sin(tip) * far, z + Math.cos(turn) * Math.cos(tip) * far)
    // Stays under the shelf above
    if (tank) {
      const roof = slotAt(tank.slot, u).y + BAY.h - 0.55
      const over = this.camera.position.y - roof
      if (over > 0 && Math.abs(this.camera.position.z) < SHELF.d / 2 + 0.2) this.camera.position.y = roof
    }
    for (const [id, view] of this.views) view.lid.visible = id !== tank?.id || this.camera.position.y < view.object.position.y + view.size.h - 0.3
    this.camera.lookAt(x, y, z)
    const { shown: i } = this
    this.camera.setViewOffset(this.width, this.height, (i.right - i.left) / 2, (i.bottom - i.top) / 2, this.width, this.height)
  }

  render(dt: number, pace: number) {
    const { game } = this
    this.time += dt
    for (const t of game.s.tanks) if (!this.views.has(t.id)) {
      const view = new TankView(t)
      slotAt(t.slot, view.object.position)
      this.scene.add(view.object)
      this.views.set(t.id, view)
    }
    for (const [id, view] of this.views) if (!game.s.tanks.some((t) => t.id === id)) { view.dispose(); this.views.delete(id) }
    if (this.tank && !game.s.tanks.includes(this.tank)) this.look(null)

    const day = this.day
    let turn = 0
    for (const t of game.s.tanks) {
      const near = t === this.tank
      // The ones you aren't looking into take it in turns
      const mine = near || !this.tank || (this.frames + turn++) % 3 === 0
      const view = this.views.get(t.id)!
      const subject = near ? this.subject : undefined
      view.inspect(near ? this.peek : null, subject, this.calm)
      if (mine) view.update({ dt: near || !this.tank ? dt : dt * 3, time: this.time, pace: Math.max(pace, 0.001), gaze: near && this.touching ? this.touch : null, near }, day, tankName(t), game.trouble(t)?.text ?? null)
    }
    this.room.update(game.s)
    this.moveCamera(dt)
    this.light(dt)
    this.lens.dim = damp(this.lens.dim, this.darkness, 7, dt)
    const t = this.tank
    // Close work has less in focus
    const blur = t ? THREE.MathUtils.clamp(2.3 / this.now.far, 0.4, 1.15) : 0
    this.lens.render(this.renderer, this.scene, this.camera, this.now.far, blur)
    this.pacing(dt)
    this.frames++
  }

  /** Gives up some sharpness if the frames are coming slowly */
  private pacing(dt: number) {
    // Include sustained slow frames even at the simulation’s 100 ms limit.
    if (document.hidden || this.time < 3) return
    this.slow = this.slow * 0.97 + dt * 0.03
    if (this.frames % 90 || !this.frames) return
    if (this.slow > 0.027 && this.ratio > 0.7) { this.ratio = Math.max(0.7, this.ratio * 0.82); this.resize() }
  }

  // Finding things under the pointer

  aimAt(x: number, y: number) {
    this.pointer.set((x / this.width) * 2 - 1, 1 - (y / this.height) * 2)
    this.drift.copy(this.pointer)
    this.camera.updateMatrixWorld()
    this.ray.setFromCamera(this.pointer, this.camera)
  }

  /** The tank or empty space on the shelf at this point */
  slotUnder(x: number, y: number): number | null {
    this.aimAt(x, y)
    let best: number | null = null, near = Infinity
    const box = new THREE.Box3()
    for (let i = 0; i < 8; i++) {
      const t = this.game.s.tanks.find((q) => q.slot === i)
      const { w, h, d } = t ? HOMES[t.home] : { w: 2.8, h: 2.2, d: 2 }
      slotAt(i, v)
      box.min.set(v.x - w / 2, v.y - 0.35, -d / 2)
      box.max.set(v.x + w / 2, v.y + h + 0.1, d / 2 + 0.45)
      const hit = this.ray.ray.intersectBox(box, u)
      if (hit && hit.distanceTo(this.camera.position) < near) { near = hit.distanceTo(this.camera.position); best = i }
    }
    return best
  }

  /** Moves `touch` to the soil under the pointer, or to the back glass if that's past it */
  reach(x: number, y: number): THREE.Vector3 | null {
    if (!this.tank) return null
    this.aimAt(x, y)
    const view = this.views.get(this.tank.id)
    if (!view) return null
    const { w, h, d } = HOMES[this.tank.home]
    const hit = this.ray.intersectObject(view.soil, false)[0]
    slotAt(this.tank.slot, v)
    if (hit) this.touch.copy(hit.point).sub(v)
    else {
      const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -(v.z - d * 0.2))
      if (!this.ray.ray.intersectPlane(plane, u)) return null
      this.touch.copy(u).sub(v)
    }
    this.touching = Math.abs(this.touch.x) < w * 0.75 && this.touch.y < h * 1.2 && this.touch.y > -0.5
    this.touch.set(THREE.MathUtils.clamp(this.touch.x, -w / 2, w / 2), THREE.MathUtils.clamp(this.touch.y, 0, h), THREE.MathUtils.clamp(this.touch.z, -d / 2, d / 2))
    return this.touching ? this.touch : null
  }

  /** Where a point in the open tank is on screen, and how many pixels a unit is there */
  project(at: readonly [number, number, number]): { x: number; y: number; scale: number } {
    slotAt(this.tank!.slot, v).add(u.set(...at))
    const far = v.distanceTo(this.camera.position)
    v.project(this.camera)
    return { x: (v.x + 1) * 0.5 * this.width, y: (1 - v.y) * 0.5 * this.height, scale: this.height / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * far) }
  }

  animalUnder(x: number, y: number, slack = 16): Animal | null {
    let best: Animal | null = null, near = Infinity
    for (const a of this.tank?.animals ?? []) {
      if (!this.exposed(a)) continue
      const lift = bodyLength(a) * 0.13
      const p = this.project([a.at[0] + a.up[0] * lift, a.at[1] + a.up[1] * lift, a.at[2] + a.up[2] * lift])
      const far = Math.hypot(p.x - x, p.y - y) - bodyLength(a) * p.scale * 0.42
      if (far < slack && far < near) { near = far; best = a }
    }
    return best
  }

  nearest<T extends { at: readonly [number, number, number] }>(list: T[], x: number, y: number, within = 34): T | null {
    let best: T | null = null, near = within
    for (const item of list) { const p = this.project(item.at); const d = Math.hypot(p.x - x, p.y - y); if (d < near) { near = d; best = item } }
    return best
  }

  decorUnder(x: number, y: number): Decor | null {
    if (!this.tank) return null
    this.aimAt(x, y)
    const hit = this.ray.intersectObjects(this.views.get(this.tank.id)?.decorModels() ?? [], true)[0]
    let o: THREE.Object3D | null = hit?.object ?? null
    while (o && o.userData.decor === undefined) o = o.parent
    return o ? this.tank.decor.find((d) => d.id === o!.userData.decor) ?? null : null
  }

  // Pictures

  /** What's on screen inside this rectangle, as a small picture. Call straight after `render`. */
  snap(x: number, y: number, w: number, h: number): string {
    const c = document.createElement('canvas')
    c.width = 400
    c.height = 300
    c.getContext('2d')!.drawImage(this.renderer.domElement, x * this.ratio, y * this.ratio, w * this.ratio, h * this.ratio, 0, 0, 400, 300)
    // Leave room for the simulation alongside 200 notebook photos in localStorage.
    // Some mobile browsers silently encode PNG when WebP export is unavailable.
    const webp = c.toDataURL('image/webp', 0.74)
    if (webp.startsWith('data:image/webp') && webp.length <= 20000) return webp
    const small = document.createElement('canvas')
    small.width = 288
    small.height = 216
    small.getContext('2d')!.drawImage(c, 0, 0, small.width, small.height)
    return small.toDataURL('image/jpeg', 0.62)
  }

  private readonly portraits = new Map<string, string>()
  /** A picture for the catalogue, taken with the real models */
  portrait(kind: 'animal' | 'decor' | 'home', id: string): string {
    const key = `${kind}-${id}`
    const had = this.portraits.get(key)
    if (had) return had
    const scene = new THREE.Scene()
    scene.environment = this.scene.environment
    scene.environmentIntensity = 0.5
    const key1 = new THREE.DirectionalLight('#fff1dc', 2.6), back = new THREE.DirectionalLight('#a9d4ff', 1)
    key1.position.set(-2, 4, 3)
    back.position.set(3, 2, -3)
    scene.add(key1, back, new THREE.HemisphereLight('#ffffff', '#8a7a6a', 0.8))
    const camera = new THREE.PerspectiveCamera(26, 4 / 3, 0.05, 40)
    const tank: Tank = { id: 0, slot: 0, home: (kind === 'home' ? id : 'tank') as HomeId, label: '', ground: 'coir', deep: false, humidity: 55, temp: 22, heat: 0, vent: 1, mould: 0, springtails: false, timer: false, decor: [], animals: [], prey: [], food: [], mess: [], clutches: [], hammock: null }
    let size = 1, y = 0.1
    const transient: { dispose(): void }[] = []
    if (kind === 'animal') {
      const group = groupOf(id as SpeciesId)
      // Browsing pictures must not consume IDs or random draws in the player's game.
      const studio = new Game({ ...this.game.s, tanks: [], pots: [] })
      const a = studio.make(id as SpeciesId, { id: 3, stage: adultStage(id as SpeciesId), genes: [[0, 0], [0, 0]], sex: 'f' })
      Object.assign(a, { at: [0, soilAt(tank, 0, 0), 0], dir: [0.62, 0, 0.78], act: group === 'mantis' ? 'sway' : group === 'snail' ? 'stare' : group === 'stick' ? 'sway' : 'stare' })
      const c = makeCreature(a)
      const smooth = new Limbs(900, 'smooth'), hairy = new Limbs(130, 'hairy')
      transient.push(c, smooth, hairy)
      scene.add(c.object, smooth.mesh, hairy.mesh)
      for (let i = 0; i < 90; i++) { smooth.start(); hairy.start(); c.update(a, { dt: 0.05, time: 1 + i * 0.05, pace: 1, smooth, hairy, tank, gaze: null, near: true }) }
      smooth.finish()
      hairy.finish()
      size = bodyLength(a) * ({ millipede: 1.06, tarantula: 1.45, stick: 1.15, isopod: 1.35, scorpion: 1.1, snail: 1.25 }[group as string] ?? 1.3)
      y = soilAt(tank, 0, 0) + bodyLength(a) * ({ snail: 0.22, mantis: 0.16, scorpion: 0.13, jumper: 0.12 }[group as string] ?? 0.05)
      if (group === 'millipede') camera.userData.x = -bodyLength(a) * 0.29
    } else if (kind === 'decor') {
      const m = decorModel({ id: 2, kind: id as DecorId, x: 0, z: 0, yaw: -0.5 }, tank)
      scene.add(m)
      const box = new THREE.Box3().setFromObject(m), s = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3())
      m.position.sub(mid)
      size = Math.max(s.x, s.y * 1.3, s.z) * 1.12
      y = 0
    } else {
      const view = new TankView(tank)
      transient.push(view)
      view.update({ dt: 0.1, time: 1, pace: 1, gaze: null, near: true }, 1, '', null)
      view.object.traverse((o) => { if (o instanceof THREE.Mesh && o.geometry instanceof THREE.PlaneGeometry && o.position.y < 0) o.visible = false })
      scene.add(view.object)
      size = 4
      y = HOMES[tank.home].h / 2
    }
    const x = (camera.userData.x as number | undefined) ?? 0
    camera.position.set(x, y + size * 1.05, size * 2.15)
    camera.lookAt(x, y, 0)
    const { renderer } = this
    // Draw the preview into a corner and copy it before the next frame.
    // Keep the full-size canvas and its depth buffers allocated.
    const width = Math.min(renderer.domElement.width, Math.floor(renderer.domElement.height * 4 / 3), kind === 'decor' ? 240 : 480)
    const height = Math.floor(width * 0.75)
    const viewport = renderer.getViewport(new THREE.Vector4())
    renderer.setViewport(0, 0, width, height)
    renderer.setScissor(0, 0, width, height)
    renderer.setScissorTest(true)
    renderer.setClearColor('#000000', 0)
    renderer.setClearAlpha(0)
    renderer.setRenderTarget(null)
    renderer.clear()
    renderer.render(scene, camera)
    const c = document.createElement('canvas')
    c.width = 240
    c.height = 180
    c.getContext('2d')!.drawImage(renderer.domElement, 0, renderer.domElement.height - height, width, height, 0, 0, 240, 180)
    renderer.setScissorTest(false)
    renderer.setViewport(viewport)
    const url = c.toDataURL('image/webp', 0.86)
    this.portraits.set(key, url)
    for (const resource of transient) resource.dispose()
    return url
  }
}

export function tankName(t: Tank): string {
  if (t.label) return t.label
  const a = t.animals[0]
  if (!a) return t.clutches.length ? 'Eggs' : 'Empty'
  const sp = SPECIES[a.species]
  if (a.species !== groupOf(a.species)) return sp.loner ? a.name : sp.name
  return { isopod: 'Isopods', stick: 'Stick insects', snail: 'Snails', millipede: 'Millipedes', scorpion: 'Scorpions', jumper: a.name, tarantula: a.name, mantis: a.name }[groupOf(a.species)]
}
