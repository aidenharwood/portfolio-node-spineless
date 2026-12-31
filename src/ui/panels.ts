import { DECOR, HOMES } from '../game/decor.ts'
import { PHOTO_PAYS, POTS, type Game } from '../game/game.ts'
import { describe, rankOf } from '../game/post.ts'
import { canShow, enterShow, judge, type Verdict } from '../game/show.ts'
import { groupOf, GROUPS, FOODS, morphName, morphOf, NOTE_COUNT, noteKey, SPECIES, SPECIES_ORDER } from '../game/species.ts'
import type { Animal, FoodId, GroupId, HomeId, Letter, SpeciesId, Tank } from '../game/types.ts'
import { tankName, type Stage } from '../view/stage.ts'
import { $, button, el, money } from './dom.ts'
import { list, range, sexName, stageName } from './words.ts'

const GROUP_NAMES: Record<GroupId, string> = {
  isopod: 'Isopods', stick: 'Stick insects', snail: 'Snails', jumper: 'Jumping spiders',
  tarantula: 'Tarantulas', millipede: 'Millipedes', mantis: 'Mantises', scorpion: 'Scorpions',
}

type Tab = 'animals' | 'homes' | 'food' | 'pots'

/** The catalogue, the notebook, the post and everything else that opens over the shelf */
export class Panels {
  private readonly game: Game
  private readonly stage: Stage
  private readonly say: (text: string) => void
  private readonly goTo: (t: Tank) => void
  private readonly box = $<HTMLDialogElement>('panel')
  private readonly body = $('panel-body')
  private readonly title = $('panel-title')
  onopen = () => {}

  constructor(game: Game, stage: Stage, say: (text: string) => void, goTo: (t: Tank) => void) {
    this.game = game
    this.stage = stage
    this.say = say
    this.goTo = goTo
    $('panel-close').addEventListener('click', () => this.close())
    this.box.addEventListener('click', (e) => { if (e.target === this.box) this.close() })
  }

  get isOpen() { return this.box.open }
  close() { this.portraits.disconnect(); this.box.close() }

  // Separate observers so opening a dialog doesn't cancel the Arrange strip.
  private readonly pending = new Set<HTMLImageElement>()
  private observer() {
    return new IntersectionObserver(entries => {
      for (const entry of entries) {
        const img = entry.target as HTMLImageElement
        if (entry.isIntersecting && img.isConnected) this.pending.add(img)
        else this.pending.delete(img)
      }
    }, { rootMargin: '80px' })
  }
  private readonly portraits = this.observer()
  readonly decorPreviews = this.observer()

  // One preview per frame, before the main pass redraws the canvas.
  preview() {
    for (const img of this.pending) {
      this.pending.delete(img)
      if (!img.isConnected || img.hasAttribute('src')) continue
      const { species, home, piece } = img.dataset
      img.src = this.stage.portrait(species ? 'animal' : home ? 'home' : 'decor', (species ?? home ?? piece)!)
      break
    }
  }

  private open(kind: string, title: string, ...nodes: (Node | string)[]) {
    this.portraits.disconnect()
    this.box.dataset.kind = kind
    this.title.textContent = title
    this.body.replaceChildren(...nodes)
    if (!this.box.open) { this.box.showModal(); this.onopen() }
    this.body.scrollTop = 0
  }

  homes() {
    const list = el('div', 'tank-list')
    for (const t of [...this.game.s.tanks].sort((a, b) => a.slot - b.slot)) {
      const issue = this.game.trouble(t)
      const who = t.animals[0]
      const detail = who ? t.animals.length + ' · ' + SPECIES[who.species].name : HOMES[t.home].name
      list.append(button(el('strong', {}, tankName(t)), () => { this.close(); this.goTo(t) }, {},
        el('span', 'climate', Math.round(t.temp) + '°C · ' + Math.round(t.humidity) + '% RH'),
        el('span', 'latin', detail), issue && el('b', 'problem', issue.text)))
    }
    this.open('where', 'Your tanks', list, button('Browse homes', () => this.catalogue('homes'), { class: 'main' }))
  }

