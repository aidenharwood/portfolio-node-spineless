import { floorPlan } from './navigation.ts'
import { huddleSpot, temperament } from './individual.ts'
import type { Game } from './game.ts'
import { HOMES, onWall, perches, soilAt, wallNormal, WALL_LID } from './decor.ts'
import { between, pick } from './rng.ts'
import { groupOf, isAdult, scaleOf, SPECIES } from './species.ts'
import { advance, go, leapTo, settle, spot, turn, type Place } from './travel.ts'
import type { Act, Animal, FoodItem, Prey, Tank, V3 } from './types.ts'
import { add, dist, norm, sub } from './vec.ts'

/** How each kind walks: whether it hangs under branches, and how quickly it turns */
const GAIT = { stick: { hangs: true }, mantis: { hangs: true } } as Record<string, { hangs?: boolean }>
const HUNTERS = new Set(['jumper', 'tarantula', 'mantis', 'scorpion'])
/** Over in a moment, so a camera gets a little grace */
const BRIEF = new Set<Act>(['jump', 'strike', 'lay', 'kick'])

export const bodyLength = (a: Animal) => SPECIES[a.species].size * scaleOf(a)
/** How far away it can grab something */
const reach = (a: Animal) => bodyLength(a) * ({ jumper: 2.6, mantis: 1.15, tarantula: 1.05, scorpion: 0.95 }[groupOf(a.species) as string] ?? 0.6) + 0.12

export function begin(a: Animal, act: Act, secs: number, g: Game): void {
  a.act = act
  a.t = 0
  a.left = secs
  a.then = null
  if (BRIEF.has(act)) a.did = { act, at: g.seconds }
}

/** Walks somewhere, then does something there */
function goTo(a: Animal, t: Tank, to: Place, then: Act, secs: number): void {
  go(a, t, to, GAIT[groupOf(a.species)])
  if (!a.path.length) {
    a.act = 'rest'
    a.t = 0
    a.left = 1.5
    a.then = null
    return
  }
  a.act = to.on === 'soil' ? 'dig' : a.act === 'climb' || to.on === 'wall' || to.on === 'lid' || to.on === 'perch' ? 'climb' : 'walk'
  a.t = 0
  a.left = 0
  a.then = { act: then, secs }
}

export function stepAnimal(a: Animal, t: Tank, g: Game, dt: number): void {
  const sp = SPECIES[a.species]
  a.t += dt
  if (a.moult?.phase === 'moulting') {
    // Finishes getting into place first
    if (a.path.length) advance(a, t, sp.speed * 0.8, dt)
    else if (a.act !== 'moult') begin(a, 'moult', 1e9, g)
    return
  }
  if (a.act === 'hunt') { hunt(a, t, g, dt); return }
  if (a.act === 'strike') {
    a.left -= dt
    if (a.path.length && !advance(a, t, sp.speed, dt)) return
    if (a.left <= 0) land(a, t, g)
    return
  }
  if (a.path.length) {
    const jumping = !!a.path[0]!.jump
    const young = 0.6 + 0.4 * scaleOf(a)
    // Smooth crawlers build speed gradually. Jumpers move in short runs and
    // hesitate between them. Each animal keeps its own rhythm across saves.
    const group = groupOf(a.species)
    const glide = group === 'snail' || group === 'millipede'
    const rhythm = Math.sin(a.t * (group === 'jumper' ? 6 : 3.1) + a.id * 2.4)
    const stride = glide ? 1 : group === 'jumper' ? 1 + 0.85 * rhythm : 1 + 0.16 * rhythm
    const pace = stride * (0.42 + 0.58 * (1 - Math.exp(-a.t * (glide ? 3 : 8))))
    if (advance(a, t, sp.speed * pace * young * temperament(a).pace * (a.stress > 0.5 ? 1.7 : 1), dt, glide ? 1.3 : 5)) {
      if (jumping) a.did = { act: 'jump', at: g.seconds }
      if (a.then) begin(a, a.then.act, a.then.secs, g)
      else begin(a, 'rest', 2, g)
    } else if (a.site.on !== 'ground' && a.act === 'walk') a.act = 'climb'
    else if (groupOf(a.species) === 'isopod' && a.site.on === 'ground' && a.act !== 'dig') a.act = a.at[1] > soilAt(t, a.at[0], a.at[2]) + 0.15 ? 'climb' : 'walk'
    return
  }
  if (a.act === 'eat' && !a.carry) nibble(a, t, dt)
  a.left -= dt
  if (a.left <= 0) {
    if (a.act === 'eat') { a.carry = null; if (g.rng() < 0.3) g.dirty(t, a) }
    if (a.act === 'court') g.mated(a, t)
    choose(a, t, g)
  }
}

