import { temperament } from '../game/individual.ts'
import { roomFor } from '../game/care.ts'
import { GROUNDS, HOMES } from '../game/decor.ts'
import { SPRINGTAILS_PRICE, TIMER_PRICE, type Game } from '../game/game.ts'
import { groupOf, isAdult, morphName, morphOf, SPECIES } from '../game/species.ts'
import type { Animal, GroundId, Tank } from '../game/types.ts'
import { button, el, money } from './dom.ts'
import { doing, sexName, stageName } from './words.ts'

const actions = {
  hungry: ['feed', 'Feed'], dry: ['mist', 'Mist'], dirty: ['scoop', 'Tidy'], mould: ['scoop', 'Tidy'],
  cork: ['arrange', 'Add a hide'], branch: ['arrange', 'Add a branch'], moss: ['arrange', 'Add moss'], dish: ['arrange', 'Add a dish'],
} as const
type Action = typeof actions[keyof typeof actions][0]

interface Doings { care(action: Action): void; follow(a: Animal): void; move(a: Animal): void; following(): number | null; say(text: string): void; shop(): void; gone(): void; click(): void }

/** The record card for the tank you're looking into */
export class Card {
  readonly node = el('aside', { id: 'card', 'aria-label': 'Record card' })
  private readonly game: Game
  private readonly doings: Doings
  private tank: Tank | null = null
  private key = ''
  private parts: (() => void)[] = []
  private selling: number | null = null
  private open = false

  constructor(game: Game, doings: Doings) { this.game = game; this.doings = doings }

  show(t: Tank | null) { this.tank = t; this.key = ''; this.selling = null; this.node.hidden = !t; if (t) this.refresh() }

  refresh() {
    const t = this.tank
    if (!t) return
    // Rebuilt only when who or what is in it changes, so typing a name isn't interrupted
    const key = [t.id, t.home, t.ground, t.deep, t.heat, t.vent, t.springtails, t.timer, this.selling, this.open, this.doings.following(), ...t.animals.map((a) => (groupOf(a.species) === 'isopod' ? `${morphOf(a.genes)}${isAdult(a)}` : `${a.id}.${a.stage}.${sexName(a)}`))].join()
    const typing = this.node.contains(document.activeElement) && document.activeElement instanceof HTMLInputElement
    if (key !== this.key && !typing) { this.key = key; this.build(t) }
    for (const run of this.parts) run()
  }

  private build(t: Tank) {
    const { game, doings } = this
    this.parts = []
    const kind = t.animals[0]?.species ?? t.clutches[0]?.species
    const sp = kind && SPECIES[kind]
    const loner = sp?.loner && t.animals.length === 1
    const title = el('input', { class: 'name', 'aria-label': 'Label on this tank', maxlength: '18', value: t.label, placeholder: sp ? (loner ? t.animals[0]!.name : `${sp.many[0]!.toUpperCase()}${sp.many.slice(1)}`) : 'Empty', spellcheck: 'false' })
    title.addEventListener('input', () => { t.label = title.value.trim(); if (loner && t.label) t.animals[0]!.name = t.label })
    const trouble = el('div', { class: 'trouble', role: 'status' })
    let lastIssue: string | undefined
    this.parts.push(() => {
      const worst = game.trouble(t)
      if (lastIssue === worst?.id) return
      lastIssue = worst?.id
      trouble.replaceChildren()
      if (!worst) return
      trouble.append(el('b', {}, worst.text))
      const action = actions[worst.id as keyof typeof actions]
      if (action) trouble.append(button(action[1], () => doings.care(action[0])))
    })

    this.node.replaceChildren(
      el('header', {}, title, el('p', 'latin', sp ? `${sp.name}, ${sp.latin}` : `${HOMES[t.home].name}, nobody home`)),
      trouble,
      this.gauge('Humidity', '%', () => t.humidity, 20, 100, sp?.humidity),
      this.choice('Vents', ['Shut', 'Half', 'Open'], t.vent, (n) => { t.vent = n as Tank['vent'] }),
      this.gauge('Warmth', '°C', () => t.temp, 14, 34, sp?.temp),
      this.choice('Heat mat', ['Off', 'Low', 'Mid', 'High'], t.heat, (n) => { t.heat = n as Tank['heat'] }),
      groupOf(kind) === 'isopod' ? this.colony(t, kind!) : this.residents(t),
      this.setup(t),
    )
    if (!t.animals.length && !t.clutches.length) this.node.append(el('div', 'empty', el('p', {}, 'Nobody lives here yet.'), button('Open the catalogue', doings.shop, { class: 'main' })))
  }

  private gauge(name: string, unit: string, read: () => number, lo: number, hi: number, good?: [number, number]) {
    const at = (n: number) => `${Math.max(0, Math.min(100, ((n - lo) / (hi - lo)) * 100))}%`
    const value = el('b'), pin = el('i', 'pin')
    const track = el('div', 'track', good && el('i', { class: 'good', style: `left:${at(good[0])};right:calc(100% - ${at(good[1])})` }), pin)
    this.parts.push(() => { const n = read(); value.textContent = `${Math.round(n)}${unit}`; pin.style.left = at(n); track.classList.toggle('off', !!good && (n < good[0] || n > good[1])) })
    return el('div', { class: 'gauge', title: good ? `Likes ${good[0]} to ${good[1]}${unit}` : '' }, el('span', {}, name), value, track, good && el('small', {}, 'Target ' + good[0] + '–' + good[1] + unit))
  }

  private choice(name: string, options: string[], now: number, pick: (n: number) => void) {
    return el('div', { class: 'choice', role: 'group', 'aria-label': name }, el('span', {}, name),
      el('div', {}, ...options.map((o, i) => button(o, () => { pick(i); this.doings.click(); this.refresh() }, { 'aria-pressed': String(i === now) }))))
  }

