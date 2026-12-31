import { additions } from './collection.ts'
import type { Act, Animal, DecorId, FoodId, Genes, GroupId, HomeId, SpeciesId } from './types.ts'

export interface Note { act: Act; title: string; hint: string; text: string }

export interface Species {
  id: SpeciesId
  name: string
  many: string
  latin: string
  about: string
  price: number
  /** How many come in a tub from the shop */
  lot: number
  /** Notes needed before the society will sell you one */
  unlock: number
  humidity: [number, number]
  temp: [number, number]
  eats: FoodId[]
  /** Days from full to starving */
  appetite: number
  homes: HomeId[]
  /** How many adults share a tank happily */
  room: number
  loner: boolean
  nocturnal: boolean
  wants: DecorId[]
  digs: boolean
  climbs: boolean
  stages: string[]
  /** Days between moults while growing, and once grown (0 for never again) */
  moultDays: number
  adultMoultDays: number
  /** Days lived, give or take a fifth */
  lives: number
  /** Body length of an adult, in tank units of about 10 cm, drawn larger than life for the tiny ones */
  size: number
  speed: number
  litter: number
  /** Every one is female and needs no help */
  clones: boolean
  morphs: [string, string, string, string]
  names: string[]
  notes: Note[]
}

const spiders = ['Gladys', 'Beryl', 'Colin', 'Maud', 'Norman', 'Doris', 'Clive', 'Enid']