  // Catalogue

  catalogue(tab: Tab = 'animals', group?: GroupId) {
    const { game } = this
    const tabs: [Tab, string][] = [['animals', 'Animals'], ['homes', 'Homes'], ['food', 'Food'], ['pots', `Your pots (${game.s.pots.length})`]]
    const strip = el('nav', 'tabs', ...tabs.map(([id, name]) => button(name, () => this.catalogue(id), { 'aria-current': id === tab ? 'page' : undefined })), el('b', 'purse', money(game.s.money)))
    const grid = el('div', 'goods')
    if (tab === 'animals') {
      const filter = el('select', { 'aria-label': 'Animal group' },
        el('option', { value: '' }, `All species (${SPECIES_ORDER.length})`),
        ...GROUPS.map(g => el('option', { value: g }, GROUP_NAMES[g])))
      filter.value = group ?? ''
      filter.addEventListener('change', () => {
        this.catalogue('animals', filter.value as GroupId || undefined)
        this.body.querySelector('select')?.focus()
      })
      strip.append(filter)
    }
    if (tab === 'animals') for (const id of SPECIES_ORDER) {
      if (group && groupOf(id) !== group) continue
      const sp = SPECIES[id], left = sp.unlock - game.noteCount
      grid.append(el('article', left > 0 ? 'item locked' : 'item',
        el('div', 'thumb', el('img', { 'data-species': id, alt: '', width: '240', height: '180' })),
        el('div', {}, el('h3', {}, sp.lot > 1 ? `${sp.many[0]!.toUpperCase()}${sp.many.slice(1)}, ${sp.lot} of them` : sp.name), el('p', 'latin', sp.latin), el('p', {}, sp.about),
          el('p', 'needs', `Lives in a ${list(sp.homes.map((h) => HOMES[h].name.toLowerCase()))}. ${range(sp.humidity, '%')} damp, ${range(sp.temp, '°')}.`),
          left > 0 ? el('p', 'lock', `The society will sell you one after ${left} more ${left === 1 ? 'note' : 'notes'}.`)
            : button(`Buy for ${money(sp.price)}`, () => this.destination(`Where ${sp.lot > 1 ? 'are they' : 'is it'} going?`, id, sp.lot, null, (to) => game.buyAnimals(id, to)), { class: 'main', disabled: game.s.money < sp.price })),
      ))
    }
    if (tab === 'homes') {
      const free = game.freeSlot()
      grid.append(el('p', 'wide', free < 0 ? 'The shelf is full. Sell an empty home from its card to make room.' : 'Each comes with coir soil, a light on a timer and a heat mat. Bark, branches and the rest are under Arrange once you’re looking into it.'))
      for (const id of Object.keys(HOMES) as HomeId[]) {
        const h = HOMES[id]
        const who = GROUPS.filter(s => SPECIES[s].homes.includes(id)).map(s => GROUP_NAMES[s].toLowerCase())
        grid.append(el('article', 'item', el('div', 'thumb', el('img', { 'data-home': id, alt: '', width: '240', height: '180' })),
          el('div', {}, el('h3', {}, h.name), el('p', {}, h.about), el('p', 'needs', `Suits ${who.slice(0, -1).join(', ')} and ${who.at(-1)}.`),
            button(`Buy for ${money(h.price)}`, () => { const t = game.buyHome(id); if (typeof t === 'string') this.say(t); else { this.close(); this.goTo(t) } }, { class: 'main', disabled: free < 0 || game.s.money < h.price }))))
      }
    }
    if (tab === 'food') for (const id of Object.keys(FOODS) as FoodId[]) {
      const f = FOODS[id]
      const eaters = GROUPS.filter(s => SPECIES[s].eats.includes(id)).map(s => GROUP_NAMES[s].toLowerCase())
      grid.append(el('article', 'item plain', el('div', {}, el('h3', {}, f.name), el('p', {}, f.about), el('p', 'needs', `For ${eaters.join(', ')}.`),
        f.price ? el('div', 'row', button(`${f.lot} for ${money(f.price)}`, () => { const no = game.buyFood(id); if (no) this.say(no); this.catalogue('food') }, { class: 'main', disabled: game.s.money < f.price }), el('span', {}, `You have ${game.s.food[id]}`)) : el('p', 'lock', 'Always in'))))
    }
    if (tab === 'pots') {
      grid.append(el('p', 'wide', game.s.pots.length ? `Young ones that can’t share a tank wait here, on top of the shelf. Time hardly passes in a pot. ${POTS - game.s.pots.length} free.` : 'Nothing in the pots. When animals that live alone have young, they’ll wait here until you find them a home or sell them.'))
      for (const a of game.s.pots) grid.append(el('article', 'item plain', el('div', {}, el('h3', {}, a.name), el('p', {}, [morphName(a), SPECIES[a.species].name.toLowerCase(), stageName(a).toLowerCase(), sexName(a)].filter(Boolean).join(', ')),
        el('div', 'row', button('Move to a home', () => this.move(a), { class: 'main' }), button(`Sell for ${money(game.worth(a))}`, () => { game.sell([a]); this.catalogue('pots') })))))
    }
    this.open('catalogue', 'Catalogue', strip, grid)
    for (const img of grid.querySelectorAll('img[data-species], img[data-home]')) this.portraits.observe(img)
  }

