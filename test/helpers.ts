import { DECOR } from '../src/game/decor.ts'
import { Game } from '../src/game/game.ts'
import { groupOf, SPECIES } from '../src/game/species.ts'
import type { DecorId, SpeciesId, State, Tank } from '../src/game/types.ts'

/** A game with an empty shelf, plenty of money and the same luck every time */
export function bare(seed = 7): Game {
  const first = new Game()
  const s: State = { ...first.s, seed, nextId: 1, clock: 24 + 9, money: 1000, tanks: [], pots: [], notes: {}, morphs: [], letters: [], flags: [], rosettes: [] }
  return new Game(s)
}

/** Everything this species could want */
export function idealTank(g: Game, id: SpeciesId): Tank {
  const sp = SPECIES[id]
  const t = g.buyHome(sp.homes[0]!) as Tank
  t.deep = true
  const spots: [DecorId, number, number][] = [['cork', -0.6, -0.35], ['branch', -0.4, 0.1], ['dish', 0.85, 0.35], ['moss', 0.5, -0.5]]
  for (const [kind, x, z] of spots) { g.s.money += DECOR[kind].price; g.addDecor(t, kind, x, z) }
  t.heat = sp.temp[0] >= 23 ? 3 : sp.temp[0] >= 20 ? 2 : 1
  t.temp = (sp.temp[0] + sp.temp[1]) / 2
  t.timer = true
  t.humidity = (sp.humidity[0] + sp.humidity[1]) / 2
  t.springtails = true
  return t
}

/** Keeps a tank fed and clean, once an hour */
export function tend(g: Game, t: Tank) {
  const kind = t.animals[0]?.species
  if (!kind) return
  for (const food of SPECIES[kind].eats) {
    if (food === 'cricket' && groupOf(kind) === 'mantis') continue
    if (food === 'cricket' && t.animals.some((a) => a.moult)) { t.prey = t.prey.filter((p) => p.kind !== 'cricket'); continue }
    const there = food === 'cricket' || food === 'fly' ? t.prey.filter((p) => p.kind === food).length : t.food.filter((f) => f.kind === food).length
    if (there < 2) { g.s.food[food] = 9; g.feed(t, food, (g.rng() - 0.5) * 2, (g.rng() - 0.5) * 1.4) }
  }
  for (const m of [...t.mess]) g.scoop(t, m.id)
}

export function live(g: Game, days: number, each: (g: Game) => void = () => {}) {
  for (let h = 0; h < days * 24; h++) { for (let i = 0; i < 20; i++) { g.step(0.5); each(g) } for (const t of g.s.tanks) tend(g, t) }
}
