# Spineless

An invertebrate keeping simulator for the browser. Great-aunt Maureen has moved somewhere with a rule about pets, so her tarantula, her woodlice and her shelf are yours now.

- **Watch them.** Forty-eight species across eight groups, each with its own way of getting about: jumping spiders that turn to look at your pointer, snails that climb the glass, a millipede whose legs go in waves. Get close, follow one, and wait.
- **Meet the residents.** In Watch, choose Inspect to follow one animal. Use the arrows to switch residents and the card to rename them. Their temperaments affect how quickly they walk and how long they linger. Lift cork to look under a hide, then choose Done to put it back. Following a buried millipede gives you a view through the soil.
- **Write it down.** Every animal does five things worth photographing. Your own photos fill the notebook, the society pays for them, and more notes unlock more species.
- **Check the shelf.** Open Tanks for a list of residents, temperatures, humidity and care warnings. On a phone, tap the tank name between the arrows for the record card. The card shows target ranges and shortcuts for feeding, misting, tidying and adding missing equipment.
- **Look after them.** Damp, warmth, air, soil and somewhere to hide. Shut the vents and it stays damp but goes mouldy. Leave a cricket in with something that’s moulting and the cricket will start on it.
- **Arrange a habitat.** Choose from 20 decorations. Tap a piece to read about it, tap the soil to place it, and drag it to move it. Animals can climb the slate steps and sphagnum slows drying.
- **Breed them.** Each species has two recessive genes and four colours, and the rarest takes some planning. Sell the young, post them to people who write in, or take your best to the show on Sunday.

Nothing happens while the game is closed, so nobody starves because you went on holiday.

Every animal, plant, texture and sound is generated in code. The only assets are four fonts. Swipe the shelf and tap a tank. Drag in Watch to orbit, pinch to zoom or use the zoom buttons. Tap the circular arrow to reset the view. Hold Mist to spray and use the shutter in Camera to take a photo. Mouse and keyboard still work.

Choose an animal group in the catalogue to compare its six species. Related species share movement and life-cycle rules. Each has its own size, pace, colour patterns, climate preferences and five notebook entries. Housing and breeding require matching species. The genetics and care settings are game mechanics, not husbandry advice.

## Run it

You need [Node.js](https://nodejs.org) 24 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:5220.

| Command | What it does |
|---|---|
| `npm run dev` | Runs the game with hot reloading |
| `npm test` | Runs the tests |
| `npm run typecheck` | Checks the types |
| `npm run build` | Builds the game into `dist` |
| `npm run preview` | Serves the built game |

In development, `game`, `stage` and a few helpers are on `window`. `frames(60)` draws 60 frames at once, which helps when a background tab is being slowed down.

## How it works

| Folder | Job |
|---|---|
| `src/game` | The simulation: climate, growth, genes, behaviour, money and post. Knows nothing about drawing, and runs in the tests without a browser. |
| `src/view` | Drawing (three.js): the room, the tanks, the animals and the camera |
| `src/ui` | The record card, the catalogue, the notebook and the post |

**Time.** A day is four minutes at normal speed. Movement runs in steps of a tenth of a second, and slower things such as damp, hunger and growth once a second. The same steps run at every speed, so a night slept through is the same as one watched.

**Getting about.** An animal's route is a list of points, each with a direction that counts as up. That's enough to walk over soil, up the glass, across the lid, along a branch or under the bark with the same code (`src/game/travel.ts`).

**Bodies.** Legs plant a foot and leave it there until the body has moved on, then step, in two sets that take turns (`src/view/legs.ts`). Long animals remember where their head has been and follow it. Every leg, feeler and tail in a tank is drawn in one call: each is a capsule shaped on the graphics card from its two ends (`src/view/limbs.ts`).

**Notes.** One test keeps each species well for a few weeks and checks that all five of its notes can happen. If you add a behaviour, add it to `src/game/species.ts` and that test covers it.

**Saves.** Everything is kept in this browser's storage under `spineless`, photos included. If the shape of a save changes, raise `VERSION` in `src/game/save.ts` and convert the old ones.

## Deploy it

It runs at `games.aidenharwood.uk/spineless/` through the pipeline in [portfolio-games](https://github.com/aidenharwood/portfolio-games), whose README has the steps. Every push to `main` is tested, built and released. There's no server: the image is nginx serving the built files.
