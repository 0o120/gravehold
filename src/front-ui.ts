import type { Game } from './main'
import { DEFS, HZ, type Kind, type Match, type Unit } from './sim'
import { type Point } from './map'
import {
  colors,
  formations,
  guardCapacity,
  guardCycle,
  commandPost,
  seatName,
  settlementSites,
  planPost,
  POST_SPACING,
  TRAINABLE,
  type Formation,
} from './conquest'
import { FORTS, compassName, within, squared, POIS, LINK_RANGE, POST_RADIUS } from './frontier'
import { isTroop, shortName, TOWERS } from './units'
import { buildListFor, cardOrder, canRedraw, usesCardEconomy, campArmor } from './economy'
import { redrawCost, pinLimit } from './rites'
import { btn, keyBtn, cost, image, html, seconds, mapLabel, svg } from './icons'
import { duration } from './progression'

const header = (text: string, action: string = 'pause') =>
  `<header class="book-head"><h2>${text}</h2>${btn(action, action === 'pause' ? 'Resume' : 'Back', '', 'primary')}</header>`
const panel = (s: string) => `<section class="modal book war-room" role="dialog">${s}</section>`
const pct = (u: Unit) => Math.ceil((u.hp * 100) / u.maxHp) + '%'
const emblems = () => FORTS.map((_, i) => image('fort' + i)).join('')
export const conquestSetup = (n: number, replace = false) =>
  panel(`${header('Conquest', 'dismissDesk')}
<div class="book-content">
<div class="command-paint">${emblems()}</div>
<h3>Break the four strongholds</h3>
<p>Explore freely. Found your Heart Crypt, defend it against waves and lead your army to the commanders. Win when all four fall. Keep one Heart alive.</p>
<div class="setting-seats">${[1, 2, 3, 4].map((k) => btn('seats' + k, k === 1 ? 'Solo' : k + ' players', '', n === k ? 'on' : '')).join('')}</div>
<p class="field-copy">${n > 1 ? 'Shared device · Switch keepers to share the controls. Each has their own army, cards and Bone. Everyone has 75s to settle. Unplaced Hearts take a safe location.' : 'Solo · Take as long as you like to choose a site. The first wave starts 50s after you settle.'}</p>
${replace ? '<p class="replace-note">Starting a new expedition replaces your Conquest checkpoint. Your Survival save is separate.</p>' : ''}
</div>${btn('venture', replace ? 'Start new Conquest' : 'Explore the map', '', 'wide primary')}`)
export const surveyShell = () => `<div id="front-banner" class="plate"></div><div id="survey"></div>
<div id="front-rail">${keyBtn('campaign', image('fort0') + '<small id="claimed"></small>', 'Forts and settlements (Q)')}${keyBtn('posts', image('outpost') + '<small>Build</small>', 'Build a forward base (E)')}</div>
<div id="seat-switch"></div>`

