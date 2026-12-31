import type { Game } from './game.ts'
import { isMoss, topAt } from './decor.ts'
import { canHang, court, pairReady, takeToMoult } from './mind.ts'
import { between, pick } from './rng.ts'
import { groupOf, adultStage, isAdult, SPECIES } from './species.ts'
import type { Animal, Genes, SpeciesId, Tank } from './types.ts'
import { clamp } from './vec.ts'

export interface Issue { id: string; text: string; bad: number }

export const MOULTERS = (id: SpeciesId) => groupOf(id) !== 'snail'

/** What the room is doing, before any heat mats */
export const roomTemp = (hour: number) => 19 + 1.8 * Math.sin(((hour - 9) / 24) * Math.PI * 2)

/** What the tank settles at if left, and how fast it gets there */
export function drying(t: Tank): { settles: number; rate: number } {
  const moss = t.decor.filter((d) => isMoss(d.kind)).length
  const settles = 44 + (t.decor.some((d) => d.kind === 'dish') ? 8 : 0) + { coir: 0, leafy: 4, sand: -5 }[t.ground]
  const rate = (0.008 + 0.011 * t.vent + 0.005 * t.heat) * { coir: 1, leafy: 0.85, sand: 1.25 }[t.ground] * Math.max(0.55, 1 - moss * 0.18) * (t.home === 'tub' ? 0.85 : 1)
  return { settles, rate }
}

export const roomFor = (t: Tank, id: SpeciesId) => (SPECIES[id].loner ? 1 : Math.max(1, Math.round(SPECIES[id].room * (t.home === 'tub' ? 0.7 : 1))))

export function issues(a: Animal, t: Tank): Issue[] {
  const sp = SPECIES[a.species]
  const list: Issue[] = []
  const add = (id: string, text: string, bad: number) => { if (bad > 0.08) list.push({ id, text, bad: Math.min(1, bad) }) }
  add('dry', 'Too dry', (sp.humidity[0] - t.humidity) / 18)
  add('damp', 'Too damp', (t.humidity - sp.humidity[1]) / 16)
  add('cold', 'Too cold', (sp.temp[0] - t.temp) / 6)
  add('hot', 'Too warm', (t.temp - sp.temp[1]) / 5)
  if (a.fed < 0.25 && !a.moult) add('hungry', 'Hungry', 0.2 + (0.25 - a.fed) * 3.2)
  add('mould', 'Mouldy', (t.mess.filter((m) => m.kind === 'mould').length - 1) * 0.22)
  add('dirty', 'Needs a clean', (t.mess.filter((m) => m.kind !== 'skin').length - 4) * 0.12)
  add('crowded', 'Crowded', (t.animals.length / roomFor(t, a.species) - 1.05) * (sp.loner ? 0.5 : 1.4))
  if (sp.digs && !t.deep) add('shallow', 'Soil too shallow to dig', 0.3)
  if (!sp.homes.includes(t.home)) add('home', 'Wrong sort of home', 0.35)
  for (const kind of sp.wants) if (!t.decor.some((d) => d.kind === kind || (kind === 'moss' && isMoss(d.kind)))) add(kind, { cork: 'Nowhere to hide', branch: 'Nothing to climb', moss: 'Would like some moss', dish: 'No water dish' }[kind as string] ?? 'Missing something', kind === 'moss' ? 0.1 : 0.2)
  return list.sort((x, y) => y.bad - x.bad)
}

/** Everything slow. `h` is hours. */
export function careFor(t: Tank, g: Game, h: number): void {
  climate(t, g, h)
  for (const a of [...t.animals]) grow(a, t, g, h)
  breed(t, g, h)
  feeders(t, g, h)
  for (const c of [...t.clutches]) {
    c.hours -= h
    if (c.hours <= 0) { t.clutches.splice(t.clutches.indexOf(c), 1); g.born(c.species, c.young, t, c.at) }
  }
}

function climate(t: Tank, g: Game, h: number): void {
  const { settles, rate } = drying(t)
  t.humidity += (settles - t.humidity) * (1 - Math.exp(-rate * h))
  t.temp += (roomTemp(g.hour) + t.heat * 3 - t.temp) * (1 - Math.exp(-0.9 * h))
  const kind = t.animals[0]?.species
  if (t.timer && kind) {
    const [lo, hi] = SPECIES[kind].humidity
    if (t.humidity < lo + (hi - lo) * 0.3) t.humidity = lo + (hi - lo) * 0.62
  }
  t.mould += Math.max(0, (t.humidity - 64) / 34) * [0.055, 0.016, 0.004][t.vent]! * h * (t.springtails ? 0.25 : 1)
  if (t.mould >= 1) { t.mould = 0; g.mess(t, 'mould') }
  // Isopods and springtails eat what the rest leave
  const crew = (t.springtails ? 0.16 : 0) + (kind && groupOf(kind) === 'isopod' ? 0.012 * t.animals.length : 0)
  const crumbs = t.mess.filter((m) => m.kind !== 'skin')
  if (crumbs.length && g.rng() < crew * h) t.mess.splice(t.mess.indexOf(pick(g.rng, crumbs)), 1)
}

