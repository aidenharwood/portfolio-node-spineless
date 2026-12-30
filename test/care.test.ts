import assert from 'node:assert/strict'
import { test } from 'node:test'
import { child, drying } from '../src/game/care.ts'
import { HOMES, soilAt, topAt } from '../src/game/decor.ts'
import { Game } from '../src/game/game.ts'
import { load, save } from '../src/game/save.ts'
import { judge } from '../src/game/show.ts'
import { makeRng } from '../src/game/rng.ts'
import { groupOf, morphOf, SPECIES, SPECIES_ORDER } from '../src/game/species.ts'
import type { Genes, Tank } from '../src/game/types.ts'
import { bare, idealTank, live } from './helpers.ts'

test('two carriers have about one odd-coloured young in four, and one in sixteen of the rarest', () => {
  const rng = makeRng(3)
  const carrier: Genes = [[1, 0], [0, 1]]
  const count = [0, 0, 0, 0]
  for (let i = 0; i < 16000; i++) count[morphOf(child(carrier, carrier, rng))]!++
  assert.ok(Math.abs(count[1]! / 16000 - 3 / 16) < 0.015)
  assert.ok(Math.abs(count[3]! / 16000 - 1 / 16) < 0.01)
})

test('two of the same recessive colour breed true', () => {
  const rng = makeRng(4)
  for (let i = 0; i < 50; i++) assert.equal(morphOf(child([[1, 1], [0, 0]], [[1, 1], [0, 0]], rng)), 1)
})

test('air dries a tank and moss slows it', () => {
  const g = bare()
  const t = g.buyHome('tank') as Tank
  const shut = drying({ ...t, vent: 0 }).rate, open = drying({ ...t, vent: 2 }).rate
  assert.ok(open > shut * 2)
  g.addDecor(t, 'moss', 0, 0)
  assert.ok(drying(t).rate < drying({ ...t, decor: [] }).rate)
})

for (const id of SPECIES_ORDER) test(`${SPECIES[id].many} thrive for ten days when looked after`, () => {
  const g = bare(5)
  const t = idealTank(g, id)
  const a = g.make(id, { stage: 1, sex: 'f' })
  g.s.pots.push(a)
  g.move(a, t)
  if (groupOf(id) === 'isopod') for (let i = 0; i < 5; i++) { const b = g.make(id, { sex: 'm' }); g.s.pots.push(b); g.move(b, t) }
  const { w, h, d } = HOMES[t.home]
  live(g, 10, () => {
    for (const m of [...t.animals, ...t.prey]) {
      assert.ok(m.at.every(Number.isFinite) && m.dir.every(Number.isFinite) && m.up.every(Number.isFinite), `${id} lost its place`)
      assert.ok(Math.abs(m.at[0]) <= w / 2 + 0.05 && Math.abs(m.at[2]) <= d / 2 + 0.05 && m.at[1] > -0.1 && m.at[1] < h + 0.3, `${id} got out: ${m.at}`)
    }
  })
  assert.ok(t.animals.includes(a), `${a.name} died: ${JSON.stringify(g.issuesFor(a))}`)
  assert.ok(a.health > 0.7, `health ${a.health}, ${JSON.stringify(g.issuesFor(a))}`)
  if (groupOf(id) !== 'tarantula') assert.ok(a.stage > 1, `still stage ${a.stage}`)
})

test('neglect takes days to kill, and the card says why', () => {
  const g = bare(6)
  const t = g.buyHome('tank') as Tank
  const a = g.make('tarantula', { fed: 0.9 })
  g.s.pots.push(a)
  g.move(a, t)
  t.vent = 2
  let last = ''
  g.on((e) => { if (e.k === 'say') last = e.text })
  g.step(10 * 24 * 2)
  assert.ok(t.animals.includes(a), 'gone within two days')
  assert.ok(g.trouble(t), 'nothing on the label')
  g.step(10 * 24 * 30)
  assert.equal(t.animals.length, 0)
  assert.match(last, /has died\. The card said:/)
})

test('a new game starts with Gerald, some woodlice and a letter', () => {
  const g = new Game()
  assert.equal(g.s.tanks[0]!.animals[0]!.name, 'Gerald')
  assert.equal(g.s.tanks[1]!.animals.length, 12)
  assert.equal(g.s.letters.length, 1)
  assert.equal(g.trouble(g.s.tanks[0]!), null)
  assert.equal(g.trouble(g.s.tanks[1]!), null)
})

test('Gerald moults within three days, and the skin says he’s a girl', () => {
  const g = new Game()
  const t = g.s.tanks[0]!
  for (let i = 0; i < 24 * 3 && !t.mess.some((m) => m.kind === 'skin'); i++) { t.humidity = 60; g.step(10) }
  const skin = t.mess.find((m) => m.kind === 'skin')
  assert.ok(skin, 'no moult')
  assert.match(g.scoop(t, skin.id)!, /Gerald is a girl/)
  g.step(20)
  assert.ok(g.s.letters.some((l) => l.title === 'Re: Gerald'))
})

test('a loner eats a lodger', () => {
  const g = bare(8)
  const t = idealTank(g, 'tarantula')
  for (const stage of [3, 1]) { const a = g.make('tarantula', { stage, sex: 'f' }); g.s.pots.push(a); g.move(a, t) }
  live(g, 6)
  assert.equal(t.animals.length, 1)
  assert.equal(t.animals[0]!.stage >= 3, true)
})

test('the pots, the post and the money add up', () => {
  const g = bare(9)
  for (let i = 0; i < 4; i++) assert.equal(g.buyAnimals('stick', 'pots'), null)
  assert.equal(g.s.pots.length, 12)
  assert.notEqual(g.buyAnimals('stick', 'pots'), null)
  g.s.letters.push({ id: 900, from: 'Keith', day: 1, title: '', body: [], read: false, order: { id: 901, from: 'Keith', text: '', species: 'stick', morph: null, sex: null, adult: false, n: 2, pays: 9, until: 1e9 } })
  const money = g.s.money
  assert.equal(g.fulfil(900), null)
  assert.equal(g.s.money, money + 9)
  assert.equal(g.s.pots.length, 10)
  assert.notEqual(g.fulfil(900), null)
})

test('a save comes back the same and carries on', () => {
  const g = new Game()
  g.step(500)
  const box = new Map<string, string>()
  const store = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => { box.set(k, v) }, removeItem: (k: string) => { box.delete(k) } }
  assert.ok(save(g.s, store))
  const back = load(store)!
  assert.equal(back.tanks.length, g.s.tanks.length)
  const next = new Game(back)
  next.step(500)
  assert.ok(next.s.clock > g.s.clock)
  box.set('spineless', '{"version":0}')
  assert.equal(load(store), null)
})

test('a well-kept adult in a planted tank scores well at the show', () => {
  const g = bare()
  const t = idealTank(g, 'tarantula')
  g.addDecor(t, 'fern', 1, 0)
  const a = g.make('tarantula', { stage: 3, health: 1, fed: 1 })
  g.s.pots.push(a)
  g.move(a, t)
  const total = judge(a, t).reduce((n, m) => n + m.got, 0)
  assert.ok(total > 75 && total <= 100, String(total))
})

test('nothing on the ground stands below the soil', () => {
  const g = bare()
  const t = idealTank(g, 'scorpion')
  for (let x = -1.4; x <= 1.4; x += 0.1) for (let z = -0.8; z <= 0.8; z += 0.1) assert.ok(topAt(t, x, z) >= soilAt(t, x, z) - 0.05)
})
