import { groupOf } from '../../game/species.ts'
import type { Animal } from '../../game/types.ts'
import type { Creature } from './creature.ts'
import { Isopod } from './isopod.ts'
import { Mantis } from './mantis.ts'
import { Millipede } from './millipede.ts'
import { Scorpion } from './scorpion.ts'
import { Snail } from './snail.ts'
import { Spider } from './spider.ts'
import { Stick } from './stick.ts'

export function makeCreature(a: Animal): Creature {
  switch (groupOf(a.species)) {
    case 'isopod': return new Isopod(a)
    case 'stick': return new Stick(a)
    case 'snail': return new Snail(a)
    case 'millipede': return new Millipede(a)
    case 'mantis': return new Mantis(a)
    case 'scorpion': return new Scorpion(a)
    default: return new Spider(a)
  }
}
export { Spider }
