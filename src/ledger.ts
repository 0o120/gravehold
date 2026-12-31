import { type Kind } from './units'
import type { Unit, Match } from './sim'

// One row per defender, indexed by the stable simulation ID. Keep a fallen
// owner's row so its arrows, fires and death bursts can still score.
export type Contribution = {
  kind: Kind
  damage: number
  kills: number
  healing: number
  shield: number
  bone: number
  taken: number
}
export type Ledger = { since: number; rows: Record<number, Contribution> }
export type Breakdown = Contribution & { built: number; alive: number; stars: number }
const empty = (kind: Kind): Contribution => ({
  kind,
  damage: 0,
  kills: 0,
  healing: 0,
  shield: 0,
  bone: 0,
  taken: 0,
})
export function beginLedger(s: Match['state']) {
  s.ledger = { since: s.tick, rows: {} }
  for (const unit of s.units) record(s, unit)
}
export function record(s: Match['state'], u: Unit) {
  if (u.team === 1 && s.ledger && !s.stress) s.ledger.rows[u.id] = empty(u.kind)
}
export function breakdown(m: Match) {
  const byKind = new Map<Kind, Breakdown>()
  for (const [id, row] of Object.entries(m.state.ledger?.rows ?? {})) {
    let t = byKind.get(row.kind)
    if (!t) {
      t = { ...empty(row.kind), built: 0, alive: 0, stars: 0 }
      byKind.set(row.kind, t)
    }
    t.built++
    const u = m.unitByID(Number(id))
    if (u && u.hp > 0) {
      t.alive++
      t.stars = Math.max(t.stars, u.level)
    }
    for (const stat of ['damage', 'kills', 'healing', 'shield', 'bone', 'taken'] as const)
      t[stat] += row[stat]
  }
  return [...byKind.values()].sort((a, b) => b.damage - a.damage || b.kills - a.kills || b.bone - a.bone)
}
export function fieldRecord(m: Match) {
  const s = m.state
  return {
    rows: breakdown(m),
    ranks: s.council?.ranks.slice() ?? [0, 0, 0],
    relics: s.relics?.slice() ?? [],
    bonds: s.units.filter((u) => u.bond !== undefined).map((u) => ({ index: u.bond!, kind: u.kind })),
    since: s.ledger?.since ?? 0,
  }
}
export type RecordSummary = ReturnType<typeof fieldRecord>
