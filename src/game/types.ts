export type V3 = [number, number, number]

export type SpeciesId = GroupId | keyof typeof import('./collection.ts').additions
export type GroupId = 'isopod' | 'stick' | 'snail' | 'jumper' | 'tarantula' | 'millipede' | 'mantis' | 'scorpion'
export type FoodId = 'cricket' | 'fly' | 'veg' | 'leaves' | 'bramble'
export type DecorId = 'cork' | 'branch' | 'moss' | 'fern' | 'dish' | 'stones' | 'ivy' | 'mushroom' | 'skull' | 'castle' | 'deckchair' | 'gnome'
  | 'bromeliad' | 'rosette' | 'orchid' | 'sphagnum' | 'slate' | 'amethyst' | 'lantern' | 'cottage'
export type HomeId = 'tub' | 'tank' | 'tower'
export type GroundId = 'coir' | 'leafy' | 'sand'
export type Sex = 'f' | 'm'

export type Act =
  | 'rest' | 'still' | 'walk' | 'climb' | 'hide' | 'huddle' | 'eat' | 'drink' | 'groom' | 'hunt' | 'strike' | 'threat'
  | 'kick' | 'coil' | 'shy' | 'moult' | 'dig' | 'hammock' | 'sway' | 'court' | 'stare' | 'jump' | 'sealed' | 'lay'

/** What something is standing on. `key` names the perch or hide, `wall` counts back, right, front, left, lid */
export interface Site { on: 'ground' | 'under' | 'soil' | 'wall' | 'perch'; key?: string; i?: number; wall?: number }

export interface Step { p: V3; up: V3; site: Site; follow?: 'top' | 'soil'; jump?: boolean }

/** Anything that walks: animals, crickets and flies */
export interface Mover {
  at: V3
  up: V3
  dir: V3
  site: Site
  path: Step[]
  leap: { from: V3; t: number } | null
}

/** Two copies of each of two genes. 1 is the recessive copy, which only shows when both match. */
export type Genes = [[number, number], [number, number]]

export interface Animal extends Mover {
  id: number
  species: SpeciesId
  name: string
  sex: Sex
  sexKnown: boolean
  genes: Genes
  stage: number
  /** Towards the next moult, 0 to 1 */
  growth: number
  fed: number
  health: number
  stress: number
  /** Days */
  age: number
  span: number
  moult: { phase: 'pre' | 'moulting' | 'soft'; hours: number } | null
  /** Legs lost to a bad moult, by leg number. They grow back at the next good one. */
  lost: number[]
  brood: { hours: number; young: Genes[] } | null
  /** Young riding on her back, for scorpions */
  riders: { hours: number; young: Genes[] } | null
  act: Act
  /** Seconds spent on this act, and seconds until it ends */
  t: number
  left: number
  then: { act: Act; secs: number } | null
  target: number | null
  carry: FoodId | null
  /** The last short-lived thing it did and when, so a camera has a fair chance of catching it */
  did: { act: Act; at: number } | null
}

export interface Prey extends Mover { id: number; kind: 'cricket' | 'fly'; age: number; wait: number }
export interface FoodItem { id: number; kind: 'veg' | 'leaves' | 'bramble'; at: V3; yaw: number; left: number; age: number }
export interface Mess { id: number; kind: 'poo' | 'scraps' | 'mould' | 'skin'; at: V3; yaw: number; size: number; of?: { species: SpeciesId; animal: number; stage: number } }
export interface Clutch { id: number; species: SpeciesId; at: V3; up: V3; hours: number; young: Genes[] }
export interface Decor { id: number; kind: DecorId; x: number; z: number; yaw: number }

export interface Tank {
  id: number
  slot: number
  home: HomeId
  label: string
  ground: GroundId
  deep: boolean
  humidity: number
  temp: number
  heat: 0 | 1 | 2 | 3
  vent: 0 | 1 | 2
  mould: number
  springtails: boolean
  timer: boolean
  decor: Decor[]
  animals: Animal[]
  prey: Prey[]
  food: FoodItem[]
  mess: Mess[]
  clutches: Clutch[]
  /** Where the jumping spider has built its hammock */
  hammock: V3 | null
}

export interface Order { id: number; from: string; text: string; species: SpeciesId; morph: number | null; sex: Sex | null; adult: boolean; n: number; pays: number; until: number }
export interface Letter { id: number; from: string; day: number; title: string; body: string[]; read: boolean; order?: Order; done?: 'sent' | 'expired' }
export interface Photo { day: number; img: string; name: string }
export interface Rosette { day: number; place: 1 | 2 | 3; name: string; species: SpeciesId }

export interface State {
  version: number
  seed: number
  nextId: number
  /** Hours since midnight on day 0. The game starts on day 1. */
  clock: number
  money: number
  tanks: Tank[]
  pots: Animal[]
  food: Record<FoodId, number>
  notes: Record<string, Photo>
  /** Colours seen, as species:morph */
  morphs: string[]
  letters: Letter[]
  rosettes: Rosette[]
  /** The day of the last show entered, so there is one entry a week */
  shown: number
  flags: string[]
}

export type GameEvent =
  | { k: 'say'; text: string; tank?: number; good?: boolean }
  | { k: 'moment'; text: string; tank: number; animal: number }
  | { k: 'sound'; name: 'catch' | 'crunch' | 'post' | 'cash' | 'pop' | 'hatch' | 'moult' | 'hiss' }
