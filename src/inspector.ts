import { DEFS, HZ, reach, type Unit, type Match } from './sim'
import {
  aimable,
  PRIORITIES,
  relicCount,
  power,
  incomeFrom,
  nextTier,
  interval,
  specialization,
  masteries,
  blastRadius,
  jumps,
  pierces,
  pulses,
  chill,
  armor,
  hexPower,
  rideLength,
  beamMax,
  ravenCount,
  burnPower,
  moveSpeed,
  duration,
  chimePower,
} from './progression'
import {
  BELLS,
  forgePaths,
  hasAura,
  bondBlocked,
  bondRadius,
  refitSeconds,
  travelTime,
  nextLabel,
} from './rites'
import { supplyRadius, links, guardCycle, guardCapacity, commandPost, seatName } from './conquest'
import { activity, interceptLimit, interceptRange } from './intent'
import { role } from './units'
import { usesCardEconomy, campArmor } from './economy'
import { btn, keyBtn, cost, image, seconds } from './icons'

export type InspectMode = 'stats' | 'details' | 'salvage' | 'mastery' | 'temper' | 'bond' | 'release' | 'fold'
const amount = (x: number) => Number(x.toFixed(2))
const star = (level: number) =>
  `<span class="rank" aria-label="Level ${level} of 5">${'★'.repeat(level)}<i>${'★'.repeat(5 - level)}</i></span>`
const stat = (name: string, value: string | number, after?: string | number) =>
  `<div class="metric"><small>${name}</small><strong>${value}${after !== undefined && after !== value ? '<span> → ' + after + '</span>' : ''}</strong></div>`

export function shortfall(m: Match, bone: number) {
  const b = bone - m.state.bone
  return b > 0 ? 'Need ' + b + ' more Bone.' : ''
}
function goldBtn(id: string, title: string, bone: number, m: Match, style = 'primary', block = '') {
  const need = block || shortfall(m, bone)
  return keyBtn(
    id,
    title + cost(bone),
    title + ' · ' + bone + ' Bone' + (need ? ' · ' + need : ''),
    need ? 'insufficient' : style,
  )
}
const letter = (u: Unit) => (u.kind === 'beacon' ? '%' : '')
const effect = (u: Unit) =>
  (({ cantor: 'Shield', well: 'Healing', mender: 'Healing', beacon: 'Boost' }) as Record<string, string>)[
    u.kind
  ] || 'Damage'