function nibble(a: Animal, t: Tank, dt: number): void {
  const item = foodNear(a, t, 0.5)
  a.fed = Math.min(1, a.fed + dt * 0.035)
  // The litter on the floor of a leafy tank is a meal by itself
  if (!item) return
  item.left -= dt * 0.006 * bodyLength(a)
  if (a.site.on === 'ground') a.dir = turn(a.dir, sub(item.at, a.at), a.up, dt * 2.5)
}

const foodNear = (a: Animal, t: Tank, r: number): FoodItem | undefined =>
  t.food.filter((f) => SPECIES[a.species].eats.includes(f.kind) && Math.hypot(f.at[0] - a.at[0], f.at[2] - a.at[2]) < r)[0]

export const wantsFood = (a: Animal) => !a.moult && a.fed < 0.82

function choose(a: Animal, t: Tank, g: Game): void {
  const { rng } = g
  const sp = SPECIES[a.species]
  const night = g.night
  const trait = temperament(a)
  const lively = sp.nocturnal === night ? 1 : 0.4
  const options: [number, () => void][] = []
  const maybe = (weight: number, run: () => void) => { if (weight > 0) options.push([weight, run]) }
  const stay = (act: Act, lo: number, hi: number) => () => {
    const idle = act === 'still' || act === 'rest' || act === 'stare' || act === 'sway'
    begin(a, act, between(rng, lo, hi) * (idle ? trait.pause : 1), g)
  }
  const wander = (then: Act, lo: number, hi: number, range = 9) => () => {
    // Prefer continuing ahead, especially for slow crawlers, and leave
    // space around neighbours. Huddling and courtship use their own targets.
    let [x, z] = spot(t, rng, a.at, range)
    if (a.site.on === 'ground') {
      const score = (px: number, pz: number) => {
        const dx = px - a.at[0], dz = pz - a.at[2]
        const forward = (dx * a.dir[0] + dz * a.dir[2]) / Math.max(0.1, Math.hypot(dx, dz))
        const crowded = t.animals.some(b => b !== a && b.site.on === 'ground' && Math.hypot(px - b.at[0], pz - b.at[2]) < 0.4 * (bodyLength(a) + bodyLength(b)))
        return forward - (crowded ? 2 : 0)
      }
      const [u, v] = spot(t, rng, a.at, range)
      if (score(u, v) > score(x, z)) { x = u; z = v }
    }
    goTo(a, t, { on: 'ground', x, z }, then, between(rng, lo, hi))
  }
  const { w, h, d } = HOMES[t.home]
  const corks = t.decor.filter((q) => q.kind === 'cork')
  const dish = t.decor.find((q) => q.kind === 'dish')
  const branches = perches(t)
  const under = (then: Act, lo: number, hi: number) => () => {
    const cork = pick(rng, corks)
    const spot = groupOf(a.species) === 'isopod' ? huddleSpot(t, cork, a.id) : undefined
    goTo(a, t, { on: 'under', decor: cork.id, spot }, then, between(rng, lo, hi) * trait.shelter)
  }
  const perch = (then: Act, lo: number, hi: number, high = 0.35) => () => {
    const p = pick(rng, branches)
    goTo(a, t, { on: 'perch', perch: p, i: Math.floor(between(rng, high * p.pts.length, p.pts.length - 2.01)) }, then, between(rng, lo, hi))
  }
  const wall = (then: Act, lo: number, hi: number) => () => goTo(a, t, { on: 'wall', wall: Math.floor(rng() * 4), u: between(rng, -0.8, 0.8), y: between(rng, 0.5, 0.9) * h }, then, between(rng, lo, hi))
  const lid = (then: Act, lo: number, hi: number) => () => goTo(a, t, { on: 'lid', x: between(rng, -0.35, 0.35) * w, z: between(rng, -0.35, 0.35) * d }, then, between(rng, lo, hi))
  const bury = (lo: number, hi: number) => () => {
    const [x, z] = spot(t, rng)
    goTo(a, t, { on: 'soil', x, z, down: bodyLength(a) * 0.14 + 0.1 }, 'hide', between(rng, lo, hi))
  }
  const onHigh = a.site.on === 'perch' || a.site.on === 'wall'

  if (a.brood && a.brood.hours <= 0) { g.lay(a, t); return }

  if (HUNTERS.has(groupOf(a.species)) && wantsFood(a) && t.prey.length && rng() < 0.85) {
    const near = t.prey.filter((p) => canCatch(a, p)).sort((p, q) => dist(p.at, a.at) - dist(q.at, a.at))[0]
    if (near) { a.target = near.id; begin(a, 'hunt', 30, g); return }
  }
  if (!HUNTERS.has(groupOf(a.species)) && wantsFood(a)) {
    const item = pick(rng, t.food.filter((f) => sp.eats.includes(f.kind)).concat())
    if (item) {
      const eating = between(rng, 9, 18)
      const twig = item.kind === 'bramble' && branches.find((p) => p.key === `f${item.id}`)
      if (twig) maybe(night ? 9 : 4, () => goTo(a, t, { on: 'perch', perch: twig, i: Math.floor(between(rng, 3, twig.pts.length - 1)) }, 'eat', eating))
      else maybe(9, () => {
        const round = rng() * 6.28, off = 0.12 + bodyLength(a) * 0.3
        const [x, z] = [item.at[0] + Math.cos(round) * off, item.at[2] + Math.sin(round) * off]
        goTo(a, t, { on: 'ground', x, z }, 'eat', eating)
      })
    }
  }
  if (a.moult?.phase === 'pre') {
    maybe(4, stay('rest', 10, 20))
    if (sp.climbs && branches.length) maybe(2, perch('rest', 10, 20, 0.5))
  }
  if (dish && groupOf(a.species) !== 'mantis' && groupOf(a.species) !== 'stick' && !onHigh) maybe(groupOf(a.species) === 'tarantula' ? 1.1 : 0.5, () => {
    const from = norm(sub([dish.x, 0, dish.z], [a.at[0], 0, a.at[2]])), off = 0.3 + bodyLength(a) * 0.32
    goTo(a, t, { on: 'ground', x: dish.x - from[0] * off, z: dish.z - from[2] * off }, 'drink', between(rng, 8, 16))
  })

  switch (groupOf(a.species)) {
    case 'isopod':
      if (corks.length) maybe(night ? 1.5 : 7, under('huddle', 14, 40))
      maybe(2.2 * lively, wander('rest', 1, 6, 1))
      if (corks.length) maybe(0.7, () => { const c = pick(rng, corks); goTo(a, t, { on: 'ground', x: c.x, z: c.z }, 'climb', between(rng, 2, 6)) })
      if (t.ground === 'leafy') maybe(1, stay('eat', 6, 12))
      break
    case 'stick':
      maybe(night ? 1 : 5, stay('still', 12, 30))
      if (onHigh) maybe(2.4, stay('sway', 6, 14))
      if (branches.length) maybe(night ? 2 : 0.7, perch(night ? 'sway' : 'still', 8, 24))
      else maybe(1.5, lid('still', 10, 24))
      break
    case 'snail':
      if (t.humidity < sp.humidity[0] - 14) { begin(a, 'sealed', 25, g); return }
      maybe(2.4 * lively, wander('stare', 4, 10))
      maybe(1.6 * lively, wall('stare', 8, 18))
      maybe(1.6, stay('stare', 5, 12))
      maybe(night ? 0.6 : 2, stay('rest', 10, 24))
      break
    case 'jumper':
      if (night) {
        const at = t.hammock ?? (t.hammock = add(onWall(t, 0, rng() < 0.5 ? -0.72 : 0.72, h * 0.84), wallNormal(0), 0.08))
        if (dist(a.at, at) < 0.3) { begin(a, 'hammock', 30, g); return }
        const y = at[1]
        goTo(a, t, { on: 'wall', wall: 0, u: at[0] / (w / 2 - 0.15), y }, 'hammock', 40)
        return
      }
      maybe(3.5, stay('stare', 4, 10))
      maybe(1.2, stay('groom', 3, 6))
      maybe(1, wander('stare', 2, 6, 0.7))
      maybe(3, () => {
        const near = spot(t, rng, a.at, 0.9)
        const to: Place = branches.length && rng() < 0.45 ? { on: 'perch', perch: pick(rng, branches), i: 2 + Math.floor(rng() * 6) } : rng() < 0.3 ? { on: 'wall', wall: Math.floor(rng() * 4), u: between(rng, -0.7, 0.7), y: between(rng, 0.4, 0.8) * h } : { on: 'ground', x: near[0], z: near[1] }
        leapTo(a, t, to)
        begin(a, 'jump', 0, g)
        a.then = { act: 'stare', secs: between(rng, 2, 6) }
      })
      break
    case 'tarantula':
      maybe(6, stay('rest', 14, 34))
      maybe(0.9 * lively, wander('rest', 14, 30))
      maybe(0.7, stay('groom', 6, 12))
      if (corks.length) maybe(night ? 0.3 : 0.9, under('hide', 16, 40))
      break
    case 'millipede':
      maybe(3.4 * lively + 0.8, wander('walk', 0.1, 0.5))
      maybe(1.2, stay('rest', 5, 12))
      if (t.deep) maybe(night ? 0.6 : 1.8, bury(16, 40))
      if (t.ground === 'leafy') maybe(1, stay('eat', 8, 14))
      break
    case 'mantis':
      if (onHigh) maybe(4, stay('sway', 8, 18))
      maybe(onHigh ? 0.8 : 6, branches.length ? perch('sway', 8, 20, 0.5) : lid('sway', 8, 20))
      maybe(1.6, stay('groom', 6, 12))
      break
    case 'scorpion': {
      const home = night ? 0.5 : 4
      if (corks.length) maybe(home, under('hide', 16, 40))
      if (t.deep) maybe(1.4, () => begin(a, 'dig', between(rng, 8, 16), g))
      maybe(2.4 * lively, wander('stare', 5, 14))
      maybe(1.5, stay('stare', 6, 14))
      break
    }
  }
  let roll = rng() * options.reduce((n, [weight]) => n + weight, 0)
  for (const [weight, run] of options) { roll -= weight; if (roll <= 0) { run(); return } }
  begin(a, 'rest', 5, g)
}

