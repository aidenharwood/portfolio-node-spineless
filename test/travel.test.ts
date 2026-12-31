import { Game } from '../src/game/game.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { DECOR, HOMES, perches, topAt } from '../src/game/decor.ts'
import { stepAnimal } from '../src/game/mind.ts'
import { clearance } from '../src/game/navigation.ts'
import { adultStage, SPECIES_ORDER } from '../src/game/species.ts'
import { advance, go, leapTo, settle } from '../src/game/travel.ts'
import { bare, idealTank } from './helpers.ts'

test('a route clears both ornaments and the glass at every point, in either order', () => {
  const g = bare(), t = idealTank(g, 'isopod')
  t.decor = []
  g.addDecor(t, 'castle', -0.34, 0)
  g.addDecor(t, 'gnome', 0.41, 0.25)
  for (const side of [-1, 1]) {
    t.decor.reverse()
    const a = g.make('isopod', { stage: 2, at: [0.9 * side, 0, 0] })
    settle(a, t)
    const pad = clearance(a)
    go(a, t, { on: 'ground', x: -side * 0.9, z: 0 })
    assert.ok(a.path.length > 1)
    for (let i = 0; a.path.length && i < 2000; i++) {
      advance(a, t, 0.42, 0.025)
      for (const d of t.decor) assert.ok(Math.hypot(a.at[0] - d.x, a.at[2] - d.z) >= DECOR[d.kind].r + pad - 1e-6)
      assert.ok(Math.abs(a.at[2]) <= HOMES[t.home].d / 2 - pad + 1e-6)
      assert.ok(a.at[1] >= topAt(t, a.at[0], a.at[2]) - 1e-6)
    }
    assert.equal(a.at[0], -side * 0.9)
  }
})

test('all 48 adult forms respect their own margins at extreme floor targets', () => {
  for (const id of SPECIES_ORDER) {
    const g = bare(), t = idealTank(g, id), a = g.make(id, { stage: adultStage(id), sex: 'f' })
    t.decor = []
    settle(a, t)
    go(a, t, { on: 'ground', x: 50, z: -50 })
    for (let i = 0; i < 500 && a.path.length; i++) advance(a, t, 1, 0.05)
    const { w, d } = HOMES[t.home]
    assert.equal(a.at[0], w / 2 - clearance(a), id)
    assert.equal(a.at[2], clearance(a) - d / 2, id)
  }
})

test('placing decor on a resting resident and dragging a perch refreshes support', () => {
  const g = bare(), t = idealTank(g, 'jumper'), a = g.make('jumper')
  t.decor = []
  t.animals.push(a)
  g.addDecor(t, 'skull', 0, 0)
  assert.ok(Math.hypot(a.at[0], a.at[2]) >= DECOR.skull.r + clearance(a))
  t.decor = []
  const branch = g.addDecor(t, 'branch', -0.5, 0)
  assert.ok(typeof branch !== 'string')
  a.site = { on: 'perch', key: perches(t)[0]!.key, i: 3 }
  settle(a, t)
  const before = [...a.at]
  g.moveDecor(t, branch, 0.7, 0.45)
  assert.notDeepEqual(a.at, before)
  g.removeDecor(t, branch)
  assert.equal(a.site.on, 'ground')
  assert.equal(a.at[1], topAt(t, a.at[0], a.at[2]))
})

test('a strike travels over time and a high jump stays under the lid', () => {
  const g = bare(), t = idealTank(g, 'jumper'), h = HOMES[t.home].h
  t.decor = []
  const a = g.make('jumper', { act: 'strike', left: 0.32, at: [-0.4, h - 0.16, 0] })
  leapTo(a, t, { on: 'wall', wall: 1, u: 0, y: h })
  stepAnimal(a, t, g, 0.04)
  assert.ok(a.at[0] > -0.4 && a.at[0] < 0)
  for (let i = 0; i < 18; i++) {
    stepAnimal(a, t, g, 0.04)
    assert.ok(a.at[1] < h)
  }
  assert.equal(a.site.on, 'wall')
})

test('jumping towards an obstructed spot takes a walkable detour', () => {
  const g = bare(), t = idealTank(g, 'jumper')
  t.decor = []
  g.addDecor(t, 'castle', 0, 0)
  const a = g.make('jumper', { at: [-0.8, 0, 0] })
  settle(a, t)
  leapTo(a, t, { on: 'ground', x: 0.8, z: 0 })
  assert.ok(a.path.length > 1 && !a.path.some(s => s.jump))
})

test('a loaded resident inside a new solid gets a safe starting position', () => {
  const g = bare(), t = idealTank(g, 'jumper')
  t.decor = []
  g.addDecor(t, 'mushroom', 0, 0)
  t.animals.push(g.make('jumper'))
  const loaded = new Game(structuredClone(g.s))
  const a = loaded.all()[0]!
  assert.ok(Math.hypot(a.at[0], a.at[2]) >= DECOR.mushroom.r + clearance(a))
})
