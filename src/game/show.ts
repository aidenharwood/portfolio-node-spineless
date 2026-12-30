import type { Game } from './game.ts'
import { DECOR } from './decor.ts'
import { issues } from './care.ts'
import { between, pick } from './rng.ts'
import { groupOf, adultStage, isAdult, morphOf, SPECIES } from './species.ts'
import type { Animal, Rosette, Tank } from './types.ts'
import { clamp } from './vec.ts'

export interface Mark { what: string; got: number; of: number }
export interface Verdict { marks: Mark[]; total: number; place: 1 | 2 | 3 | 4; prize: number; remark: string; rivals: { name: string; total: number }[] }

/** Marks out of 100. The same animal in the same state always gets the same marks. */
export function judge(a: Animal, t: Tank): Mark[] {
  const wrong = issues(a, t).reduce((n, i) => n + i.bad, 0)
  const nice = new Set(t.decor.filter((d) => !DECOR[d.kind].silly).map((d) => d.kind)).size
  const silly = t.decor.some((d) => DECOR[d.kind].silly)
  return [
    { what: 'Condition', got: Math.round(35 * a.health * (1 - a.lost.length * 0.15) * (0.7 + 0.3 * clamp(a.fed * 2, 0, 1))), of: 35 },
    { what: 'Size for its kind', got: Math.round(20 * clamp((a.stage + 0.4) / (adultStage(a.species) + 0.4), 0, 1)), of: 20 },
    { what: 'Colour', got: [8, 15, 15, 20][morphOf(a.genes)]!, of: 20 },
    { what: 'Its home', got: Math.round(clamp(nice * 4 + (silly ? 1 : 0), 0, 20) * clamp(1 - wrong, 0.2, 1)), of: 20 },
    { what: 'Judge’s fancy', got: ((a.id * 7) % 4) + (silly ? 1 : 0), of: 5 },
  ]
}

const RIVALS = ['Derek’s cockroach', 'A very old snail', 'Sandra’s whip spider', 'Somebody’s leaf insect', 'Colin’s centipede', 'The Pryce family ants', 'A stag beetle called Kevin']

export function enterShow(g: Game, a: Animal, t: Tank): Verdict {
  const marks = judge(a, t)
  const total = marks.reduce((n, m) => n + m.got, 0)
  const week = g.s.rosettes.length
  const rivals = [...RIVALS].sort(() => g.rng() - 0.5).slice(0, 3).map((name) => ({ name, total: Math.round(between(g.rng, 42, 64) + Math.min(week, 8) * 2.4) }))
  const place = (rivals.filter((r) => r.total > total).length + 1) as Verdict['place']
  const prize = { 1: 25, 2: 14, 3: 8, 4: 2 }[place]
  const weak = [...marks].slice(0, 4).sort((x, y) => x.got / x.of - y.got / y.of)[0]!
  const remark = place === 1
    ? pick(g.rng, ['The judge took their glasses off and put them on again.', 'Derek has asked for a recount.', 'The judge said “oh, hello” to it, which is unheard of.'])
    : { Condition: 'The judge thought it could do with a few quiet days and a good meal.', 'Size for its kind': 'The judge said to bring it back when it’s bigger.', Colour: 'The judge said it was a good one of a common sort.', 'Its home': 'The judge looked at the photo of its tank for some time. More to climb, hide in and look at would help.' }[weak.what as 'Colour']
  if (place < 4) {
    const rosette: Rosette = { day: g.day, place: place as 1 | 2 | 3, name: a.name, species: a.species }
    g.s.rosettes.push(rosette)
  }
  g.s.shown = g.day
  g.s.money += prize
  return { marks, total, place, prize, remark, rivals: [...rivals, { name: `${a.name} (${SPECIES[a.species].name.toLowerCase()})`, total }].sort((x, y) => y.total - x.total) }
}

export const canShow = (a: Animal) => groupOf(a.species) !== 'isopod' ? !a.moult || a.moult.phase === 'soft' : isAdult(a) && !a.moult
