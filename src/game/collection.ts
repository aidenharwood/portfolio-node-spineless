import type { Species } from './species.ts'
import type { GroupId } from './types.ts'

type Addition = Pick<Species, 'name' | 'many' | 'latin' | 'about' | 'price' | 'unlock' | 'size' | 'speed' | 'humidity' | 'temp'> & {
  group: GroupId
  colour: string
  feature: string
}

// The numbers balance the simulation. Each species shares a body plan and
// life cycle with its group, but has its own catalogue, breeding and photo ID.
export const additions = {
  zebraPod: {
    group: 'isopod', name: 'Zebra isopod', many: 'zebra isopods', latin: 'Armadillidium maculatum',
    about: 'Little striped helmets. Count the stripes if you like, but don’t try counting the occupants twice.',
    colour: 'Piano keys', feature: 'A striped gathering', price: 16, unlock: 1, size: 0.26, speed: 0.18, humidity: [52, 78], temp: [18, 27],
  },
  pillbug: {
    group: 'isopod', name: 'Common pill bug', many: 'common pill bugs', latin: 'Armadillidium vulgare',
    about: 'Slate armour, tiny gold flecks and a strong preference for the underside of things.',
    colour: 'Slate', feature: 'The slate club', price: 9, unlock: 0, size: 0.29, speed: 0.16, humidity: [50, 80], temp: [17, 26],
  },
  annam: {
    group: 'stick', name: 'Annam stick insect', many: 'Annam stick insects', latin: 'Medauroidea extradentata',
    about: 'A twig with two little horns. An excellent choice if you enjoy looking for your pets.',
    colour: 'Willow bark', feature: 'A twig with horns', price: 11, unlock: 2, size: 1.18, speed: 0.17, humidity: [52, 78], temp: [19, 28],
  },
  spinyLeaf: {
    group: 'stick', name: 'Spiny leaf insect', many: 'spiny leaf insects', latin: 'Extatosoma tiaratum',
    about: 'Wears the autumn leaves and carries its tail like a question mark.',
    colour: 'Dry oak', feature: 'A question mark', price: 23, unlock: 9, size: 1.28, speed: 0.14, humidity: [55, 80], temp: [21, 29],
  },
  garden: {
    group: 'snail', name: 'Garden snail', many: 'garden snails', latin: 'Cornu aspersum',
    about: 'A little mottled globe that would like a word about your cucumber.',
    colour: 'Chestnut', feature: 'The garden lookout', price: 6, unlock: 1, size: 0.7, speed: 0.085, humidity: [62, 90], temp: [16, 25],
  },
  grove: {
    group: 'snail', name: 'Grove snail', many: 'grove snails', latin: 'Cepaea nemoralis',
    about: 'Chocolate lines round a lemon shell. Turns the front glass into a scenic route.',
    colour: 'Lemon bands', feature: 'Lemon on the lookout', price: 12, unlock: 5, size: 0.56, speed: 0.065, humidity: [64, 86], temp: [17, 25],
  },
  bold: {
    group: 'jumper', name: 'Bold jumping spider', many: 'bold jumping spiders', latin: 'Phidippus audax',
    about: 'A white punctuation mark on a black velvet back. The green jaws are worth a close look.',
    colour: 'Emerald', feature: 'Green moustache', price: 20, unlock: 7, size: 0.39, speed: 0.54, humidity: [40, 70], temp: [19, 28],
  },
  zebraSpider: {
    group: 'jumper', name: 'Zebra jumping spider', many: 'zebra jumping spiders', latin: 'Salticus scenicus',
    about: 'A pocket-sized striped acrobat. The smallest gap in the branches is a runway.',
    colour: 'Black tie', feature: 'Stripes at attention', price: 15, unlock: 4, size: 0.31, speed: 0.58, humidity: [40, 68], temp: [18, 27],
  },
  chaco: {
    group: 'tarantula', name: 'Chaco golden knee', many: 'Chaco golden knees', latin: 'Grammostola pulchripes',
    about: 'Long golden knee stripes and a broad, dark coat. Frequently mistaken for a permanent fixture.',
    colour: 'Gold braid', feature: 'Eight gold epaulettes', price: 34, unlock: 8, size: 1.09, speed: 0.28, humidity: [52, 76], temp: [20, 28],
  },
  curly: {
    group: 'tarantula', name: 'Curly hair tarantula', many: 'curly hair tarantulas', latin: 'Tliltocatl albopilosus',
    about: 'A very round spider in a splendid copper overcoat. Looks especially fluffy in side light.',
    colour: 'Copper curls', feature: 'The shag pile', price: 25, unlock: 5, size: 0.91, speed: 0.26, humidity: [60, 82], temp: [21, 29],
  },
  ivory: {
    group: 'millipede', name: 'Florida ivory millipede', many: 'Florida ivory millipedes', latin: 'Chicobolus spinigerus',
    about: 'Pale rings with dark seams. Watch how the feet keep time round a bend.',
    colour: 'Ivory', feature: 'Ivory in motion', price: 19, unlock: 6, size: 1.32, speed: 0.26, humidity: [65, 87], temp: [20, 28],
  },
  bumblebee: {
    group: 'millipede', name: 'Bumblebee millipede', many: 'bumblebee millipedes', latin: 'Anadenobolus monilicornis',
    about: 'Yellow hoops and red feet. All the colours of a warning sign, in miniature.',
    colour: 'Bumblebee', feature: 'A hundred red shoes', price: 17, unlock: 11, size: 1.05, speed: 0.29, humidity: [68, 90], temp: [22, 29],
  },
  ghost: {
    group: 'mantis', name: 'Ghost mantis', many: 'ghost mantises', latin: 'Phyllocrania paradoxa',
    about: 'A dead leaf with a crooked crown. The leaf has just turned round to look at you.',
    colour: 'Fallen leaf', feature: 'A leaf in a draught', price: 27, unlock: 12, size: 0.64, speed: 0.17, humidity: [54, 80], temp: [22, 30],
  },
  asian: {
    group: 'mantis', name: 'Giant Asian mantis', many: 'giant Asian mantises', latin: 'Hierodula membranacea',
    about: 'A bright green ambush hunter. Give those long arms a good view from a branch.',
    colour: 'Fresh pea', feature: 'Green pendulum', price: 20, unlock: 8, size: 0.99, speed: 0.24, humidity: [58, 83], temp: [22, 30],
  },
  gold: {
    group: 'scorpion', name: 'Israeli gold scorpion', many: 'Israeli gold scorpions', latin: 'Scorpio maurus',
    about: 'Broad honey-coloured pincers and strong opinions about the layout of the soil.',
    colour: 'Honey', feature: 'Gold under violet', price: 32, unlock: 14, size: 0.91, speed: 0.27, humidity: [45, 68], temp: [22, 31],
  },
  desert: {
    group: 'scorpion', name: 'Desert hairy scorpion', many: 'desert hairy scorpions', latin: 'Hadrurus arizonensis',
    about: 'A charcoal saddle, pale limbs and a long tail. Give this excavator a deep bed.',
    colour: 'Sandstone', feature: 'Desert lantern', price: 40, unlock: 18, size: 1.24, speed: 0.36, humidity: [30, 55], temp: [22, 32],
  },
} satisfies Record<string, Addition>