function listing(m: Match) {
  const f = m.world.frontier!,
    w = m.state.war!
  return `<p class="field-copy">Keep a Heart alive. Enter a commander's 12-tile ward with Knell or a troop to deal damage. Waves continue until all four fall.</p>
 <div class="fort-grid">${FORTS.map((t, i) => {
   const u = m.unitByID(w.bosses[i]),
     cleared = w.captured[i]
   const nearby = m.state.units.filter(
     (u) => m.owns(u) && isTroop(u.kind) && within(u, f.keeps[i], 22),
   ).length
   const status = cleared
     ? 'Secured'
     : w.camps[i]
       ? 'Camp cleared'
       : usesCardEconomy(m.state)
         ? 'Armor ' + campArmor(m.state, i) + '%'
         : 'Camp active'
   return `<article class="fort-card ${cleared ? 'held' : ''}" style="--tone:${cleared ? colors[0] : t.tint}">
   <div class="fort-title">${image('fort' + i)}<div><small>${compassName(f.keeps[i], m.world.n)} · ${status}</small><h3>${t.name}</h3><b>${cleared ? '✓ ' + t.signal : DEFS[t.boss].name + ' · ' + (u ? pct(u) : 'Waiting')}</b></div></div>
   <div class="progress"><i style="width:${u ? pct(u) : 0}"></i></div>
   <p>${cleared ? 'No more invasions from this stronghold.' : t.threat}</p><p class="bounty">${t.reward}</p>
   <div class="row">${btn('visitFort' + i, 'View')}${!cleared ? btn('stage' + i, 'Assault…', nearby + ' troops nearby', 'assault') : ''}</div>
   </article>`
 }).join('')}</div>
 <p>Clear a patrol camp to halve reinforcements. ${usesCardEconomy(m.state) ? 'This removes camp armor. Grave Engines and a Hexer’s mark also bypass it.' : ''} Each camp pays 55 Bone and each commander pays 125 to every keeper.</p>`
}
function launchPanel(m: Match, i: number, selected: number[], camp = false) {
  const fort = FORTS[i],
    w = m.world.frontier!,
    keep = camp ? w.camps[i] : w.keeps[i]
  const armor = campArmor(m.state, i)
  const selectedUnits = m.state.units.filter(
    (t) => selected.includes(t.id) && m.owns(t) && isTroop(t.kind) && t.hp > 0,
  )
  const all = m.state.units.filter((t) => m.owns(t) && isTroop(t.kind) && t.hp > 0)
  const close = all.filter((t) => within(t, keep, 42))
  const nearest = m.state.units
    .filter((t) => commandPost(t) && m.owns(t) && t.linked && t.hp)
    .sort((x, y) => squared(x, keep) - squared(y, keep))[0]
  return `<div class="stage-title">${image(camp ? 'camp' : fort.boss)}<div><small>${compassName(keep, m.world.n)} · ${fort.name}</small><h3>${camp ? 'Patrol camp' : DEFS[fort.boss].name}</h3><p>${camp ? fort.threat : DEFS[fort.boss].description}</p></div></div>
 ${m.state.war!.camps[i] ? '<p class="field-copy">Patrol camp cleared · Fewer reinforcements</p>' : '<div class="team-form">' + btn('stage' + i, 'Stronghold', '', camp ? '' : 'on') + btn('raid-' + i, 'Patrol camp', '', camp ? 'on' : '') + '</div>'}
 ${armor ? '<p class="camp-armor"><b>Camp armor · ' + armor + '% less damage</b> Clear the patrol, mark the commander with a Hexer or attack with a Grave Engine.</p>' : ''}
 <p>${camp ? 'Defeat the patrol for 55 Bone per keeper and halve this faction’s reinforcements. Troops will guard the camp until you order them on.' : 'March to the courtyard and fight along the way. A keeper or soldier must be inside the ward. Leave defenders at home.'}</p>
 ${all.length ? (m.state.jobs.length || m.state.reform ? '<p>Knell is busy. Troops can march without him.</p>' : '<label class="lead-squad"><input type="checkbox" id="lead-with-knell"> Send Knell with the troops</label>') : ''}
 <div class="dispatch">
 ${btn('extend' + i, 'Plan next post ' + cost(DEFS.outpost.cost), 'Preview a Lantern Post on this approach', 'plan-link')}
 ${selectedUnits.length ? btn('dispatch' + i + 'chosen', 'Selected troops · ' + selectedUnits.length, '', 'primary') : ''}
 ${close.length ? btn('dispatch' + i + 'front', 'Troops within 42 tiles · ' + close.length) : ''}
 ${all.length ? btn('dispatch' + i + 'all', 'All troops · ' + all.length) : ''}
 ${btn('dispatch' + i + 'hero', 'Send Knell alone')}
 ${!all.length ? '<small>No troops yet. Raise a squad or train one at a post.</small>' : ''}
 ${nearest ? btn('locateBase' + nearest.id, 'Nearest base · ' + Math.round(Math.sqrt(squared(nearest, keep))) + ' tiles') : btn('posts', 'Build a forward base')}
 ${btn('campaign', 'Back to strongholds')}</div>`
}
const buildList = (
  m: Match,
) => `<p class="field-copy">Your Heart covers 23 tiles. Knell scouts new ground on the way to a post. Keep posts at least ${POST_SPACING} tiles apart. A broken link stops income, training and warps.</p>
 <div class="works-grid${usesCardEconomy(m.state) ? ' posts-only' : ''}">${buildListFor(m.state)
   .map((k, i) => {
     const d = DEFS[k]
     return btn(
       'place-' + k,
       `${image(k)}<span><b>${d.name}</b><small>${i === 0 ? 'Link up to ' + LINK_RANGE + ' tiles away. Adds ' + POST_RADIUS + ' tiles of territory, travel and ' + (usesCardEconomy(m.state) ? 'reinforcements. Bone fields add 2 Bone/s.' : '1 Bone/s.') : d.description}</small><strong>${cost(d.cost)} · ${duration(m.state, k) / HZ}s</strong></span>`,
       d.name,
       'works' + (m.state.bone < d.cost ? ' unfunded' : ''),
     )
   })
   .join('')}</div>
 ${usesCardEconomy(m.state) ? '<p class="field-copy hand-note">Raise troops from your hand. A linked post can use a troop card while Knell works elsewhere.</p>' : ''}
 <h3>Linked bases</h3>${baseList(m)}`