/** Fruit flies are beneath a tarantula. Only something small, or a mantis, bothers. */
function canCatch(a: Animal, p: Prey): boolean {
  if (p.kind === 'cricket') return groupOf(a.species) !== 'mantis' && groupOf(a.species) !== 'jumper' ? true : a.stage >= 2
  return groupOf(a.species) === 'jumper' || groupOf(a.species) === 'mantis' || a.stage < 2
}

function hunt(a: Animal, t: Tank, g: Game, dt: number): void {
  const prey = t.prey.find((p) => p.id === a.target)
  a.left -= dt
  if (!prey || a.left <= 0) { a.path = []; begin(a, groupOf(a.species) === 'jumper' ? 'stare' : 'rest', 3, g); return }
  const gap = dist(prey.at, a.at)
  const want = sub(prey.at, a.at)
  if (gap < reach(a) && !a.leap && floorPlan(t, 0.02).clear(a.at, prey.at)) {
    a.path = []
    a.dir = turn(a.dir, want, a.up, dt * 9)
    // Lines it up first
    if (a.t > (groupOf(a.species) === 'jumper' ? 1.6 : 0.9)) {
      begin(a, 'strike', 0.32, g)
      if (groupOf(a.species) === 'jumper') leapTo(a, t, prey.site.on === 'wall' && prey.site.wall !== WALL_LID ? wallPlace(t, prey.at, prey.site.wall!) : { on: 'ground', x: prey.at[0], z: prey.at[2] })
    }
    return
  }
  // Follows where it's gone, checking again every so often
  if (!a.path.length || (a.t % 1.2 < dt && !a.path[0]!.jump)) {
    if (prey.site.on === 'wall' && prey.site.wall !== WALL_LID) go(a, t, wallPlace(t, prey.at, prey.site.wall!), GAIT[groupOf(a.species)])
    else go(a, t, { on: 'ground', x: prey.at[0], z: prey.at[2] }, GAIT[groupOf(a.species)])
  }
  advance(a, t, SPECIES[a.species].speed * (groupOf(a.species) === 'jumper' ? 0.8 : 1.25), dt)
}