  private residents(t: Tank) {
    const { game, doings } = this
    if (!t.animals.length) return el('div')
    const box = el('ul', 'residents')
    for (const a of t.animals) {
      const status = el('span', 'doing'), fed = el('i'), well = el('i')
      this.parts.push(() => { const d = doing(a); if (status.textContent !== d) status.textContent = d; fed.style.width = `${a.fed * 100}%`; well.style.width = `${a.health * 100}%`; well.classList.toggle('low', a.health < 0.45); fed.classList.toggle('low', a.fed < 0.25) })
      const name = el('input', { class: 'name', maxlength: '16', value: a.name, 'aria-label': 'Name', spellcheck: 'false' })
      name.addEventListener('input', () => { if (name.value.trim()) a.name = name.value.trim() })
      const facts = [temperament(a).name, stageName(a), morphOf(a.genes) ? morphName(a).toLowerCase() : '', sexName(a), a.lost.length ? `${a.lost.length === 1 ? 'one leg' : `${a.lost.length} legs`} short` : ''].filter(Boolean).join(', ')
      const following = doings.following() === a.id
      box.append(el('li', following ? 'following' : '',
        t.animals.length > 1 || !SPECIES[a.species].loner ? name : null,
        el('p', {}, facts), status,
        el('div', 'bars', el('span', {}, 'Fed'), el('div', 'bar', fed), el('span', {}, 'Health'), el('div', 'bar', well)),
        this.selling === a.id
          ? el('div', 'acts', button(`Sell for ${money(game.worth(a))}`, () => { const no = game.sell([a]); this.selling = null; if (no) doings.say(no); else doings.click() }, { class: 'warn' }), button('Keep', () => { this.selling = null; this.refresh() }))
          : el('div', 'acts', button(following ? 'Stop following' : 'Follow', () => { doings.follow(a); this.refresh() }), button('Move', () => doings.move(a)), button('Sell', () => { this.selling = a.id; this.refresh() })),
      ))
    }
    return box
  }

  /** Too many to list, so they're counted by colour */
  private colony(t: Tank, species: Animal['species']) {
    const { game, doings } = this
    const rows = el('ul', 'residents')
    for (const m of [0, 1, 2, 3]) {
      const all = () => t.animals.filter((a) => morphOf(a.genes) === m)
      if (!all().length) continue
      const count = el('b'), sell = button('', () => {
        // Grown ones go, but a pair always stays
        const spare = spares()
        const no = game.sell(spare)
        if (no) doings.say(no)
        else doings.click()
        this.key = ''
      })
      const spares = () => {
        const grown = all().filter((a) => a.stage > 0 && a.moult?.phase !== 'moulting' && !a.brood).sort((x, y) => y.age - x.age)
        const keep = { f: 1, m: 1 }
        return grown.filter((a) => (keep[a.sex] > 0 ? (keep[a.sex]--, false) : true)).slice(0, 5)
      }
      this.parts.push(() => { count.textContent = String(all().length); const s = spares(); sell.textContent = s.length ? `Sell ${s.length} for ${money(game.worthAll(s))}` : 'None to spare'; sell.disabled = !s.length })
      rows.append(el('li', 'colour', count, el('span', {}, SPECIES[species].morphs[m]!), sell))
    }
    const words = el('p', 'latin')
    this.parts.push(() => { const babies = t.animals.filter((a) => a.stage === 0).length, due = t.animals.filter((a) => a.brood).length; words.textContent = `${t.animals.length} of about ${roomFor(t, species)}. ${babies ? `${babies} newborn. ` : ''}${due ? `${due} carrying.` : ''}` })
    const selected = t.animals.find(a => a.id === doings.following())
    if (!selected) return el('div', {}, rows, words)
    const input = el('input', { class: 'name', maxlength: '16', value: selected.name, 'aria-label': 'Woodlouse name', spellcheck: 'false' })
    input.addEventListener('input', () => { if (input.value.trim()) selected.name = input.value.trim() })
    const details = el('p')
    this.parts.push(() => { details.textContent = [temperament(selected).name, stageName(selected), sexName(selected), doing(selected)].join(' · ') })
    return el('div', {}, el('ul', 'residents', el('li', 'following', input, details)), rows, words)
  }

  private setup(t: Tank) {
    const { game, doings } = this
    const details = el('details', { open: this.open }, el('summary', {}, 'Set-up'))
    details.addEventListener('toggle', () => { this.open = details.open })
    const grounds = Object.keys(GROUNDS) as GroundId[]
    const buy = (name: string, has: boolean, price: number, about: string, run: () => void) => {
      const b = button(has ? 'In' : money(price), () => { if (game.s.money < price) doings.say('You can’t afford that yet.'); else run(); this.refresh() }, { disabled: has, 'aria-label': has ? `${name}, in` : `Add ${name.toLowerCase()} for ${money(price)}` })
      return el('div', 'extra', el('p', {}, el('b', {}, name), about), b)
    }
    details.append(
      this.choice('Soil', grounds.map((g) => GROUNDS[g].name), grounds.indexOf(t.ground), (n) => game.setGround(t, grounds[n]!)),
      this.choice('Depth', ['Shallow', 'Deep'], t.deep ? 1 : 0, (n) => game.setDeep(t, !!n)),
      buy('Springtails', t.springtails, SPRINGTAILS_PRICE, 'White dots that eat mould and droppings.', () => game.buySpringtails(t)),
      buy('Misting timer', t.timer, TIMER_PRICE, 'Keeps it damp enough by itself.', () => game.buyTimer(t)),
      button('Sell this home', () => { const no = game.sellHome(t); if (no) doings.say(no); else doings.gone() }, { class: 'quiet' }),
    )
    return details
  }
}
