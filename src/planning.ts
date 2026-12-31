import { type Match, type Wave, HZ, spawnHealth, defenderPreview } from './sim'
import { BASIC, DEFS, role, type Kind } from './units'
import { btn, cost, image, svg } from './icons'
import { pinLimit, redrawCost } from './rites'
import { interval, power, duration, reach } from './progression'
import {
  cardOrder,
  canRedraw,
  usesCardEconomy,
  RESERVE,
  buildPrice,
  BALLISTA_STEP,
  BALLISTA_MAX,
} from './economy'

const opposition = (advice: string, ...picks: Kind[]) => ({ advice, picks })
const encounters = {
  acolyte: opposition(
    'Acolytes mend wounded invaders. Send a rider or catch them in mortar blasts.',
    'rider',
    'mortar',
    'pyre',
    'roost',
  ),
  sapper: opposition(
    'Sappers seek buildings. Intercept with a guard before the first hammer blow.',
    'guard',
    'warden',
    'ranger',
    'frost',
  ),
  knight: opposition(
    'Funnel the column with fences. Fire down a long lane or hit the group as it turns.',
    'fence',
    'ballista',
    'mortar',
    'wisp',
    'pyre',
    'organ',
    'reaper',
    'warden',
  ),
  archer: opposition(
    'Break the firing line from outside its reach, or ride through before the next volley.',
    'ballista',
    'mortar',
    'rider',
    'ranger',
    'roost',
    'lens',
  ),
  hound: opposition(
    'A slowing field near the crypt gives a second line time to fire. Keep a melee guard at the Heart.',
    'frost',
    'guard',
    'warden',
    'wisp',
    'reaper',
    'organ',
  ),
  herald: opposition(
    'A banner protects ordinary troops within 5.5 tiles. Use Banner targeting, or silence the Herald with a mark or diversion.',
    'hexer',
    'rider',
    'lens',
    'mortar',
    'roost',
    'frost',
  ),
  bulwark: opposition(
    'Shields stop Ballista bolts and cut their damage by 70%. Hexers expose the shield. Other weapons pass it.',
    'hexer',
    'pyre',
    'organ',
    'wisp',
    'mortar',
    'rider',
    'lens',
  ),
  captain: opposition(
    'Resists bells. Step out of the charge lane and focus fire during recovery.',
    'ranger',
    'lens',
    'hexer',
    'frost',
  ),
  priest: opposition(
    'Resists bells. Strike from beyond the sunburst or send a squad to close the gap.',
    'ranger',
    'mortar',
    'rider',
    'hexer',
    'lens',
  ),
  marshal: opposition(
    'Resists bells. Dodge through gaps in the golden wave. Mark the Marshal and concentrate sustained fire.',
    'ranger',
    'lens',
    'hexer',
    'well',
    'cantor',
  ),
}
type Enemy = keyof typeof encounters
const order: Enemy[] = [
  'marshal',
  'priest',
  'captain',
  'sapper',
  'acolyte',
  'herald',
  'bulwark',
  'hound',
  'archer',
  'knight',
]
export function threats(wave: Wave) {
  return order.filter((k) => wave.mix[k])
}
export function waveHint(wave: Wave) {
  const enemies = threats(wave),
    first = enemies[0]
  if (!first) return ''
  const parts = enemies.map(
    (k) =>
      wave.mix[k] +
      ' ' +
      DEFS[k].name.replace('Dawn ', '').replace('Sun ', '') +
      ((wave.mix[k] ?? 0) > 1 ? 's' : ''),
  )
  const tip = DEFS[first].elite
    ? DEFS[first].description
    : first === 'herald'
      ? 'Use Banner targeting, hexes or bells against the Herald.'
      : first === 'bulwark'
        ? 'Shields stop bolts. Use hexes or other weapons.'
        : ''
  return parts.join(' · ') + (tip ? '<small>' + tip + '</small>' : '')
}
function direction(m: Match, i: number) {
  const { x, y } = m.world.gates[i],
    a = Math.atan2(y - m.crypt.y, x - m.crypt.x)
  return ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'][(Math.round((4 * a) / Math.PI) + 8) % 8]
}
const short = (v: number) => Number(v.toFixed(2))
function baseDetails(m: Match, k: Kind) {
  const s = m.state,
    d = DEFS[k],
    u = defenderPreview(s, k)
  const parts = [role(k), u.maxHp + ' HP', short(duration(s, k) / HZ) + 's build']
  if (d.range) parts.push(short(reach(u, s)) + ' tiles')
  if (d.attack === 'aura') parts.push('+' + power(s, u) + '%')
  else if (d.damage) {
    const noun = k === 'well' || k === 'mender' ? ' heal' : k === 'cantor' ? ' shield' : ' damage'
    parts.push(power(s, u) + noun + ' / ' + short(interval(s, u) / HZ) + 's')
  }
  return parts.join(' · ')
}
function treasury(m: Match) {
  const s = m.state
  if (!usesCardEconomy(s))
    return '<p class="fine-print">Legacy match · Original income and recruitment rules.</p>'
  const { rate, gross, limit, heart, hearths, vaults, posts, escrow, full } = m.economy()
  const held = s.bone + escrow
  const bar = (value: number, max: number) =>
    '<i><span style="width:' + Math.min(100, (100 * value) / max) + '%"></span></i>'
  const source = (k: string, title: string, value: number) =>
    '<div>' + image(k) + '<span>' + title + '</span><b>+' + value + '</b></div>'
  return `<details class="tithe">
    <summary><div><b>${full ? 'Income paused' : 'Income'}</b><strong>${rate} / ${limit} per sec</strong>${bar(rate, limit)}</div>
    <div><b>Reserve</b><strong>${held} / ${RESERVE}</strong>${bar(held, RESERVE)}</div><span aria-hidden="true">⌄</span></summary>
    <div class="income-sources">${source('crypt', 'Heart', heart)}${source('vault', 'Vaults', vaults)}${s.war ? source('outpost', 'Posts', posts) : ''}${source('bell2', 'Hearths', hearths)}</div>
    <p><b>${gross} Bone/s produced · ${rate} collected.</b> ${s.war ? 'Each captured stronghold raises the income limit by 1.' : 'Clearing waves 4 and 8 raises the income limit by 1 each.'}</p>
    <p>${escrow ? escrow + ' Bone reserved for orders. ' : ''}Passive income stops at ${RESERVE} Bone, including refundable orders. Combat rewards still pay in full.</p>
  </details>`
}
export function warTable(m: Match, offset: number, focus: number) {
  const s = m.state,
    active = s.status === 'wave',
    base = active ? s.wave : s.wave + 1
  const n = s.war ? base + offset : Math.min(12, base + offset),
    wave = m.forecast(n)
  const types = threats(wave),
    key = types[focus] ?? types[0],
    enemy = DEFS[key]
  const intro = encounters[key]
  const total = types.reduce((a, k) => a + wave.mix[k]!, 0)
  const tabs = [0, 1, 2]
    .filter((i) => !!s.war || base + i <= 12)
    .map((i) =>
      btn('planWave' + i, (active && !i ? 'Now · ' : 'Wave ') + (base + i), '', i === offset ? 'on' : ''),
    )
    .join('')
  const lineup = types
    .map((k, i) =>
      btn(
        'planEnemy' + i,
        image(k) +
          '<span>' +
          DEFS[k].name.replace('Dawn ', '').replace('Shield ', '').replace('Siege ', '').replace('Sun ', '') +
          '</span><b>×' +
          wave.mix[k] +
          '</b>',
        DEFS[k].name + ' · ' + wave.mix[k] + ' in this wave',
        k === key ? 'on' : '',
      ),
    )
    .join('')
  const cards = [...BASIC, ...s.choices]
  const offers = cards
    .map((k, i) => {
      const d = DEFS[k],
        reserved = cardOrder(s, k),
        held = s.council!.pinned.includes(k),
        counter = intro.picks.includes(k),
        price = buildPrice(s, k),
        need = price - s.bone
      const duplicate =
        i >= 2 && !reserved && s.units.some((t) => m.owns(t) && t.hp > 0 && t.kind === k && t.level < 5)
      const pin =
        i < 2
          ? '<small class="always">Always<br>ready</small>'
          : btn(
              'planPin' + i,
              svg('pin') + (held ? 'Pinned' : 'Pin'),
              held ? 'Unpin ' + d.name : 'Pin ' + d.name,
              held ? 'on' : '',
            )
      const controls = reserved
        ? btn(
            'takeCard' + i,
            reserved.kind === 'build' ? 'View queued order' : 'View training',
            'Manage the reserved card',
            'order-link',
          )
        : pin +
          btn(
            'takeCard' + i,
            (d.speed ? 'Raise ' : 'Place ') + cost(price),
            'Select ' + d.name + (need > 0 ? ' · Need ' + need + ' more Bone' : ''),
            need > 0 ? 'not-funded' : '',
          )
      return `<article class="blueprint${counter ? ' counter' : ''}">
    <div class="blueprint-head">${image(k)}<div><h3>${d.name}</h3><small>${counter ? 'Counters ' + enemy.name : role(k)}</small></div></div>
    <p>${d.description}${k === 'ballista' && usesCardEconomy(s) ? ' After three, each costs ' + BALLISTA_STEP + ' more, up to ' + BALLISTA_MAX + '.' : ''}${duplicate ? '<span class="discount-note"> ↑ Also worth 35% off a matching upgrade.</span>' : ''}</p>
    <p class="baseline">${baseDetails(m, k)}</p>
    <div class="plan-actions">${controls}</div>
   </article>`
    })
    .join('')
  const fee = redrawCost(s),
    pinned = s.council!.pinned.length,
    ready = canRedraw(s)
  return `<section class="modal book war-table" role="dialog" aria-label="War Table">
 <div class="book-head"><h2>War Table</h2>${cost(s.bone)}<b>+${m.incomeRate()}/s</b>${btn('pause', 'Resume', 'Return to the field', 'primary')}</div>
 <nav class="tabs">${tabs}</nav>
 <div class="book-content">
 ${treasury(m)}
 <div class="fronts"><b>${s.eclipse ? 'Eclipse · ' : ''}${total} attackers</b><span>${wave.gates.length} gate${wave.gates.length > 1 ? 's' : ''} · ${wave.gates.map((i) => direction(m, i)).join(' / ')}</span></div>
 <div class="lineup">${lineup}</div>
 <div class="enemy-plan"><b>${enemy.name} · ${spawnHealth(key, n, s.eclipse)} HP · ${enemy.damage} damage · Range ${enemy.range}</b><p>${intro.advice}</p></div>
 <div class="blueprints">${offers}</div>
 <p class="fine-print">${s.war && usesCardEconomy(s) ? 'Spent cards refill with any type. Roll for a troop. Pins and pending orders stay in place.' : 'Stats include rites and relics. Position and active songs can change them. Pin a card to keep it through rolls. Using it frees the pin.'}</p>
 </div>
 <footer><div><b>${pinned} / ${pinLimit(s)} pinned</b><small>${!ready ? 'All cards pinned or in use.' : fee > s.bone ? 'Need ' + (fee - s.bone) + ' more Bone.' : 'Roll price resets each wave.'}</small></div>
 ${btn('planRoll', svg('refresh') + (!ready ? 'Held' : fee ? 'Roll ' + cost(fee) : 'Free roll'), 'Redraw available cards', !ready || fee > s.bone ? 'not-funded' : '')}
 </footer></section>`
}
