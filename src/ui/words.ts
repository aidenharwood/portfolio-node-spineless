import { groupOf, adultStage, isAdult, SPECIES } from '../game/species.ts'
import type { Animal } from '../game/types.ts'

const DOING: Record<Animal['act'], string> = {
  rest: 'Sitting', still: 'Being a stick', walk: 'Out for a walk', climb: 'Climbing', hide: 'Tucked away', huddle: 'In a heap', eat: 'Eating', drink: 'Having a drink',
  groom: 'Washing', hunt: 'Stalking something', strike: 'Pouncing', threat: 'Cross with you', kick: 'Kicking hairs at you', coil: 'Rolled up', shy: 'Gone indoors',
  moult: 'Moulting. Leave it be', dig: 'Digging', hammock: 'In its hammock', sway: 'Swaying', court: 'On a date', stare: 'Having a look round', jump: 'Mid-air', sealed: 'Sealed in. It’s too dry', lay: 'Laying',
}
export function doing(a: Animal): string {
  if (a.moult?.phase === 'pre') return 'Off its food. A moult’s coming'
  if (a.moult?.phase === 'soft' && a.act !== 'eat') return 'New skin, still soft'
  if (a.riders) return 'Carrying her young'
  return DOING[a.act]
}
export const stageName = (a: Animal) => SPECIES[a.species].stages[a.stage]!
export function sexName(a: Animal): string {
  if (groupOf(a.species) === 'snail' || SPECIES[a.species].clones) return ''
  // Males give themselves away once they're grown, tarantulas included
  return a.sexKnown || (isAdult(a) && groupOf(a.species) !== 'tarantula') || a.brood || a.riders ? { f: 'female', m: 'male' }[a.sex] : 'sex unknown'
}
export const range = ([lo, hi]: [number, number], unit: string) => `${lo} to ${hi}${unit}`
export const list = (words: string[]) => words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} or ${words.at(-1)}`
export const grownBy = (a: Animal) => a.stage / adultStage(a.species)
export const clockFace = (hour: number) => `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.floor((hour % 1) * 6) * 10).padStart(2, '0')}`
