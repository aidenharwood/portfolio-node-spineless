import '@fontsource-variable/shantell-sans/wght.css'
import '@fontsource/darumadrop-one/latin-400.css'
import '@fontsource/krona-one/latin-400.css'
import './style.css'
import { Sound } from './audio.ts'
import { DECOR, HOMES } from './game/decor.ts'
import { Game } from './game/game.ts'
import { temperament } from './game/individual.ts'
import { bodyLength } from './game/mind.ts'
import { FOODS, morphName, NOTE_COUNT, SPECIES } from './game/species.ts'
import { forget, load, save } from './game/save.ts'
import type { Animal, Decor, DecorId, FoodId, Tank } from './game/types.ts'
import { Card } from './ui/card.ts'
import { $, button, el, icon, money, type IconName } from './ui/dom.ts'
import { Panels } from './ui/panels.ts'
import { clockFace, doing, stageName } from './ui/words.ts'
import { Stage, tankName } from './view/stage.ts'

type Tool = 'watch' | 'feed' | 'mist' | 'scoop' | 'brush' | 'torch' | 'arrange' | 'camera'
const TOOLS: [Tool, string, string][] = [
  ['watch', 'Watch', 'Drag to look round and scroll to go closer. Click an animal to follow it.'],
  ['feed', 'Feed', 'Pick something, then click where it should go.'],
  ['mist', 'Mist', 'Hold to spray. The glass fogs when it’s had plenty.'],
  ['scoop', 'Tidy', 'Click on droppings, leftovers, old skins or stray crickets to take them out.'],
  ['brush', 'Brush', 'Nudge someone, gently. They’ll have a view on it.'],
  ['torch', 'UV', 'Point it about. It works best after dark, on the right animal.'],
  ['arrange', 'Arrange', 'Pick something to add, or drag what’s there.'],
  ['camera', 'Camera', 'Get close, wait for it to do something, and click.'],
]
const PACES = [0, 1, 4, 12] as const

const saved = load()
const game = new Game(saved ?? undefined)
const canvas = $<HTMLCanvasElement>('view')
await document.fonts.load('32px "Krona One"').catch(() => null)
const stage = openStage()
const sound = new Sound()

let pace: number = 1
let before = 1
let asleep = false
let started = false
let tool: Tool = 'watch'
let food: FoodId = 'cricket'
let adding: DecorId | null = null
let held: Decor | null = null
let picked: Decor | null = null
let pressing = false
function openStage(): Stage {
  try { return new Stage(canvas, game) } catch (error) {
    $('begin').hidden = true
    document.querySelector('#title p')!.textContent = 'This browser can’t draw the shelf, because WebGL 2 is missing or turned off. Try another browser, or turn on hardware acceleration in its settings.'
    throw error
  }
}

const small = matchMedia('(max-width: 52rem), (max-height: 32rem)')
const handy = (text: string) => (matchMedia('(pointer: coarse)').matches ? text.replaceAll('Click', 'Tap').replaceAll('click', 'tap').replace('scroll', 'pinch') : text)

// Notices

const notices = $('notices')
function say(text: string, options: { good?: boolean; tank?: number; animal?: number; stay?: number } = {}) {
  if ([...notices.children].some((n) => n.firstElementChild?.textContent === text)) return
  const t = options.tank !== undefined ? game.tank(options.tank) : undefined
  const note = el('li', options.good ? 'good' : '', el('p', {}, text))
  if (t && (t !== stage.tank || options.animal !== undefined)) note.append(button('Have a look', () => { note.remove(); openTank(t); if (options.animal !== undefined) follow(t.animals.find((a) => a.id === options.animal) ?? null) }))
  notices.append(note)
  while (notices.children.length > 4) notices.firstElementChild!.remove()
  setTimeout(() => note.remove(), options.stay ?? 9000)
}
game.on((e) => {
  if (e.k === 'sound') { sound.play(e.name); return }
  if (e.k === 'say') { say(e.text, { good: e.good, tank: e.tank }); return }
  say(e.text, { tank: e.tank, animal: e.animal, stay: 20000 })
  // Something worth seeing, so time stops rushing past it
  if (pace > 1 && !asleep) setPace(1)
})

