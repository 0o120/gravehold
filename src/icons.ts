import { icon } from './renderer'
import { globalKeys, localKeys, keycap, keyName } from './shortcuts'
const defs: Record<string, string> = {
  eclipse:
    '<circle cx="16" cy="16" r="13" fill="#ee895d" stroke="#f6c679"/><circle cx="14" cy="14" r="10" fill="#282234" stroke="#5d3150"/><path d="M21 20l2-6 2 6 5 2-5 1-2 6-2-6-5-1Z" fill="#fff1b6" stroke="none"/>',
  dial: '<circle cx="16" cy="16" r="13" fill="#26334e" stroke="#fbcb75" stroke-width="2"/><path d="M16 2v6m0 16v6M2 16h6m16 0h6" stroke="#ffeaba" stroke-width="2"/><path d="M14 14L23 7L18 18L10 25Z" fill="#79fce0"/><circle cx="16" cy="16" r="2.7" fill="#fff2bc"/>',
  flag: '<path d="M6 3Q15 9 27 5L24 17L28 24Q20 21 6 25Z" fill="#ab7adc" stroke="#ffe1ac" stroke-width="1.7"/><path d="M5 2V30" stroke="#ffce75" stroke-width="3"/><path d="M16 8l2 5 4 1 -4 2 -2 5 -2 -5 -4 -2 4 -1Z" fill="#fff2b0"/>',
  stone:
    '<path d="M16 2L27 8L28 21L16 30L5 23L4 10Z" fill="#706988" stroke="#ffddab"/><path d="M16 3L14 12L5 10ZM16 3L26 8L14 12ZM14 12L11 24L5 11Z" fill="#d2c8e5"/><path d="M14 13L26 9L16 29L10 25Z" fill="#675084"/><path d="M12 14L17 11L17 17L22 13" stroke="#88ffea" stroke-width="2" fill="none"/>',
  book: '<path d="M4 6Q11 4 16 9Q22 4 28 6L30 26Q23 25 16 29Q10 25 2 26Z" fill="#82539d" stroke="#e8c488"/><path d="M16 9L16 27M7 10L12 12M7 14L12 16M7 18L12 20" stroke="#fff0bd" fill="none" stroke-width="1.6"/><path d="M22 8L24 14L27 15L24 17L22 22L20 17L17 15L20 13Z" fill="#8cffe0" stroke="none"/>',
  bone: '<path fill="#ecdac2" d="M9 24Q3 22 4 15Q5 4 16 4T28 15Q29 21 23 24L22 29H10Z"/><g fill="#291e31" stroke="none"><ellipse cx="11" cy="16" rx="4" ry="4.5"/><ellipse cx="21" cy="16" rx="4" ry="4.5"/><path d="M16 19l-2 4h4zM13 26h1v4h-1zm5 0h1v4h-1z"/></g>',
  pin: '<path d="M21 3l8 8-4 2-5 6-1 6L7 13l6-1 6-5Z" fill="#8bffdc" stroke="#102438" stroke-width="2.5"/><path d="M13 19L3 29" stroke="#ffffce" stroke-width="3"/>',
  crypt:
    '<path fill="#a6a1da" d="M11 5H21V11H27V17H21V29H11V17H5V11H11Z"/><path fill="#7dfddb" d="M16 21Q2 8 16 12Q30 8 16 21Z"/>',
  map: '<path d="M3 7l9 -4 9 4 8 -4v22l-8 4 -9 -4 -9 4ZM12 3v22m9 -18v22" fill="none" stroke="currentColor" stroke-width="2.3"/>',
  key: '<g transform="rotate(42 16 16)" fill="#f9bc51"><path d="M13 5H19V23H13Z"/><path d="M6 3L12 3L12 6H20V3H26V15H20V12H12V15H6Z"/><circle cx="16" cy="26" r="5"/><circle fill="#392741" cx="16" cy="26" r="2"/></g>',
  squad:
    '<path d="M16 2L29 7Q30 23 16 30Q2 23 3 7Z" fill="#8b6eba" stroke="#ffeac8"/><path d="M14 7H18V12H23V16H18V23H14V16H9V12H14Z" fill="#ffedcf"/>',
  pause: '<path d="M7 5H13V27H7ZM19 5H25V27H19Z" fill="#feecc9"/>',
  refresh:
    '<path d="M27 16a11 11 0 1 1 -3 -8M27 2V11H18" fill="none" stroke="currentColor" stroke-width="3"/>',
  bell: '<path d="M12 7Q12 0 16 2Q20 1 20 7L18 9H14Z" fill="#cea669"/><circle fill="#fec265" cx="16" cy="25" r="4"/><path d="M3 25Q9 19 8 13Q9 5 16 6Q23 5 24 13Q23 19 29 25Z" fill="#b47938"/><path d="M6 22H26M12 17Q12 10 16 10" stroke="#ffdb81" stroke-width="3" fill="none"/>',
}
export const svg = (id: string) =>
  `<svg class="icon ${id}" aria-hidden="true" viewBox="0 0 32 32" stroke="#251932" stroke-linejoin="round" stroke-width="1.4">${defs[id]}</svg>`
const urls = new Map<string, string>()
export function image(k: string, portrait = false) {
  const key = k + portrait
  if (!urls.has(key)) urls.set(key, icon(k, portrait))
  return '<img draggable="false" alt="" src="' + urls.get(key) + '">'
}
export const btn = (id: string, content: string, hint = '', cl = '', key = '') =>
  `<button type="button" data-act="${id}" class="${cl}" title="${hint}" ${hint ? 'aria-label="' + hint + '"' : ''}${key ? ' aria-keyshortcuts="' + key + '"' : ''}>${key ? keycap(key) : ''}${content}</button>`
export function keyBtn(id: string, content: string, hint = '', cl = '') {
  const key = globalKeys[id] ?? localKeys[id]
  const title =
    key && hint && !hint.includes('(' + keyName(key) + ')') ? hint + ' (' + keyName(key) + ')' : hint
  return btn(id, content, title, cl, key)
}
export const seconds = (t: number) => Math.ceil(t / 20) + 's'
/** Keep even a percent-encoded, non-Latin map name on a single line.
 * The copy action always uses the complete canonical code. */
export const mapLabel = (code: string) => {
  const text = code.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  return '<span class="map-id" dir="ltr">' + text + '</span>'
}
export const cost = (v: number) => `<span class="cost">${v}${svg('bone')}</span>`
export const frame = (name: string) =>
  `<div class="filigree"><i></i><span>✦</span>${name}<span>✦</span><i></i></div>`
export const html = (id: string, s: string) => {
  const el = document.getElementById(id)!
  if (el.dataset.html !== s) {
    el.innerHTML = s
    el.dataset.html = s
  }
}