function baseList(m: Match) {
  const s = m.state
  return s.units
    .filter((u) => commandPost(u) || u.kind === 'crypt')
    .map((t) => {
      const lost = !t.hp,
        crypt = t.kind === 'crypt',
        owned = m.owns(t),
        post = t.kind === 'outpost'
      const here = crypt ? 'Heart Crypt' : DEFS[t.kind].name + ' ' + t.id
      const status = lost
        ? 'Fallen'
        : !crypt && !t.linked
          ? 'Cut off'
          : t.drill
            ? 'Training · ' + seconds(t.drill.left)
            : pct(t)
      return `<article class="base-row${usesCardEconomy(s) && owned && post ? ' own-post' : ''}">${image(t.kind)}<div><b>${here}</b><small>${seatName(t.owner)} · ${status}</small></div><div class="row">
    ${btn('locateBase' + t.id, 'Find')}
    ${usesCardEconomy(s) && post && owned ? btn('recruit' + t.id, t.drill ? 'Orders' : 'Train', 'Use a troop card at this post') : ''}
    ${lost ? btn('restore' + t.id, 'Rebuild ' + cost(110)) : !owned && !crypt && !post ? '' : post || crypt ? btn('travel' + t.id, s.council!.warp ? seconds(s.council!.warp) : 'Warp') : btn('recruit' + t.id, 'Train')}
   </div></article>`
    })
    .join('')
}
function fromHand(m: Match, post: Unit) {
  const s = m.state,
    price = redrawCost(s),
    held = s.council!.pinned,
    ready = canRedraw(s)
  const offers = s.choices
    .filter(isTroop)
    .map((k) => {
      const d = DEFS[k],
        busy = cardOrder(s, k),
        need = d.cost - s.bone
      const reason = busy
        ? 'In use'
        : !post.linked
          ? 'Cut off'
          : post.drill
            ? 'Post busy'
            : need > 0
              ? need + ' short'
              : 'Train'
      const label = 'Slot ' + (s.choices.indexOf(k) + 3) + ' · ' + (duration(s, k) + HZ) / HZ + 's'
      return btn(
        'raise-' + post.id + '-' + k,
        image(k) +
          '<span><small>' +
          label +
          '</small><b>' +
          d.name +
          '</b><small>' +
          d.description +
          '</small></span><span class="train-price">' +
          cost(d.cost) +
          '<strong>' +
          reason +
          '</strong></span>',
        d.name + ' · ' + d.cost + ' Bone · ' + reason,
        'recruit choice-recruit' + (reason === 'Train' ? '' : ' unfunded'),
      )
    })
    .join('')
  const slots = s.choices
    .map((k, i) => {
      const pinned = held.includes(k),
        busy = cardOrder(s, k)
      const label = busy ? 'In use' : pinned ? 'Pinned' : 'Pin'
      return btn(
        'postPin' + i,
        image(k) + '<span>' + shortName(k) + '</span><small>' + (busy ? '' : svg('pin')) + label + '</small>',
        label + ' · ' + DEFS[k].name,
        'hand-pin' + (pinned ? ' on' : '') + (busy ? ' reserved' : ''),
      )
    })
    .join('')
  const roll = keyBtn(
    'refresh',
    svg('refresh') + (ready ? (price ? 'Roll ' + cost(price) : 'Free roll') : 'Held'),
    'Roll unpinned cards',
    ready && price <= s.bone ? 'roll-here' : 'roll-here unfunded',
  )
  const order = post.drill
    ? '<div class="reserve-line"><span>' +
      DEFS[post.drill.kind].name +
      ' · ' +
      (post.linked ? seconds(post.drill.left) : 'Paused') +
      '</span>' +
      btn('stopDrill' + post.id, 'Refund ' + cost(post.drill.cost)) +
      '</div>'
    : ''
  return `<div class="post-hand">${order}<div class="draft-heading"><h3>Troops in hand</h3>${roll}</div>
 <p>${offers ? 'Training uses one card and leaves Knell free.' : 'Roll to draw a troop, or spend a card on the field for a wild draw.'}</p>
 <div class="post-offers">${offers || '<div class="empty-recruits">' + svg('squad') + '<b>No troop cards in hand</b></div>'}</div>
 <div class="draft-heading"><h3>Rotating cards</h3><b>${held.length} / ${pinLimit(s)} pinned</b></div>
 <div class="hand-pins">${slots}</div>
 <p class="field-copy">Roll guarantees a troop and keeps pins and orders.</p></div>`
}
function trainPanel(m: Match, t: Unit) {
  const s = m.state,
    d = DEFS[t.kind]
  const guards = s.units.filter((u) => u.post === t.id && u.hp > 0).length
  const top = `<div class="stage-title">${image(t.kind)}<div><h3>${d.name} · ${pct(t)}</h3><p>${t.linked ? (t.rallyPoint ? 'Recruits advance to your rally flag.' : 'Recruits guard this base.') : 'Cut off. Reconnect with a Lantern Post.'}</p>
 ${t.kind === 'barracks' ? '<p>' + guards + ' / ' + guardCapacity(t) + ' automatic ' + (t.path === 1 ? 'Wardens' : 'Guards') + ' · every ' + seconds(guardCycle(t)) + '</p>' : ''}</div></div>
 <div class="row training-options">${btn('setFlag' + t.id, t.rallyPoint ? 'Move flag' : 'Set rally')}${t.rallyPoint ? btn('dropFlag' + t.id, 'Clear flag') : ''}${t.kind === 'barracks' ? btn('automatic' + t.id, t.disabled ? 'Auto off' : 'Auto on', '', t.disabled ? '' : 'on') : btn('travel' + t.id, 'Warp')}${btn('posts', 'Bases')}</div>`
  if (usesCardEconomy(s)) return top + fromHand(m, t)
  return (
    top +
    `${t.drill ? '<div class="reserve-line"><span>' + DEFS[t.drill.kind].name + ' · ' + seconds(t.drill.left) + '</span>' + btn('stopDrill' + t.id, 'Refund ' + cost(t.drill.cost)) + '</div>' : '<p>Choose one recruit to train here. Knell can keep working.</p>'}
 <div class="recruit-grid">${TRAINABLE.map((k) => {
   const d = DEFS[k],
     time = (duration(s, k) + 20) / 20
   return btn(
     'raise-' + t.id + '-' + k,
     `${image(k)}<span><b>${d.name}</b><small>${cost(d.cost)} · ${time}s</small></span>`,
     d.name + ' · ' + d.description,
     'recruit' + (t.drill || !t.linked || s.bone < d.cost ? ' unfunded' : ''),
   )
 }).join('')}</div>`
  )
}
function discoveries(m: Match) {
  const w = m.world,
    f = w.frontier!,
    war = m.state.war!
  const sorted = w.outposts
    .map((p, i) => ({ p, i }))
    .sort((a, b) => squared(a.p, m.hero) - squared(b.p, m.hero))
  const known = sorted.filter((t) => m.known(t.p))
  const leads = sorted.filter((t) => !m.known(t.p)).slice(0, 4)
  known.sort(
    (a, b) =>
      Number(war.secured[a.i]) - Number(war.secured[b.i]) || squared(a.p, m.hero) - squared(b.p, m.hero),
  )
  return `<p class="field-copy">${known.length} / ${w.outposts.length} clearings charted. Visit a marked site with Knell or a troop. Moving through fog reveals new paths and landmarks.</p>
 ${
   leads.length
     ? '<h3>Unexplored clearings</h3>' +
       leads
         .map(({ p, i }) => {
           const dx = p.x - m.hero.x,
             dy = p.y - m.hero.y
           const bearing =
             (Math.abs(dy) > Math.abs(dx) * 0.42 ? (dy > 0 ? 'South' : 'North') : '') +
             (Math.abs(dx) > Math.abs(dy) * 0.42 ? (dx > 0 ? 'east' : 'west') : '')
           return (
             '<article class="base-row discovery"><div class="player-gem" style="--tone:#e7bf7c">◇</div><div><b>' +
             bearing[0].toUpperCase() +
             bearing.slice(1) +
             '</b><small>' +
             Math.round(Math.sqrt(squared(m.hero, p))) +
             ' tiles from Knell</small></div><div class="row">' +
             btn('viewLand' + i, 'View') +
             btn('walkLand' + i, 'Scout') +
             '</div></article>'
           )
         })
         .join('')
     : ''
 }
 ${
   known.length
     ? '<h3>Charted sites</h3>' +
       known
         .map(({ i }) => {
           const k = f.districts[i],
             t = POIS[k]
           const sprite =
             k === 'village'
               ? 'hamlet'
               : k === 'quarry'
                 ? 'cache'
                 : k === 'ruins'
                   ? 'relicShrine'
                   : k === 'grove'
                     ? 'arch'
                     : k === 'ridge'
                       ? 'ballista'
                       : 'vault'
           return `<article class="base-row discovery">${image(sprite)}<div><b>${t.name}${war.secured[i] ? ' ✓' : ''}</b><small>${t.effect}</small></div><div class="row">${btn('viewLand' + i, 'View')}${btn('walkLand' + i, 'Go')}</div></article>`
         })
         .join('')
     : ''
 }`
}
const team = (
  m: Match,
) => `<p class="field-copy">Shared device · Change the active keeper. Allies keep fighting while you switch. Overlapping territory, sight, songs and objectives are shared.</p>
${m.state
  .war!.seats.map((seat, i) => {
    const id = i + 1,
      u = m.heart(id),
      s = m.board(id),
      orders = m.state.units.filter((t) => t.owner === id && isTroop(t.kind) && t.hp > 0)
    return `<div class="base-row"><div class="player-gem" style="--tone:${colors[i]}">${id}</div><div><b>${seatName(id)} · ${s.bone} Bone</b><small>${seat.planted ? (u.hp ? 'Heart ' + pct(u) : 'Fallen') : 'Surveying'} · ${orders.length} troops</small></div>${btn('switch' + id, id === m.owner ? 'Current' : 'Control', '', id === m.owner ? 'on' : '')}</div>`
  })
  .join('')}`
