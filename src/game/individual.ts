import { inside, toWorld } from './decor.ts'
import type { Animal, Decor, Tank } from './types.ts'

// Derived from the permanent ID so older saves get the same traits on every load.
const traits = [
  { name: 'Curious', pace: 1.12, pause: 0.78, shelter: 0.75 },
  { name: 'Shy', pace: 0.96, pause: 1.12, shelter: 1.45 },
  { name: 'Laid-back', pace: 0.85, pause: 1.35, shelter: 1 },
  { name: 'Restless', pace: 1.2, pause: 0.64, shelter: 0.9 },
] as const

export function temperament(a: Pick<Animal, 'id'>) {
  return traits[Math.imul(a.id, 0x9e3779b1) >>> 30]!
}

const names = ['Pip', 'Juniper', 'Nutmeg', 'Acorn', 'Dot', 'Fig', 'Crumble', 'Miso', 'Sprout', 'Thyme', 'Pickle', 'Pesto', 'Poppy', 'Conker', 'Bran', 'Roo', 'Pebble', 'Fennel', 'Mochi', 'Oat', 'Basil', 'Peach', 'Moss', 'Smudge']
export function woodlouseName(id: number) {
  const name = names[id % names.length]!
  return id < names.length ? name : `${name} ${Math.floor(id / names.length) + 1}`
}

/** Find a space in the huddle, including neighbours still on their way in. */
export function huddleSpot(t: Tank, cork: Decor, id: number): [number, number] {
  const key = 'd' + cork.id
  const occupied = t.animals.filter(a => a.id !== id).flatMap(a => {
    const dest = a.path.at(-1)
    if (dest?.site.key === key) return [dest.p]
    return a.site.key === key ? [a.at] : []
  })
  let best: [number, number] = [cork.x, cork.z], clearance = -1
  for (let i = 0; i < 12; i++) {
    const slot = (id * 5 + i) % 12
    const point = inside(t, ...toWorld(cork, (slot % 4 - 1.5) * 0.26, (Math.floor(slot / 4) - 1) * 0.17), 0.1)
    const gap = Math.min(...occupied.map(p => Math.hypot(point[0] - p[0], point[1] - p[2])))
    if (gap > clearance) { best = point; clearance = gap }
    if (gap > 0.16) break
  }
  return best
}
