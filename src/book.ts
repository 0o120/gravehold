import { btn, image, svg, cost } from './icons'
import { DEFS, HZ, type Kind, type Match } from './sim'
import { TOWERS, TROOPS, SUPPORT } from './units'
import { forgePaths } from './rites'
import { MASTERY, RELICS, SONGS, relicCount } from './progression'

export const pages = ['Guide', 'Defenses', 'Troops', 'Dawn', 'Relics']
const catalog: Kind[][] = [
  [],
  ['fence', ...TOWERS, ...SUPPORT, 'crypt'],
  ['knell', ...TROOPS],
  ['knight', 'bulwark', 'herald', 'archer', 'hound', 'captain', 'priest', 'marshal'],
]
const guide = () => `
<div class="guides">
  <section>${image('crypt')}<div><h3>Guard the Heart</h3><p>Keep the crypt standing through twelve waves. Tap its health to find it. The red arrow points to the nearest threat. Knell returns nine seconds after falling.</p></div></section>
  <section>${image('fence')}<div><h3>Shape the road</h3><p>Drag a fence line or tap both ends. Tap Line or press C to cycle between a straight fence and either corner. Confirm to reserve the whole line. Keep a route open. The curved arrow refunds the last order. Open Orders to manage the queue. Enable Repeat for another placement.</p></div></section>
  <section>${image('ballista')}<div><h3>Draw a defense</h3><p>Tap your Bone total to open the War Table. Compare the next three waves and pick counters from your hand. Fence and Ballista stay in hand. The other four cards offer a tower, a troop, support and a wildcard. Using one replaces only that card. Tap Pin while placing it to keep it through redraws. A new pin replaces the oldest one.</p><p>↑ marks a duplicate. Place another copy or use the card for 35% off one matching promotion. Tap Upgrade on the card preview or Use card on the ally. Only the final purchase spends the card and removes its pin.</p><p>Each wave starts with a free reroll. Further rolls cost 12, 24, 36, 48 then 60 Bone. Unused rolls expire after each wave.</p></div></section>
  <section>${image('lens')}<div><h3>Five stars</h3><p>Tap an ally to inspect it and its portrait for detailed stats. Upgrade for strength, choose a permanent third-star mastery, then pick a fourth-star temper. Weapon upgrades interrupt attacks for 2s during a wave. Upgrade between waves to avoid the downtime.</p><p>Set a tower to Lead to catch enemies near the crypt. Choose Strongest for big threats. Sun Bulwarks stop Ballista bolts unless marked by a Pale Hexer. Other weapons bypass the shield.</p></div></section>
  <section>${image('bell0')}<div><h3>Bell Rites</h3><p>Spend Bone on permanent bonuses. You have two slots now, then one more after each even wave through wave 8. Pick two branches to master or take two ranks in all three for the most bonds.</p><p>After wave 4 each rank-two bell supports one five-star ally. The bearer shares an aura within 7 tiles, doubled while its bell sings. Unbind to free the bell and return to four stars with no refund. A fallen bearer frees the bell unless it returns.</p></div></section>
  <section>${image('vault')}<div><h3>Grow beyond home</h3><p>Bone pays for construction, repairs, rolls, rites and upgrades. Place a Tithe Vault within eight tiles of an outpost diamond for double base yield. With Hearths, occupy separate outposts to earn more. A Waystone lets Knell warp there or home from the crypt panel when the queue is empty.</p></div></section>
  <section>${image('bell1')}<div><h3>Call the living</h3><p>Choose a bell and inspect its lead route before ringing it. Each enemy turns once. Elites resist. Every real ring also grants your army twelve seconds of power.</p>
   ${SONGS.map((s) => '<p><b>' + s.name + '</b> · ' + s.effect + '.</p>').join('')}</div></section>
  <section>${image('herald')}<div><h3>Eclipse challenge</h3><p>Choose Eclipse on the title screen for tougher enemies and Dawn Heralds from wave 3. A Herald cuts incoming damage to nearby ordinary soldiers by 40%. Set a tower to Banner to target Heralds first. A Hexer mark silences the banner temporarily. A bell diversion silences it for good. Marked or diverted troops also lose their own protection.</p></div></section>
  <section>${image('knell')}<div><h3>Command the dead</h3><p>Tap ground to move or an enemy to focus. Drag a box on desktop, or use Squad. Hold keeps troops at their post. Rally fights on the way, then holds. Aim Last Chime with the gold key and confirm its two strikes.</p></div></section>
  <section>${svg('map')}<div><h3>Find your way</h3><p>Tap Map or press M for the whole cemetery. Tap an area to dive in. Drag ground on touch, or use WASD or middle drag. Pinch or scroll to zoom. Two fingers pan during placement. Portrait or Space returns to Knell.</p><p>1–6 select a card · B opens Bell Rites · I opens the War Table · F redraws · U upgrades · Enter confirms construction · R toggles Repeat · Escape cancels · J shows orders · P pauses · V mutes. Use Sound in the pause menu for individual levels.</p></div></section>
</div>`
function unitEntry(k: Kind) {
  const d = DEFS[k]
  const rows = [d.hp + ' HP']
  if (d.build) rows.push(d.build / HZ + 's to build')
  if (d.range) rows.push('Range ' + d.range)
  if (d.attack === 'aura') rows.push('+' + d.damage + '% damage')
  else if (d.damage)
    rows.push(
      d.damage +
        ' ' +
        (k === 'cantor' ? 'shield' : k === 'well' ? 'healing' : 'damage') +
        ' / ' +
        d.cooldown / HZ +
        's',
    )
  if (d.speed) rows.push(d.speed + ' tiles/s')
  return `<article class="entry">
 <figure>${image(k)}</figure>
 <div><div class="entry-title"><h3>${d.name}</h3>${d.cost ? cost(d.cost) : ''}</div>
 <p class="line">${rows.join(' · ')}</p>
 <p>${d.description}</p>
 ${MASTERY[k] ? '<details><summary>Upgrade paths</summary>' + [...MASTERY[k]!, ...forgePaths(k)].map((m, i) => '<p><b>' + (i < 2 ? '★★★ ' : '★★★★ ') + m.name + '</b> · ' + m.description + '</p>').join('') + '</details>' : ''}
 </div></article>`
}
function relics(m: Match | undefined, selected: number) {
  const left = m ? relicCount(m.state) : 0
  return `<p class="book-note">${left ? 'Choose a relic to keep until the end of this match. ' + left + ' available.' : 'A relic is earned after waves four and eight. Each lasts for the rest of the match.'}</p>
 <div class="relic-grid">${RELICS.map((r, i) => {
   const taken = m?.state.relics?.includes(i)
   const body =
     svg(r.icon) +
     '<span><b>' +
     r.name +
     '</b><span>' +
     r.text +
     '</span><small>' +
     (taken ? 'Equipped' : !left ? 'Unclaimed' : i === selected ? 'Selected' : 'Choose') +
     '</small></span>'
   return taken || !left
     ? '<div class="relic ' + (taken ? 'bound' : 'locked') + '">' + body + '</div>'
     : btn('relic' + i, body, '', 'relic ' + (i === selected ? 'on' : ''))
 }).join('')}</div>
`
}
export function fieldGuide(m: Match | undefined, page: number, pick = -1) {
  const body =
    page === 0
      ? guide()
      : page === 4
        ? relics(m, pick)
        : `<p class="book-note">${page === 3 ? 'Base stats. Later waves add health and Grand speeds up enemy marches.' : 'Base stats before upgrades, relics or bell bonuses.'}</p><div class="entries">${catalog[page].map(unitEntry).join('')}</div>`
  return `<div class="modal book" role="dialog" aria-label="Field guide">
 <div class="book-head"><h2>Field Guide</h2>${m ? btn('back', 'Pause menu') + btn('pause', 'Resume', '', 'primary') : btn('dismissDesk', 'Close', '', 'primary')}</div>
 <div class="tabs">${pages.map((name, i) => btn('guide' + i, name + (i === 4 && m && relicCount(m.state) ? ' ✦' : ''), '', i === page ? 'on' : '')).join('')}</div>
 <div class="book-content">${body}</div>
 ${page === 4 && pick >= 0 && m && relicCount(m.state) ? btn('bind', 'Bind ' + RELICS[pick].name, '', 'primary bind') : ''}</div>`
}
