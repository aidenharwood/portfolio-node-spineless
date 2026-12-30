import assert from 'node:assert/strict'
import test from 'node:test'
import { soilAt, toLocal } from '../src/game/decor.ts'
import { Game } from '../src/game/game.ts'
import { huddleSpot, temperament } from '../src/game/individual.ts'
import { stepAnimal } from '../src/game/mind.ts'
import { SPECIES_ORDER } from '../src/game/species.ts'
import { go } from '../src/game/travel.ts'
import { bare, idealTank } from './helpers.ts'

test('the old Woodlouse group spreads out on load without losing custom names', () => {
  const g = new Game()
  const t = g.s.tanks[1]!, cork = t.decor[0]!
  const group = t.animals.filter(a => a.site.on === 'under')
  assert.ok(group.length >= 2)
  for (const a of group) {
    a.name = 'Woodlouse'
    a.at = [cork.x, soilAt(t, cork.x, cork.z), cork.z]
  }
  group[0]!.name = 'Billy'
  const loaded = new Game(structuredClone(g.s))
  const residents = loaded.s.tanks[1]!.animals.filter(a => a.site.on === 'under')
  assert.equal(residents[0]!.name, 'Billy')
  assert.equal(new Set(residents.map(a => a.name)).size, group.length)
  assert.equal(new Set(residents.map(a => a.at.join())).size, group.length)
  assert.deepEqual(new Game(structuredClone(loaded.s)).s, loaded.s)
})

test('arrivals reserve distinct places under rotated cork', () => {
  const t = new Game().s.tanks[1]!, cork = t.decor[0]!
  cork.yaw = 1.3
  const destinations = new Set<string>()
  for (const a of t.animals) a.site = { on: 'ground' }
  for (const a of t.animals) {
    const spot = huddleSpot(t, cork, a.id)
    go(a, t, { on: 'under', decor: cork.id, spot })
    const [x, , z] = a.path.at(-1)!.p
    const [along, across] = toLocal(cork, x, z)
    assert.ok(Math.abs(along) < 0.5 && Math.abs(across) < 0.3)
    destinations.add([x, z].join())
  }
  assert.equal(destinations.size, t.animals.length)
})

test('temperament affects walking speed in every species and survives a reload', () => {
  for (const species of SPECIES_ORDER) {
    const g = bare(), t = idealTank(g, species)
    t.decor = []
    const distances = new Map<string, number>()
    for (let id = 50; id < 60; id++) {
      const a = g.make(species, { id, sex: 'f', dir: [1, 0, 0], at: [0, soilAt(t, 0, 0), 0] })
      t.animals.push(a)
      go(a, t, { on: 'ground', x: 0.5, z: 0 })
      stepAnimal(a, t, g, 0.1)
      distances.set(temperament(a).name, a.at[0])
    }
    assert.ok(distances.get('Restless')! > distances.get('Laid-back')!, species)
    const loaded = new Game(structuredClone(g.s))
    assert.deepEqual(loaded.all().map(temperament), t.animals.map(temperament))
  }
})