function wallPlace(t: Tank, p: V3, wall: number): Place {
  const { w, d } = HOMES[t.home]
  return { on: 'wall', wall, u: wall % 2 === 0 ? p[0] / (w / 2 - 0.15) : p[2] / (d / 2 - 0.15), y: p[1] }
}

function land(a: Animal, t: Tank, g: Game): void {
  const i = t.prey.findIndex((p) => p.id === a.target)
  const prey = t.prey[i]
  if (prey && floorPlan(t, 0.02).clear(a.at, prey.at) && dist(prey.at, a.at) < reach(a) * 1.6 && g.rng() < 0.88) {
    t.prey.splice(i, 1)
    a.carry = prey.kind
    a.fed = Math.min(1, a.fed + (prey.kind === 'cricket' ? 0.6 : 0.3) / (0.5 + scaleOf(a) * 0.5))
    g.emit({ k: 'sound', name: 'catch' })
    begin(a, 'eat', prey.kind === 'cricket' ? 22 : 12, g)
    return
  }
  if (prey) prey.wait = 0
  begin(a, 'hunt', 20, g)
}

/** What it does about a paintbrush */
export function startle(a: Animal, t: Tank, g: Game): void {
  if (a.moult?.phase === 'moulting') return
  a.stress = Math.min(1, a.stress + 0.18)
  const flee = (then: Act) => { settle(a, t); const [x, z] = spot(t, g.rng); goTo(a, t, { on: 'ground', x, z }, then, 4) }
  const stay = (act: Act, secs: number) => { a.path = []; a.leap = null; a.carry = null; begin(a, act, secs, g) }
  switch (groupOf(a.species)) {
    case 'isopod': flee('huddle'); break
    case 'stick': {
      // Lets go and plays dead
      stay('still', 14)
      if (a.site.on !== 'ground') leapTo(a, t, { on: 'ground', x: a.at[0], z: a.at[2] })
      a.then = { act: 'still', secs: 14 }
      break
    }
    case 'snail': stay('shy', 9); break
    case 'jumper': leapTo(a, t, { on: 'ground', x: spot(t, g.rng, a.at, 1.1)[0], z: spot(t, g.rng, a.at, 1.1)[1] }); begin(a, 'jump', 0, g); a.then = { act: 'stare', secs: 6 }; break
    case 'tarantula': stay(a.act === 'threat' ? 'kick' : 'threat', a.act === 'threat' ? 3 : 7); g.emit({ k: 'sound', name: 'hiss' }); break
    case 'millipede': stay('coil', 14); break
    default: stay('threat', 8); g.emit({ k: 'sound', name: 'hiss' })
  }
}

