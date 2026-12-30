import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { SLOTS } from '../game/game.ts'
import type { State } from '../game/types.ts'
import { Sculpt } from './sculpt.ts'
import { wallpaper, wood } from './textures.ts'

export const COLUMNS = 4
export const BAY = { w: 3.52, h: 3.72 }
export const SHELF = { w: BAY.w * COLUMNS + 0.3, d: 2.9 }

/** The middle of the board that a slot's tank stands on. The top row fills first. */
export function slotAt(slot: number, out = new THREE.Vector3()): THREE.Vector3 {
  const row = Math.floor(slot / COLUMNS), column = slot % COLUMNS
  return out.set((column - (COLUMNS - 1) / 2) * BAY.w, row === 0 ? BAY.h : 0, 0)
}

const ROSETTE = { 1: '#c8372d', 2: '#2f5fa8', 3: '#e0b23c' }

/** The spare room: Maureen's wallpaper, the shelf, and what has ended up on top of it */
export class Room {
  readonly object = new THREE.Group()
  readonly wall: THREE.Mesh
  private readonly pots = new THREE.Group()
  private readonly rosettes = new THREE.Group()
  private readonly gaps: THREE.Mesh[] = []
  private potKey = ''
  private rosetteCount = -1

  constructor() {
    const paper = wallpaper().clone()
    paper.repeat.set(9, 5)
    this.wall = new THREE.Mesh(new THREE.PlaneGeometry(45, 25), new THREE.MeshStandardMaterial({ map: paper, roughness: 0.95 }))
    this.wall.position.set(0, 4, -1.62)
    this.wall.receiveShadow = true
    this.object.add(this.wall)

    // The shelf has a dark back, so the animals show up against it
    const back = new THREE.Mesh(new THREE.PlaneGeometry(SHELF.w, BAY.h * 2), new THREE.MeshStandardMaterial({ color: '#1f3a3b', roughness: 0.9, transparent: true, opacity: 0.72 }))
    back.position.set(0, BAY.h - 0.1, -1.5)
    back.receiveShadow = true
    this.object.add(back)

    const map = wood().clone()
    map.repeat.set(1, 1)
    const timber = new THREE.MeshPhysicalMaterial({ map, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4 })
    const ends = new THREE.MeshPhysicalMaterial({ map, color: '#e8d2bd', roughness: 0.6, clearcoat: 0.2 })
    const plank = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => {
      const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.03), m)
      mesh.position.set(x, y, z)
      mesh.castShadow = mesh.receiveShadow = true
      this.object.add(mesh)
    }
    for (let r = 0; r < 3; r++) plank(SHELF.w, 0.26, SHELF.d, 0, r * BAY.h - 0.19, 0, timber)
    for (const x of [1, -1]) plank(0.22, BAY.h * 2 + 1.3, SHELF.d + 0.04, x * (SHELF.w / 2 + 0.08), BAY.h - 0.75, 0, ends)
    plank(0.16, BAY.h * 2, SHELF.d - 0.1, 0, BAY.h - 0.2, 0, ends)
    plank(SHELF.w, 0.9, 0.12, 0, -0.75, SHELF.d / 2 - 0.2, timber)

    // Room for one more
    for (let i = 0; i < SLOTS; i++) {
      const mark = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6), new THREE.MeshBasicMaterial({ color: '#2a1a10', transparent: true, opacity: 0.12, depthWrite: false }))
      mark.rotation.x = -Math.PI / 2
      slotAt(i, mark.position).y -= 0.052
      this.gaps.push(mark)
      this.object.add(mark)
    }
    this.clutter()
    this.object.add(this.pots, this.rosettes)
  }

  private clutter() {
    const top = BAY.h * 2 - 0.06
    const s = new Sculpt()
    // Books, leaning
    const spines = ['#b5473a', '#e7d9b8', '#3f6f66', '#d99a3e', '#46507d', '#8b5a7a', '#e7d9b8']
    let x = -6.9
    spines.forEach((c, i) => { const w = 0.2 + (i % 3) * 0.07, h = 1.25 + ((i * 7) % 5) * 0.11; s.add(new THREE.BoxGeometry(w, h, 0.95), c, { x: x + w / 2, y: top + h / 2, z: 0.1, rz: i === 6 ? -0.13 : 0 }); s.add(new THREE.BoxGeometry(w * 1.01, 0.05, 0.96), '#f6e9c9', { x: x + w / 2, y: top + h * 0.78, z: 0.1, rz: i === 6 ? -0.13 : 0 }); x += w + 0.015 })
    // A mug that says nothing for itself
    s.add(new THREE.CylinderGeometry(0.26, 0.24, 0.55, 26, 1, true), '#e9694f', { x: 6.2, y: top + 0.28, z: 0.75 }).add(new THREE.CircleGeometry(0.24, 26), '#4a2a18', { x: 6.2, y: top + 0.47, z: 0.75, rx: -Math.PI / 2 }).add(new THREE.TorusGeometry(0.15, 0.04, 10, 20), '#e9694f', { x: 6.5, y: top + 0.28, z: 0.75 })
    const m = s.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }))
    this.object.add(m)
    // The spray bottle
    const b = new Sculpt()
    b.add(new THREE.CylinderGeometry(0.27, 0.29, 0.8, 24), '#8ec6cf', { x: 5.1, y: top + 0.4, z: 0.35 }).add(new THREE.CylinderGeometry(0.1, 0.26, 0.2, 24), '#8ec6cf', { x: 5.1, y: top + 0.9, z: 0.35 }).add(new THREE.BoxGeometry(0.42, 0.2, 0.17), '#f2f2ee', { x: 5.0, y: top + 1.12, z: 0.35 }).add(new THREE.BoxGeometry(0.06, 0.26, 0.1), '#e9694f', { x: 4.9, y: top + 0.94, z: 0.35, rz: -0.35 })
    this.object.add(b.mesh(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.25, clearcoat: 0.6 })))
  }

  update(s: State) {
    this.gaps.forEach((g, i) => { g.visible = !s.tanks.some((t) => t.slot === i) })
    const key = s.pots.map((a) => a.id).join()
    if (key !== this.potKey) {
      this.potKey = key
      this.pots.clear()
      s.pots.forEach((_, i) => {
        const pot = new Sculpt()
          .add(new THREE.CylinderGeometry(0.2, 0.16, 0.34, 20), '#dfe9e6', { y: 0.17 }).add(new THREE.CylinderGeometry(0.215, 0.215, 0.05, 20), ['#e9694f', '#3f8f8a', '#e0b23c'][i % 3]!, { y: 0.36 })
          .add(new THREE.CylinderGeometry(0.165, 0.155, 0.1, 20), '#5a3a26', { y: 0.06 }).mesh(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.25, transparent: true, opacity: 0.9, clearcoat: 0.5 }))
        pot.position.set(-3.6 + (i % 6) * 0.52, BAY.h * 2 - 0.06 + (i >= 6 ? 0.39 : 0), 0.55)
        this.pots.add(pot)
      })
    }
    if (s.rosettes.length !== this.rosetteCount) {
      this.rosetteCount = s.rosettes.length
      this.rosettes.clear()
      s.rosettes.slice(-7).forEach((r, i) => {
        const c = ROSETTE[r.place], k = new Sculpt()
        for (const side of [1, -1]) k.add(new THREE.PlaneGeometry(0.17, 0.62), c, { x: side * 0.1, y: -0.45, rz: side * 0.2, z: -0.02 })
        const frill = new THREE.CircleGeometry(0.36, 48), p = frill.getAttribute('position') as THREE.BufferAttribute
        for (let n = 1; n < p.count; n++) { const f = 1 + 0.06 * Math.sin(n * 1.7); p.setXYZ(n, p.getX(n) * f, p.getY(n) * f, 0.03 * Math.sin(n * 1.7)) }
        k.add(frill, c).add(new THREE.CircleGeometry(0.2, 30), '#fbf3e2', { z: 0.04 }).add(new THREE.CircleGeometry(0.13, 30), c, { z: 0.05 })
        const m = k.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }))
        m.position.set(-0.7 + i * 0.8, BAY.h * 2 + 0.93, -1.5)
        m.rotation.z = Math.sin(i * 4) * 0.08
        this.rosettes.add(m)
      })
    }
  }
}