// Panels and the card

const panels = new Panels(game, stage, (text) => say(text), (t) => openTank(t))
panels.onopen = () => sound.play('open')
const card = new Card(game, {
  follow: (a) => { showCard(false); setTool('watch'); follow(stage.follow === a.id ? null : a) }, move: (a) => panels.move(a), following: () => stage.follow, say: (text) => say(text),
  care: (action) => { showCard(false); setTool(action) },
  shop: () => panels.catalogue('animals'), gone: () => openTank(null), click: () => sound.play('click'),
})
$('hud').append(card.node)
card.node.hidden = true

$('open-post').addEventListener('click', () => panels.post())
$('open-notes').addEventListener('click', () => panels.notebook(stage.tank?.animals[0]?.species))
$('open-shop').addEventListener('click', () => panels.catalogue(stage.tank && !stage.tank.animals.length ? 'animals' : undefined))
$('open-menu').append(icon('menu'))
$('open-menu').addEventListener('click', () => panels.menu(sound.muted, (on) => sound.mute(on), () => { restarting = true; forget(); location.reload() }))

// Time

const paces = $('paces')
const icons: IconName[] = ['pause', 'play', 'fast', 'faster']
PACES.forEach((p, i) => paces.append(button(icon(icons[i]!), () => setPace(p), { 'aria-label': ['Pause', 'Normal speed', 'Faster', 'Fastest'][i], 'data-pace': String(p) })))
const bed = button(icon('bed'), sleep, { id: 'bed', 'aria-label': 'Sleep till morning' }, el('span', {}, 'Sleep till morning'))
$('time').append(bed)
function setPace(p: number) {
  if (p) before = p
  pace = p
  asleep = false
  stage.darkness = 0
  for (const b of paces.children) b.setAttribute('aria-pressed', String(Number((b as HTMLElement).dataset.pace) === p))
}
function sleep() { asleep = true; pace = 45; stage.darkness = 0.45; sound.play('click') }
setPace(1)

// Tanks and tools

function openTank(t: Tank | null) {
  if (t !== stage.tank) sound.play('open')
  stage.look(t)
  document.body.classList.toggle('in-tank', !!t)
  showCard(false)
  card.show(t)
  refreshReadings()
  setTool('watch')
  if (t) game.raise(`seen-${t.id}`)
  insets()
  if (t) stage.reframe()
}
function step(by: number) {
  const slots = [...game.s.tanks].sort((a, b) => a.slot - b.slot)
  const i = stage.tank ? slots.indexOf(stage.tank) : by > 0 ? -1 : 0
  openTank(slots[(i + by + slots.length) % slots.length] ?? null)
}
function follow(a: Animal | null) {
  stage.chase(a)
  if (!a) stage.reframe()
  card.refresh()
  refreshWatch()
}

function liftCork(cork: Decor) {
  stage.lookUnder(cork)
  card.refresh()
  refreshWatch()
}

function cycleAnimal(by: number) {
  const animals = stage.tank?.animals
  if (!animals?.length) return
  const index = animals.findIndex(a => a.id === stage.follow)
  follow(animals[(index + by + animals.length) % animals.length]!)
}

const meet = button('Inspect', () => cycleAnimal(1))
const peek = button('Lift cork', () => {
  const cork = stage.tank?.decor.find(d => d.kind === 'cork')
  if (cork) liftCork(cork)
})
const back = button('‹', () => cycleAnimal(-1), { 'aria-label': 'Previous animal' })
const nextAnimal = button('›', () => cycleAnimal(1), { 'aria-label': 'Next animal' })
const done = button('Done', () => follow(null))
const headline = el('strong'), facts = el('span')
const label = el('div', 'identity', headline, facts)
const watch = el('div', { id: 'watch', hidden: true }, meet, peek, back, label, nextAnimal, done)
$('bench').prepend(watch)

