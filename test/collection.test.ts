import assert from 'node:assert/strict'
import test from 'node:test'
import { Game } from '../src/game/game.ts'
import { GROUPS, groupOf, NOTE_COUNT, noteKey, SPECIES, SPECIES_ORDER } from '../src/game/species.ts'
import { load, save } from '../src/game/save.ts'
import { bare, idealTank } from './helpers.ts'

test('each group offers three species with independent notebook and colour records', () => {
  const keys = new Set<string>()
  for (const group of GROUPS) {
    const ids = SPECIES_ORDER.filter(id => groupOf(id) === group)
    assert.equal(ids.length, 3)
    for (const id of ids) {
      const sp = SPECIES[id]
      assert.equal(sp.id, id)
      assert.equal(new Set(sp.morphs).size, 4)
      for (const note of sp.notes) keys.add(noteKey(id, note.act))
    }
  }
  assert.equal(keys.size, NOTE_COUNT)
  assert.equal(keys.size, 120)
})

test('the shop respects unlocks and keeps different species in separate homes', () => {
  for (const id of SPECIES_ORDER) {
    const g = bare(), tank = idealTank(g, id)
    const { unlock, lot } = SPECIES[id]
    if (unlock) assert.ok(g.buyAnimals(id, tank))
    for (let i = 0; i < unlock; i++) g.s.notes['photo-' + i] = { day: 1, img: '', name: 'Sam' }
    assert.equal(g.buyAnimals(id, tank), null)
    assert.equal(tank.animals.length, lot)
    assert.ok(tank.animals.every(a => a.species === id))
    for (const other of SPECIES_ORDER) {
      if (id !== other && groupOf(id) === groupOf(other)) assert.ok(g.fits(other, tank).no)
    }
  }
})

test('live young keep the colony species and genes after saving', () => {
  const g = bare(), t = idealTank(g, 'zebraPod')
  const mum = g.make('zebraPod', { sex: 'f', stage: 2 })
  t.animals.push(mum)
  mum.brood = { hours: 0, young: [[[1, 1], [0, 0]]] }
  g.lay(mum, t)
  const store = new Map<string, string>()
  const db = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) }
  assert.ok(save(g.s, db))
  const child = new Game(load(db)!).all()[1]!
  assert.equal(child.species, 'zebraPod')
  assert.deepEqual(child.genes, [[1, 1], [0, 0]])
})