function feeders(t: Tank, g: Game, h: number): void {
  for (const f of [...t.food]) {
    f.age += h
    const keeps = { veg: 44, bramble: 96, leaves: 220 }[f.kind]
    if (f.left > 0 && f.age < keeps) continue
    t.food.splice(t.food.indexOf(f), 1)
    if (f.left > 0.3) g.mess(t, f.kind === 'veg' ? 'mould' : 'scraps', f.at)
    if (f.kind === 'bramble') g.unsettle(t)
  }
  for (const p of [...t.prey]) {
    p.age += h
    if (p.age > (p.kind === 'cricket' ? 80 : 60)) { t.prey.splice(t.prey.indexOf(p), 1); if (p.kind === 'cricket') g.mess(t, 'scraps', p.at) }
  }
  const crickets = t.prey.filter((p) => p.kind === 'cricket').length
  const soft = t.animals.find((a) => a.moult && a.moult.phase !== 'pre' && groupOf(a.species) !== 'isopod')
  if (soft && crickets && g.rng() < 0.1 * crickets * h) {
    soft.health -= 0.12
    soft.stress = Math.min(1, soft.stress + 0.3)
    g.emit({ k: 'say', tank: t.id, text: `A cricket is nibbling ${soft.name} while it can’t fight back. Scoop the cricket out.` })
  }
}

function grow(a: Animal, t: Tank, g: Game, h: number): void {
  const sp = SPECIES[a.species]
  const wrong = issues(a, t)
  const bad = wrong.reduce((n, i) => n + i.bad, 0)
  a.age += h / 24
  a.stress = clamp(a.stress - 0.06 * h, 0, 1)
  a.health = clamp(a.health + (bad > 0.12 ? -Math.min(bad, 1.6) / 85 : 1 / 70) * h, 0, 1)
  if (a.moult?.phase !== 'moulting') a.fed = clamp(a.fed - h / (sp.appetite * 24), t.ground === 'leafy' && sp.eats.includes('leaves') ? 0.4 : 0, 1)
  if (a.brood) a.brood.hours -= h
  if (a.riders) {
    a.riders.hours -= h
    if (a.riders.hours <= 0) { const { young } = a.riders; a.riders = null; g.born(a.species, young, t, a.at) }
  }

  if (a.health <= 0) { g.lost(a, t, wrong[0]); return }
  if (a.age > a.span && !a.moult && !a.brood && !a.riders) { g.lost(a, t); return }

  const m = a.moult
  if (m) {
    m.hours -= h
    if (m.hours > 0) return
    if (m.phase === 'pre') {
      a.moult = { phase: 'moulting', hours: groupOf(a.species) === 'isopod' ? 5 : 4.5 }
      takeToMoult(a, t, g)
      if (groupOf(a.species) !== 'isopod') g.emit({ k: 'moment', tank: t.id, animal: a.id, text: { tarantula: `${a.name} is lying on its back. This is good. Don’t touch anything.`, stick: `${a.name} is hanging up to moult.`, mantis: `${a.name} is hanging upside down to moult.` }[groupOf(a.species) as string] ?? `${a.name} has started to moult.` })
    } else if (m.phase === 'moulting') moulted(a, t, g)
    else a.moult = null
    return
  }
  const days = isAdult(a) ? sp.adultMoultDays : sp.moultDays
  if (!days || a.fed < 0.18 || a.health < 0.25) return
  a.growth += (h / (days * 24)) * (a.fed > 0.45 ? 1 : 0.6) * (bad > 0.3 ? 0.6 : 1)
  if (a.growth < 1) return
  if (!MOULTERS(a.species)) { a.growth = 0; a.stage = Math.min(a.stage + 1, sp.stages.length - 1); return }
  a.growth = 1
  a.moult = { phase: 'pre', hours: groupOf(a.species) === 'isopod' ? 2 : 8 }
}