function refreshWatch() {
  const tank = stage.tank, a = stage.subject
  const inspecting = !!a || stage.peek !== null
  watch.hidden = !tank || tool !== 'watch'
  $('advice').hidden = !watch.hidden && inspecting
  if (!tank || watch.hidden) return
  meet.hidden = inspecting || !tank.animals.length
  peek.hidden = inspecting || !tank.decor.some(d => d.kind === 'cork')
  watch.hidden = !inspecting && meet.hidden && peek.hidden
  back.hidden = nextAnimal.hidden = !a || tank.animals.length < 2
  done.hidden = label.hidden = !inspecting
  if (!inspecting) return
  const group = a ? [] : tank.animals.filter(x => x.site.on === 'under' && x.site.key === 'd' + stage.peek)
  const title = a ? [a.name, temperament(a).name, doing(a)].join(' · ') : 'Under the cork'
  const detail = a ? [stageName(a), morphName(a), Math.floor(a.age) + (Math.floor(a.age) === 1 ? ' day old' : ' days old')].join(' · ')
    : group.length ? group.slice(0, 3).map(x => x.name).join(', ') + (group.length > 3 ? ' + ' + (group.length - 3) : '') : 'Nobody tucked away here'
  if (headline.textContent !== title) headline.textContent = title
  if (facts.textContent !== detail) facts.textContent = detail
}

function insets() {
  const t = !!stage.tank
  stage.setInsets(small.matches ? innerHeight < 512 ? { top: t ? 55 : 0, bottom: t ? 100 : 60, right: 0 } : { top: t ? 100 : 110, bottom: t ? 205 : 90, right: 0 } : { top: t ? 40 : 30, bottom: t ? 90 : 20, right: t ? 350 : 0 })
}

$('leave').prepend(icon('shelf'))
$('leave').addEventListener('click', () => openTank(null))
$('previous').append(icon('left'))
$('previous').addEventListener('click', () => step(-1))
$('next').append(icon('right'))
$('next').addEventListener('click', () => step(1))
const tray = $('tools')
for (const [i, [id, name]] of TOOLS.entries()) tray.append(button(icon(id), () => setTool(id), { 'data-tool': id, title: `${name} (${i + 1})` }, el('span', {}, name)))
function showCard(open: boolean) {
  document.body.classList.toggle('card-open', open)
  $('card-button').setAttribute('aria-expanded', String(open))
}
const tankTitle = el('strong'), readings = el('span')
const cardButton = button(el('span', 'readings', tankTitle, readings), () => showCard(!document.body.classList.contains('card-open')),
  { id: 'card-button', 'aria-controls': 'card', 'aria-expanded': 'false' }, icon('card'))
$('where').insertBefore(cardButton, $('next'))
const homes = button(icon('shelf'), () => panels.homes(), { id: 'homes', 'aria-label': 'View all tanks' }, el('span', {}, 'Tanks'))
$('hud').append(homes)
function refreshReadings() {
  const tank = stage.tank
  if (!tank) return
  const issue = game.trouble(tank)
  tankTitle.textContent = tankName(tank)
  readings.textContent = Math.round(tank.temp) + '°C · ' + Math.round(tank.humidity) + '% RH'
  cardButton.classList.toggle('attention', !!issue)
  cardButton.setAttribute('aria-label', [tankTitle.textContent, readings.textContent, issue?.text, 'Record card'].filter(Boolean).join(', '))
}
const lens = el('div', { id: 'lens', role: 'group', 'aria-label': 'View controls' },
  button('−', () => stage.zoom(1.3), { 'aria-label': 'Zoom out' }),
  button(icon('turn'), () => follow(null), { 'aria-label': 'Reset view' }),
  button('+', () => stage.zoom(1 / 1.3), { 'aria-label': 'Zoom in' }),
  button(icon('camera'), shoot, { id: 'shutter' }, 'Take photo'))
$('advice').after(lens)

