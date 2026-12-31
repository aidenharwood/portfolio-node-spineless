import type { Game } from './game.ts'
import { between, pick } from './rng.ts'
import { groupOf, NOTE_COUNT, MORPH_WORTH, SPECIES, SPECIES_ORDER } from './species.ts'
import type { Letter, Order, SpeciesId } from './types.ts'

export const RANKS: [number, string][] = [
  [0, 'Visitor'], [3, 'Member'], [6, 'Regular'], [10, 'Tea rota'], [15, 'Committee'], [20, 'Treasurer, as nobody else would'], [30, 'Vice-president'], [40, 'President'], [80, 'Life member'], [120, 'Honorary curator'], [200, 'Keeper of the archive'], [NOTE_COUNT, 'Society fellow'],
]
export const rankOf = (notes: number) => RANKS.filter(([n]) => notes >= n).at(-1)![1]

type Story = { id: string; from: string; title: string; when: (g: Game) => boolean; body: string[] }

const has = (g: Game, id: SpeciesId) => g.all().some((a) => a.species === id)

export const STORIES: Story[] = [
  {
    id: 'hello', from: 'Great-aunt Maureen', title: 'About the shelf', when: () => true,
    body: [
      'Love,',
      'The new flat has a rule about pets. I said they aren’t pets, they’re colleagues, and the woman wrote that down. So they’re yours now. The shelf comes with them.',
      'Gerald is the tarantula. He’s been sitting in that spot since March and he’s fine. He likes his tank warm, not wet, and a cricket when he’ll take one. If he goes off his food, leave him be and take any crickets out.',
      'The tub is woodlice. Call them isopods if anyone asks, it puts the price up.',
      'I’ve told the society you’ll be sending photographs for the newsletter. They pay, and they won’t sell you anything interesting until they know you can look after it.',
      'Don’t name the woodlice.',
      'Maureen',
    ],
  },
  {
    id: 'girl', from: 'Great-aunt Maureen', title: 'Re: Gerald', when: (g) => g.flag('gerald-sexed'),
    body: ['A girl! Nineteen years.', 'Well, that explains why she’s still alive. The males only last a few. Keep the name. She’s used to it.', 'If you ever put a male in with her, feed her first. Then stand by with a piece of card.', 'Maureen'],
  },
  {
    id: 'keith', from: 'Keith', title: 'Something that stays in its tank', when: (g) => g.noteCount >= 4,
    body: ['Hello. Maureen gave me your address.', 'I keep snakes, or I did when I went to bed. I’m looking to move into something that doesn’t have the strength to push a lid off.', 'I’ll write again when I’ve measured the gap under the door.', 'Keith'],
  },
  {
    id: 'society', from: 'Lower Wick Invertebrate Society', title: 'Your membership', when: (g) => g.noteCount >= 3,
    body: ['Dear member,', 'Your photographs were passed round at the meeting and only one person had to leave the room.', 'You may now order giant land snails from the catalogue. Every few notes you send in opens up something else, ending with the scorpions, which we keep back for people who read the whole letter.', 'Our show is every Sunday in the scout hut. Bring one animal. Judging is firm but fair, and there’s a tea urn.', 'The committee'],
  },
  {
    id: 'loss', from: 'Great-aunt Maureen', title: 'It happens', when: (g) => g.flag('first-loss'),
    body: ['I heard. It happens to everyone who does this, and to anyone who says otherwise it’s happened twice.', 'Most of them only get a season. You gave it a good one, or you’ve learned something for the next. Have a look at the card on the tank, it usually says.', 'Put the kettle on.', 'Maureen'],
  },
  {
    id: 'school', from: 'Miss Okafor, Year 4', title: 'A question from the class', when: (g) => has(g, 'snail') || has(g, 'millipede'),
    body: ['Hello!', 'Year 4 have been learning about minibeasts and they’ve sent some questions. Do they know they’re small? Do they have a bedtime? Who is the strongest one? Would it win against Mr Pryce?', 'We’d love to have something for the classroom one day. I’ll be in touch with an order.', 'Miss Okafor', 'P.S. Mr Pryce teaches PE.'],
  },
  {
    id: 'landlord', from: 'Your landlord', title: 'Inspection', when: (g) => g.s.tanks.length >= 4,
    body: ['Hi, just to say I’ll be round on Tuesday to look at the boiler.', 'The agreement says no cats, no dogs, no birds and no reptiles, and I can’t see anything in it about whatever those are.', 'Nice shelf.'],
  },
  {
    id: 'colour', from: 'Dr Anneke Visser, City Museum', title: 'Your unusual one', when: (g) => g.s.morphs.some((m) => !m.endsWith(':0')),
    body: ['Good afternoon,', 'Maureen tells me you have bred an odd colour. It is a recessive: both parents have to carry it, and they won’t always show it. Put two of the odd ones together and every young one will match.', 'There are two such genes in each of your species, so four colours, and the rarest needs both at once. By my arithmetic that is one in sixteen from the right parents. I would pay properly for one.', 'A. Visser'],
  },
  {
    id: 'half', from: 'Great-aunt Maureen', title: 'Newsletter', when: (g) => g.noteCount >= 20,
    body: ['They read your piece out at my new place. In the lounge, with the big telly turned down.', 'The woman who wrote down “colleagues” asked whether stick insects count as pets. I said certainly not, they’re foliage. So that’s one on my windowsill, and nobody’s to know.', 'I’m proud of you, by the way. I should have put that at the top.', 'Maureen'],
  },
  {
    id: 'complete', from: 'Great-aunt Maureen', title: 'The last page', when: (g) => g.noteCount >= NOTE_COUNT,
    body: ['I turned the last page over twice to check. You’ve photographed the lot.', 'The society wants your notebook for the display cabinet. I said they could have a photocopy. You’ll want the original.', 'Love, Maureen'],
  },
  {
    id: 'done', from: 'Lower Wick Invertebrate Society', title: 'Madam President, Mr President, or as you prefer', when: (g) => g.noteCount >= 40,
    body: ['It was unanimous, once Derek had been woken.', 'Forty notes in the newsletter! Maureen got to thirty-eight, and has asked us to say that she would have managed it if the mantis had been more cooperative.', 'The duties are light. There’s a hat.', 'The committee', 'P.S. She’s asked if she can visit on Thursday, to see Gerald. She says to tell you she’s bringing the crickets.'],
  },
]