function moulted(a: Animal, t: Tank, g: Game): void {
  const sp = SPECIES[a.species]
  const dry = t.humidity < sp.humidity[0] - 5
  const fell = (groupOf(a.species) === 'mantis' || groupOf(a.species) === 'stick') && !canHang(t) && g.rng() < 0.5
  if (groupOf(a.species) !== 'isopod' && groupOf(a.species) !== 'stick') g.mess(t, 'skin', a.at, { species: a.species, animal: a.id, stage: a.stage })
  const was = a.stage
  a.stage = Math.min(a.stage + 1, sp.stages.length - 1)
  a.growth = 0
  a.moult = { phase: 'soft', hours: groupOf(a.species) === 'isopod' ? 2 : 6 }
  a.act = 'rest'
  a.t = 0
  a.left = 8
  if (a.site.on === 'ground') a.at[1] = topAt(t, a.at[0], a.at[2])
  if (groupOf(a.species) === 'isopod') return
  g.emit({ k: 'sound', name: 'moult' })
  if (dry || fell) {
    a.health = Math.max(0.12, a.health - 0.2)
    const leg = Math.floor(g.rng() * (groupOf(a.species) === 'mantis' || groupOf(a.species) === 'stick' ? 6 : 8))
    if (groupOf(a.species) !== 'millipede' && !a.lost.includes(leg)) a.lost.push(leg)
    g.emit({ k: 'say', tank: t.id, text: `${a.name} had a bad moult, because ${dry ? 'the air was too dry' : 'there was nothing to hang from'}. ${groupOf(a.species) === 'millipede' ? 'It will need looking after.' : 'It lost a leg. They grow back next time.'}` })
  } else {
    const grown = a.lost.length > 0
    a.lost = []
    a.health = Math.min(1, a.health + 0.15)
    const adult = was < adultStage(a.species) && isAdult(a)
    g.emit({ k: 'say', tank: t.id, good: true, text: `${a.name} is out of its old skin${adult ? ' and fully grown' : ''}${grown ? ', with its lost legs back' : ''}.` })
  }
}

export function child(f: Genes, m: Genes, rng: () => number): Genes {
  const from = (g: Genes, gene: 0 | 1) => g[gene][rng() < 0.5 ? 0 : 1]
  return [[from(f, 0), from(m, 0)], [from(f, 1), from(m, 1)]]
}

/** The same again, but now and then a copy goes wrong in an interesting way */
export function clone(genes: Genes, rng: () => number): Genes {
  const copy = structuredClone(genes)
  if (rng() < 0.14) copy[rng() < 0.5 ? 0 : 1][rng() < 0.5 ? 0 : 1] = 1
  return copy
}

function breed(t: Tank, g: Game, h: number): void {
  const { rng } = g
  const kind = t.animals[0]?.species
  if (!kind) return
  const sp = SPECIES[kind]
  const grown = t.animals.filter(isAdult)

  if (sp.clones) {
    for (const a of grown) if (!a.brood && a.health > 0.5 && a.fed > 0.3) a.brood = { hours: between(rng, 14, 30), young: [clone(a.genes, rng)] }
    return
  }
  if (groupOf(kind) === 'isopod') {
    const fathers = grown.filter((a) => a.sex === 'm')
    if (!fathers.length) return
    const space = 1 - t.animals.length / roomFor(t, kind)
    for (const a of grown) if (a.sex === 'f' && !a.brood && a.health > 0.5 && a.fed > 0.3 && rng() < 0.05 * h * space) {
      const dad = pick(rng, fathers)
      a.brood = { hours: between(rng, 26, 44), young: Array.from({ length: sp.litter }, () => child(a.genes, dad.genes, rng)) }
    }
    return
  }

  const busy = t.animals.some((a) => a.act === 'court' || a.then?.act === 'court')
  if (!busy && rng() < 0.35 * h) {
    const mum = grown.find((a) => (a.sex === 'f' || groupOf(kind) === 'snail') && !a.brood && !a.riders && pairReady(a) && (a.site.on === 'ground' || groupOf(kind) === 'mantis' || groupOf(kind) === 'jumper'))
    const dad = mum && grown.find((a) => a !== mum && (a.sex === 'm' || groupOf(kind) === 'snail') && pairReady(a))
    if (mum && dad) {
      mum.brood = { hours: between(rng, 20, 32), young: Array.from({ length: sp.litter }, () => child(mum.genes, dad.genes, rng)) }
      court(dad, mum, t, g)
      g.emit({ k: 'moment', tank: t.id, animal: mum.id, text: groupOf(kind) === 'snail' ? `${dad.name} and ${mum.name} are getting on.` : `${dad.name} is trying his luck with ${mum.name}.` })
      return
    }
  }
  if (!sp.loner || t.animals.length < 2 || busy) return
  // Two that would rather be alone. A pair is left be until they've met properly.
  const [x, y] = t.animals as [Animal, Animal]
  const couple = grown.length === 2 && x.sex !== y.sex && ![x, y].some((a) => a.brood)
  if (!couple && rng() < 0.045 * h) {
    const [big, small] = x.stage > y.stage || (x.stage === y.stage && x.sex === 'f') ? [x, y] : [y, x]
    g.eaten(small, big, t)
  }
}