function setTool(next: Tool) {
  const passive = next === 'watch' || next === 'camera' || next === 'torch'
  if (!passive && (stage.peek !== null || stage.subject?.site.on === 'under' || stage.subject?.site.on === 'soil')) follow(null)
  tool = next
  refreshWatch()
  adding = null
  held = picked = null
  document.body.dataset.tool = next
  stage.uv = next === 'torch'
  sound.misting(false)
  for (const b of tray.querySelectorAll<HTMLElement>('[data-tool]')) b.setAttribute('aria-pressed', String(b.dataset.tool === next))
  $('advice').textContent = handy(TOOLS.find(([id]) => id === next)![2])
  if (small.matches) showCard(false)
  drawer()
}

/** What goes with the tool in hand: foods, or things to arrange */
function drawer() {
  const box = $('drawer')
  panels.decorPreviews.disconnect()
  box.hidden = tool !== 'feed' && tool !== 'arrange'
  if (tool === 'feed') {
    const eats = stage.tank?.animals[0] ? SPECIES[stage.tank.animals[0].species].eats : (Object.keys(FOODS) as FoodId[])
    if (!eats.includes(food)) food = eats[0]!
    box.replaceChildren(...eats.map((id) => button(el('span', {}, FOODS[id].name), () => { food = id; drawer() }, { 'aria-pressed': String(id === food), class: 'bit' }, el('b', {}, FOODS[id].price ? String(game.s.food[id]) : 'Free'))))
    const f = FOODS[food]
    if (f.price && game.s.food[food] < 3) box.append(button(`Get ${f.lot} more for ${money(f.price)}`, () => { const no = game.buyFood(food); if (no) say(no); drawer() }, { class: 'bit buy' }))
  } else if (tool === 'arrange') {
    $('advice').textContent = 'Pick something to add, or drag what’s there.'
    if (picked) box.replaceChildren(el('p', {}, DECOR[picked.kind].name),
      button(icon('turn'), () => turnPicked(), { class: 'bit' }, el('span', {}, 'Turn')),
      button(icon('bin'), () => { if (stage.tank && picked) game.removeDecor(stage.tank, picked); picked = null; sound.play('scoop'); drawer() }, { class: 'bit' }, el('span', {}, `Take out, ${money(Math.floor(DECOR[picked.kind].price / 2))} back`)),
      button('Done', () => { picked = null; drawer() }, { class: 'bit' }))
    else {
      box.replaceChildren(...panels.decorShop((id) => {
        adding = adding === id ? null : id
        $('advice').textContent = adding ? DECOR[adding].about + ' Tap to place.' : 'Pick something to add, or drag what’s there.'
        for (const b of box.querySelectorAll<HTMLElement>('[data-decor]')) b.setAttribute('aria-pressed', String(b.dataset.decor === adding))
      }))
      for (const img of box.querySelectorAll('img[data-piece]')) panels.decorPreviews.observe(img)
    }
  }
}
function turnPicked() { if (picked && stage.tank) { game.moveDecor(stage.tank, picked, picked.x, picked.z, picked.yaw + Math.PI / 6); sound.play('drop') } }

// Hands

const dragThreshold = 9
const touches = new Map<number, { x: number; y: number }>()
let from = { x: 0, y: 0, moved: 0, look: false }
let pinch = 0
function span() {
  const [a, b] = touches.values()
  return touches.size === 2 && a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
}