const originals: Record<GroupId, Species> = {
  isopod: {
    id: 'isopod', name: 'Smooth isopod', many: 'smooth isopods', latin: 'Porcellio laevis',
    about: 'Woodlice with a better agent. They eat leaves, mould and everyone else’s mess, and there will soon be more of them.',
    price: 12, lot: 8, unlock: 0, humidity: [55, 82], temp: [18, 28], eats: ['leaves', 'veg'], appetite: 4,
    homes: ['tub', 'tank'], room: 36, loner: false, nocturnal: true, wants: ['cork'], digs: false, climbs: false,
    stages: ['Manca', 'Juvenile', 'Adult'], moultDays: 1.6, adultMoultDays: 4, lives: 34, size: 0.27, speed: 0.22, litter: 6, clones: false,
    morphs: ['Wild grey', 'Orange', 'Dairy cow', 'Orange creamsicle'], names: ['Woodlouse'],
    notes: [
      { act: 'huddle', title: 'Under the bark', hint: 'They spend the day in a heap. Choose Watch, then Lift cork to see them.', text: 'They breathe through gills, so they pile up together to stop drying out. It isn’t affection, but it looks like it.' },
      { act: 'eat', title: 'Dinner party', hint: 'Give them a slice of cucumber.', text: 'One finds it, and within the hour everyone has. They’ll eat the leaves they live on, too.' },
      { act: 'climb', title: 'Mountaineering', hint: 'A bold one goes over the cork instead of under it.', text: 'No reason for it that I can see. Up one side, a look about, down the other.' },
      { act: 'moult', title: 'Half and half', hint: 'Look for one that’s pale at one end.', text: 'They moult in two halves, back end first, front a day later. In between they look like they’ve borrowed someone’s trousers.' },
      { act: 'court', title: 'Small change', hint: 'Wait for a female to let her young out.', text: 'She carries them in a pouch of water under her belly, like a very small kangaroo. Newborns have twelve legs. The last two come later.' },
    ],
  },
  stick: {
    id: 'stick', name: 'Indian stick insect', many: 'Indian stick insects', latin: 'Carausius morosus',
    about: 'Every one is female, and every one lays eggs without ever meeting a male. Feed them bramble from the lane.',
    price: 7, lot: 3, unlock: 0, humidity: [48, 76], temp: [18, 27], eats: ['bramble'], appetite: 3,
    homes: ['tower', 'tank'], room: 8, loner: false, nocturnal: true, wants: ['branch'], digs: false, climbs: true,
    stages: ['Hatchling', 'Nymph', 'Big nymph', 'Adult'], moultDays: 1.7, adultMoultDays: 0, lives: 26, size: 1.05, speed: 0.2, litter: 1, clones: true,
    morphs: ['Green', 'Toast', 'Banded', 'Burnt toast'], names: ['Twiglet', 'Olive', 'Hazel', 'Willow', 'Ash', 'Rowan', 'Myrtle', 'Bev'],
    notes: [
      { act: 'still', title: 'Being a stick', hint: 'Daytime. It’s doing it now, if you can find it.', text: 'Front legs straight out ahead, head tucked in the notch between them. Committed. I put the bramble in on top of one yesterday.' },
      { act: 'sway', title: 'In a breeze', hint: 'Watch one on a branch for a while.', text: 'It rocks as though there’s a wind, because a stick that doesn’t move when the others do is suspicious.' },
      { act: 'eat', title: 'Round the edges', hint: 'They eat bramble, mostly at night.', text: 'Starts at the edge of a leaf and works in neat scoops, head going like a typewriter.' },
      { act: 'lay', title: 'Dropping one', hint: 'An adult lays without any warning at all.', text: 'She doesn’t stop what she’s doing. It just falls out of her and rattles on the floor. Each one is a copy of her, near enough.' },
      { act: 'moult', title: 'Taking herself off', hint: 'They hang upside down to moult, so they need something to hang from.', text: 'Hangs by the back feet and slides out of her own skin, longer than she went in. Then she eats it.' },
    ],
  },
  snail: {
    id: 'snail', name: 'Giant land snail', many: 'giant land snails', latin: 'Lissachatina fulica',
    about: 'The size of a fist, with the manners of a cat. Likes it damp. Both of any two can lay, so think before getting two.',
    price: 9, lot: 1, unlock: 3, humidity: [66, 92], temp: [20, 28], eats: ['veg', 'leaves'], appetite: 3,
    homes: ['tank', 'tower'], room: 4, loner: false, nocturnal: true, wants: ['moss'], digs: false, climbs: true,
    stages: ['Hatchling', 'Juvenile', 'Half-grown', 'Adult'], moultDays: 2.2, adultMoultDays: 0, lives: 60, size: 1.15, speed: 0.075, litter: 5, clones: false,
    morphs: ['Wild', 'Rodatzi', 'White jade', 'Jadatzi'], names: ['Turbo', 'Brian', 'Sheila', 'Gravy', 'Margo', 'Dennis', 'Pudding', 'Lorraine'],
    notes: [
      { act: 'stare', title: 'Periscopes', hint: 'Out and about, with its eyes up.', text: 'The eyes are at the ends of the long tentacles. The short pair is for smelling. Touch one and it rolls in like a sleeve.' },
      { act: 'climb', title: 'On the glass', hint: 'They climb the walls when it’s nice and damp.', text: 'From underneath you can see the muscle move in bands, tail to head. That’s all the walking there is.' },
      { act: 'eat', title: 'Cucumber', hint: 'Offer a slice.', text: 'If the room is quiet you can hear it. It has thousands of teeth, all on its tongue.' },
      { act: 'sealed', title: 'Shut until further notice', hint: 'If its tank dries out, a snail will do this. Don’t leave it that way.', text: 'It pulled in and sealed the door with dried slime. They can wait months like that. A good misting and it was out in a minute.' },
      { act: 'lay', title: 'A pile of pearls', hint: 'Two adults, a few days, no supervision.', text: 'Eggs like tic tacs, in the soil. In life there’d be two hundred. The society asks you to freeze what you can’t home, so these are all you’ll see here.' },
    ],
  },
  jumper: {
    id: 'jumper', name: 'Regal jumping spider', many: 'regal jumping spiders', latin: 'Phidippus regius',
    about: 'A spider that looks back. Follows your hand along the glass, and jumps on anything smaller than itself.',
    price: 22, lot: 1, unlock: 6, humidity: [42, 72], temp: [21, 29], eats: ['fly', 'cricket'], appetite: 2.6,
    homes: ['tower', 'tank', 'tub'], room: 1, loner: true, nocturnal: false, wants: ['branch'], digs: false, climbs: true,
    stages: ['Spiderling', 'Juvenile', 'Subadult', 'Adult'], moultDays: 2.1, adultMoultDays: 0, lives: 34, size: 0.42, speed: 0.5, litter: 5, clones: false,
    morphs: ['Black', 'Marmalade', 'Grey', 'Ghost'], names: ['Button', 'Disco', 'Pancake', 'Trevor', 'Bean', 'Moth', 'Biscuit', 'Olive'],
    notes: [
      { act: 'stare', title: 'Staring contest', hint: 'Move the pointer about near one and wait.', text: 'No other eyes that small see so much detail. It turned its whole head to follow my finger. I lost.' },
      { act: 'jump', title: 'Leap', hint: 'It would always rather jump than walk.', text: 'No jumping muscles. It pumps fluid into its back legs and they go off like party blowers. It fixes a line first, in case.' },
      { act: 'strike', title: 'Got it', hint: 'Let some fruit flies loose.', text: 'Stalked it like a cat, wiggle included.' },
      { act: 'hammock', title: 'Hammock', hint: 'After dark, in a top corner.', text: 'Spins a silk sleeping bag every night, high up, and gets in. Some twitch in their sleep in a way that looks a lot like dreaming.' },
      { act: 'court', title: 'The little wave', hint: 'An adult pair, both well fed. Take him out afterwards.', text: 'He holds up his front legs and shuffles sideways, waving. She’s either charmed or hungry, and he won’t know until the end.' },
    ],
  },
  tarantula: {
    id: 'tarantula', name: 'Red-knee tarantula', many: 'red-knee tarantulas', latin: 'Brachypelma hamorii',
    about: 'Sits. That’s most of it. A female can sit for twenty-five years, so this is a commitment.',
    price: 28, lot: 1, unlock: 10, humidity: [48, 72], temp: [20, 28], eats: ['cricket'], appetite: 7,
    homes: ['tank'], room: 1, loner: true, nocturnal: true, wants: ['cork', 'dish'], digs: false, climbs: false,
    stages: ['Spiderling', 'Juvenile', 'Subadult', 'Adult', 'Big adult'], moultDays: 4, adultMoultDays: 9, lives: 400, size: 0.95, speed: 0.34, litter: 5, clones: false,
    morphs: ['Red knee', 'Cinder', 'Honey', 'Moonlight'], names: spiders,
    notes: [
      { act: 'rest', title: 'Sitting there', hint: 'You can’t miss it.', text: 'Has not moved since I started writing this. Has not moved since breakfast.' },
      { act: 'strike', title: 'Moving after all', hint: 'Offer a hungry one a cricket.', text: 'Nothing for an hour, then faster than I could see. Hydraulic legs, half-inch fangs. Then nothing again.' },
      { act: 'threat', title: 'Go away', hint: 'Try the soft brush. Once.', text: 'Front legs up, fangs out. If that doesn’t work it brushes hairs off its bottom at you, and they itch for days.' },
      { act: 'moult', title: 'On its back', hint: 'It’ll go off its food first. Then leave it alone.', text: 'It looks dead. It isn’t dead. It’s pulling every leg out of its old self like someone getting out of wet jeans.' },
      { act: 'drink', title: 'Having a drink', hint: 'It needs a water dish.', text: 'Puts its whole face in and stays there.' },
    ],
  },
  millipede: {
    id: 'millipede', name: 'Giant African millipede', many: 'giant African millipedes', latin: 'Archispirostreptus gigas',
    about: 'A draught excluder that eats leaves. Gentle, slow, and needs deep soil to disappear into.',
    price: 26, lot: 1, unlock: 10, humidity: [64, 88], temp: [21, 29], eats: ['leaves', 'veg'], appetite: 4,
    homes: ['tank'], room: 4, loner: false, nocturnal: true, wants: ['cork'], digs: true, climbs: false,
    stages: ['Pedeling', 'Juvenile', 'Half-grown', 'Adult'], moultDays: 3, adultMoultDays: 0, lives: 110, size: 2.1, speed: 0.24, litter: 5, clones: false,
    morphs: ['Black', 'Chocolate', 'Red-legged', 'Allsort'], names: ['Shoelace', 'Conga', 'Victoria', 'Northern', 'Piccadilly', 'Jubilee', 'Hammersmith', 'Bakerloo'],
    notes: [
      { act: 'walk', title: 'Mexican wave', hint: 'Watch the legs as it walks.', text: 'About 250 legs, two pairs to nearly every ring, and they go in ripples. I tried to count and it left.' },
      { act: 'coil', title: 'Closed for lunch', hint: 'A nudge with the brush.', text: 'Rolls up like a liquorice wheel, head in the middle. Uncoils when it thinks you’ve gone, front end first.' },
      { act: 'dig', title: 'Going under', hint: 'Deep soil, and patience.', text: 'Pushes in head first and just keeps going. The back half takes a minute to hear the news.' },
      { act: 'eat', title: 'Leaf mould, medium rare', hint: 'Oak leaves from the lane, or something fresh.', text: 'Rotten leaves are the meal. Cucumber is pudding.' },
      { act: 'court', title: 'Hugging', hint: 'An adult pair.', text: 'They wind together from end to end. It can go on for hours, and nobody keeps track of whose legs are whose.' },
    ],
  },
  mantis: {
    id: 'mantis', name: 'Orchid mantis', many: 'orchid mantises', latin: 'Hymenopus coronatus',
    about: 'A flower with opinions. Beautiful, fussy about air, and not with us for long.',
    price: 24, lot: 1, unlock: 15, humidity: [55, 82], temp: [23, 31], eats: ['fly', 'cricket'], appetite: 2.2,
    homes: ['tower'], room: 1, loner: true, nocturnal: false, wants: ['branch'], digs: false, climbs: true,
    stages: ['Hatchling', 'Nymph', 'Big nymph', 'Adult'], moultDays: 1.8, adultMoultDays: 0, lives: 24, size: 0.72, speed: 0.2, litter: 5, clones: false,
    morphs: ['Pink', 'White', 'Peach', 'Sunset'], names: ['Blossom', 'Petal', 'Sharon', 'Duchess', 'Iris', 'Peony', 'Camellia', 'Fleur'],
    notes: [
      { act: 'sway', title: 'Pretending to be a flower', hint: 'Give it a branch and watch.', text: 'It doesn’t hide in the flowers. It is the flower, and things come to it.' },
      { act: 'strike', title: 'Too quick', hint: 'Fruit flies, or a cricket for a big one.', text: 'A twentieth of a second. I’ve watched it eleven times and only seen before and after.' },
      { act: 'groom', title: 'Washing up', hint: 'After a meal.', text: 'Cleans each front leg along its length, then wipes its face with it, like a cat that could hold a grudge.' },
      { act: 'moult', title: 'The long drop', hint: 'It must hang to moult. No branch, no good.', text: 'Hangs from its toes and lets gravity do the work. Anything in the way below and the legs set bent.' },
      { act: 'lay', title: 'Expanding foam', hint: 'A mated female, a day or two later.', text: 'She pipes out a foam case like someone icing a cake backwards. It sets hard, with the eggs in rows inside.' },
    ],
  },
  scorpion: {
    id: 'scorpion', name: 'Emperor scorpion', many: 'emperor scorpions', latin: 'Pandinus imperator',
    about: 'Big, glossy and mostly bluff. Stays in all day. Bring the UV torch.',
    price: 45, lot: 1, unlock: 20, humidity: [64, 88], temp: [22, 31], eats: ['cricket'], appetite: 6,
    homes: ['tank'], room: 3, loner: false, nocturnal: true, wants: ['cork', 'dish'], digs: true, climbs: false,
    stages: ['Scorpling', 'Juvenile', 'Subadult', 'Adult'], moultDays: 3.4, adultMoultDays: 0, lives: 140, size: 1.35, speed: 0.32, litter: 5, clones: false,
    morphs: ['Black', 'Olive', 'Russet', 'Midnight blue'], names: ['Boadicea', 'Pinchy', 'Reginald', 'Sting', 'Nippy', 'Augusta', 'Trajan', 'Livia'],
    notes: [
      { act: 'stare', title: 'It glows', hint: 'Lights off, UV torch on.', text: 'Bright blue-green, like a hotel sign. Nobody is sure what it’s for, and the scorpion isn’t saying.' },
      { act: 'threat', title: 'Come on, then', hint: 'The soft brush, from a sensible distance.', text: 'Claws open, tail up. The big ones pinch and hardly ever sting. It’s the thin-clawed ones you worry about.' },
      { act: 'dig', title: 'Improvements', hint: 'It needs deep soil.', text: 'Digs with its legs and kicks the spoil out behind. The burrow was fine yesterday. It’s being redone.' },
      { act: 'court', title: 'Promenade', hint: 'An adult pair at night.', text: 'He takes her by the claws and walks her up and down until he finds somewhere flat. There are worse evenings.' },
      { act: 'hide', title: 'Piggyback', hint: 'A mother carries her young. Be there in the first two days.', text: 'They’re born white and climb straight on. She walks about under the lot of them with her tail held up like a tour guide.' },
    ],
  },
}