const SENDERS: Record<string, string[]> = {
  'Miss Okafor, Year 4': ['The class have voted, and it wasn’t close. Could we have {what}?', 'We had a small accident with a hoover. Could we have {what}, please?'],
  Keith: ['I’ve measured everything. I’d like {what}. Nothing that can work a latch.', 'It’s Keith. {What}, please. Not a snake.'],
  'Dr Anneke Visser, City Museum': ['We’re redoing the live gallery and need {what}. The last lot were very popular with the pigeons.', 'For a display on camouflage: {what}. Visitors keep telling us the case is empty.'],
  'Derek, from the society': ['Mine got out and my wife found it before I did. Quietly, {what}?', 'I judged yours on Sunday and haven’t stopped thinking about it. {What}, if you can spare it.'],
  'The wedding people': ['The bride is an entomologist. Table six needs {what}.'],
  'A film company': ['We need {what} for a scene where someone opens a cupboard. It will be credited.'],
  'Priya from number 12': ['My son wants a dog. I’ve talked him down to {what}.', 'Could I buy {what}? It’s for my sister. She’s had it coming.'],
}

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']

export function describe(o: Pick<Order, 'species' | 'morph' | 'sex' | 'adult' | 'n'>): string {
  const sp = SPECIES[o.species]
  const words = [o.adult ? 'adult' : '', o.sex ? { f: 'female', m: 'male' }[o.sex] : '', o.morph !== null ? sp.morphs[o.morph]!.toLowerCase() : ''].filter(Boolean).join(' ')
  const noun = `${words ? `${words} ` : ''}${o.n === 1 ? sp.name.toLowerCase() : sp.many}`
  return `${o.n === 1 ? (/^[aeiou]/.test(noun) ? 'an' : 'a') : (NUMBERS[o.n] ?? o.n)} ${noun}`
}

export const priceEach = (id: SpeciesId, morph: number) => (SPECIES[id].price / SPECIES[id].lot) * MORPH_WORTH[morph]!

function makeOrder(g: Game): Order | null {
  const { rng } = g
  const known = SPECIES_ORDER.filter((id) => g.noteCount >= SPECIES[id].unlock && (has(g, id) || g.notesFor(id) > 0) && !(groupOf(id) === 'tarantula' && !g.flag('bred-tarantula')))
  if (!known.length) return null
  const id = pick(rng, known)
  const sp = SPECIES[id]
  const seen = [0, 1, 2, 3].filter((m) => g.s.morphs.includes(`${id}:${m}`))
  const morph = rng() < 0.45 ? pick(rng, seen.length ? seen : [0]) : null
  const colony = groupOf(id) === 'isopod'
  const n = colony ? pick(rng, [4, 6, 8]) : groupOf(id) === 'stick' ? pick(rng, [1, 2, 3]) : 1
  const adult = !colony && rng() < 0.3
  const sex = !colony && !sp.clones && groupOf(id) !== 'snail' && rng() < 0.2 ? pick(rng, ['f', 'm'] as const) : null
  const from = pick(rng, Object.keys(SENDERS))
  const what = describe({ species: id, morph, sex, adult, n })
  const pays = Math.max(4, Math.round(priceEach(id, morph ?? 0) * n * between(rng, 1.25, 1.75) * (adult ? 1.3 : 1) * (sex ? 1.15 : 1)))
  const text = pick(rng, SENDERS[from]!).replace('{what}', what).replace('{What}', what[0]!.toUpperCase() + what.slice(1))
  return { id: g.id(), from, text, species: id, morph, sex, adult, n, pays, until: g.s.clock + 24 * 5 }
}

/** Runs every game hour */
export function sortPost(g: Game): void {
  const { s } = g
  for (const story of STORIES) {
    if (g.flag(`letter-${story.id}`) || !story.when(g)) continue
    g.raise(`letter-${story.id}`)
    deliver(g, { from: story.from, title: story.title, body: story.body })
    break
  }
  for (const l of s.letters) if (l.order && !l.done && s.clock > l.order.until) l.done = 'expired'
  const open = s.letters.filter((l) => l.order && !l.done).length
  if (g.noteCount >= 2 && g.day >= 2 && g.hour > 8 && g.hour < 18 && open < 4 && g.rng() < 0.05) {
    const order = makeOrder(g)
    if (order) deliver(g, { from: order.from, title: `Wants ${describe(order)}`, body: [order.text], order })
  }
}

function deliver(g: Game, l: Pick<Letter, 'from' | 'title' | 'body' | 'order'>): void {
  g.s.letters.unshift({ id: g.id(), day: g.day, read: false, ...l })
  // Old post goes out with the recycling
  const old = g.s.letters.filter((x) => x.read && (x.done || !x.order))
  for (const x of old.slice(24)) g.s.letters.splice(g.s.letters.indexOf(x), 1)
  g.emit({ k: 'sound', name: 'post' })
}
