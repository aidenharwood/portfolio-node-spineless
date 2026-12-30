import type { State } from './types.ts'

const KEY = 'spineless'
export const VERSION = 1

interface Store { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }

/** Rounds the long tails off numbers, which halves the size of a save */
const tidy = (_: string, v: unknown) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1e4) / 1e4 : v)

export function save(s: State, store: Store = localStorage): boolean {
  try { store.setItem(KEY, JSON.stringify(s, tidy)); return true } catch { return false }
}

export function load(store: Store = localStorage): State | null {
  try {
    const s = JSON.parse(store.getItem(KEY) ?? 'null') as State | null
    return s && s.version === VERSION && Array.isArray(s.tanks) ? s : null
  } catch { return null }
}

export function forget(store: Store = localStorage) { try { store.removeItem(KEY) } catch { /* nothing kept */ } }
