import { btn, cost, image, svg } from './icons'
import { globalKeys, keycap } from './shortcuts'
import { DEFS, role, shortName, type Kind } from './units'
import {
  BELLS,
  RITE_COST,
  RITE_UNLOCKS,
  bondOwner,
  capacity,
  invested,
  nextSeat,
  pinLimit,
  rank,
  redrawCost,
  studyBlocked,
  towerReach,
} from './rites'
import type { Match } from './sim'
import { cardOrder, canRedraw, buildPrice, usesCardEconomy, BALLISTA_MAX, BALLISTA_STEP } from './economy'

type State = Match['state']
export function hand(cards: Kind[], s: State) {
  return cards
    .map((k, i) => {
      const d = DEFS[k],
        price = buildPrice(s, k),
        pinned = s.council!.pinned.includes(k),
        reserved = cardOrder(s, k),
        fixed = i < 2,
        family = role(k)
      const label =
        d.name +
        ' · ' +
        family +
        ' · ' +
        price +
        ' Bone · ' +
        d.description +
        (k === 'ballista' && usesCardEconomy(s)
          ? ' After three, each additional Ballista costs ' +
            BALLISTA_STEP +
            ' more, up to ' +
            BALLISTA_MAX +
            ' Bone.'
          : '') +
        (d.range ? ' Range ' + (d.range + towerReach(s, k)) + '.' : '') +
        (fixed ? ' Always available.' : pinned ? ' Pinned.' : ' Replaced on use.')
      return btn(
        'card' + i,
        `${pinned ? svg('pin') : fixed ? '<i class="permanent">∞</i>' : ''}${image(k)}<strong>${shortName(k)}</strong><small>${reserved ? (reserved.kind === 'train' ? 'At post' : 'Queued') : cost(price)}</small>`,
        reserved
          ? d.name +
              ' · ' +
              (reserved.kind === 'train' ? 'Training at a Lantern Post' : 'In the build queue') +
              '. Manage order.'
          : label,
        'card ' +
          family.toLowerCase() +
          (fixed ? ' fixed' : '') +
          (pinned ? ' pinned' : '') +
          (reserved ? ' reserved' : ''),
        String(i + 1),
      )
    })
    .join('')
}
// The button is kept when the price changes, even if it happens between
// pointer-down and pointer-up. Phones place it on the utility row.
export function handControls(m: Match, portrait: boolean) {
  const s = m.state,
    costNow = redrawCost(s),
    free = costNow === 0,
    limit = pinLimit(s)
  let roll = document.getElementById('roll')
  if (!roll) {
    roll = document.createElement('button')
    roll.id = 'roll'
    roll.dataset.act = 'refresh'
    roll.setAttribute('aria-keyshortcuts', globalKeys.refresh)
    roll.innerHTML = keycap(globalKeys.refresh) + svg('refresh') + '<strong>Roll</strong><small></small>'
  }
  const ready = canRedraw(s)
  const key = [costNow, limit, s.council!.pinned.length, ready].join(':')
  if (roll.dataset.key !== key) {
    roll.lastElementChild!.innerHTML = !ready ? 'Held' : free ? 'Free' : cost(costNow)
    roll.dataset.key = key
    const hint = !ready
      ? 'All cards are pinned or in use'
      : 'Reroll available cards (F) · ' +
        (free ? 'Free' : costNow + ' Bone') +
        ' · Costs reset after each wave. Pin up to ' +
        limit +
        ' rotating ' +
        (limit === 1 ? 'card.' : 'cards.')
    roll.title = hint
    roll.setAttribute('aria-label', hint)
  }
  roll.classList.toggle('poor', !ready || s.bone < costNow)
  const parent = document.getElementById(portrait ? 'tools' : 'kit')!
  if (roll.parentElement !== parent) {
    if (portrait) parent.prepend(roll)
    else parent.append(roll)
  }
  const b = document.querySelector<HTMLButtonElement>('#tools [data-act="rites"]')!
  const available = capacity(s) - invested(s),
    canBuy = BELLS.some((_, i) => !studyBlocked(s, i))
  const badge = b.lastElementChild!
  if (badge.textContent !== String(available)) badge.textContent = String(available)
  badge.toggleAttribute('hidden', !available)
  b.classList.toggle('learnable', canBuy)
}
export function riteMenu(m: Match, confirm = -1) {
  const s = m.state,
    used = invested(s),
    room = capacity(s),
    next = nextSeat(s)
  const slots = RITE_UNLOCKS.map(
    (at, i) =>
      `<i class="${i < used ? 'spent' : i < room ? 'empty' : 'locked'}" title="${i < used ? 'Learned' : i < room ? 'Available' : 'After wave ' + at}"></i>`,
  ).join('')
  const left = room - used
  const note = left + ' open' + (next ? ' · +1 after wave ' + next : ' · ' + used + ' of 6 learned')
  const columns = BELLS.map((b, i) => {
    const r = rank(s, i),
      owner = bondOwner(s, i)
    const steps = b.steps
      .map(
        (step, j) =>
          `<li class="${j < r ? 'learned' : j === r ? 'upcoming' : ''}"><i>${j < r ? '✓' : j + 1}</i><div><strong>${step.name}</strong><p>${step.description}</p></div></li>`,
      )
      .join('')
    const block = studyBlocked(s, i)
    const name = b.steps[r]?.name
    const learn =
      r === 3
        ? '<div class="completed">✦ All rites learned</div>'
        : confirm === i && !block
          ? `<div class="confirm-rite">${btn('study-' + i, 'Learn ' + cost(RITE_COST[r]), 'Confirm ' + name, 'primary')}${btn('ritesBack', 'Cancel')}</div>`
          : btn(
              'learn-' + i,
              'Learn ' + cost(RITE_COST[r]),
              'Learn ' + name + ' · ' + RITE_COST[r] + ' Bone' + (block ? ' · ' + block : ''),
              block ? 'dim-rite' : 'study',
            )
    const status = owner
      ? 'Bound to ' + DEFS[owner.kind].name
      : r < 2
        ? 'Requires two ' + b.name + ' rites'
        : s.stats.cleared < 4
          ? 'Unlock after wave 4'
          : 'Bond available'
    return `<article class="rite-tree" style="--bell:${b.color}">
   <header>${image('bell' + i)}<div><h3>${b.name}</h3><small>${b.theme}</small></div><b>${r} / 3</b></header>
   <ol>${steps}</ol>
   <div class="rite-action">${learn}<small>${r === 3 ? '' : block || (confirm === i ? name + ' · Permanent' : name)}</small></div>
   <footer><strong>★★★★★ &nbsp; ${b.name} bond</strong><p>${b.bond}</p><small>${status}</small></footer>
  </article>`
  }).join('')
  return `<div class="modal book sanctuary" role="dialog" aria-label="Bell Rites">
 <div class="book-head"><h2>Bell Rites</h2>${cost(s.bone)}${btn('pause', 'Resume', 'Return to the field', 'primary')}</div>
 <div class="rite-budget"><span>${slots}</span><b>${note}</b></div>
 <section class="book-content">
 <p class="oath-info">Choose up to six permanent rites this match. Reach rank three for a specialty or split 2 / 2 / 2 to unlock all three bonds.</p>
 <div class="rite-grid">${columns}</div>
 <p class="oath-info">After wave 4, each bell can crown one four-star ally. Its aura reaches 7 tiles, or 14 while that bell sings.</p>
 <div class="council-ledger">${svg('bone')} +${m.incomeRate()}/s · ${m.outposts()} outposts held${rank(s, 2) ? ' · +' + m.hearthIncome() + '/s from Hearths' : ''}</div>
 </section></div>`
}