canvas.addEventListener('pointerdown', (e) => {
  if (!started) return
  if (small.matches && document.body.classList.contains('card-open')) {
    showCard(false)
    return
  }
  canvas.setPointerCapture(e.pointerId)
  point = { x: e.clientX, y: e.clientY }
  touches.set(e.pointerId, point)
  if (touches.size > 1) {
    pressing = false
    held = null
    sound.misting(false)
    pinch = span()
    return
  }
  from = { x: e.clientX, y: e.clientY, moved: 0, look: tool === 'watch' || tool === 'camera' || e.button !== 0 || !stage.tank }
  pressing = true
  if (!stage.tank || from.look) return
  stage.reach(e.clientX, e.clientY)
  if (tool === 'mist') sound.misting(true)
  if (tool === 'arrange' && !adding) { held = stage.decorUnder(e.clientX, e.clientY); if (held !== picked) { picked = held; drawer() } }
})
canvas.addEventListener('pointermove', (e) => {
  if (!started) return
  const last = touches.get(e.pointerId)
  if (touches.size > 1 && last) {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const now = span()
    if (pinch && now) stage.zoom(pinch / now)
    pinch = now
    return
  }
  if (last && !pressing) return
  if (last && pressing) {
    const dx = e.clientX - last.x, dy = e.clientY - last.y
    from.moved = Math.max(from.moved, Math.hypot(e.clientX - from.x, e.clientY - from.y))
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (from.look && from.moved >= dragThreshold) stage.orbit(dx, dy)
  }
  if (stage.tank) {
    const at = stage.reach(e.clientX, e.clientY)
    if (held && at && from.moved >= dragThreshold) game.moveDecor(stage.tank, held, at.x, at.z)
    canvas.style.cursor = tool === 'watch' ? (pressing ? 'grabbing' : stage.animalUnder(e.clientX, e.clientY) ? 'pointer' : 'grab') : tool === 'camera' ? 'none' : 'crosshair'
  } else canvas.style.cursor = stage.slotUnder(e.clientX, e.clientY) === null ? 'default' : 'pointer'
  point = { x: e.clientX, y: e.clientY }
})
let point = { x: innerWidth / 2, y: innerHeight / 2 }
const lift = (e: PointerEvent) => {
  if (!touches.has(e.pointerId)) return
  const was = pressing && touches.size === 1
  touches.delete(e.pointerId)
  pinch = span()
  sound.misting(false)
  pressing = false
  if (held) { sound.play('drop'); held = null; return }
  const travel = Math.max(from.moved, Math.hypot(e.clientX - from.x, e.clientY - from.y))
  if (was && travel < dragThreshold && e.type === 'pointerup' && e.button === 0) press(e.clientX, e.clientY)
}
canvas.addEventListener('pointerup', lift)
canvas.addEventListener('pointercancel', lift)
canvas.addEventListener('lostpointercapture', lift)
canvas.addEventListener('pointerleave', () => { stage.touching = false })
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
canvas.addEventListener('wheel', (e) => { e.preventDefault(); stage.zoom(Math.exp(e.deltaY * 0.0012)) }, { passive: false })

function press(x: number, y: number) {
  const t = stage.tank
  if (!t) {
    const slot = stage.slotUnder(x, y)
    if (slot === null) return
    const found = game.s.tanks.find((q) => q.slot === slot)
    if (found) openTank(found)
    else panels.catalogue('homes')
    return
  }
  const at = stage.reach(x, y)
  switch (tool) {
    case 'watch': {
      const a = stage.animalUnder(x, y, small.matches ? 28 : 16)
      const piece = stage.decorUnder(x, y)
      if (a) { follow(a); sound.play('click') }
      else if (piece?.kind === 'cork' && piece.id !== stage.peek && stage.subject?.site.key !== 'd' + piece.id) liftCork(piece)
      else if (stage.follow !== null || stage.peek !== null) follow(null)
      break
    }
    case 'camera': shoot(); break
    case 'feed': {
      if (!at) break
      const no = game.feed(t, food, at.x, at.z)
      if (no) say(no)
      else sound.play('drop')
      drawer()
      break
    }
    case 'scoop': {
      const it = stage.nearest([...t.mess, ...t.prey, ...t.food], x, y, 44)
      if (!it) { say(t.mess.length ? 'Nothing there. Click right on what you want out.' : 'Nothing there to tidy.', { stay: 3000 }); break }
      const found = game.scoop(t, it.id)
      sound.play('scoop')
      if (found) say(found, { good: true, stay: 14000 })
      break
    }
    case 'brush': {
      const a = stage.animalUnder(x, y, 26)
      if (!a) break
      sound.play('brush')
      if (a.moult?.phase === 'moulting') { a.health = Math.max(0.1, a.health - 0.08); a.stress = 1; say(`Not now. ${a.name} is halfway out of its skin.`) } else game.brush(a, t)
      break
    }
    case 'arrange': {
      if (!adding || !at) break
      const d = game.addDecor(t, adding, at.x, at.z)
      if (typeof d === 'string') { say(d); break }
      sound.play('drop')
      if (small.matches) { adding = null; drawer() }
      break
    }
  }
}

