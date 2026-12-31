import type { Match, Unit } from './sim'
import { BASIC, DEFS, DRAW_POOL, LEGACY_EXPANSION, type Kind, isTroop } from './units'

type State = Match['state']
export const CURRENT_RULES = 6
export const RESERVE = 500
export const usesCardEconomy = (s: Pick<State, 'version'>) => s.version >= 6

// New Conquest games have one permanent logistics building. Keep the old
// panel and offers only for matches recorded before the rule change.
const POST: Kind[] = ['outpost']
const FIELD_HAND: Kind[] = [...DRAW_POOL, 'siege', 'mender']
export const buildListFor = (s: State) => (usesCardEconomy(s) ? POST : LEGACY_EXPANSION)
export const poolFor = (s: State) => (s.war && usesCardEconomy(s) ? FIELD_HAND : DRAW_POOL)
export const permanent = (s: State, k: Kind) => BASIC.includes(k) || !!(s.war && buildListFor(s).includes(k))
export const BALLISTA_STEP = 12
export const BALLISTA_MAX = 112
export function buildPrice(s: State, kind: Kind) {
  const base = DEFS[kind].cost
  if (!usesCardEconomy(s) || kind !== 'ballista') return base
  let count = s.jobs.filter((j) => j.kind === kind && !j.repair).length
  for (const u of s.units) if (u.kind === kind && u.owner === (s.viewer ?? 1) && u.hp > 0) count++
  return Math.min(BALLISTA_MAX, base + BALLISTA_STEP * Math.max(0, count - 2))
}
export function campArmor(s: State, fort: number) {
  return usesCardEconomy(s) && s.war && !s.war.camps[fort] && !s.war.captured[fort]
    ? s.eclipse
      ? 50
      : 35
    : 0
}

/** A slot stays in place until the order completes. No refund or severed
 * supply line can become a free draw. Reservations are derived per keeper. */
export function cardOrder(s: State, k: Kind) {
  if (!usesCardEconomy(s) || !s.choices.includes(k)) return
  const job = s.jobs.find((j) => !j.repair && j.kind === k)
  if (job) return { kind: 'build' as const, id: job.id }
  if (s.war && isTroop(k)) {
    const post = s.units.find((t) => t.drill?.kind === k && t.hp > 0 && t.owner === (s.viewer ?? 1))
    if (post) return { kind: 'train' as const, id: post.id }
  }
}
export const availableCard = (s: State, k: Kind) => s.choices.includes(k) && !cardOrder(s, k)
export const canRedraw = (s: State) =>
  s.choices.some((k) => !s.council?.pinned.includes(k) && !cardOrder(s, k))

// Spending is final at completion. Count refundable reservations toward
// the reserve so repeatedly queuing and refunding cannot farm income.
export function committed(s: State) {
  let total = s.jobs.reduce((sum, j) => sum + j.cost, 0)
  if (s.war) for (const t of s.units) if (t.drill && t.owner === (s.viewer ?? 1)) total += t.drill.cost
  return total
}
export function incomeLimit(s: State) {
  return s.war ? 7 + s.war.captured.filter(Boolean).length : 6 + Math.min(2, Math.floor(s.stats.cleared / 4))
}
export function incomeFrom(
  u: Pick<Unit, 'kind' | 'level' | 'linked' | 'path' | 'temper' | 'deposit' | 'bonus'>,
  version = CURRENT_RULES,
) {
  const current = version >= 6
  const extra = (u.temper === 0 ? 2 : 0) + (u.level === 5 ? 1 : 0)
  if (u.kind === 'outpost') {
    const base = (current ? 0 : 1) + (u.level > 1 ? 1 : 0)
    return u.linked ? base + (u.path === 1 ? 2 : 0) + (u.deposit ? 2 : 0) + extra : 0
  }
  if (u.kind === 'crypt')
    return (u.path === 0 ? (current ? 5 : 7) : u.level > 1 ? (current ? 3 : 4) : 2) + extra
  if (u.kind === 'vault')
    return (u.deposit ? 1 : 0) + (u.level === 1 ? 1 : u.path === 0 ? 3 : 2) * (u.bonus ? 2 : 1) + extra
  return 0
}
