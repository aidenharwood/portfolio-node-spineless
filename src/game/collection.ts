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
  rough: {
    group: 'isopod', name: 'Rough woodlouse', many: 'rough woodlice', latin: 'Porcellio scaber',
    about: 'Old brickwork in miniature. The rough grey plates are dusted with rusty spots.',
    colour: 'Granite', feature: 'Under the paving', price: 8, unlock: 0, size: 0.27, speed: 0.19, humidity: [50, 77], temp: [16, 26],
  },
  powder: {
    group: 'isopod', name: 'Powder blue isopod', many: 'powder blue isopods', latin: 'Porcellionides pruinosus',
    about: 'A blue bloom covers the back. Blink and the whole lot have made for cover.',
    colour: 'Powder blue', feature: 'Blue hour', price: 14, unlock: 3, size: 0.23, speed: 0.3, humidity: [49, 78], temp: [20, 29],
  },
  blackBeauty: {
    group: 'stick', name: 'Black beauty stick insect', many: 'black beauty stick insects', latin: 'Peruphasma schultei',
    about: 'A velvet black twig with a fine pair of red shoulder patches.',
    colour: 'Velvet', feature: 'A flash of red', price: 28, unlock: 26, size: 1.18, speed: 0.13, humidity: [60, 80], temp: [20, 26],
  },
  sunny: {
    group: 'stick', name: 'Sunny stick insect', many: 'Sunny stick insects', latin: 'Sungaya inexpectata',
    about: 'A walking scrap of bark with pale joints and a habit of freezing mid-stride.',
    colour: 'Bark', feature: 'Perfect stillness', price: 18, unlock: 9, size: 1.37, speed: 0.15, humidity: [63, 85], temp: [21, 28],
  },
  roman: {
    group: 'snail', name: 'Roman snail', many: 'Roman snails', latin: 'Helix pomatia',
    about: 'A heavy chestnut spiral rides on a broad grey foot. Takes the scenic route.',
    colour: 'Chestnut', feature: 'Slow ascent', price: 20, unlock: 11, size: 0.87, speed: 0.064, humidity: [68, 90], temp: [17, 25],
  },
  whiteLip: {
    group: 'snail', name: 'White-lipped snail', many: 'white-lipped snails', latin: 'Cepaea hortensis',
    about: 'A pale rim finishes a little lemon shell circled by dark ribbons.',
    colour: 'Lemon', feature: 'Fine china', price: 11, unlock: 4, size: 0.56, speed: 0.083, humidity: [65, 88], temp: [16, 25],
  },
  redBack: {
    group: 'jumper', name: 'Red-backed jumping spider', many: 'red-backed jumping spiders', latin: 'Phidippus johnsoni',
    about: 'A scarlet cape makes this tiny hunter surprisingly easy to track.',
    colour: 'Scarlet', feature: 'Little red coat', price: 29, unlock: 22, size: 0.43, speed: 0.59, humidity: [43, 70], temp: [20, 28],
  },
  tan: {
    group: 'jumper', name: 'Tan jumping spider', many: 'tan jumping spiders', latin: 'Platycryptus undatus',
    about: 'Look for a wavy line on the back and eight very attentive eyes.',
    colour: 'Driftwood', feature: 'Ripple effect', price: 18, unlock: 8, size: 0.38, speed: 0.55, humidity: [48, 76], temp: [19, 28],
  },
  brazilBlack: {
    group: 'tarantula', name: 'Brazilian black tarantula', many: 'Brazilian black tarantulas', latin: 'Grammostola pulchra',
    about: 'A plush coat with a midnight sheen. Even the knees are black.',
    colour: 'Midnight', feature: 'After lights out', price: 54, unlock: 35, size: 1.48, speed: 0.21, humidity: [51, 76], temp: [21, 28],
  },
  costaZebra: {
    group: 'tarantula', name: 'Costa Rican zebra tarantula', many: 'Costa Rican zebra tarantulas', latin: 'Aphonopelma seemanni',
    about: 'Cream bands break up eight dark legs. Count them as they emerge from the hide.',
    colour: 'Pinstripe', feature: 'Crossing stripes', price: 34, unlock: 16, size: 1.31, speed: 0.31, humidity: [61, 82], temp: [22, 29],
  },
  olive: {
    group: 'millipede', name: 'Giant olive millipede', many: 'giant olive millipedes', latin: 'Telodeinopus aoutii',
    about: 'Polished olive armour and pale feet that ripple along like a travelling wave.',
    colour: 'Olive', feature: 'The long way round', price: 26, unlock: 19, size: 2.04, speed: 0.28, humidity: [70, 88], temp: [22, 28],
  },
  desertMill: {
    group: 'millipede', name: 'Desert millipede', many: 'desert millipedes', latin: 'Orthoporus ornatus',
    about: 'A procession of warm copper rings. Likes a patch of damp soil beneath the dry crust.',
    colour: 'Copper', feature: 'Copper coil', price: 31, unlock: 31, size: 1.85, speed: 0.22, humidity: [40, 67], temp: [21, 30],
  },
  lined: {
    group: 'mantis', name: 'African lined mantis', many: 'African lined mantises', latin: 'Sphodromantis lineola',
    about: 'A long green ambush hunter with folded forelegs. The head turns first.',
    colour: 'Jade', feature: 'Green sentinel', price: 25, unlock: 17, size: 0.93, speed: 0.24, humidity: [51, 76], temp: [22, 30],
  },
  jewel: {
    group: 'mantis', name: 'Jewelled flower mantis', many: 'jewelled flower mantises', latin: 'Creobroter gemmatus',
    about: 'Ivory and green with bright markings. The perfect excuse for a close-up.',
    colour: 'Pistachio', feature: 'Living brooch', price: 39, unlock: 40, size: 0.58, speed: 0.29, humidity: [62, 85], temp: [23, 30],
  },
  forest: {
    group: 'scorpion', name: 'Asian forest scorpion', many: 'Asian forest scorpions', latin: 'Heterometrus spinifer',
    about: 'A green-black shine catches the light along a pair of hefty pincers.',
    colour: 'Obsidian', feature: 'Deep in the shade', price: 44, unlock: 28, size: 1.28, speed: 0.24, humidity: [73, 91], temp: [23, 30],
  },
  yellowTail: {
    group: 'scorpion', name: 'Yellow-tailed scorpion', many: 'yellow-tailed scorpions', latin: 'Euscorpius flavicaudis',
    about: 'A small dark scorpion with straw-coloured legs and a bright tail bulb.',
    colour: 'Straw', feature: 'A little beacon', price: 27, unlock: 12, size: 0.67, speed: 0.32, humidity: [50, 76], temp: [18, 27],
  },
  clown: {
    group: 'isopod', name: 'Clown isopod', many: 'clown isopods', latin: 'Armadillidium klugii',
    about: 'Rows of pale dots run down the back, framed by a bright red skirt.',
    colour: 'Confetti', feature: 'Spot the clown', price: 23, unlock: 7, size: 0.28, speed: 0.2, humidity: [50, 76], temp: [20, 28],
  },
  manga: {
    group: 'stick', name: 'Blue stick insect', many: 'blue stick insects', latin: 'Achrioptera manga',
    about: 'Our model wears the adult male’s electric blue and orange. Rather a giveaway for a twig.',
    colour: 'Electric blue', feature: 'Blue lightning', price: 38, unlock: 30, size: 1.77, speed: 0.14, humidity: [61, 84], temp: [21, 28],
  },
  dune: {
    group: 'snail', name: 'White garden snail', many: 'white garden snails', latin: 'Theba pisana',
    about: 'A little chalk-white shell scribbled with fine brown lines.',
    colour: 'Chalk', feature: 'Sand and ink', price: 10, unlock: 2, size: 0.47, speed: 0.094, humidity: [60, 78], temp: [18, 26],
  },
  canopy: {
    group: 'jumper', name: 'Canopy jumping spider', many: 'canopy jumping spiders', latin: 'Phidippus otiosus',
    about: 'A pale hood, dark dashes and a glint of violet when it turns towards you.',
    colour: 'Frost', feature: 'High lookout', price: 25, unlock: 13, size: 0.41, speed: 0.62, humidity: [55, 78], temp: [21, 28],
  },
  gbb: {
    group: 'tarantula', name: 'Greenbottle blue', many: 'greenbottle blues', latin: 'Chromatopelma cyaneopubescens',
    about: 'Cobalt legs, a green carapace and a bright copper abdomen. One for the front of the shelf.',
    colour: 'Peacock', feature: 'Three colours', price: 48, unlock: 32, size: 1.18, speed: 0.39, humidity: [43, 65], temp: [22, 29],
  },
  rusty: {
    group: 'millipede', name: 'Rusty millipede', many: 'rusty millipedes', latin: 'Trigoniulus corallinus',
    about: 'A thread of red enamel winding through the leaf litter.',
    colour: 'Vermilion', feature: 'Red ribbon', price: 15, unlock: 6, size: 1.24, speed: 0.31, humidity: [67, 87], temp: [21, 29],
  },
  european: {
    group: 'mantis', name: 'European mantis', many: 'European mantises', latin: 'Mantis religiosa',
    about: 'A grass-green silhouette with a pair of folded traps under the chin.',
    colour: 'Meadow', feature: 'Still as grass', price: 22, unlock: 15, size: 0.81, speed: 0.23, humidity: [47, 74], temp: [20, 28],
  },
  redClaw: {
    group: 'scorpion', name: 'Tanzanian red claw', many: 'Tanzanian red claws', latin: 'Pandinus cavimanus',
    about: 'Rust-red pincers stand out against the dark armour of this sturdy digger.',
    colour: 'Mahogany', feature: 'Red handed', price: 39, unlock: 25, size: 1.12, speed: 0.29, humidity: [66, 87], temp: [22, 30],
  },
} satisfies Record<string, Addition>