// The camera

const finder = $('finder')
function frame() { return finder.getBoundingClientRect() }
let shooting = false
function shoot() {
  const t = stage.tank
  if (!t || shooting) return
  shooting = true
  sound.play('shutter')
  finder.classList.remove('flash')
  void finder.offsetWidth
  finder.classList.add('flash')
}
/** Takes the picture straight after a frame is drawn, while it's still there to copy */
function develop() {
  shooting = false
  const t = stage.tank
  if (!t) return
  const r = frame()
  const seen: Animal[] = []
  let far = false
  for (const a of t.animals) {
    const p = stage.project([a.at[0], a.at[1] + bodyLength(a) * 0.08, a.at[2]])
    if (!stage.exposed(a)) continue
    if (p.x < r.left || p.x > r.right || p.y < r.top || p.y > r.bottom || a.site.on === 'soil') continue
    if (bodyLength(a) * p.scale < r.height * 0.045) { far = true; continue }
    seen.push(a)
  }
  let img = ''
  const found = game.photograph(seen, t, stage.uv || torchLeft > 0, () => (img ||= stage.snap(r.left, r.top, r.width, r.height)))
  if (!found.length) {
    const kind = seen[0]?.species
    say(!seen.length ? (far ? 'Too far away to make out. Get closer.' : 'There’s nobody in it.') : `A nice one, but you’ve written that up. ${game.notesFor(kind!) < 5 ? 'Wait for it to do something else.' : 'You have everything on this one.'}`, { stay: 4500 })
    return
  }
  sound.play('note')
  for (const f of found) {
    const n = SPECIES[f.species].notes.find((x) => x.act === f.act)!
    const print = el('li', 'print', el('img', { src: img, alt: '' }), el('div', {}, el('h3', {}, n.title), el('p', {}, n.text), el('p', 'latin', `In the notebook. The newsletter paid ${money(5)}. ${game.noteCount} of ${NOTE_COUNT}.`)))
    $('prints').append(print)
    setTimeout(() => print.remove(), 11000)
  }
  persist()
}
let torchLeft = 0

// Keys

