type Child = Node | string | null | undefined | false
type Props = { class?: string; on?: Record<string, (e: Event) => void>; [key: string]: unknown }

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props | string = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  const { class: name, on, ...rest } = typeof props === 'string' ? { class: props } as Props : props
  if (name) node.className = name
  for (const [event, run] of Object.entries(on ?? {})) node.addEventListener(event, run)
  for (const [key, value] of Object.entries(rest)) {
    if (value === undefined || value === false || value === null) continue
    if (key.startsWith('--')) node.style.setProperty(key, String(value))
    else if (key in node && typeof value !== 'string') (node as unknown as Record<string, unknown>)[key] = value
    else node.setAttribute(key, value === true ? '' : String(value))
  }
  node.append(...children.filter((c): c is Node | string => !!c || c === ''))
  return node
}

export const button = (label: Child, run: () => void, props: Props = {}, ...more: Child[]) => el('button', { type: 'button', ...props, on: { click: run } }, label, ...more)
export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
export const money = (n: number) => `£${n}`

const ICONS = {
  watch: '<path d="M2.5 12C6 6.3 18 6.3 21.500 12 18 17.700 6 17.700 2.500 12Z"/><circle cx="12" cy="12" r="3.200"/>',
  feed: '<path d="M4 15c0-3 3-5 7-5 3 0 5 1 6 3l3 1-2 2c-1 1.500-3 2-6 2-5 0-8-.500-8-3Z"/><path d="M9 10 6 4M13 10.200 12 4M8 18l-2 3M14 18l2 3"/>',
  mist: '<path d="M8 21v-8l2-2V8h5v3l2 2v8Z"/><path d="M10 8V5h6M10 5 7 6M4 3.500v.010M3 7v.010M4 10v.010"/>',
  scoop: '<path d="M14 10 20 4M4 14c0 4 3 6 6 6s5-3 5-6l-1-4H9Z"/>',
  brush: '<path d="M14 10 20 3M8 12l4 4M12 16c-2 4-5 4.500-9 5 1-2 .500-6 5-9l5-3 2 2Z"/>',
  torch: '<path d="M9 21v-8L6 9V6h12v3l-3 4v8Z"/><path d="M12 14v2M6 3 5 1.500M12 3V1M18 3l1-1.500"/>',
  arrange: '<path d="M12 21v-9M12 12C8 12 5 9 5 4c4 0 7 3 7 8ZM12 15c0-4 3-6 7-6 0 4-3 6-7 6ZM5 21h14"/>',
  camera: '<path d="M3 8h4l2-3h6l2 3h4v11H3Z"/><circle cx="12" cy="13" r="3.600"/>',
  shelf: '<path d="M3 21V4h18v17M3 12h18M3 20h18M7 8v4h4V8ZM13 15v5h5v-5Z"/>',
  back: '<path d="M14 5l-7 7 7 7"/>', left: '<path d="M14 5l-7 7 7 7"/>', right: '<path d="M10 5l7 7-7 7"/>',
  pause: '<path d="M8 5v14M16 5v14"/>', play: '<path d="M7 5v14l11-7Z"/>', fast: '<path d="M4 6v12l8-6ZM12 6v12l8-6Z"/>', faster: '<path d="M2 7v10l6-5ZM8.500 7v10l6-5ZM15 7v10l6-5Z"/>',
  bed: '<path d="M3 19v-7h18v7M3 16h18M5 12V7h14v5M8 12v-2h3v2M13 12v-2h3v2"/>',
  sound: '<path d="M4 9v6h4l5 4V5L8 9ZM16 9c1.500 1.500 1.500 4.500 0 6M18.500 6.500c3 3 3 8 0 11"/>', silent: '<path d="M4 9v6h4l5 4V5L8 9ZM16 9.500l5 5M21 9.500l-5 5"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>', turn: '<path d="M19 12a7 7 0 1 1-2-5M17 3v4h-4"/>', bin: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>',
  card: '<path d="M3 5h18v14H3ZM3 9h18M7 13h7M7 16h5"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
}
export type IconName = keyof typeof ICONS
export function icon(name: IconName): SVGSVGElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  s.setAttribute('viewBox', '0 0 24 24')
  s.setAttribute('aria-hidden', 'true')
  s.innerHTML = ICONS[name]
  return s
}