export const GROUPS = Object.keys(originals) as GroupId[]
export function groupOf(id: SpeciesId): GroupId {
  return id in additions ? additions[id as keyof typeof additions].group : id as GroupId
}

function expand(): Record<SpeciesId, Species> {
  const all = { ...originals } as Record<SpeciesId, Species>
  for (const id of Object.keys(additions) as (keyof typeof additions)[]) {
    const { group, colour, feature, ...data } = additions[id]
    const base = originals[group]
    const notes = base.notes.map((n, i) => i === 0 ? { ...n, title: feature, text: data.about } : n)
    all[id] = { ...base, ...data, id, notes, morphs: [colour, 'Ember', 'Porcelain', 'Moonstone'] }
  }
  return all
}

export const SPECIES = expand()
export const SPECIES_ORDER = (Object.keys(SPECIES) as SpeciesId[]).sort((a, b) => SPECIES[a].unlock - SPECIES[b].unlock)
export const NOTE_COUNT = SPECIES_ORDER.reduce((n, id) => n + SPECIES[id].notes.length, 0)
export const noteKey = (species: SpeciesId, act: Act) => `${species}:${act}`

/** What each colour is worth against the plain one */
export const MORPH_WORTH = [1, 2.6, 2.6, 6]

/** Which of the four colours these genes show: a recessive needs two copies */
export const morphOf = (genes: Genes) => (genes[0][0] && genes[0][1] ? 1 : 0) + (genes[1][0] && genes[1][1] ? 2 : 0)
export const morphName = (a: Pick<Animal, 'species' | 'genes'>) => SPECIES[a.species].morphs[morphOf(a.genes)]!