  move(a: Animal) { this.destination(`Where’s ${a.name} going?`, a.species, 1, a, (to) => this.game.move(a, to)) }

  private destination(title: string, id: SpeciesId, n: number, who: Animal | null, act: (to: Tank | 'pots') => string | null) {
    const { game } = this
    const sp = SPECIES[id]
    const go = (to: Tank | 'pots') => { const no = act(to); if (no) { this.say(no); return } this.close(); if (to !== 'pots') this.goTo(to) }
    const rows = [...game.s.tanks].sort((x, y) => x.slot - y.slot).filter((t) => !who || !t.animals.includes(who)).map((t) => {
      const { no, warn } = game.fits(id, t, n)
      return el('li', {}, button(el('b', {}, tankName(t)), () => go(t), { disabled: !!no }, el('span', {}, `${HOMES[t.home].name}${no ? `. ${no}` : ''}`), warn ? el('span', 'warning', warn) : null))
    })
    const potted = !!who && game.s.pots.includes(who)
    if (!potted) rows.push(el('li', {}, button(el('b', {}, 'Pots'), () => go('pots'), { disabled: game.s.pots.length + n > POTS }, el('span', {}, `On top of the shelf. ${POTS - game.s.pots.length} free`))))
    const any = game.s.tanks.some((t) => !game.fits(id, t, n).no)
    this.open('where', title, el('ul', 'places', ...rows),
      any ? '' : el('p', 'needs', `Nowhere suits yet. ${sp.many[0]!.toUpperCase()}${sp.many.slice(1)} need a ${list(sp.homes.map((h) => HOMES[h].name.toLowerCase()))}.`),
      any ? '' : button('Look at homes', () => this.catalogue('homes'), { class: 'main' }))
  }

  // Notebook

