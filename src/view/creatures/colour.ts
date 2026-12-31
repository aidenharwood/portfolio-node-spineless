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
  rough: ['#595659', '#bc7142', '#ae9881'],
  powder: ['#7e9cc2', '#dce9fa', '#a9becd'],
  blackBeauty: ['#211b29', '#e73427', '#968b68'],
  sunny: ['#69432c', '#d7b881', '#443025'],
  roman: ['#bd8954', '#77502f', '#93897b'],
  whiteLip: ['#f6e5a0', '#573021', '#a7977e'],
  redBack: ['#191925', '#e53920', '#3ea49d'],
  tan: ['#826550', '#f0d7a8', '#b29c86'],
  brazilBlack: ['#100e19', '#272436', '#443e50'],
  costaZebra: ['#292129', '#ffe8bb', '#856650'],
  olive: ['#686b2c', '#2d3114', '#e6c98f'],
  desertMill: ['#b36727', '#522311', '#d59149'],
  lined: ['#408635', '#d2e596', '#91b94b'],
  jewel: ['#f5e5bd', '#498527', '#cc9848'],
  forest: ['#122327', '#23494c', '#243037'],
  yellowTail: ['#302029', '#eec55e', '#d7a748'],
  clown: ['#282338', '#ffe19b', '#dc4830'],
  manga: ['#047aae', '#f9993a', '#173665'],
  dune: ['#fff3dd', '#835632', '#a3896f'],
  canopy: ['#d7c9af', '#241d29', '#8f45bc'],
  gbb: ['#173ead', '#12735c', '#eb6924'],
  rusty: ['#b42b16', '#681911', '#f68c59'],
  european: ['#92b932', '#557126', '#adc85b'],
  redClaw: ['#211c2b', '#a13523', '#493029'],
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
