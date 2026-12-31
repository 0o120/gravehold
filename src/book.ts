import { btn, image, svg, cost } from './icons'
import { DEFS, HZ, type Kind, type Match } from './sim'
import { TOWERS, TROOPS, SUPPORT } from './units'
import { forgePaths } from './rites'
import { CURRENT_RULES, RESERVE } from './economy'
import { masteries, RELICS, SONGS, relicCount } from './progression'

export const pages = ['Guide', 'Defenses', 'Troops', 'Dawn', 'Relics']
const catalog: Kind[][] = [
  [],
  ['fence', ...TOWERS, ...SUPPORT, 'crypt', 'outpost', 'barracks'],
  ['knell', ...TROOPS, 'siege', 'mender'],
  [
    'knight',
    'bulwark',
    'herald',
    'archer',
    'hound',
    'acolyte',
    'sapper',
    'captain',
    'priest',
    'inquisitor',
    'colossus',
    'marshal',
  ],
]
const campaignGuide = (legacy: boolean) => `
  <section>${image('fort0')}<div><h3>Conquest · four strongholds</h3><p>Defeat all four commanders and keep at least one Heart Crypt alive. Each defeated commander stops a faction’s reinforcements and gives your side a permanent benefit. Open Forts to compare the rewards before choosing your first target.</p><p>Scout for free before you settle. Tap a suggested starting site or any open ground, then Settle. Use Walk to move Knell before you decide. The first wave approaches 50 seconds after the last keeper settles. Waves continue as long as any stronghold stands.</p></div></section>
  <section>${image('cache')}<div><h3>Read the land</h3><p>Follow the hollow diamonds. Moving through mist reveals clearings and enemies. Visit a village to rescue a Guard and a Cantor, a grove for two Rangers, a cache for 85 Bone or ancient ruins for a relic. The Scout tab can send Knell to the nearest unexplored sites.</p><p>Weapon towers on a ridge gain two tiles of range. Bone fields give a Lantern Post 2 extra Bone/s or a Vault 1 extra. Watch the placement preview to check the bonus. Bridges make good choke points. Leave room for traffic.</p></div></section>
  <section>${image('outpost')}<div><h3>Supply the front</h3><p>Tap Build to place a Lantern Post up to 31 tiles from a Heart or linked post. To follow a route, choose Forts, then Assault and Plan next post. Confirm the suggestion as shown or Shift-click to preview a different site with a mouse. Posts must be 10 tiles apart. The Heart supplies a radius of 23 tiles and a new post supplies 18. Choose Scout + build on unknown ground to send Knell ahead. Other buildings require explored ground.</p><p>Use Bases to warp between fronts when Knell is free. A broken link stops income, training and travel. Connect the far end to another post to restore the chain.</p></div></section>
  <section>${image(legacy ? 'barracks' : 'ranger')}<div><h3>Raise a company</h3><p>${legacy ? 'This is a legacy campaign. Posts and barracks keep the original training roster.' : 'All nine troop types come from your rotating hand, including Grave Engines and Soul Menders. Select a linked Lantern Post and choose Train to use a troop card while Knell works elsewhere. Choose a rally point or let new troops guard the post.'}</p></div></section>
  <section>${image('siege')}<div><h3>Break the ward</h3><p>Clear a patrol camp to halve its faction’s reinforcements. ${legacy ? '' : 'This also removes the commander’s camp armor. A Pale Hexer’s mark or a Grave Engine hit bypasses that armor.'} Take a squad inside the circle around the stronghold to break the commander's protection. Keep someone within 12 tiles while ranged allies fire. Bring a Grave Engine for double damage and a Soul Mender for healing.</p><p>Choose Assault in Forts to send selected troops, nearby troops, your whole army or Knell alone. Leave defenders at home. Each camp pays everyone 55 Bone. Each commander pays 125.</p></div></section>
  <section>${image('knell')}<div><h3>Share a map</h3><p>Two to four players can take turns on this device. Select P1–P4 to switch keepers. All Hearts must settle within 75 seconds, then the game assigns safe locations. Everyone shares sight, supply lines, songs and conquests. Each keeper has separate Bone, troops, jobs and upgrades.</p><p>If one Heart falls, its keeper fights on. Any keeper can open Bases and spend 110 Bone to rebuild. You lose when the last Heart falls.</p></div></section>
`
const guide = (m?: Match) => `
<div class="guides">
  ${!m || m.state.war ? campaignGuide(!!m && m.state.version < 6) : ''}
  <section>${image('crypt')}<div><h3>${m?.state.war ? 'Guard the Heart' : 'Survival · guard the Heart'}</h3><p>${m?.state.war ? '' : 'Keep the crypt standing through twelve waves. '}Tap its health to find it. The red arrow points to an attack. Knell returns nine seconds after falling.</p></div></section>
  <section>${image('fence')}<div><h3>Shape the road</h3><p>Choose a card and click clear ground to build. Shift-click to preview first. Press Enter to accept, or right-click to cancel. On touch, tap or drag the preview, then press Build or Raise.</p><p>Click for one fence or drag and release to build a line. On touch, drag or tap both ends and confirm. Line or C cycles through two corner shapes and a straight line. Keep a route open. R toggles Repeat on permanent cards. The curved arrow refunds unfinished work on the last order.</p></div></section>
  <section>${image('ballista')}<div><h3>Draw a defense</h3><p>Tap your Bone total to open the War Table. Compare the next three waves and pick counters from your hand. Fence and Ballista stay in hand. ${m && m.state.version < 6 ? '' : 'Your first three Ballistas cost 64 Bone apiece. Each extra Ballista costs 12 more, up to 112. Queued towers count.'} The other four cards offer a tower, a troop, support and a wildcard. ${m && m.state.version < 6 ? 'Using one replaces only that card.' : 'Your card stays reserved until its order finishes. Select it to manage or refund the order. In Conquest, a spent card can refill with any type. Roll for a new troop.'} Tap Pin while placing it to keep it through redraws. A new pin replaces the oldest one.</p><p>↑ marks a duplicate. Place another copy or use the card for 35% off one matching promotion. Tap Upgrade on the card preview or Use card on the ally. Only the final purchase spends the card and removes its pin.</p><p>Each wave starts with a free reroll. Further rolls cost 12, 24, 36, 48 then 60 Bone. Unused rolls expire after each wave.</p></div></section>
  <section>${image('lens')}<div><h3>Five stars</h3><p>Select an ally and open its portrait for detailed stats. U upgrades, R orders or cancels repairs and Delete opens salvage. Press Escape to keep the ally or Enter to confirm salvage.</p><p>Upgrade for strength, choose a permanent third-star mastery, then pick a fourth-star temper. Weapon upgrades interrupt attacks for 2s during a wave. Upgrade between waves to avoid the downtime.</p><p>Set a tower to Lead to catch enemies near the crypt. Choose Strongest for big threats. Sun Bulwarks stop Ballista bolts unless marked by a Pale Hexer. Other weapons bypass the shield.</p></div></section>
  <section>${image('bell0')}<div><h3>Bell Rites</h3><p>Spend Bone on permanent bonuses. You have two slots now, then one more after each even wave through wave 8. Pick two branches to master or take two ranks in all three for the most bonds.</p><p>After wave 4 each rank-two bell supports one five-star ally. The bearer shares an aura within 7 tiles, doubled while its bell sings. Unbind to free the bell and return to four stars with no refund. A fallen bearer frees the bell unless it returns.</p></div></section>
  <section>${image('vault')}<div><h3>Grow beyond home</h3><p>Bone pays for construction, repairs, rolls, rites and upgrades. ${m && m.state.version < 6 ? '' : 'Open Income in the War Table to inspect your production. Passive income pauses at ' + RESERVE + ' Bone including refundable orders. Combat and exploration still pay. Your income limit rises after waves 4 and 8 in Survival or after each stronghold in Conquest.'} Place a Tithe Vault within eight tiles of a clearing diamond for double base yield. With Hearths, occupy separate outposts to earn more. A Waystone lets Knell warp there or home from the crypt panel when the queue is empty.</p></div></section>
  <section>${image('bell1')}<div><h3>Call the living</h3><p>Choose a bell and inspect its lead route before ringing it. Each enemy turns once. Elites resist. Every real ring also grants your army twelve seconds of power.</p>
   ${SONGS.map((s) => '<p><b>' + s.name + '</b> · ' + s.effect + '.</p>').join('')}</div></section>
  <section>${image('herald')}<div><h3>Eclipse challenge</h3><p>Choose Eclipse on the title screen for tougher enemies and Dawn Heralds from wave 3. A Herald cuts incoming damage to nearby ordinary soldiers by 40%. Set a tower to Banner to target Heralds first. A Hexer mark silences the banner temporarily. A bell diversion silences it for good. Marked or diverted troops also lose their own protection.</p></div></section>
  <section>${image('knell')}<div><h3>Command the dead</h3><p>Tap ground to move or an enemy to focus. Tap a focused enemy again to inspect it. On desktop, right-click to move or attack and Shift-click to inspect an enemy. Drag a box or use Squad. Troops guard automatically. They move to intercept, fight nearby threats and return. Hold keeps them in place. A direct Move avoids detours. Rally fights on the way, then holds.</p><p>Open Tactics for patrols, formations and saved squads. Attack move engages enemies along the way and guards the destination. Patrol walks both ways and helps nearby allies. Aim Last Chime with the gold key and confirm its two strikes.</p></div></section>
  <section>${svg('map')}<div><h3>Find your way</h3><p>Tap Map or press M for the whole cemetery. Tap an area to dive in. Drag ground on touch, or use WASD or middle drag. Pinch or scroll to zoom. Two fingers pan during placement. Portrait or Space returns to Knell.</p><p>1–6 select a card · B opens Bell Rites · I opens the War Table · F redraws · J shows orders · Escape cancels · P pauses · V mutes. X aims Last Chime. T selects troops and G opens squad orders. Shift + 7–9 saves a squad and 7–9 recalls it. In Conquest, Q opens Forts and E opens Bases. Use Sound in the pause menu for individual levels.</p></div></section>
</div>`
function unitEntry(k: Kind, version: number) {
  const options = masteries(k, version)
  const d = DEFS[k]
  const rows = [d.hp + ' HP']
  if (['outpost', 'barracks', 'siege', 'mender', 'inquisitor', 'colossus', 'sapper', 'acolyte'].includes(k))
    rows.unshift('Conquest')
  if (d.build) rows.push(d.build / HZ + 's to build')
  if (d.range) rows.push('Range ' + d.range)
  if (d.attack === 'aura') rows.push('+' + d.damage + '% damage')
  else if (d.damage)
    rows.push(
      d.damage +
        ' ' +
        (k === 'cantor' ? 'shield' : k === 'well' || k === 'mender' ? 'healing' : 'damage') +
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
 ${options ? '<details><summary>Upgrade paths</summary>' + [...options, ...forgePaths(k)].map((m, i) => '<p><b>' + (i < 2 ? '★★★ ' : '★★★★ ') + m.name + '</b> · ' + m.description + '</p>').join('') + '</details>' : ''}
 </div></article>`
}
function relics(m: Match | undefined, selected: number) {
  const left = m ? relicCount(m.state) : 0
  return `<p class="book-note">${left ? 'Choose a relic to keep until the end of this match. ' + left + ' available.' : 'Earn relics after waves four and eight. In Conquest, ancient ruins also grant relics. All last until the match ends.'}</p>
 <div class="relic-grid">${RELICS.map((r, i) => {
   const taken = m?.state.relics?.includes(i)
   const body =
     svg(r.icon) +
     '<span><b>' +
     r.name +
     '</b><span>' +
     (i === 5 && m && m.state.version < 6 ? 'Each diverted enemy slain pays 3 more Bone.' : r.text) +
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
      ? guide(m)
      : page === 4
        ? relics(m, pick)
        : `<p class="book-note">${page === 3 ? 'Base stats. Later waves add health and Grand speeds up enemy marches.' : 'Base stats before upgrades, relics or bell bonuses.'}</p><div class="entries">${catalog[
            page
          ]
            .filter((k) => k !== 'barracks' || (m?.state.war && m.state.version < 6))
            .map((k) => unitEntry(k, m?.state.version ?? CURRENT_RULES))
            .join('')}</div>`
  return `<div class="modal book" role="dialog" aria-label="Field guide">
 <div class="book-head"><h2>Field Guide</h2>${m ? btn('back', 'Pause menu') + btn('pause', 'Resume', '', 'primary') : btn('dismissDesk', 'Close', '', 'primary')}</div>
 <div class="tabs">${pages.map((name, i) => btn('guide' + i, name + (i === 4 && m && relicCount(m.state) ? ' ✦' : ''), '', i === page ? 'on' : '')).join('')}</div>
 <div class="book-content">${body}</div>
 ${page === 4 && pick >= 0 && m && relicCount(m.state) ? btn('bind', 'Bind ' + RELICS[pick].name, '', 'primary bind') : ''}</div>`
}
