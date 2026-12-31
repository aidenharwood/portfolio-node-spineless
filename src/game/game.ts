import { clearance, floorPlan } from './navigation.ts'
import { huddleSpot, woodlouseName } from './individual.ts'
import { careFor, issues, roomFor, type Issue } from './care.ts'
import { DECOR, fitDecor, HOMES, inside, soilAt, topAt } from './decor.ts'
import { begin, bodyLength, startle, stepAnimal, stepPrey } from './mind.ts'
import { priceEach, sortPost } from './post.ts'
import { makeRng, pick, type Rng } from './rng.ts'
import { groupOf, adultStage, FOODS, isAdult, morphOf, noteKey, SPECIES, SPECIES_ORDER } from './species.ts'
import { go, leapTo, settle, spot } from './travel.ts'
import type { Animal, Decor, DecorId, FoodId, GameEvent, Genes, GroundId, HomeId, Mess, Order, Photo, SpeciesId, State, Tank, V3 } from './types.ts'

/** Real seconds in a game hour at normal speed, so a day is four minutes */
export const HOUR = 10
export const SLOTS = 8
export const POTS = 12
export const PHOTO_PAYS = 5
export const TIMER_PRICE = 30
export const SPRINGTAILS_PRICE = 4
const STEP = 0.1
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export class Game {
  readonly s: State
  readonly rng: Rng
  private readonly listeners = new Set<(e: GameEvent) => void>()
  private spare = 0
  private sinceCare = 0
  private sincePost = 0

  constructor(state?: State) {
    this.s = state ?? fresh()
    this.rng = makeRng(this.s.seed + Math.floor(this.s.clock * 100))
    if (!state) this.moveIn()
    else {
      // Older routes used a fixed clearance. Only interrupt unsafe walks.
      for (const t of this.s.tanks) for (const m of [...t.animals, ...t.prey]) {
        if (m.site.on !== 'ground' || m.leap) continue
        const plan = floorPlan(t, clearance(m))
        const [x, z] = plan.nearest(m.at[0], m.at[2])
        const unsafe = m.path.some((step, i) => {
          if (step.follow !== 'top') return false
          const [px, pz] = plan.nearest(step.p[0], step.p[2])
          return px !== step.p[0] || pz !== step.p[2] || !plan.clear(i ? m.path[i - 1]!.p : m.at, step.p)
        })
        if (!unsafe && x === m.at[0] && z === m.at[2]) continue
        m.path = []
        settle(m, t)
        if ('act' in m && m.act !== 'moult') begin(m, 'rest', 1, this)
      }
      // Old colonies shared both a placeholder name and the exact centre of their hide.
      for (const a of this.all()) {
        if (groupOf(a.species) === 'isopod' && a.name === 'Woodlouse') a.name = woodlouseName(a.id)
      }
      for (const t of this.s.tanks) for (const a of t.animals) {
        if (groupOf(a.species) !== 'isopod' || a.site.on !== 'under' || a.path.length) continue
        const cork = t.decor.find(d => 'd' + d.id === a.site.key)
        if (!cork || Math.hypot(a.at[0] - cork.x, a.at[2] - cork.z) > 0.001) continue
        const [x, z] = huddleSpot(t, cork, a.id)
        a.at = [x, soilAt(t, x, z), z]
      }
    }
  }

  on(listener: (e: GameEvent) => void) { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  emit(e: GameEvent) { for (const l of this.listeners) l(e) }

  get seconds() { return this.s.clock * HOUR }
  get day() { return Math.floor(this.s.clock / 24) }
  get hour() { return this.s.clock % 24 }
  get weekday() { return DAYS[this.day % 7]! }
  get night() { return this.hour >= 20 || this.hour < 7 }
  get showDay() { return this.day % 7 === 0 && this.hour >= 9 && this.hour < 20 && this.noteCount >= 3 && this.s.shown !== this.day }
  get noteCount() { return Object.keys(this.s.notes).length }
  notesFor(id: SpeciesId) { return SPECIES[id].notes.filter((n) => this.s.notes[noteKey(id, n.act)]).length }
  id() { return this.s.nextId++ }
  flag(name: string) { return this.s.flags.includes(name) }
  raise(name: string) { if (!this.flag(name)) this.s.flags.push(name) }
  tank(id: number) { return this.s.tanks.find((t) => t.id === id) }
  all(): Animal[] { return [...this.s.tanks.flatMap((t) => t.animals), ...this.s.pots] }
  home(a: Animal) { return this.s.tanks.find((t) => t.animals.includes(a)) }

  /** Moves time on by `dt` seconds at normal speed */
  step(dt: number): void {
    this.spare += dt
    while (this.spare >= STEP) {
      this.spare -= STEP
      this.s.clock += STEP / HOUR
      for (const t of this.s.tanks) {
        for (const a of [...t.animals]) stepAnimal(a, t, this, STEP)
        for (const p of [...t.prey]) stepPrey(p, t, this, STEP)
      }
      this.sinceCare += STEP
      if (this.sinceCare >= 1) { for (const t of this.s.tanks) careFor(t, this, this.sinceCare / HOUR); this.sinceCare = 0 }
      this.sincePost += STEP
      if (this.sincePost >= HOUR) { this.sincePost = 0; sortPost(this) }
    }
  }

  // Starting out

  private moveIn() {
    const { s } = this
    const g = this.addTank('tank', 1, 'Gerald')
    Object.assign(g, { heat: 1, humidity: 56, temp: 22, label: 'Gerald' })
    g.decor = [this.piece('cork', -0.85, -0.35, 0.35), this.piece('dish', 1.05, 0.45, 0), this.piece('stones', 1.0, -0.55, 0.6), this.piece('fern', -1.25, -0.72, 1)]
    const gerald = this.make('tarantula', { sex: 'f', stage: 3, name: 'Gerald', genes: [[0, 0], [0, 0]] })
    Object.assign(gerald, { fed: 0.46, growth: 0.93, age: 220 })
    this.place(gerald, g, 0.25, 0.28)
    gerald.dir = [0.35, 0, 0.94]
    begin(gerald, 'rest', 30, this)
    const tub = this.addTank('tub', 2, 'Woodlice')
    Object.assign(tub, { ground: 'leafy', humidity: 70, temp: 20 })
    tub.decor = [this.piece('cork', -0.35, -0.2, 0.2), this.piece('moss', 0.72, -0.4, 0)]
    for (let i = 0; i < 12; i++) {
      const a = this.make('isopod', { sex: i % 2 ? 'f' : 'm', stage: i < 7 ? 2 : i < 10 ? 1 : 0, genes: [[i % 4 === 0 ? 1 : 0, 0], [0, i % 3 === 0 ? 1 : 0]] })
      a.age = a.stage * 4 + this.rng() * 4
      a.growth = this.rng() * 0.9
      this.place(a, tub)
      if (i < 5) {
        const cork = tub.decor[0]!
        const [x, z] = huddleSpot(tub, cork, a.id)
        a.at = [x, soilAt(tub, x, z), z]
        a.site = { on: 'under', key: 'd' + cork.id }
        a.dir = [i % 2 ? -1 : 1, 0, 0]
        begin(a, 'huddle', 16 + i * 4, this)
      }
    }
    s.food = { cricket: 4, fly: 0, veg: 4, leaves: 0, bramble: 0 }
    sortPost(this)
  }

  private piece(kind: DecorId, x: number, z: number, yaw: number): Decor { return { id: this.id(), kind, x, z, yaw } }

  private addTank(home: HomeId, slot: number, label: string): Tank {
    const t: Tank = {
      id: this.id(), slot, home, label, ground: 'coir', deep: false, humidity: 60, temp: 20, heat: 0, vent: 1, mould: 0,
      springtails: false, timer: false, decor: [], animals: [], prey: [], food: [], mess: [], clutches: [], hammock: null,
    }
    this.s.tanks.push(t)
    return t
  }

  make(species: SpeciesId, over: Partial<Animal> = {}): Animal {
    const sp = SPECIES[species]
    const { rng } = this
    // About a third of shop stock carries a colour it doesn't show
    const copy = () => (rng() < 0.2 ? 1 : 0)
    const used = new Set(this.all().map((a) => a.name))
    const names = sp.names.filter((n) => !used.has(n))
    const name = groupOf(species) === 'isopod' ? woodlouseName(this.s.nextId) : names.length ? pick(rng, names) : `${pick(rng, sp.names)} ${this.s.nextId}`
    const sex = over.sex ?? (sp.clones ? 'f' : rng() < 0.55 ? 'f' : 'm')
    const span = sp.lives * (0.85 + rng() * 0.3) * (groupOf(species) === 'tarantula' && sex === 'm' ? 0.4 : 1)
    return {
      id: this.id(), species, name, sex, sexKnown: sp.clones || groupOf(species) === 'snail', genes: [[copy(), 0], [copy(), 0]], stage: 1, growth: rng() * 0.4, fed: 0.6, health: 0.95, stress: 0,
      age: 0, span, moult: null, lost: [], brood: null, riders: null,
      act: 'rest', t: 0, left: 2 + rng() * 4, then: null, target: null, carry: null, did: null,
      at: [0, 0, 0], up: [0, 1, 0], dir: [0, 0, 1], site: { on: 'ground' }, path: [], leap: null, ...over,
    }
  }

  private place(a: Animal, t: Tank, x?: number, z?: number) {
    const [px, pz] = x === undefined || z === undefined ? spot(t, this.rng) : inside(t, x, z)
    const turn = this.rng() * 6.28
    Object.assign(a, { at: [px, topAt(t, px, pz), pz], up: [0, 1, 0], dir: [Math.sin(turn), 0, Math.cos(turn)], site: { on: 'ground' }, path: [], leap: null, then: null, target: null, carry: null, act: 'rest', t: 0, left: 1 + this.rng() * 4 })
    settle(a, t)
    t.animals.push(a)
    this.notice(a)
  }

  private notice(a: Animal) {
    const key = `${a.species}:${morphOf(a.genes)}`
    if (this.s.morphs.includes(key)) return
    this.s.morphs.push(key)
    if (morphOf(a.genes)) this.emit({ k: 'say', good: true, tank: this.home(a)?.id, text: `That’s a colour you haven’t had before: ${SPECIES[a.species].morphs[morphOf(a.genes)]!.toLowerCase()} ${SPECIES[a.species].name.toLowerCase()}.` })
  }

  // Looking after things

  mist(t: Tank, secs: number) { t.humidity = Math.min(98, t.humidity + secs * 9); this.raise('misted'); for (const a of t.animals) if (a.act === 'sealed') a.left = Math.min(a.left, 1.5) }

  feed(t: Tank, kind: FoodId, x: number, z: number): string | null {
    if (FOODS[kind].price && this.s.food[kind] < 1) return `You’re out of ${FOODS[kind].name.toLowerCase()}. There’s more in the catalogue.`
    const [px, pz] = floorPlan(t, kind === 'bramble' ? 0.4 : 0.22).nearest(x, z)
    if (kind === 'cricket' || kind === 'fly') {
      if (t.prey.length >= 10) return 'There’s plenty running about in there already.'
      t.prey.push({ id: this.id(), kind, age: 0, wait: 0.4, at: [px, HOMES[t.home].h - 0.1, pz], up: [0, 1, 0], dir: [1, 0, 0], site: { on: 'ground' }, path: [], leap: null })
      const p = t.prey.at(-1)!
      leapTo(p, t, { on: 'ground', x: px, z: pz })
      // Hungry hunters notice at once
      for (const a of t.animals) if (a.act !== 'eat' && a.act !== 'strike' && a.act !== 'hunt' && !a.path.length && a.act !== 'moult' && a.act !== 'court') a.left = Math.min(a.left, 1.4)
    } else {
      if (t.food.length >= 6) return 'There’s plenty in there already.'
      t.food.push({ id: this.id(), kind, at: [px, soilAt(t, px, pz), pz], yaw: this.rng() * 6.28, left: 1, age: 0 })
      for (const a of t.animals) if (a.act === 'rest' || a.act === 'huddle' || a.act === 'stare') a.left = Math.min(a.left, 1 + this.rng() * 5)
    }
    if (FOODS[kind].price) this.s.food[kind]--
    this.raise('fed')
    return null
  }

  /** Clears one thing away, and says what came of it */
  scoop(t: Tank, id: number): string | null {
    const prey = t.prey.findIndex((p) => p.id === id)
    if (prey >= 0) { const [p] = t.prey.splice(prey, 1); this.s.food[p!.kind]++; return null }
    const food = t.food.findIndex((f) => f.id === id)
    if (food >= 0) { t.food.splice(food, 1); this.unsettle(t); return null }
    const i = t.mess.findIndex((m) => m.id === id)
    if (i < 0) return null
    const [m] = t.mess.splice(i, 1)
    if (m!.kind !== 'skin' || !m!.of) return null
    const a = this.all().find((x) => x.id === m!.of!.animal)
    if (!a || a.sexKnown) return `You keep the skin${a ? ` ${a.name} left` : ''}. It’s perfect, down to the feet.`
    a.sexKnown = true
    if (a.name === 'Gerald' && a.sex === 'f') { this.raise('gerald-sexed'); return 'You look at the old skin under a lens, which is how you tell. Gerald is a girl.' }
    return `You look at the old skin under a lens, which is how you tell. ${a.name} is ${a.sex === 'f' ? 'female' : 'male'}.`
  }

  brush(a: Animal, t: Tank) { startle(a, t, this) }

  setGround(t: Tank, ground: GroundId) { t.ground = ground; this.unsettle(t) }
  setDeep(t: Tank, deep: boolean) { t.deep = deep; for (const f of t.food) f.at[1] = soilAt(t, f.at[0], f.at[2]); for (const m of t.mess) m.at[1] = topAt(t, m.at[0], m.at[2]); this.unsettle(t) }

  /** Something underfoot has changed, so everyone finds their feet */
  unsettle(t: Tank) {
    for (const m of [...t.animals, ...t.prey]) {
      const before = m.site.on
      m.path = []
      m.leap = null
      settle(m, t)
      if ('act' in m && m.act !== 'moult' && (before !== m.site.on || m.act === 'walk' || m.act === 'climb')) begin(m, 'rest', 1 + this.rng() * 3, this)
    }
    for (const c of t.clutches) if (groupOf(c.species) !== 'mantis' && groupOf(c.species) !== 'jumper') c.at[1] = topAt(t, c.at[0], c.at[2])
  }

  addDecor(t: Tank, kind: DecorId, x: number, z: number): Decor | string {
    if (this.s.money < DECOR[kind].price) return 'You can’t afford that yet.'
    if (t.decor.length >= HOMES[t.home].most) return 'There’s no room left in there.'
    // Bark goes in lengthways, which is how it fits
    const yaw = kind === 'cork' ? (this.rng() - 0.5) * 0.7 : this.rng() * 6.28
    const d = this.piece(kind, ...fitDecor(t, kind, x, z, yaw), yaw)
    t.decor.push(d)
    this.s.money -= DECOR[kind].price
    this.unsettle(t)
    return d
  }
  moveDecor(t: Tank, d: Decor, x: number, z: number, yaw = d.yaw) { [d.x, d.z] = fitDecor(t, d.kind, x, z, yaw); d.yaw = yaw; this.unsettle(t) }
  /** Returns half of what it cost */
  removeDecor(t: Tank, d: Decor) { t.decor.splice(t.decor.indexOf(d), 1); this.s.money += Math.floor(DECOR[d.kind].price / 2); this.unsettle(t) }

  // Things that happen by themselves

  mess(t: Tank, kind: Mess['kind'], at?: V3, of?: Mess['of']) {
    if (t.mess.length >= 16) return
    const [x, z] = at ? inside(t, at[0], at[2], 0.12) : spot(t, this.rng)
    t.mess.push({ id: this.id(), kind, at: [x, topAt(t, x, z), z], yaw: this.rng() * 6.28, size: 0.7 + this.rng() * 0.6, of })
  }
  dirty(t: Tank, a: Animal) { if (groupOf(a.species) !== 'isopod') this.mess(t, a.carry ? 'scraps' : 'poo', a.at) }

  /** She's due. Scorpions and isopods have live young, the rest lay. */
  lay(a: Animal, t: Tank) {
    const young = a.brood!.young
    if (a.site.on !== 'ground' && (groupOf(a.species) === 'snail' || groupOf(a.species) === 'tarantula' || groupOf(a.species) === 'millipede')) {
      go(a, t, { on: 'ground', x: a.at[0] * 0.7, z: a.at[2] * 0.7 })
      a.act = 'climb'
      return
    }
    a.brood = null
    a.fed = Math.min(a.fed, groupOf(a.species) === 'isopod' || groupOf(a.species) === 'stick' ? 1 : 0.3)
    if (groupOf(a.species) === 'scorpion') {
      a.riders = { hours: 46, young }
      begin(a, 'rest', 20, this)
      this.emit({ k: 'moment', tank: t.id, animal: a.id, text: `${a.name} has young, and they’re all on her back.` })
      return
    }
    if (groupOf(a.species) === 'isopod') { begin(a, 'rest', 10, this); this.born(a.species, young, t, a.at); return }
    begin(a, 'lay', groupOf(a.species) === 'stick' ? 3 : 16, this)
    const falls = groupOf(a.species) === 'stick' || groupOf(a.species) === 'millipede' || groupOf(a.species) === 'snail' || groupOf(a.species) === 'tarantula'
    const back = groupOf(a.species) === 'stick' ? 0 : -bodyLength(a) * 0.5
    const [x, z] = inside(t, a.at[0] + a.dir[0] * back, a.at[2] + a.dir[2] * back)
    const at: V3 = falls ? [x, topAt(t, x, z), z] : [a.at[0] - a.dir[0] * bodyLength(a) * 0.5, a.at[1] - a.dir[1] * bodyLength(a) * 0.5, a.at[2] - a.dir[2] * bodyLength(a) * 0.5]
    t.clutches.push({ id: this.id(), species: a.species, at, up: falls ? [0, 1, 0] : [...a.up], hours: groupOf(a.species) === 'stick' ? 60 : 46, young })
    if (groupOf(a.species) !== 'stick') this.emit({ k: 'moment', tank: t.id, animal: a.id, text: `${a.name} is laying.` })
  }

  born(species: SpeciesId, young: Genes[], t: Tank, at: V3) {
    const sp = SPECIES[species]
    if (groupOf(species) === 'tarantula') this.raise('bred-tarantula')
    this.raise(`bred-${species}`)
    let stayed = 0, potted = 0, sent = 0
    const sameKind = !t.animals.length || t.animals[0]!.species === species
    for (const genes of young) {
      const a = this.make(species, { genes, stage: 0, growth: this.rng() * 0.2 })
      if (!sp.loner && sameKind && t.animals.length < roomFor(t, species)) { this.place(a, t, at[0] + (this.rng() - 0.5) * 0.3, at[2] + (this.rng() - 0.5) * 0.3); stayed++ }
      else if (this.s.pots.length < POTS) { this.s.pots.push(a); this.notice(a); potted++ }
      else { this.s.money += 1; sent++ }
    }
    if (groupOf(species) === 'isopod') return
    this.emit({ k: 'sound', name: 'hatch' })
    const parts = [
      stayed ? `${stayed} in the tank` : '',
      potted ? `${potted} in pots on top of the shelf` : '',
      sent ? `${sent} gone to the society, because the pots are full` : '',
    ].filter(Boolean).join(', ')
    this.emit({ k: 'say', good: true, tank: t.id, text: `${young.length === 1 ? `A ${sp.name.toLowerCase()} has hatched` : `${young.length} young ${sp.many}`}: ${parts}.` })
  }

  mated(a: Animal, t: Tank) {
    if (a.sex !== 'f' || !SPECIES[a.species].loner) return
    const him = t.animals.find((x) => x !== a && x.sex === 'm')
    const risk = { jumper: 0.25, mantis: 0.45, tarantula: 0.2 }[groupOf(a.species) as string] ?? 0
    if (him && this.rng() < risk * (a.fed < 0.65 ? 1.6 : 0.5)) this.eaten(him, a, t)
    else if (him) this.emit({ k: 'say', tank: t.id, text: `That went well. Move ${him.name} out before ${a.name} gets hungry.` })
  }

  eaten(small: Animal, big: Animal, t: Tank) {
    t.animals.splice(t.animals.indexOf(small), 1)
    big.fed = 1
    begin(big, 'eat', 24, this)
    this.raise('first-loss')
    this.emit({ k: 'sound', name: 'crunch' })
    this.emit({ k: 'say', tank: t.id, text: `${big.name} has eaten ${small.name}. They live alone for a reason.` })
  }

  lost(a: Animal, t: Tank, why?: Issue) {
    t.animals.splice(t.animals.indexOf(a), 1)
    if (groupOf(a.species) === 'isopod') return
    this.raise('first-loss')
    const days = Math.max(1, Math.round(a.age))
    this.emit({ k: 'say', tank: t.id, text: why ? `${a.name} has died. The card said: ${why.text.toLowerCase()}.` : `${a.name} has died of old age, at ${days} days. That’s a good long run for ${/^[aeiou]/i.test(SPECIES[a.species].name) ? 'an' : 'a'} ${SPECIES[a.species].name.toLowerCase()}.` })
  }

  // Shop, pots and post

  freeSlot() { for (let i = 0; i < SLOTS; i++) if (!this.s.tanks.some((t) => t.slot === i)) return i; return -1 }

  buyHome(home: HomeId, slot = this.freeSlot()): Tank | string {
    if (slot < 0 || this.s.tanks.some((t) => t.slot === slot)) return 'The shelf is full.'
    if (this.s.money < HOMES[home].price) return 'You can’t afford that yet.'
    this.s.money -= HOMES[home].price
    this.emit({ k: 'sound', name: 'cash' })
    const t = this.addTank(home, slot, '')
    return t
  }
  /** Only empty ones, and they go for half price */
  sellHome(t: Tank): string | null {
    if (t.animals.length || t.clutches.length) return 'Somebody still lives there.'
    this.s.tanks.splice(this.s.tanks.indexOf(t), 1)
    this.s.money += Math.floor(HOMES[t.home].price / 2) + t.decor.reduce((n, d) => n + Math.floor(DECOR[d.kind].price / 2), 0)
    return null
  }

  /** Why it can't live there, or nothing if it can. `warn` is for things that are allowed but unwise. */
  fits(species: SpeciesId, t: Tank, n = 1): { no?: string; warn?: string } {
    const sp = SPECIES[species]
    const living = t.animals[0]?.species ?? t.clutches[0]?.species
    if (living && living !== species) return { no: `The ${SPECIES[living].many} live there` }
    if (!sp.homes.includes(t.home)) return { no: `Needs a ${sp.homes.join(' or a ')}` }
    if (sp.loner && t.animals.length >= 2) return { no: 'Two is already one too many' }
    if (!sp.loner && t.animals.length + n > roomFor(t, species) + 2) return { no: 'Full' }
    if (sp.loner && t.animals.length) return { warn: `${t.animals[0]!.name} may eat it` }
    return {}
  }

  buyAnimals(species: SpeciesId, to: Tank | 'pots'): string | null {
    const sp = SPECIES[species]
    if (this.noteCount < sp.unlock) return `The society wants to see ${sp.unlock} notes first.`
    if (this.s.money < sp.price) return 'You can’t afford that yet.'
    if (to === 'pots' ? this.s.pots.length + sp.lot > POTS : this.fits(species, to, sp.lot).no) return 'There’s no room there.'
    this.s.money -= sp.price
    this.emit({ k: 'sound', name: 'cash' })
    for (let i = 0; i < sp.lot; i++) {
      const stage = groupOf(species) === 'isopod' ? 1 + (i % 2) : 1
      const a = this.make(species, { stage, sex: sp.lot > 1 && !sp.clones ? (i % 2 ? 'm' : 'f') : undefined })
      a.sex ??= this.rng() < 0.55 ? 'f' : 'm'
      this.settleIn(a, to)
    }
    return null
  }
  private settleIn(a: Animal, to: Tank | 'pots') {
    if (to === 'pots') { this.s.pots.push(a); this.notice(a); return }
    if (!to.label && groupOf(a.species) !== 'isopod') to.label = SPECIES[a.species].loner ? a.name : ''
    this.place(a, to)
  }

  move(a: Animal, to: Tank | 'pots'): string | null {
    if (a.moult?.phase === 'moulting') return 'Not while it’s moulting.'
    if (to === 'pots' ? this.s.pots.length >= POTS : this.fits(a.species, to).no) return 'There’s no room there.'
    this.take(a)
    a.stress = Math.min(1, a.stress + 0.2)
    this.settleIn(a, to)
    return null
  }
  private take(a: Animal) {
    const t = this.home(a)
    if (t) t.animals.splice(t.animals.indexOf(a), 1)
    const i = this.s.pots.indexOf(a)
    if (i >= 0) this.s.pots.splice(i, 1)
  }

  buyFood(kind: FoodId): string | null {
    const f = FOODS[kind]
    if (this.s.money < f.price) return 'You can’t afford that yet.'
    this.s.money -= f.price
    this.s.food[kind] += f.lot
    this.emit({ k: 'sound', name: 'cash' })
    return null
  }
  buySpringtails(t: Tank) { if (t.springtails || this.s.money < SPRINGTAILS_PRICE) return; this.s.money -= SPRINGTAILS_PRICE; t.springtails = true; this.emit({ k: 'sound', name: 'cash' }) }
  buyTimer(t: Tank) { if (t.timer || this.s.money < TIMER_PRICE) return; this.s.money -= TIMER_PRICE; t.timer = true; this.emit({ k: 'sound', name: 'cash' }) }

  worth(a: Animal) {
    const grown = Math.min(1, a.stage / adultStage(a.species))
    return Math.max(1, Math.round(priceEach(a.species, morphOf(a.genes)) * (0.35 + 0.45 * grown) * (0.5 + 0.5 * a.health)))
  }
  /** Woodlice go for pennies one by one, so a batch is added up before rounding */
  worthAll(list: Animal[]) { return Math.max(1, Math.round(list.reduce((n, a) => n + priceEach(a.species, morphOf(a.genes)) * (0.35 + 0.45 * Math.min(1, a.stage / adultStage(a.species))) * (0.5 + 0.5 * a.health), 0))) }
  sell(list: Animal[]): string | null {
    if (!list.length) return null
    if (list.some((a) => a.moult?.phase === 'moulting')) return 'Not while it’s moulting.'
    this.s.money += this.worthAll(list)
    for (const a of list) this.take(a)
    this.emit({ k: 'sound', name: 'cash' })
    return null
  }

  matching(o: Order): Animal[] {
    return this.all().filter((a) => a.species === o.species && (o.morph === null || morphOf(a.genes) === o.morph) && (!o.adult || isAdult(a)) && (!o.sex || (a.sex === o.sex && (a.sexKnown || isAdult(a)))) && a.moult?.phase !== 'moulting' && a.health > 0.3 && !a.riders)
      // Sends the least remarkable ones first, and never the one with a name on the tank if it can help it
      .sort((x, y) => (this.s.pots.includes(y) ? 1 : 0) - (this.s.pots.includes(x) ? 1 : 0) || this.worth(x) - this.worth(y))
  }
  fulfil(letterId: number, chosen?: Animal[]): string | null {
    const l = this.s.letters.find((x) => x.id === letterId)
    if (!l?.order || l.done) return 'That order has gone.'
    const list = (chosen ?? this.matching(l.order)).slice(0, l.order.n)
    if (list.length < l.order.n) return 'You haven’t got enough that match.'
    for (const a of list) this.take(a)
    this.s.money += l.order.pays
    l.done = 'sent'
    this.raise('posted')
    this.emit({ k: 'sound', name: 'cash' })
    return null
  }

  // The notebook

  /** What a photograph of these animals shows that isn't in the notebook already */
  photograph(seen: Animal[], t: Tank, uv: boolean, img: () => string): { key: string; species: SpeciesId; act: string }[] {
    this.raise('photo')
    const found: { key: string; species: SpeciesId; act: string }[] = []
    const photo = (a: Animal): Photo => ({ day: this.day, img: img(), name: a.name })
    for (const id of SPECIES_ORDER) {
      const here = seen.filter((a) => a.species === id)
      if (!here.length) continue
      for (const n of SPECIES[id].notes) {
        const key = noteKey(id, n.act)
        if (this.s.notes[key]) continue
        const who = here.find((a) => this.shows(a, n.act, here, t, uv))
        if (!who) continue
        this.s.notes[key] = photo(who)
        this.s.money += PHOTO_PAYS
        found.push({ key, species: id, act: n.act })
      }
    }
    return found
  }

  private shows(a: Animal, act: string, here: Animal[], t: Tank, uv: boolean): boolean {
    if (groupOf(a.species) === 'scorpion' && act === 'stare') return uv && this.night
    if (groupOf(a.species) === 'scorpion' && act === 'hide') return !!a.riders
    if (groupOf(a.species) === 'isopod' && act === 'court') return a.stage === 0
    if (groupOf(a.species) === 'isopod' && act === 'eat') return here.filter((x) => x.act === 'eat').length >= 3 && t.food.length > 0
    if (groupOf(a.species) === 'isopod' && act === 'huddle') return here.filter((x) => x.act === 'huddle').length >= 2
    if (groupOf(a.species) === 'snail' && act === 'climb') return a.site.on === 'wall'
    if (groupOf(a.species) === 'jumper' && act === 'stare') return a.act === 'stare' || a.act === 'rest'
    if (groupOf(a.species) === 'millipede' && act === 'walk') return a.path.length > 0 && a.site.on === 'ground'
    if (a.did?.act === act && this.seconds - a.did.at < 3) return true
    // The meal is proof enough of the catch
    if (act === 'strike' && a.act === 'eat' && a.carry && a.t < 6) return true
    return a.act === act
  }

  issuesFor(a: Animal) { const t = this.home(a); return t ? issues(a, t) : [] }
  /** The worst thing about a tank, for the label on the shelf */
  trouble(t: Tank): Issue | null {
    const worst = new Map<string, Issue>()
    for (const a of t.animals) for (const i of issues(a, t)) if (!worst.has(i.id) || worst.get(i.id)!.bad < i.bad) worst.set(i.id, i)
    return [...worst.values()].filter((i) => i.bad >= 0.18).sort((x, y) => y.bad - x.bad)[0] ?? null
  }
}

function fresh(): State {
  return {
    version: 1, seed: Math.floor(Math.random() * 1e9), nextId: 1, clock: 24 + 10, money: 25, tanks: [], pots: [],
    food: { cricket: 0, fly: 0, veg: 0, leaves: 0, bramble: 0 }, notes: {}, morphs: [], letters: [], rosettes: [], shown: 0, flags: [],
  }
}
