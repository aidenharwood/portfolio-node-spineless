import assert from 'node:assert/strict'
import { test } from 'node:test'
import { groupOf, NOTE_COUNT, SPECIES, SPECIES_ORDER } from '../src/game/species.ts'
import { bare, idealTank, tend } from './helpers.ts'

test('there are five notes per species', () => assert.equal(NOTE_COUNT, SPECIES_ORDER.length * 5))

for (const id of SPECIES_ORDER) test(`every note about the ${SPECIES[id].name.toLowerCase()} can happen`, () => {
  const g = bare(11)
  const t = idealTank(g, id)
  const sp = SPECIES[id]
  const found = new Map<string, number>()
  for (let hour = 0; hour < 24 * 24 && found.size < 5; hour++) {
    // A young one first, then an adult pair, as a determined keeper would
    if (hour === 72) t.animals.length = 0
    const wanted = groupOf(id) === 'isopod' ? 10 : hour < 72 ? 1 : 2
    if (hour % 24 === 0) while (t.animals.length < wanted) {
      const a = g.make(id, { stage: hour < 72 ? 1 : sp.stages.length - (groupOf(id) === 'tarantula' ? 2 : 1), sex: sp.clones || t.animals.every((x) => x.sex !== 'f') ? 'f' : 'm', fed: 0.9, growth: 0.7 })
      g.s.pots = [a]
      t.animals.length ? (t.animals.push(a), g.s.pots.pop(), g.unsettle(t)) : g.move(a, t)
    }
    if (hour > 100 && groupOf(id) === 'snail') { t.timer = false; t.humidity = Math.min(t.humidity, 44) }
    if (hour % 7 === 3) g.brush(t.animals[0]!, t)
    for (let i = 0; i < 40; i++) {
      g.step(0.25)
      for (const n of g.photograph(t.animals, t, true, () => '')) found.set(n.act, hour)
    }
    tend(g, t)
  }
  const missing = sp.notes.filter((n) => !found.has(n.act)).map((n) => n.act)
  assert.deepEqual(missing, [], `never saw ${missing.join(', ')}; saw ${[...found].map(([k, h]) => `${k} at ${h}h`).join(', ')}`)
})