/** Takes the pair to each other */
export function court(m: Animal, f: Animal, t: Tank, g: Game): void {
  const secs = 18
  begin(f, 'court', secs, g)
  f.path = []
  const off = bodyLength(f) * 0.5 + bodyLength(m) * 0.45
  settle(f, t)
  const ahead = groupOf(f.species) === 'millipede' ? 0 : off
  const p = add(f.at, f.dir, ahead)
  m.path = []
  const gait = GAIT[groupOf(m.species)]
  const perch = f.site.on === 'perch' && perches(t).find((q) => q.key === f.site.key)
  if (perch) go(m, t, { on: 'perch', perch, i: f.site.i! > 2 ? f.site.i! - 2 : f.site.i! + 2 }, gait)
  else if (f.site.on === 'wall' && f.site.wall === WALL_LID) go(m, t, { on: 'lid', x: p[0], z: p[2] }, gait)
  else if (f.site.on === 'wall') go(m, t, wallPlace(t, p, f.site.wall!), gait)
  else go(m, t, { on: 'ground', x: p[0], z: p[2] }, gait)
  m.act = 'walk'
  m.t = 0
  m.then = { act: 'court', secs }
  f.left = secs + m.path.reduce((n, s, i) => n + dist(s.p, i ? m.path[i - 1]!.p : m.at), 0) / SPECIES[m.species].speed
}