  notebook(id?: SpeciesId) {
    const { game } = this
    id ??= SPECIES_ORDER.find((s) => game.all().some((a) => a.species === s) && game.notesFor(s) < 5) ?? 'isopod'
    const sp = SPECIES[id]
    const nav = el('nav', 'index', ...SPECIES_ORDER.map((s) => button(SPECIES[s].name, () => this.notebook(s), { 'aria-current': s === id ? 'page' : undefined }, el('span', {}, `${game.notesFor(s)}/5`))))
    const jump = el('select', { class: 'jump', 'aria-label': 'Notebook species' },
      ...GROUPS.map(g => el('optgroup', { label: GROUP_NAMES[g] },
        ...SPECIES_ORDER.filter(s => groupOf(s) === g).map(s => el('option', { value: s }, SPECIES[s].name + ' · ' + game.notesFor(s) + '/5')))))
    jump.value = id
    jump.addEventListener('change', () => this.notebook(jump.value as SpeciesId))
    const pages = sp.notes.map((n) => {
      const photo = game.s.notes[noteKey(id, n.act)]
      return photo
        ? el('figure', { class: 'photo' }, el('img', { src: photo.img, alt: `${photo.name}, photographed on day ${photo.day}` }), el('figcaption', {}, el('h3', {}, n.title), el('p', {}, n.text), el('p', 'latin', `${groupOf(id) === 'isopod' ? 'D' : `${photo.name}, d`}ay ${photo.day}`)))
        : el('figure', { class: 'photo missing' }, el('div', 'blank'), el('figcaption', {}, el('h3', {}, n.title), el('p', {}, n.hint)))
    })
    const seen = sp.morphs.filter((_, i) => game.s.morphs.includes(`${id}:${i}`)).map((m) => m.toLowerCase())
    const more = ['', ' One more to find.', ' Two more to find.', ' Three more to find.', 'none yet, out of four.'][4 - seen.length]
    const left = game.noteCount
    this.open('notebook', 'Notebook',
      nav, jump,
      el('section', 'page',
        el('header', {}, el('h2', {}, sp.name), el('p', 'latin', sp.latin), el('p', {}, `${range(sp.humidity, '%')} damp. ${range(sp.temp, '°')}. Eats ${sp.eats.map((f) => FOODS[f].name.toLowerCase()).join(' and ')}. ${sp.loner ? 'Lives alone.' : `Up to ${sp.room} together.`}`),
          el('p', {}, `Colours seen: ${seen.length ? `${seen.join(', ')}.` : ''}${more}`)),
        el('div', 'photos', ...pages)),
      el('footer', {}, el('p', {}, `${left} of ${NOTE_COUNT} notes. The society has you down as: ${rankOf(left)}. Every new one pays ${money(PHOTO_PAYS)}.`)))
    const selected = nav.querySelector<HTMLElement>('[aria-current]')
    if (selected) {
      nav.scrollTop = selected.offsetTop - nav.clientHeight / 2
      nav.scrollLeft = selected.offsetLeft - (nav.clientWidth - selected.offsetWidth) / 2
    }
  }

  // Post

  post(open?: Letter) {
    const { game } = this
    const { letters } = game.s
    const l = open ?? letters.find((x) => !x.read) ?? letters[0]
    if (l) l.read = true
    const nav = el('nav', 'index', ...letters.map((x) => button(x.title, () => this.post(x), { 'aria-current': x === l ? 'page' : undefined, class: x.read ? '' : 'unread' }, el('span', {}, x.done === 'sent' ? 'Sent' : x.done === 'expired' ? 'Too late' : x.order ? money(x.order.pays) : ''))))
    const page = el('section', 'page letter')
    if (game.showDay) page.append(el('div', 'show-today', el('p', {}, el('b', {}, 'It’s show day. '), 'One animal, judged in the scout hut, open until eight.'), button('Choose who’s going', () => this.show(), { class: 'main' })))
    if (l) {
      page.append(el('h2', {}, l.title), el('p', 'latin', `${l.from}, day ${l.day}`), ...l.body.map((p) => el('p', {}, p)))
      if (l.order) page.append(this.order(l))
    }
    this.open('post', 'Post', nav, page)
  }

  private order(l: Letter): Node {
    const { game } = this
    const o = l.order!
    if (l.done) return el('p', 'lock', l.done === 'sent' ? `Sent. They paid ${money(o.pays)}.` : 'They found one somewhere else.')
    const have = game.matching(o)
    const days = Math.max(0, Math.ceil((o.until - game.s.clock) / 24))
    const named = groupOf(o.species) !== 'isopod' && have.length >= o.n
    return el('div', 'order', el('p', {}, `They’ll pay `, el('b', {}, money(o.pays)), ` for ${describe(o)}, within ${days} ${days === 1 ? 'day' : 'days'}.`),
      have.length >= o.n
        ? button(named ? `Send ${have.slice(0, o.n).map((a) => a.name).join(' and ')}` : `Send ${o.n}`, () => { const no = game.fulfil(l.id); if (no) this.say(no); this.post(l) }, { class: 'main' })
        : el('p', 'lock', have.length ? `You have ${have.length} that would do. They need ${o.n}.` : 'You haven’t got one that would do.'))
  }