const speed = (m: Match, u: Unit) => amount(interval(m.board(u.owner), u) / HZ)
function metrics(m: Match, u: Unit) {
  const s = m.board(u.owner),
    d = DEFS[u.kind]
  const metric = (name: string, read: (v: Unit) => string | number) =>
    stat(name, read(u), u.team === 1 && u.level === 1 ? read(nextTier(u)) : undefined)
  if (!d.damage) {
    const health = metric('Max health', (v) => v.maxHp)
    if (u.kind === 'fence') return health + stat('Armor', armor(u)) + stat('Refund', m.price(u).salvage)
    if (u.kind === 'outpost')
      return health + metric('Bone / sec', (v) => incomeFrom(v, s.version)) + metric('Radius', supplyRadius)
    if (u.kind === 'barracks')
      return (
        health +
        metric('Capacity', guardCapacity) +
        stat('Auto', u.disabled ? 'Off' : u.linked ? 'On' : 'Cut off')
      )
    if (u.kind === 'gatehouse')
      return (
        health +
        metric('Recharge', (v) => travelTime(v) + 's') +
        stat('Status', s.council?.warp ? seconds(s.council.warp) : 'Ready')
      )
    return (
      health +
      metric('Bone / sec', (v) => incomeFrom(v, s.version)) +
      (u.kind === 'crypt'
        ? stat('Waves', s.stats.cleared + (s.war ? ' cleared' : ' / 12'))
        : stat('Outpost', u.bonus ? '×2 bonus' : 'None'))
    )
  }
  return (
    metric(effect(u), (v) => power(s, v) + letter(v)) +
    metric('Range', (v) => amount(reach(v, s))) +
    (u.kind === 'beacon' ? stat('Applies to', 'Allies') : metric('Interval', (v) => speed(m, v) + 's'))
  )
}
function property(m: Match, u: Unit) {
  switch (u.kind) {
    case 'outpost':
      return u.linked ? 'Connected' : 'Cut off'
    case 'barracks':
      return 'Garrison'
    case 'siege':
      return 'Siege'
    case 'mender':
      return 'Field medic'
    case 'ballista':
      return 'Pierces ' + pierces(u)
    case 'wisp':
      return jumps(u) + ' targets'
    case 'mortar':
      return 'Blast ' + blastRadius(u)
    case 'well':
      return 'Heals ' + pulses(u)
    case 'frost':
      return chill(u) + '% slow'
    case 'knell':
      return 'Chime ' + (u.path === 0 ? 9 : 14) + 's'
    case 'vault':
      return u.bonus ? 'Outpost' : 'Tithe'
    case 'crypt':
      return 'Stipend'
    case 'beacon':
      return 'Best aura'
    case 'ranger':
      return 'Elite hunter'
    case 'warden':
      return 'Slam'
    case 'cantor':
      return 'Ward'
    case 'guard':
      return 'Stagger'
    case 'reaper':
      return 'Finish below ' + (u.path === 0 ? 35 : 20) + '%'
    case 'rider':
      return 'Charge ' + amount(u.gallop ?? 0) + ' / ' + rideLength(u)
    case 'hexer':
      return 'Mark +' + hexPower(u) + '%'
    case 'organ':
      return 'Diverted ×' + (u.path === 1 ? 3 : 2)
    case 'pyre':
      return 'Burn ' + burnPower(m.board(u.owner), u) + '/s'
    case 'roost':
      return ravenCount(u) + ' ravens'
    case 'lens':
      return 'Focus ' + (u.focusTicks ?? 0) + ' / ' + beamMax(u)
    case 'gatehouse':
      return m.board(u.owner).council?.warp ? 'Recharging' : 'Warp'
    case 'fence':
      return 'Barrier'
    default:
      return ''
  }
}
function perSecond(m: Match, u: Unit) {
  return amount(power(m.board(u.owner), u) / speed(m, u))
}
const strikes = (u: Unit) => !!DEFS[u.kind].damage && !['well', 'mender', 'beacon', 'cantor'].includes(u.kind)
function summaryStats(m: Match, u: Unit) {
  const statline: string[] = [role(u.kind)]
  if (strikes(u)) statline.push(perSecond(m, u) + ' DPS')
  if (armor(u)) statline.push(armor(u) + ' armor')
  if (u.high) statline.push('Ridge +2')
  if (u.team === 1 && DEFS[u.kind].speed && m.state.version >= 5) statline.push(activity(u))
  if (u.boost) statline.push('+' + u.boost + '% beacon')
  BELLS.forEach((b, i) => {
    if (hasAura(u, i))
      statline.push('<span style="color:' + b.color + '">' + b.icon + ' ' + b.name + '</span>')
  })
  if (u.banner && !u.marked && !u.diverted) statline.push('Banner · 40% less damage')
  if (u.kind === 'herald') statline.push(u.marked || u.diverted ? 'Banner silenced' : 'Banner active')
  if (statline.length < 2) return ''
  return '<span class="summary-stats">' + statline.join(' · ') + '</span>'
}
function dossier(m: Match, u: Unit) {
  const s = m.board(u.owner),
    d = DEFS[u.kind],
    price = m.price(u)
  let extra =
    (d.damage ? stat('Max health', u.maxHp) : '') +
    stat('Armor', armor(u)) +
    (d.speed ? stat('Speed', amount(moveSpeed(u)) + ' tiles/s') : stat('Footprint', d.size + ' × ' + d.size))
  if (u.kind === 'crypt') extra += stat(s.war ? 'Clearings' : 'Outposts', m.outposts(u.owner))
  if (u.kind === 'outpost') extra += stat('Next link', links(u) + ' tiles') + stat('Warp', '22s')
  if (u.kind === 'barracks')
    extra +=
      stat('Garrison', u.path === 1 ? 'Wardens' : 'Guards') + stat('Train cycle', seconds(guardCycle(u)))
  if (u.kind === 'gatehouse') extra += stat('Cooldown', travelTime(u) + 's')
  if (u.kind === 'vault') extra += stat('Income', incomeFrom(u, s.version) + '/s')
  if (d.cost)
    extra +=
      stat('Base cost', u.free ? 'Free' : (u.builtFor ?? d.cost)) +
      stat('Build time', amount(duration(s, u.kind) / HZ) + 's') +
      stat('Salvage', price.salvage)
  if (strikes(u)) extra += stat('DPS per target', perSecond(m, u))
  if (u.kind === 'knell') extra += stat('Chime', chimePower(s, u) + ' + ' + chimePower(s, u, true))
  if (s.version >= 5 && u.team === 1 && d.speed) {
    extra +=
      stat('Order', activity(u)) +
      stat('Intercept', interceptRange(u) + ' tiles') +
      stat('Pursuit limit', interceptLimit(u) + ' tiles')
  }
  if (property(m, u)) extra += stat('Trait', property(m, u))
  const log = s.ledger?.rows[u.id]
  if (log) {
    if (strikes(u) || log.damage)
      extra += stat('Total damage', log.damage.toLocaleString('en-US')) + stat('Slain', log.kills)
    if (log.healing || u.kind === 'well' || u.kind === 'mender')
      extra += stat('Restored', log.healing.toLocaleString('en-US'))
    if (log.shield || u.kind === 'cantor') extra += stat('Shields given', log.shield.toLocaleString('en-US'))
    if (log.bone || incomeFrom(u, s.version)) extra += stat('Bone earned', log.bone.toLocaleString('en-US'))
    if (log.taken) extra += stat('Damage taken', log.taken.toLocaleString('en-US'))
  }
  const mastery = specialization(u, s.version),
    temper = u.temper !== undefined ? forgePaths(u.kind)[u.temper] : null
  const bond = u.bond !== undefined ? BELLS[u.bond] : null
  const facts = [
    u.level === 1 || u.team !== 1
      ? d.description
      : u.kind === 'crypt'
        ? m.seats > 1
          ? 'If this Heart falls, any keeper may rebuild it while another stands.'
          : 'The crypt pays your stipend. If it falls, the match ends.'
        : role(u.kind) + ' · ' + (property(m, u) || d.name),
    mastery ? '<b>★★★ ' + mastery.name + '</b> ' + mastery.description : '',
    temper ? '<b>★★★★ ' + temper.name + '</b> ' + temper.description : '',
    bond ? '<b>★★★★★ ' + bond.name + '</b> ' + bond.bond + ' Radius ' + bondRadius(s, u) + '.' : '',
    strikes(u) ? 'DPS uses a single target before armor, splash or special hits.' : '',
    u.team === 1 && u.level < 5
      ? 'Upgrades are instant in preparation.' +
        (refitSeconds(u) ? ' Mid-wave upgrades pause attacks for 2s.' : '')
      : '',
  ].filter(Boolean)
  return (
    '<div class="decisions profile"><div class="readout">' +
    extra +
    '</div><div class="facts">' +
    facts.map((f) => '<p>' + f + '</p>').join('') +
    '</div>' +
    btn('backInfo', 'Back to orders') +
    '</div>'
  )
}
function changes(m: Match, u: Unit, i: number) {
  const v = nextTier(u, i),
    s = m.state
  // Show the star's base gains once and compare the auras separately.
  if (u.level === 4) v.auras = u.auras
  const delta = (title: string, now: number, then: number, suffix = '') =>
    now === then ? '' : title + ' ' + amount(now) + suffix + ' → ' + amount(then) + suffix
  const lines = ['+' + (v.maxHp - u.maxHp) + ' HP']
  if (armor(v) !== armor(u)) lines.push('+' + (armor(v) - armor(u)) + ' armor')
  if (DEFS[u.kind].damage)
    lines.push(
      delta(effect(u), power(s, u), power(s, v), letter(u)),
      delta('Range', reach(u, s), reach(v, s)),
      delta('Interval', speed(m, u), speed(m, v), 's'),
    )
  const now = incomeFrom(u, s.version),
    next = incomeFrom(v, s.version)
  if (next !== now) {
    const { gross, limit } = m.economy()
    lines.push(delta('Bone/s', now, next))
    if (gross + next - now > limit)
      lines.push(gross >= limit ? 'Income at limit' : 'Only +' + (limit - gross) + '/s now')
  }
  if (u.kind === 'outpost')
    lines.push(delta('Radius', supplyRadius(u), supplyRadius(v)), delta('Link', links(u), links(v)))
  if (u.kind === 'barracks')
    lines.push(
      delta('Capacity', guardCapacity(u), guardCapacity(v)),
      delta('Cycle', guardCycle(u) / 20, guardCycle(v) / 20, 's'),
    )
  return lines.filter(Boolean).join(' · ')
}
function branches(m: Match, u: Unit, head: string, mode: InspectMode, trade: boolean) {
  const s = m.state,
    price = m.price(u, trade),
    shortage = shortfall(m, price.upgrade)
  const isBond = mode === 'bond'
  const options = isBond
    ? BELLS.map((b) => ({ name: b.icon + ' ' + b.name, description: b.bond }))
    : mode === 'temper'
      ? forgePaths(u.kind)
      : masteries(u.kind, s.version)!
  const blocked = u.refit ? 'Refitting · ' + seconds(u.refit) : shortage
  const prefix = mode === 'mastery' ? 'special' : mode
  const offers = options
    .map((o, i) => {
      const reason = isBond ? bondBlocked(s, i) : ''
      const status = reason || blocked
      const desc = changes(m, u, i)
      return btn(
        prefix + i,
        '<span class="master-name">' +
          o.name +
          '</span><span class="effect">' +
          o.description +
          '</span>' +
          (isBond
            ? '<span class="requirement">' + (reason || 'Unlocked') + '</span>'
            : '<span class="extra">' + desc + '</span>'),
        o.name + ' · ' + o.description + ' ' + desc + (status ? ' · ' + status : ''),
        'path' + i + (status ? ' unavailable' : ''),
      )
    })
    .join('')
  const refit = s.status === 'wave' && refitSeconds(u) > 0 ? ' · 2s refit' : ''
  return `<section class="panel inspector mastery ${mode === 'mastery' ? '' : mode}" aria-label="${DEFS[u.kind].name} ${mode}">
 ${head}<div class="metrics"><div class="price${blocked ? ' insufficient' : ''}">${trade ? 'Use card ' + (price.slot + 3) : nextLabel(u.level)} · ${cost(price.upgrade)}${refit}</div>${blocked ? '<small class="shortfall" role="status">' + blocked + '</small>' : ''}</div>
 <div class="dismiss">${keyBtn('backInfo', 'Back')}${btn('cancel', '×', 'Close details')}</div>
 <div class="choices">${offers}</div>${isBond ? '<div class="bond-note">' + btn('rites', 'Bell Rites') + '<small>' + changes(m, u, 0) + '<br>One bearer per bell · 7 tiles, 14 during its song</small></div>' : ''}</section>`
}
export function inspect(m: Match, u: Unit, ids: number[], order: string, mode: InspectMode, trade = false) {
  const s = m.state,
    d = DEFS[u.kind],
    friendly = m.owns(u),
    multi = ids.length > 1
  const troops = friendly && d.speed > 0 && u !== m.hero,
    price = m.price(u, trade)
  const selected = multi ? s.units.filter((t) => ids.includes(t.id)) : [u]
  const sum = (key: 'hp' | 'maxHp' | 'shield') => selected.reduce((n, t) => n + t[key], 0)
  const hp = sum('hp'),
    cap = sum('maxHp'),
    shield = sum('shield')
  const title = multi
    ? (friendly ? 'Squad' : u.team === 1 ? seatName(u.owner) + ' squad' : 'Dawn company') +
      ' · ' +
      selected.length
    : d.name
  const icon = '<div class="bust" data-piece="' + u.kind + '"></div>'
  const head = `<div class="identity">${multi ? icon : btn(mode === 'details' ? 'backInfo' : 'details', icon, mode === 'details' ? 'Back to orders' : 'Full stats and abilities', 'profile-link')}
 <div class="vitals"><div class="unit-name"><strong>${title}</strong>${!multi && friendly ? star(u.level) : ''}</div>
 <div class="life"><i><span style="width:${(100 * hp) / cap}%"></span></i><span>${hp} / ${cap}${shield ? ' <b>+' + shield + '</b>' : ''}</span></div></div></div>`
  const dismiss = `<div class="dismiss">${btn('fold', mode === 'fold' ? '⌃' : '⌄', mode === 'fold' ? 'Show stats' : 'Collapse stats')}${btn('cancel', '×', 'Close details')}</div>`
  const stats = multi
    ? stat('Units', ids.length) +
      stat('Wounded', selected.filter((t) => t.hp < t.maxHp).length) +
      stat('Shield', shield)
    : metrics(m, u)
  let description = multi ? (friendly ? 'Command the selected troops.' : 'Enemy group') : d.description
  let actions = ''
  if (u.team === 1 && !friendly) description = '<b>' + seatName(u.owner) + ' · Allied</b> ' + d.description
  if (u.assignment?.type === 'boss')
    description =
      '<b>' +
      (m.assaulting(u.assignment.fort) ? 'Ward broken' : 'Ward · enter the circle') +
      '</b> ' +
      (campArmor(s, u.assignment.fort) ? 'Camp armor ' + campArmor(s, u.assignment.fort) + '%. ' : '') +
      d.description
  const shortage = shortfall(m, price.upgrade)
  if (!multi && friendly) {
    const chosen = specialization(u, s.version),
      cooldown = u.refit ? 'Refitting · ' + seconds(u.refit) : ''
    const lock = u.ability ? 'Finish Last Chime first.' : cooldown
    if (
      (mode === 'mastery' && u.level === 2) ||
      (mode === 'temper' && u.level === 3) ||
      (mode === 'bond' && u.level === 4)
    )
      return branches(m, u, head, mode, trade)
    if (u.level < 5) {
      if (u.level === 1)
        description =
          '<b>Next</b> ' +
          (usesCardEconomy(s) && u.kind === 'crypt' ? 'Fortify and earn 3 Bone/s' : d.upgrade) +
          (d.damage ? ' · +' + (nextTier(u).maxHp - u.maxHp) + ' HP' : '')
      if (u.level === 2) description = '<b>' + property(m, u) + '</b> Choose a mastery.'
      if (u.level === 3) description = '<b>' + chosen?.name + '</b> Choose a temper.'
      if (u.level === 4)
        description = '<b>' + chosen?.name + ' · ' + forgePaths(u.kind)[u.temper!].name + '</b> Bind a bell.'
      const noBell = u.level === 4 && BELLS.every((_, i) => bondBlocked(s, i))
      const why = lock || shortage || (noBell ? 'Check bond requirements.' : '')
      if (price.saving) {
        const number = price.slot + 3
        description = btn(
          'trade',
          `<span>${trade ? '✓ Spend' : 'Use'} card ${number}</span><strong>Save ${cost(price.saving)}</strong>`,
          (trade ? 'Keep ' : 'Use ') + d.name + ' card · ' + price.saving + ' Bone discount',
          'credit' + (trade ? ' on' : ''),
        )
      }
      if (!why && usesCardEconomy(s) && u.level === 1 && ['crypt', 'vault', 'outpost'].includes(u.kind)) {
        const { limit, gross } = m.economy()
        const gain = incomeFrom(nextTier(u), s.version) - incomeFrom(u, s.version)
        if (gain && gross + gain > limit)
          description +=
            '<span class="shortfall">' +
            (gross >= limit ? 'Income at limit.' : 'Only +' + (limit - gross) + '/s at current limit.') +
            '</span>'
      }
      if (why) description += '<span class="shortfall" role="status">' + why + '</span>'
      else if (s.status === 'wave' && refitSeconds(u)) description += ' <b>2s refit</b>'
      actions += goldBtn(
        u.level === 4 ? 'bond' : nextLabel(u.level).toLowerCase(),
        nextLabel(u.level),
        price.upgrade,
        m,
        'primary',
        why,
      )
    } else if (u.bond !== undefined) {
      const b = BELLS[u.bond]
      description =
        '<b style="color:' +
        b.color +
        '">' +
        b.icon +
        ' ' +
        b.name +
        ' · ' +
        bondRadius(s, u) +
        ' tiles</b> ' +
        b.bond
      if (cooldown) description += '<span class="shortfall">' + cooldown + '</span>'
      actions += btn('unbind', 'Unbind', 'Free the ' + b.name + ' bell')
    }
    if ((u === m.crypt && m.hasWaystone()) || u.kind === 'gatehouse') {
      const warp = s.council?.warp
      actions += btn(
        'warp',
        warp ? 'Warp ' + seconds(warp) : 'Warp',
        'Warp Knell to ' + d.name,
        warp || s.jobs.length || s.reform ? 'insufficient' : '',
      )
    }
    if (commandPost(u))
      actions += btn(
        'recruit' + u.id,
        u.drill ? 'Train ' + seconds(u.drill.left) : u.linked ? 'Train' : 'Cut off',
        'Recruit troops and manage this base',
      )
    if (!d.speed && price.repair)
      actions += s.jobs.some((j) => j.repair === u.id)
        ? keyBtn('stopRepair', 'Cancel repair')
        : goldBtn('repair', 'Repair', price.repair, m, '')
    if (u === m.crypt)
      actions += btn('relics', relicCount(s) ? 'Relic ✦' : 'Relics', 'Inspect or equip relics')
    if (u !== m.crypt && u !== m.hero)
      actions += keyBtn('salvage', 'Salvage', 'Salvage for ' + price.salvage + ' Bone', 'subtle')
  }
  if (mode === 'stats' && !multi && !price.saving) description = summaryStats(m, u) + description
  if (mode === 'salvage') {
    description = 'Remove ' + d.name + ' and recover ' + cost(price.salvage) + '?'
    actions = keyBtn('sell', 'Salvage', 'Confirm salvage', 'danger') + keyBtn('backInfo', 'Keep')
  }
  if (mode === 'release' && u.bond !== undefined) {
    description = 'Free the ' + BELLS[u.bond].name + ' bell? Return to ★★★★ with no refund.'
    actions = btn('release', 'Unbind', '', 'danger') + keyBtn('backInfo', 'Keep')
  }
  const targeting = aimable(u.kind) && friendly && !multi && mode === 'stats'
  const stance =
    s.version < 5 || order !== 'move'
      ? order
      : ['guard', 'patrol', 'march', 'auto'].includes(u.order)
        ? 'tactics'
        : u.order
  const commands = targeting
    ? '<div class="troop-actions targeting"><span class="rule">Target</span>' +
      PRIORITIES.slice(0, s.eclipse ? 4 : 3)
        .map((x, i) =>
          btn(
            'priority' + i,
            i === 0 && u.kind === 'lens' ? 'Lock' : i === 0 && u.kind === 'roost' ? 'Wounded' : x,
            [
              u.kind === 'roost'
                ? 'Lowest remaining health'
                : u.kind === 'lens'
                  ? 'Stay on one enemy while in range'
                  : 'Closest enemy',
              'Closest to the crypt',
              'Highest remaining health',
              'Active Heralds first, then nearest',
            ][i],
            (u.priority ?? 0) === i ? 'on' : '',
          ),
        )
        .join('') +
      '</div>'
    : troops && mode === 'stats'
      ? '<div class="troop-actions">' +
        (s.version >= 5
          ? ['move', 'hold', 'attack', 'rally', 'tactics']
          : ['move', 'hold', 'attack', 'rally']
        )
          .map((k) => keyBtn(k, k[0].toUpperCase() + k.slice(1), '', stance === k ? 'on' : ''))
          .join('') +
        '</div>'
      : ''
  const body =
    mode === 'details'
      ? dossier(m, u)
      : `<div class="decisions"><div class="tip">${description}</div>${actions ? '<div class="purchases">' + actions + '</div>' : ''}</div>${commands}`
  return `<section class="panel inspector ${mode} ${friendly ? '' : 'hostile'}" aria-label="${title} details">
 ${head}${dismiss}${mode === 'fold' ? '' : '<div class="metrics">' + stats + '</div>' + body}
 </section>`
}

