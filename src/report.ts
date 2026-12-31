import { btn, image, svg } from './icons'
import { type Result, clockText } from './chronicle'
import { BELLS } from './rites'
import { RELICS } from './progression'
import { type Breakdown } from './ledger'
import { DEFS } from './units'
import { FORTS } from './frontier'
import { seatName, colors } from './conquest'
const n = (value: number) => Math.round(value).toLocaleString('en-US')
const categories = [
  {
    name: 'Damage',
    color: '#ffb578',
    value: (r: Breakdown) => r.damage,
    detail: (r: Breakdown) => n(r.kills) + ' kills',
    info: 'Enemy health and shields removed. Excess damage is excluded.',
  },
  {
    name: 'Taken',
    color: '#ef9cb9',
    value: (r: Breakdown) => r.taken,
    detail: (r: Breakdown) => n(r.alive) + ' / ' + n(r.built) + ' active',
    info: 'Damage sustained by allies after armor, including hits absorbed by shields.',
  },
  {
    name: 'Support',
    color: '#84f3d0',
    value: (r: Breakdown) => r.healing + r.shield,
    detail: (r: Breakdown) => n(r.healing) + ' HP · ' + n(r.shield) + ' shield',
    info: 'Health restored and shields granted by units. Excess healing and bell songs are excluded.',
  },
  {
    name: 'Income',
    color: '#fbda88',
    value: (r: Breakdown) => r.bone,
    detail: (r: Breakdown) => n(r.alive) + ' / ' + n(r.built) + ' active',
    info: 'Bone from Hearts, Vaults and Lantern Posts. Other earnings include rewards and Hearths.',
  },
]
export function battleReport(s: Result, category: number, source: number) {
  const stats = s.report!
  const group = categories[category] || categories[0]
  const rows = stats.rows
    .filter((r) => Object.hasOwn(DEFS, r.kind) && group.value(r) > 0)
    .sort((a, b) => group.value(b) - group.value(a))
  const total = rows.reduce((sum, t) => sum + group.value(t), 0)
  const c = stats.campaign
  const expedition = c
    ? `<section class="march-log">
    <h3>Conquest · ${n(s.claims ?? 0)} / 4</h3>
    <p>${n(c.sites)} / ${n(c.available)} sites visited · ${n(c.camps)} patrol camps cleared</p>
    ${c.victories
      .map((v) => {
        const t = FORTS[v.fort]
        return t
          ? '<div>' +
              image('fort' + Number(v.fort)) +
              '<b>' +
              t.name +
              '</b><small>' +
              t.signal +
              ' · ' +
              clockText(v.tick) +
              '</small></div>'
          : ''
      })
      .join('')}
    ${c.keepers.length > 1 ? '<h3>Allied keepers</h3>' + c.keepers.map((k, i) => '<div><b style="color:' + colors[i] + '">' + seatName(i + 1) + '</b><small>' + n(k.kills) + ' slain · ' + n(k.damage) + ' damage · ' + n(k.support) + ' support · Heart ' + n(k.heart) + '%</small></div>').join('') + '<h3>' + seatName(stats.keeper) + ' · Rites and relics</h3>' : ''}
    </section>`
    : ''
  const trees = BELLS.map((b, i) => {
    const bearer = stats.bonds.find((x) => x.index === i)
    return `<div style="--bell:${b.color}"><b>${b.icon} ${b.name} · ${Number(stats.ranks[i])}</b><small>${bearer && Object.hasOwn(DEFS, bearer.kind) ? DEFS[bearer.kind].name : 'No bearer'}</small></div>`
  }).join('')
  const relics = stats.relics
    .map((i) => RELICS[i])
    .filter(Boolean)
    .map((t) => '<span>' + svg(t.icon) + t.name + '</span>')
    .join('')
  const entries = rows
    .map((t) => {
      const part = (100 * group.value(t)) / total
      return `<article class="contribution">${image(t.kind)}
    <div><header><b>${DEFS[t.kind].name}${t.built > 1 ? ' × ' + n(t.built) : ''}</b><strong>${n(group.value(t))}</strong></header>
    <div class="ratio"><i style="width:${part.toFixed(3)}%"></i></div>
    <footer><small>${group.detail(t)}</small><small>${part < 0.1 ? '&lt;0.1' : Number(part.toFixed(1))}%</small></footer></div></article>`
    })
    .join('')
  return `<section class="modal book battle-report" style="--inkline:${group.color}" aria-label="Battle report">
  <div class="book-head"><h2>Battle Report</h2>${source >= 0 ? btn('history', 'Back') : btn('dismissDesk', 'Close')}</div>
  <div class="report-brief"><b>${s.eclipse ? 'Eclipse · ' : ''}Wave ${n(s.wave)} · ${clockText(s.tick)}</b><span>${n(s.slain)} slain · ${n(s.diverted)} diverted</span></div>
  <div class="tabs">${categories.map((t, i) => btn('tabReport' + i, t.name, '', i === category ? 'on' : '')).join('')}</div>
  <section class="book-content">
   <div class="report-total"><b>${group.name} · ${n(total)}</b>${stats.since ? '<small>Since ' + clockText(stats.since) + '</small>' : ''}</div>
   <p>${group.info}</p>
   ${entries || '<div class="no-events">No contributions in this category yet.</div>'}
   ${category === 3 ? '<div class="other-income">Other earnings <b>' + n(Math.max(0, s.earned - total)) + '</b></div>' : ''}
   ${expedition}
   <div class="report-team">${trees}</div>${relics ? '<div class="report-relics">' + relics + '</div>' : ''}
   <p>Bone earned ${n(s.earned)} · Bone spent ${n(s.spent)} · ${n(s.built)} built</p>
  </section>
  </section>`
}