function armyPanel(m: Match, selected: number[]) {
  const troops = m.state.units.filter((u) => m.owns(u) && u.hp && isTroop(u.kind))
  const active = troops.filter((t) => selected.includes(t.id))
  const seat = m.company
  return `<div class="army-title"><h3>Field orders</h3><span>${active.length} / ${troops.length} selected</span></div>
 <div class="row army-choice">${btn('selAll', 'All troops')}${btn('selClose', 'Near Knell')}${btn('selNone', 'Clear')}</div>
 <div class="troop-grid">${[...new Set(troops.map((t) => t.kind))].map((k) => btn('sel-' + k, image(k) + '<span>' + DEFS[k].name + ' ×' + troops.filter((t) => t.kind === k).length + '</span>', '', active.some((t) => t.kind === k) ? 'on' : '')).join('')}</div>
 ${troops.length ? '' : '<p>Raise troops first. Your hand always has a troop offer.</p>'}
 <div class="team-form">${Object.entries(formations)
   .map(([k, name]) => btn('form-' + k, name, '', seat.formation === k ? 'on' : ''))
   .join('')}</div>
 <div class="orders-set">${[
   ['guard', 'Guard', 'Intercept nearby foes, then return.'],
   ['hold', 'Hold', 'Fight from the current position.'],
   ['march', 'Attack move', 'Engage on the way to a destination.'],
   ['patrol', 'Patrol', 'Walk between this spot and the next.'],
   ['move', 'Move', 'Travel without detours.'],
   ['attack', 'Focus', 'Choose an enemy on the field.'],
 ]
   .map(([a, b, detail]) => btn('issue-' + a, '<b>' + b + '</b><small>' + detail + '</small>'))
   .join('')}</div>
 <h3>Saved squads</h3>
 <div class="saved-squads">${seat.groups
   .map((g, i) => {
     const left = g.filter((id) => m.unitByID(id)?.hp).length
     return (
       '<div class="row">' +
       btn('remember' + i, 'Save ' + (i + 1)) +
       btn('recall' + i, 'Select · ' + left, '', left ? 'on' : '') +
       '</div>'
     )
   })
   .join('')}</div>`
}
export function frontMenu(m: Match, tab: string, selected: number[]) {
  const war = m.state.war,
    labels = war ? ['Forts', 'Bases', 'Squads', 'Scout', ...(m.seats > 1 ? ['Team'] : [])] : ['Squads']
  const actions = war ? ['campaign', 'posts', 'tactics', 'charted', 'team'] : ['tactics']
  let body = ''
  if (tab.startsWith('stage') || tab.startsWith('raid-'))
    body = launchPanel(m, Number(tab.slice(5)), selected, tab.startsWith('raid-'))
  else if (tab.startsWith('recruit')) {
    const u = m.unitByID(Number(tab.slice(7)))
    body = u && commandPost(u) && m.owns(u) ? trainPanel(m, u) : buildList(m)
  } else if (tab === 'posts') body = buildList(m)
  else if (tab === 'team') body = team(m)
  else if (tab === 'charted') body = discoveries(m)
  else if (tab === 'tactics') body = armyPanel(m, selected)
  else body = listing(m)
  const title = war ? 'Conquest' : 'Squad orders'
  return panel(`<header class="book-head"><h2>${title}</h2><span class="treasury">${cost(m.state.bone)}</span>${btn('pause', 'Resume', '', 'primary')}</header>
 ${war ? '<div class="tabs">' + labels.map((t, i) => btn(actions[i], t, '', actions[i] === tab || (actions[i] === 'posts' && tab.startsWith('recruit')) ? 'on' : '')).join('') + '</div>' : ''}
 <div class="book-content">${body}</div>`)
}