// Health, prices and readiness can change between pointer-down and pointer-up.
// Keep buttons and their focus in the DOM during those updates.
function updateNode(old: Node, next: Node) {
  if (
    old.nodeType !== next.nodeType ||
    old.nodeName !== next.nodeName ||
    (old instanceof HTMLButtonElement && old.dataset.act !== (next as HTMLButtonElement).dataset.act)
  ) {
    old.parentNode!.replaceChild(next, old)
    return
  }
  if (old.nodeType === Node.TEXT_NODE) {
    if (old.nodeValue !== next.nodeValue) old.nodeValue = next.nodeValue
    return
  }
  if (!(old instanceof Element) || !(next instanceof Element)) return
  for (const a of [...old.attributes]) if (!next.hasAttribute(a.name)) old.removeAttribute(a.name)
  for (const a of next.attributes) if (old.getAttribute(a.name) !== a.value) old.setAttribute(a.name, a.value)
  if (old.hasAttribute('data-piece')) return
  const prev = [...old.childNodes],
    current = [...next.childNodes]
  for (let i = 0; i < Math.max(prev.length, current.length); i++) {
    if (!prev[i]) old.append(current[i])
    else if (!current[i]) prev[i].remove()
    else updateNode(prev[i], current[i])
  }
}
let lastMarkup = ''
export function renderContext(markup: string) {
  const el = document.getElementById('context')!
  if (markup && el.hasAttribute('data-pressed')) return
  if (markup === lastMarkup && !!markup === el.hasChildNodes()) return
  lastMarkup = markup
  if (!markup) {
    el.replaceChildren()
    return
  }
  const tmp = document.createElement('template')
  tmp.innerHTML = markup
  const next = tmp.content.firstElementChild!
  const prev = el.firstElementChild
  if (prev && prev.className === next.className) updateNode(prev, next)
  else el.replaceChildren(next)
  const bust = el.querySelector<HTMLElement>('[data-piece]')
  if (bust) {
    const kind = bust.dataset.piece!
    if (bust.firstElementChild?.getAttribute('data-kind') !== kind) {
      bust.innerHTML = image(kind)
      bust.firstElementChild!.setAttribute('data-kind', kind)
    }
  }
}
