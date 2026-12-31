// Keyboard commands and their visible legends share one source. The
// inspector resolves context keys only against actions offered right now.
export const globalKeys: Record<string, string> = {
  map: 'M',
  campaign: 'Q',
  posts: 'E',
  tactics: 'G',
  turnWall: 'C',
  rites: 'B',
  plan: 'I',
  refresh: 'F',
  queue: 'J',
  hero: 'Space',
  pause: 'P',
  squad: 'T',
  chime: 'X',
  quiet: 'V',
}
export const localKeys: Record<string, string> = {
  upgrade: 'U',
  mastery: 'U',
  temper: 'U',
  bond: 'U',
  match: 'U',
  repair: 'R',
  stopRepair: 'R',
  repeat: 'R',
  salvage: 'Delete',
  sell: 'Enter',
  confirm: 'Enter',
  cancel: 'Escape',
  backInfo: 'Escape',
}
export const globalActions = Object.fromEntries(
  Object.entries(globalKeys).map(([action, key]) => [key === 'Space' ? ' ' : key.toLowerCase(), action]),
)
export const contextKeys = new Map(Object.values(localKeys).map((key) => [key.toLowerCase(), key]))
const labels: Record<string, string> = { Delete: 'Del', Escape: 'Esc' }
export const keyName = (key: string) => labels[key] ?? key
export const keycap = (key: string) => `<kbd class="key-hint" aria-hidden="true">${keyName(key)}</kbd>`