const el = (id: string) => document.getElementById(id)!
export class FieldCommands {
  private surveyActive = false
  private pendingKeeper = 0
  private training = 0
  private chosen: number[] = []
  private tab = ''
  private notice = ''
  private intro = true
  constructor(
    private g: Game,
    private toast: (msg: string) => void,
  ) {}
  reset() {
    this.surveyActive = false
    this.pendingKeeper = 0
    this.training = 0
    this.chosen = []
    this.tab = ''
    this.notice = ''
    this.intro = this.g.m.state.lesson
  }
  get showHints() {
    return this.intro
  }
  set showHints(value: boolean) {
    this.intro = value
  }
  get settingFlag() {
    return this.training !== 0
  }
  get noticeText() {
    return this.notice
  }
  clearOrder() {
    this.notice = ''
    this.training = 0
    this.g.v.marker = undefined
  }
  hud() {
    const g = this.g,
      m = g.m,
      s = m.state,
      w = s.war
    if (!w) return false
    const v = g.v,
      a = g.a
    document.body.classList.add('conquest')
    document.body.classList.toggle('surveying', m.exploring)
    document.body.classList.toggle('allied', m.seats > 1)
    if (s.noticeUntil > s.tick && s.notice && g.statusKey !== s.notice + s.noticeUntil) {
      this.toast(s.notice)
      g.statusKey = s.notice + s.noticeUntil
    }
    const seat = w.seats[m.owner - 1]
    if (m.exploring) {
      if (!this.surveyActive) {
        this.surveyActive = true
        v.plant = true
        v.site = -1
        g.resize()
        a.fly(m.world.frontier!.spawn, a.fit, false, false)
        el('front-banner').innerHTML =
          '<strong>Survey</strong>' + btn('copy', mapLabel(m.world.code), 'Copy map code')
      }
      if (this.pendingKeeper === m.owner && seat.planted) {
        this.pendingKeeper = 0
        const index = w.seats.findIndex((t) => !t.planted && !t.claim)
        if (index >= 0) {
          this.switchTo(index + 1)
          return true
        }
      }
      if (m.seats > 1) {
        // The timer and progress symbols can change between pointer-down
        // and pointer-up. Never replace a keeper button while it's pressed.
        const row = el('seat-switch')
        if (!row.querySelector('b'))
          row.innerHTML =
            w.seats
              .map((_, i) =>
                btn(
                  'switch' + (i + 1),
                  '<span style="color:' + colors[i] + '"></span>',
                  'Control keeper ' + (i + 1),
                ),
              )
              .join('') + '<b></b>'
        row.lastElementChild!.textContent = seconds(w.remaining)
        w.seats.forEach((t, i) => {
          const button = row.children[i]
          const caption = 'P' + (i + 1) + (t.planted ? ' ✓' : t.claim ? ' …' : '')
          if (button.textContent !== caption) button.firstElementChild!.textContent = caption
          button.classList.toggle('on', m.owner === i + 1)
        })
      }
      const pending = seat.claim
      const choices = settlementSites(m.world)
      const chosen = v.claim
      const info = seat.planted
        ? 'Heart founded · Switch to another keeper.'
        : pending
          ? 'Knell is walking to the new Heart.'
          : !v.plant
            ? 'Tap ground to move. Drag to pan, or use WASD.'
            : chosen
              ? chosen.ok
                ? (v.site >= 0
                    ? choices[v.site].description
                    : chosen.high
                      ? 'High ground · +2 tower range'
                      : chosen.deposit
                        ? 'Rich ground · +2 Post or +1 Vault income'
                        : 'Open ground') +
                  ' · ' +
                  (chosen.eta ? seconds(chosen.eta) + ' walk' : 'Ready')
                : '<em>' + chosen.reason + '</em>'
              : 'Choose a suggestion or tap any open ground.'
      const preset = choices
        .map((item, i) =>
          btn(
            'suggest' + i,
            '<span>' + (i + 1) + '</span>' + item.name,
            item.description,
            v.site === i ? 'on' : '',
          ),
        )
        .join('')
      html(
        'survey',
        `<section class="settlement panel">
       <div class="settlement-intro"><b>${m.seats > 1 ? 'P' + m.owner + ' · ' : ''}${!v.plant ? 'Explore' : 'Found your Heart'}</b><small>${info}</small></div>
       ${!seat.planted && !pending ? '<div class="suggestions">' + preset + '</div>' : ''}
       <div class="settlement-actions">
       ${btn('findScout', image('knell', true), 'Center on Knell', 'find-scout')}
       ${
         seat.planted
           ? btn('map', 'Map')
           : pending
             ? btn('unclaim', 'Cancel route')
             : btn('roam', v.plant ? 'Walk' : 'Place Heart', 'Switch between exploration and settlement') +
               (v.plant
                 ? btn(
                     'claim',
                     'Settle · Free',
                     'Walk here and found your crypt',
                     chosen?.ok ? 'primary' : 'unfunded',
                   )
                 : btn('map', 'Map'))
       }
       </div></section>`,
      )
      return true
    }
    if (this.surveyActive) {
      this.surveyActive = false
      v.claim = undefined
      v.plant = false
      v.site = 0
      g.resize()
      el('survey').replaceChildren()
      a.fly(m.crypt, a.combat, false)
      g.save()
    }
    html('claimed', '<span>Forts </span>' + w.captured.filter(Boolean).length + '/4')
    if (m.seats > 1)
      html(
        'seat-switch',
        btn(
          'team',
          '<span style="color:' + colors[m.owner - 1] + '">P' + m.owner + ' ▾</span>',
          'Switch keepers',
        ),
      )
    return false
  }
  surveyTap(p: Point) {
    const g = this.g,
      m = g.m
    const v = g.v,
      a = g.a
    if (!m.exploring) return false
    const seat = m.state.war!.seats[m.owner - 1]
    if (seat.planted || seat.claim) return true
    if (p.x < 0 || p.y < 0 || p.x >= m.world.n || p.y >= m.world.n) return true
    if (v.plant) {
      const closest = m.world.sites.findIndex((q) => within(p, q, a.overview ? Math.min(9, 15 / a.z) : 1.1))
      v.site = closest
      v.claim = m.survey(closest >= 0 ? m.world.sites[closest] : p)
      if (a.z < a.build * 0.8) a.fly(v.claim, a.build)
    } else if (a.overview || a.z < 8) {
      a.fly(p, a.build)
    } else {
      if (g.send('move', { ids: [m.hero.id], ...p })) a.fly(m.hero, a.combat, true)
    }
    g.hud()
    return true
  }
  firstHint() {
    if (!this.intro) return ''
    const s = this.g.m.state
    if (s.wave > 3) return ''
    if (!s.units.some((u) => this.g.m.owns(u) && TOWERS.includes(u.kind)))
      return 'Defend the Heart. Build a tower by the marked road.'
    if (!s.units.some((u) => u.kind === 'outpost')) return 'Try Forts → Assault → Plan next post to expand.'
    if (!s.units.some((u) => isTroop(u.kind) && u.owner === this.g.m.owner))
      return 'Train a troop from your hand at a Lantern Post. Set a rally point to send it ahead.'
    if (!s.war!.captured.includes(true) && s.wave <= 3)
      return 'Open Forts and choose Assault. Take a squad into the ward.'
    return ''
  }
  encounter() {
    const g = this.g,
      m = g.m,
      a = g.a,
      w = m.state.war!
    if (g.info || a.overview || g.v.showRoutes || m.exploring || a.z < 7) return ''
    for (let i = 0; i < w.bosses.length; i++) {
      const u = m.unitByID(w.bosses[i])
      if (!u?.hp || !m.visible(u)) continue
      const p = a.screen(u)
      if (p.x < -36 || p.y < -36 || p.x > a.w + 36 || p.y > a.h + 36) continue
      const tactic = !m.assaulting(i)
        ? 'Enter the ward'
        : u.windup
          ? ['Sidestep the charge', 'Move diagonally', 'Close in or back away', 'Find the gap'][i]
          : campArmor(m.state, i) && !u.marked
            ? 'Camp armor · ' + campArmor(m.state, i) + '%'
            : ['Clear the shield line', 'Focus Acolytes', 'Avoid the outer ring', 'Watch for golden arcs'][i]
      return (
        '<span class="fort-vitals" style="--tone:' +
        FORTS[i].tint +
        '"><b>' +
        DEFS[u.kind].name +
        ' · ' +
        pct(u) +
        '</b><span class="siege-bar"><i style="width:' +
        pct(u) +
        '"></i></span><span>' +
        tactic +
        '</span></span>'
      )
    }
    return ''
  }
  switchTo(id: number) {
    const g = this.g,
      m = g.m
    if (!m.selectSeat(id)) return
    g.select([m.hero.id], false)
    g.v.claim = undefined
    g.v.site = -1
    g.v.plant = m.exploring
    g.cardKey = ''
    g.a.back = undefined
    if (m.exploring) g.a.fly(m.world.frontier!.spawn, g.a.fit)
    else g.a.fly(m.hero, g.a.combat, true)
    this.toast('Keeper ' + id + ' · ' + seatName(id))
    g.save()
    g.hud()
  }
  private show(tab: string, keep = false) {
    const g = this.g
    if (!g.paused) g.pause()
    const old = el('menu').querySelector('.book-content')?.scrollTop ?? 0
    this.tab = tab
    el('menu').innerHTML = frontMenu(g.m, tab, this.chosen)
    if (keep) el('menu').querySelector('.book-content')!.scrollTop = old
  }
  private close() {
    if (this.g.paused) this.g.pause()
    this.tab = ''
  }
  private selectActive() {
    if (!this.chosen.length) {
      this.toast('Select troops first')
      return false
    }
    this.close()
    const g = this.g
    g.select(this.chosen.slice())
    if (g.a.overview && g.unit) g.a.fly(g.unit, g.a.build)
    return true
  }
  act(id: string) {
    const g = this.g,
      m = g.m,
      s = m.state,
      w = s.war,
      a = g.a,
      v = g.v
    if (g.over || v.scouting || g.review) return false
    if (m.exploring) {
      if (
        [
          'copy',
          'pause',
          'exit',
          'retry',
          'motion',
          'debug',
          'low',
          'map',
          'z+',
          'z−',
          'help',
          'back',
        ].includes(id) ||
        id.startsWith('guide')
      )
        return false
      if (g.paused) return true
      const seat = w!.seats[m.owner - 1]
      if (/^card[0-3]$/.test(id)) id = 'suggest' + id.slice(-1)
      if (id === 'cancel' && seat.claim) id = 'unclaim'
      if (id === 'roam' || id === 'cancel') {
        v.plant = id === 'cancel' || !v.plant
        v.claim = undefined
        v.site = -1
        if (!v.plant) a.fly(m.hero, a.combat, true)
      }
      if (id === 'hero' || id === 'findScout') a.fly(m.hero, a.combat, true)
      if (id.startsWith('switch')) this.switchTo(Number(id.slice(6)))
      if (id.startsWith('suggest') && !seat.planted && !seat.claim) {
        const i = Number(id.slice(7))
        v.plant = true
        v.site = i
        v.claim = m.survey(m.world.sites[i])
        a.fly(v.claim, a.build)
      }
      if (id === 'claim' || id === 'confirm') {
        if (!v.claim) this.toast('Tap ground or choose a suggestion first')
        else if (g.send('claim', { x: v.claim.x, y: v.claim.y })) {
          this.pendingKeeper = m.owner
          a.fly(m.hero, a.combat, true)
        }
      }
      if (id === 'unclaim' && g.send('unclaim')) this.pendingKeeper = 0
      g.hud()
      return true
    }
    if (id === 'hideTip') {
      this.intro = false
      g.save()
      g.hud()
      return true
    }
    if (id === 'pause') this.tab = ''
    if ((id === 'tactics' || id === 'fieldOrders') && s.version < 5) {
      this.toast('New squad orders are available in new matches')
      return true
    }
    if (
      id === 'tactics' ||
      id === 'fieldOrders' ||
      (w && ['team', 'campaign', 'posts', 'charted'].includes(id))
    ) {
      if (!g.paused || !this.tab)
        this.chosen = v.selected.filter((id) => {
          const u = m.unitByID(id)
          return u && u.hp && m.owns(u) && isTroop(u.kind)
        })
      this.show(id === 'fieldOrders' ? 'tactics' : id)
      return true
    }
    if (id === 'clearTactic') {
      g.select([m.hero.id], false)
      g.hud()
      return true
    }
    if (!g.paused && !id.startsWith('recall') && !id.startsWith('remember') && !id.startsWith('recruit'))
      return false
    if (/^recruit\d+$/.test(id) && w) {
      this.show(id)
      return true
    }
    if (id.startsWith('remember') || id.startsWith('recall')) {
      const i = Number(id.at(-1))
      if (id.startsWith('remember')) {
        const ids = g.paused ? this.chosen : v.selected
        if (g.send('group', { index: i, ids })) {
          g.save()
          this.toast('Squad ' + (i + 1) + ' saved')
          if (g.paused) this.show('tactics', true)
        }
      } else {
        const group = m.company.groups[i].filter((k) => m.unitByID(k)?.hp)
        if (!group.length) {
          this.toast('This squad is empty')
          return true
        }
        this.chosen = group
        if (this.selectActive() && g.unit) a.fly(g.unit, a.build)
        g.hud()
      }
      return true
    }
    if (!g.paused || !this.tab || !el('menu').querySelector('.war-room')) return false
    if (
      usesCardEconomy(s) &&
      this.tab.startsWith('recruit') &&
      (id === 'refresh' || /^postPin[0-3]$/.test(id))
    ) {
      const kind = s.choices[Number(id.slice(-1))]
      if (g.send(id === 'refresh' ? 'refresh' : 'pin', id === 'refresh' ? {} : { kind })) {
        this.show(this.tab, true)
        g.hud()
        g.save()
      }
      return true
    }
    if (id.startsWith('switch')) {
      this.close()
      this.switchTo(Number(id.slice(6)))
      return true
    }
    if (id.startsWith('form-')) {
      g.send('formation', { formation: id.slice(5) as Formation })
      g.save()
      this.show('tactics', true)
      return true
    }
    if (id.startsWith('sel')) {
      const troops = s.units.filter((u) => m.owns(u) && u.hp > 0 && isTroop(u.kind))
      if (id === 'selAll') this.chosen = troops.map((t) => t.id)
      else if (id === 'selClose') this.chosen = troops.filter((t) => within(t, m.hero, 14)).map((t) => t.id)
      else if (id === 'selNone') this.chosen = []
      else {
        const set = troops.filter((t) => t.kind === id.slice(4)).map((t) => t.id)
        this.chosen = set.every((i) => this.chosen.includes(i))
          ? this.chosen.filter((i) => !set.includes(i))
          : [...new Set([...this.chosen, ...set])]
      }
      this.show('tactics', true)
      return true
    }
    if (id.startsWith('issue-')) {
      const mode = id.slice(6)
      if (!this.selectActive()) return true
      if (mode === 'guard' || mode === 'hold') {
        g.send(mode, { ids: v.selected })
        this.toast(mode === 'guard' ? 'Guarding this position' : 'Holding position')
      } else {
        g.info = false
        g.nextOrder = mode
        this.notice =
          mode === 'attack'
            ? 'Choose an enemy'
            : mode === 'patrol'
              ? 'Tap the other end of the patrol'
              : mode === 'march'
                ? 'Attack move · Tap a destination'
                : 'Tap a destination'
      }
      g.hud()
      return true
    }
    if (!w) return false
    if (id.startsWith('place-')) {
      const k = id.slice(6) as Kind
      if (!buildListFor(s).includes(k)) return true
      this.close()
      g.clear()
      g.info = false
      v.building = k
      const center = a.overview ? m.hero : a
      if (a.z < a.build * 0.75) a.fly(center, a.build)
      a.follow = false
      g.preview({ x: center.x + 3, y: center.y })
      g.hud()
      return true
    }
    const f = m.world.frontier!
    if (/^(stage|raid-)\d$/.test(id)) {
      this.show(id)
      return true
    }
    if (/^extend[0-3]$/.test(id)) {
      const i = Number(id.slice(-1))
      const spot = planPost(m, i)
      if (!spot) {
        this.toast(
          s.reform
            ? 'Wait for Knell to reform'
            : s.jobs.length >= 24
              ? 'Construction queue full'
              : 'No legal link here. Try scouting another approach.',
        )
        return true
      }
      this.close()
      g.clear()
      v.building = 'outpost'
      v.preview = spot
      g.pinned = true
      a.fly(spot, a.build)
      g.hud()
      this.toast(
        'Toward ' +
          FORTS[i].name +
          (g.mouseControls ? ' · Enter to build · Shift-click to adjust' : ' · Confirm or adjust the site'),
      )
      return true
    }
    if (id.startsWith('dispatch')) {
      const index = Number(id.charAt(8)),
        choice = id.slice(9)
      const camp = this.tab.startsWith('raid-')
      const dest = camp ? f.camps[index] : f.keeps[index]
      const ids =
        choice === 'hero'
          ? [m.hero.id]
          : s.units
              .filter(
                (t) =>
                  m.owns(t) &&
                  t.hp &&
                  isTroop(t.kind) &&
                  (choice === 'all' ||
                    (choice === 'chosen' ? this.chosen.includes(t.id) : within(t, dest, 42))),
              )
              .map((t) => t.id)
      if (!ids.length) {
        this.toast('No troops available')
        return true
      }
      if (choice !== 'hero' && document.querySelector<HTMLInputElement>('#lead-with-knell')?.checked)
        ids.push(m.hero.id)
      if (g.send('march', { ids, ...dest })) {
        this.close()
        g.select(ids, false)
        v.order = dest
        g.orderTime = performance.now()
        a.fly(dest, Math.max(a.district, 9))
        this.toast(ids.length + ' marching · ' + (camp ? 'Patrol camp' : FORTS[index].name))
      }
      return true
    }
    if (id.startsWith('visitFort')) {
      this.close()
      g.clear()
      a.fly(f.keeps[Number(id.slice(9))], a.build)
      return true
    }
    if (id.startsWith('walkLand') || id.startsWith('viewLand')) {
      const dest = m.world.outposts[Number(id.slice(8))]
      if (id.startsWith('walk')) {
        const aim = this.nearSite(dest)
        if (!aim) {
          this.toast('No open approach')
          return true
        }
        if (!g.send('march', { ids: [m.hero.id], ...aim })) return true
      }
      this.close()
      g.select([m.hero.id], false)
      if (id.startsWith('walk')) a.fly(m.hero, Math.max(9, a.district), true)
      else a.fly(dest, a.build)
      return true
    }
    if (/^(locateBase|restore|travel|automatic|stopDrill|setFlag|dropFlag|raise-)/.test(id)) {
      const code = Number(id.match(/\d+/)?.[0]),
        u = m.unitByID(code)
      if (!u) return true
      if (id.startsWith('locate')) {
        this.close()
        g.select([u.id])
        a.fly(u, a.build)
        return true
      }
      if (id.startsWith('restore') || id.startsWith('travel')) {
        const travel = id.startsWith('travel')
        if (g.send(travel ? 'warp' : 'rebuild', { id: u.id })) {
          this.close()
          g.select([m.hero.id], false)
          a.fly(travel ? m.hero : u, a.build, travel)
        }
        return true
      }
      if (id.startsWith('dropFlag')) {
        if (g.send('postRally', { id: u.id, clear: true })) {
          this.show('recruit' + u.id, true)
          g.save()
        }
        return true
      }
      if (id.startsWith('setFlag')) {
        this.close()
        g.select([u.id], false)
        this.training = u.id
        a.fly(u, a.build)
        this.notice = 'Choose a rally point for new recruits'
        g.hud()
        return true
      }
      const success = id.startsWith('raise-')
        ? g.send('train', { id: u.id, kind: id.split('-')[2] as Kind })
        : g.send(id.startsWith('automatic') ? 'autoGuard' : 'cancelTrain', { id: u.id })
      if (success) {
        if (id.startsWith('raise-')) {
          this.close()
          // The compact inspector covers the hand. Return to the field
          // so the newly reserved card can open or cancel this order.
          if (usesCardEconomy(s)) g.select([m.hero.id], false)
          else g.select([u.id])
          this.toast('Training ' + DEFS[u.drill!.kind].name)
        } else this.show('recruit' + u.id, true)
        g.save()
        g.hud()
      }
      return true
    }
    return false
  }
  private nearSite(p: Point) {
    const m = this.g.m
    for (let r = 0; r <= 4; r++)
      for (let y = -r; y <= r; y++)
        for (let x = -r; x <= r; x++) {
          if (Math.max(Math.abs(x), Math.abs(y)) !== r) continue
          const q = { x: p.x + x, y: p.y + y }
          if (within(q, p, 4.8) && m.nav.dist(q, m.nav.fields[0]) >= 0) return q
        }
  }
  flag(p: Point) {
    const g = this.g
    if (g.send('postRally', { id: this.training, ...p })) {
      this.training = 0
      this.notice = ''
      g.v.marker = undefined
      g.info = true
      g.hud()
      g.save()
      this.toast('Recruits will advance to the flag')
    }
  }
}
