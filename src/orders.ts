import { btn, cost, image } from './icons'
import { DEFS, type Match, type Job } from './sim'
import { jobDuration } from './progression'

/** Group consecutive wall segments under one order without losing per-tile
 * construction and refund state. Only outstanding work is listed or billed. */
export function orders(m: Match, confirm = false) {
  const list: { head: Job; size: number; bone: number }[] = []
  let bones = 0
  for (const job of m.state.jobs) {
    if (!job.batch || list.at(-1)?.head.batch !== job.batch) list.push({ head: job, size: 0, bone: 0 })
    const row = list.at(-1)!
    row.size++
    row.bone += job.cost
    bones += job.cost
  }
  return `<section class="modal book worklist" role="dialog" aria-label="Construction orders">
 <div class="book-head"><h2>Orders</h2><small>${m.state.jobs.length} / 24</small>${btn('pause', 'Resume', '', 'primary')}</div>
 <p>${list.length ? 'Resources are reserved. Cancel unfinished work for a full refund.' : 'Knell has no pending work.'}</p>
 <div class="book-content">${list
   .map(({ head: q, size, bone }, i) => {
     const state = i
       ? 'Waiting'
       : q.progress
         ? Math.floor((100 * q.progress) / jobDuration(m.state, q)) + '% built'
         : m.state.reform
           ? 'Reforming'
           : 'On the way'
     return `<article class="work">${image(q.kind)}<div><b>${q.rebuild ? 'Rebuild · ' : q.repair ? 'Repair · ' : ''}${DEFS[q.kind].name}${size > 1 ? ' × ' + size : ''}</b><small>${state} · ${cost(bone)}</small></div>
   ${btn('locate-' + q.id, 'Find', 'Show order on map')}${btn('refund-' + q.id, 'Cancel', 'Refund unfinished work')}</article>`
   })
   .join('')}</div>
 ${list.length ? (confirm ? '<div class="row">' + btn('dropJobs', 'Refund all ' + cost(bones), '', 'danger') + btn('queue', 'Keep') + '</div>' : btn('cancelJobs', 'Cancel all ' + cost(bones))) : ''}</section>`
}