addEventListener('keydown', (e) => {
  if (!started || panels.isOpen || e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return
  const n = Number(e.key)
  if (e.key === 'Escape') { if (document.body.classList.contains('card-open')) showCard(false); else if (stage.follow !== null || stage.peek !== null) follow(null); else openTank(null) }
  else if (e.key === 'ArrowRight') step(1)
  else if (e.key === 'ArrowLeft') step(-1)
  else if (e.key === ' ') { e.preventDefault(); if (e.repeat) return; if (stage.tank && tool === 'camera') shoot(); else setPace(pace ? 0 : before) }
  else if (stage.tank && n >= 1 && n <= TOOLS.length) setTool(TOOLS[n - 1]![0])
  else if (e.key === 'n') panels.notebook(stage.tank?.animals[0]?.species)
  else if (e.key === 'l') panels.post()
  else if (e.key === 'c') panels.catalogue()
  else if (e.key === 'r') turnPicked()
})
addEventListener('resize', () => {
  stage.resize()
  insets()
  const cork = stage.tank?.decor.find(d => d.id === stage.peek)
  if (cork) stage.lookUnder(cork)
  else if (stage.subject) stage.chase(stage.subject)
  else if (stage.tank) stage.reframe()
})

// What to do first

const gerald = game.s.tanks.find((t) => t.animals.some((a) => a.name === 'Gerald'))
const FIRST: [string, () => boolean][] = [
  ['Look in on Gerald. Click the tank with the label.', () => !!gerald && game.flag(`seen-${gerald.id}`)],
  ['Give Gerald a cricket. Pick Feed, then click in the tank.', () => game.flag('fed')],
  ['Get the camera out and take a picture. Anything will do.', () => game.flag('photo')],
  ['See how the woodlice are. Go back to the shelf, or press the arrow.', () => game.s.tanks.some((t) => t !== gerald && game.flag(`seen-${t.id}`))],
  ['Mist them if the needle’s low, and find them some cucumber.', () => game.flag('misted')],
  ['Send the society three notes, and they’ll let you buy something else.', () => game.noteCount >= 3],
  ['Get somebody new. They’ll need a home from the catalogue first.', () => game.s.tanks.length > 2],
]
function todo() {
  const now = FIRST.find(([, done]) => !done())
  const note = $('todo')
  note.hidden = !now || !started
  if (now && note.textContent !== handy(now[0])) note.textContent = handy(now[0])
}

// The loop

let restarting = false
const persist = () => { if (started && !restarting && !save(game.s)) say('This browser won’t keep a save, so your animals will be gone when you close the tab.') }
addEventListener('visibilitychange', () => { if (document.hidden) persist() })
addEventListener('pagehide', persist)

const clock = $('clock'), date = $('date'), purse = $('purse')
let last = performance.now(), sinceUi = 9, sinceSave = 0
function loop(now: number) {
  requestAnimationFrame(loop)
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  const running = started && !panels.isOpen ? pace : started ? 0 : 1
  if (running) game.step(dt * running)
  if (asleep && game.hour >= 7 && game.hour < 12) { setPace(1); persist() }
  if (pressing && tool === 'mist' && stage.tank && !from.look) { game.mist(stage.tank, dt); if (stage.reach(point.x, point.y) || stage.touching) stage.view(stage.tank)?.spray(stage.touch) }
  torchLeft = stage.uv ? 4 : Math.max(0, torchLeft - dt)
  panels.preview()
  stage.render(dt, running)
  if (shooting) develop()
  sound.tick(game.night, game.s.tanks.reduce((n, t) => n + t.prey.filter((p) => p.kind === 'cricket').length, 0))
  sinceUi += dt
  if (sinceUi > 0.2) {
    sinceUi = 0
    clock.textContent = clockFace(game.hour)
    date.textContent = `${game.weekday}, day ${game.day}`
    purse.textContent = money(game.s.money)
    const unread = game.s.letters.filter((l) => !l.read).length
    const badge = $('unread')
    badge.hidden = !unread && !game.showDay
    badge.textContent = game.showDay ? 'Show day' : String(unread)
    $('noted').textContent = `${game.noteCount}/${NOTE_COUNT}`
    bed.hidden = asleep || (game.hour > 6.5 && game.hour < 18)
    card.refresh()
    refreshReadings()
    refreshWatch()
    todo()
  }
  sinceSave += dt
  if (sinceSave > 12) { sinceSave = 0; persist() }
}

// The title walks, as a millipede would
;[...'Spineless'].forEach((letter, i, all) => {
  const span = el('span', { '--i': i }, letter)
  span.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 60 40"><path d="M22 2 14 34"/><path d="M40 2 46 34"/></svg>')
  if (i === all.length - 1) span.insertAdjacentHTML('beforeend', '<svg class="feelers" viewBox="0 0 60 40"><path d="M12 38Q18 10 40 8"/><path d="M26 40Q36 24 58 28"/></svg>')
  $('wordmark').append(span)
})

$('begin').textContent = saved ? 'Back to the shelf' : 'Open the letter'
$('begin').addEventListener('click', () => {
  started = true
  sound.start()
  document.body.classList.add('started')
  $('title').hidden = true
  $('hud').hidden = false
  if (!saved) panels.post()
})
addEventListener('pointerdown', () => { if (started) sound.start() })

insets()
if (import.meta.env.DEV) {
  // For trying things out from the console: `frames(60)` draws a second's worth at once
  const frames = (n: number, dt = 1 / 30, speed = pace) => { for (let i = 0; i < n; i++) { if (speed) game.step(dt * speed); stage.render(dt, speed) } }
  Object.assign(window, { game, stage, openTank, setTool, setPace, follow, develop, frames, HOMES })
}
requestAnimationFrame(loop)