export const isAdult = (a: Pick<Animal, 'species' | 'stage'>) => a.stage >= adultStage(a.species)
/** A tarantula has one more size to grow into after it's grown up */
export const adultStage = (id: SpeciesId) => SPECIES[id].stages.length - (groupOf(id) === 'tarantula' ? 2 : 1)
/** Size against an adult */
export function scaleOf(a: Pick<Animal, 'species' | 'stage' | 'growth' | 'sex'>): number {
  const last = SPECIES[a.species].stages.length - 1
  // Snails have no moult to wait for, so they grow a little all the time
  const stage = groupOf(a.species) === 'snail' ? Math.min(last, a.stage + a.growth) : a.stage
  const k = 0.34 + 0.66 * (stage / last)
  const small = a.sex === 'm' ? { mantis: 0.62, jumper: 0.86, tarantula: 0.92 }[groupOf(a.species) as string] ?? 1 : 1
  return k * (isAdult(a) ? small : 1)
}

export const FOODS: Record<FoodId, { name: string; one: string; lot: number; price: number; about: string }> = {
  cricket: { name: 'Crickets', one: 'cricket', lot: 8, price: 3, about: 'For hunters. Take out what isn’t eaten: a hungry cricket will chew on someone who’s moulting.' },
  fly: { name: 'Fruit flies', one: 'fruit fly', lot: 12, price: 2, about: 'The wingless sort, for small hunters. They get everywhere, but slowly.' },
  veg: { name: 'Cucumber', one: 'slice of cucumber', lot: 6, price: 1, about: 'Everyone who isn’t a hunter likes it. It goes mouldy in a couple of days.' },
  leaves: { name: 'Oak leaves', one: 'handful of oak leaves', lot: Infinity, price: 0, about: 'Free from the lane. The main meal for isopods and millipedes, and they keep.' },
  bramble: { name: 'Bramble', one: 'sprig of bramble', lot: Infinity, price: 0, about: 'Free from the lane. Stick insects eat it, and climb it.' },
}