  // The show

  show() {
    const { game } = this
    const entries = game.s.tanks.flatMap((t) => t.animals.filter(canShow).map((a) => ({ a, t, total: judge(a, t).reduce((n, m) => n + m.got, 0) }))).sort((x, y) => y.total - x.total)
    // One woodlouse is much like another, so only the finest of each colour is offered
    const seen = new Set<string>()
    const best = entries.filter(({ a }) => { const k = groupOf(a.species) === 'isopod' ? `${a.species}-${morphOf(a.genes)}` : String(a.id); if (seen.has(k)) return false; seen.add(k); return true })
    this.open('where', 'Who’s going to the show?', el('p', 'needs', 'Marks are for condition, size, colour and the look of its home.'),
      el('ul', 'places', ...best.map(({ a, t }) => el('li', {}, button(el('b', {}, groupOf(a.species) === 'isopod' ? `Your best ${SPECIES[a.species].name.toLowerCase()}` : a.name), () => this.verdict(a, enterShow(game, a, t)), {}, el('span', {}, `${morphName(a)}, ${stageName(a).toLowerCase()}`))))))
  }

  private verdict(a: Animal, v: Verdict) {
    const place = ['', 'First', 'Second', 'Third', 'Fourth'][v.place]!
    this.open('where', `${place} place`,
      el('p', {}, `${v.remark} ${groupOf(a.species) === 'isopod' ? 'It' : a.name} came home with ${money(v.prize)}${v.place < 4 ? ' and a rosette for the wall' : ' towards the bus'}.`),
      el('table', {}, el('tbody', {}, ...v.marks.map((m) => el('tr', {}, el('th', { scope: 'row' }, m.what), el('td', {}, `${m.got} of ${m.of}`))))),
      el('ol', 'ranking', ...v.rivals.map((r) => el('li', {}, el('span', {}, r.name), el('b', {}, String(r.total))))),
      button('Back to the shelf', () => this.close(), { class: 'main' }))
  }

  // Everything else

  menu(muted: boolean, mute: (on: boolean) => void, again: () => void) {
    const { game } = this
    const quiet = button(muted ? 'Turn the sound on' : 'Turn the sound off', () => { mute(!muted); this.menu(!muted, mute, again) })
    const sure = el('div', 'row')
    sure.append(button('Start again from day one', () => sure.replaceChildren(el('p', {}, 'Everything goes, Gerald included.'), button('Yes, start again', again, { class: 'warn' }), button('No, keep them', () => this.menu(muted, mute, again)))))
    this.open('where', 'Spineless',
      el('p', {}, `Day ${game.day}. ${game.noteCount} of ${NOTE_COUNT} notes, ${game.s.rosettes.length} ${game.s.rosettes.length === 1 ? 'rosette' : 'rosettes'}. It saves by itself, in this browser, and nothing happens while it’s closed.`),
      el('p', {}, 'Swipe along the shelf and tap a tank. In Watch, drag to turn, pinch to zoom or tap an animal to follow it. Hold Mist over the soil to spray. In Arrange, drag a piece or tap it to turn or remove it.'),
      el('dl', 'keys', ...([['1 to 8', 'Tools, when you’re looking into a tank'], ['Left, Right', 'Next tank along'], ['Esc', 'Back to the shelf'], ['Space', 'Pause, or take the photo'], ['N, L, C', 'Notebook, letters, catalogue'], ['R', 'Turn what you’re arranging']] as const).flatMap(([k, what]) => [el('dt', {}, k), el('dd', {}, what)])),
      el('div', 'row', quiet), sure)
  }

  decorShop(pick: (id: keyof typeof DECOR) => void): Node[] {
    return (Object.keys(DECOR) as (keyof typeof DECOR)[]).map((id) => button(el('img', { 'data-piece': id, alt: '', width: '80', height: '60' }), () => pick(id), { class: 'bit', 'data-decor': id, title: DECOR[id].about }, el('span', {}, DECOR[id].name), el('b', {}, money(DECOR[id].price))))
  }
}
