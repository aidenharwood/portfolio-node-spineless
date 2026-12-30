import { Color } from 'three'
import type { Animal } from '../../game/types.ts'
import { morphOf } from '../../game/species.ts'
import type { additions } from '../../game/collection.ts'

// Main pigment, marking and appendages. The same palette is used by the
// sculpt and its moving parts, including in the catalogue.
type Palette = [string, string, string]
const colours: Record<keyof typeof additions, Palette> = {
  zebraPod: ['#1c2026', '#fff6db', '#afa38a'],
  pillbug: ['#30394b', '#deb45c', '#868397'],
  annam: ['#83513c', '#ceb078', '#694136'],
  spinyLeaf: ['#a85b27', '#e7a659', '#74381e'],
  garden: ['#ba8744', '#492216', '#544637'],
  grove: ['#ffda50', '#3e1917', '#927049'],
  bold: ['#0d1320', '#fff1d3', '#13cd95'],
  zebraSpider: ['#302724', '#fff6dc', '#b38c65'],
  chaco: ['#2a211f', '#f1b542', '#b67b42'],
  curly: ['#271915', '#96542a', '#c18050'],
  ivory: ['#e6c898', '#35221c', '#965845'],
  bumblebee: ['#221c1b', '#ffbc19', '#de4228'],
  ghost: ['#653017', '#c28040', '#844c26'],
  asian: ['#7bbb35', '#327529', '#a0cf4c'],
  gold: ['#a06822', '#f2be68', '#e9ac4b'],
  desert: ['#40322c', '#ac7740', '#efc976'],
}

const variants = new Map<string, Palette>()
export function palette(a: Pick<Animal, 'species' | 'genes'>): Palette | undefined {
  const base = colours[a.species as keyof typeof additions]
  if (!base) return
  const morph = morphOf(a.genes)
  if (!morph) return base
  const key = a.species + morph
  let result = variants.get(key)
  if (!result) {
    const washes = [
      ['#ad3014', '#ffaf45', '#ce5120'],
      ['#fff4df', '#733740', '#f5bb9d'],
      ['#797fc3', '#ecfaff', '#bfc9ff'],
    ]
    result = base.map((hex, i) => '#' + new Color(hex).lerp(new Color(washes[morph - 1]![i]!), 0.82).getHexString()) as Palette
    variants.set(key, result)
  }
  return result
}