export function stepPrey(p: Prey, t: Tank, g: Game, dt: number): void {
  const { rng } = g
  if (p.path.length) { advance(p, t, p.kind === 'cricket' ? 0.55 : 0.16, dt, 9); return }
  p.wait -= dt
  if (p.wait > 0) return
  p.wait = p.kind === 'cricket' ? between(rng, 0.6, 4) : between(rng, 0.2, 1.5)
  if (p.kind === 'cricket') {
    const [x, z] = spot(t, rng, p.at, 0.7)
    if (rng() < 0.4) leapTo(p, t, { on: 'ground', x, z })
    else go(p, t, { on: 'ground', x, z })
    return
  }
  const { h } = HOMES[t.home]
  if (rng() < 0.3) go(p, t, { on: 'wall', wall: Math.floor(rng() * 4), u: between(rng, -0.8, 0.8), y: between(rng, 0.35, 0.85) * h })
  else if (p.site.on === 'wall' && p.site.wall !== WALL_LID && rng() < 0.6) go(p, t, { on: 'wall', wall: p.site.wall!, u: between(rng, -0.8, 0.8), y: between(rng, 0.35, 0.85) * h })
  else { const [x, z] = spot(t, rng, p.at, 0.6); go(p, t, { on: 'ground', x, z }) }
}

/** Where to go to moult, which decides how well it goes */
export function takeToMoult(a: Animal, t: Tank, g: Game): void {
  a.path = []
  a.leap = null
  a.carry = null
  const [x, z] = spot(t, g.rng, a.at, 0.4)
  if (groupOf(a.species) === 'stick' || groupOf(a.species) === 'mantis') {
    const high = perches(t).filter((p) => p.key[0] === 'd')
    if (high.length) go(a, t, { on: 'perch', perch: pick(g.rng, high), i: 6 }, { hangs: true })
    else go(a, t, { on: 'lid', x: x * 0.5, z: z * 0.5 })
  } else if (a.site.on !== 'ground' || groupOf(a.species) === 'millipede') go(a, t, { on: 'ground', x, z })
  a.act = 'walk'
  a.t = 0
}

export const canHang = (t: Tank) => t.decor.some((d) => d.kind === 'branch')
export const pairReady = (a: Animal) => isAdult(a) && !a.moult && a.fed > 0.35 && a.health > 0.45 && a.act !== 'eat' && a.act !== 'court' && !a.path.length
