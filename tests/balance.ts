import { strict as assert } from 'node:assert'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Match, HZ } from '../src/sim'
import { generate } from '../src/map'
import { isTroop } from '../src/units'
import { commander, type Strategy } from './strategy'
import { ai, expedition } from './expedition'

// Compare decisions at the same sites using only ordinary player commands.
// Run the archive and current rules separately to compare income and spending.
const args = process.argv.slice(2)
const classic = args.includes('--classic')
const full = args.includes('--full')
const solo = args.includes('--survival')
const eclipse = args.includes('--eclipse')
const policy = args.includes('--regroup') ? 'regroup' : args.includes('--no-roll') ? 'noRoll' : 'station'
const label = [
  classic ? 'classic' : 'current',
  solo ? 'survival' : policy === 'station' ? 'conquest' : policy,
  eclipse ? 'eclipse' : 'normal',
].join('-')
const seeds = full ? ['ivy', 'lily', 'violet', 'blackthorn', 'crossing', 'nightfall'] : ['ivy', 'lily']
const results: ReturnType<typeof sample>[] = []
mkdirSync('reports', { recursive: true })
function sample(size: number, seed: string, style: Strategy | 'expedition') {
  const version = classic ? 5 : undefined
  const m =
    style === 'expedition'
      ? expedition(size, seed, 1, eclipse, undefined, version)
      : new Match(generate(size, seed), 0, false, version)
  if (eclipse && !m.state.war) assert.equal(m.command('eclipse'), '')
  const think = style === 'expedition' ? ai(m, 1, false, policy) : () => commander(m, style)
  const s = m.state
  const snapshots = []
  let peak = 0,
    peakIncome = 0,
    peakArmy = 0,
    late = 0,
    lateTime = 0,
    timeBelowBallista = 0
  const start = s.tick
  const initial = s.bone
  while (!['won', 'lost'].includes(s.status) && s.tick < 39000) {
    if (s.tick % HZ === 0) {
      think()
      const income = m.incomeRate()
      peakIncome = Math.max(peakIncome, income)
      peakArmy = Math.max(peakArmy, s.units.filter((u) => m.owns(u) && u.hp > 0 && isTroop(u.kind)).length)
      peak = Math.max(peak, s.bone)
      if (s.bone < 64) timeBelowBallista++
      if (s.war ? s.war.captured.filter(Boolean).length >= 2 : s.wave >= 8) {
        late += s.bone
        lateTime++
      }
      if (s.tick % (30 * HZ) === 0)
        snapshots.push({
          t: s.tick / HZ,
          wave: s.wave,
          bone: s.bone,
          income,
          spent: s.stats.spent,
          forts: s.war?.captured.filter(Boolean).length,
        })
    }
    m.step()
  }
  const entries = Object.values(s.ledger!.rows)
  const sources = (kind: string) => entries.filter((t) => t.kind === kind).reduce((a, b) => a + b.bone, 0)
  const count = (a: string) => s.log.filter((x) => x.action === a).length
  const result = {
    map: s.code,
    rules: s.version,
    style,
    eclipse,
    status: s.status,
    wave: s.wave,
    seconds: Math.round((s.tick - start) / HZ),
    forts: s.war?.captured.filter(Boolean).length,
    peakArmy,
    peakIncome,
    peak,
    averageLateBone: lateTime ? Math.round(late / lateTime) : null,
    finalBone: s.bone,
    secondsBelow64: timeBelowBallista,
    earned: s.stats.earned,
    spent: s.stats.spent,
    heart: sources('crypt'),
    posts: sources('outpost'),
    vaults: sources('vault'),
    refresh: count('refresh'),
    train: count('train'),
    upgrades: count('upgrade'),
    stars: s.units.filter((u) => u.level === 5).length,
    savings: s.log.filter((x) => x.action === 'upgrade' && !!x.payload.kind).length,
    snapshots,
  }
  assert.equal(initial + result.earned - result.spent, result.finalBone)
  return result
}
for (const size of [192, 256])
  for (const seed of seeds) {
    const styles: (Strategy | 'expedition')[] = solo ? ['battery', 'company', 'draft'] : ['expedition']
    for (const style of styles) {
      const row = sample(size, seed, style)
      console.log(
        row.map,
        style,
        row.status,
        row.seconds,
        'wave',
        row.wave,
        'forts',
        row.forts ?? '-',
        'peak/s',
        row.peakIncome,
        'earned',
        row.earned,
        'spent',
        row.spent,
        'bank',
        row.finalBone,
        'late',
        row.averageLateBone,
        'rolls',
        row.refresh,
        'recruits',
        row.train,
      )
      results.push(row)
      writeFileSync('reports/balance-' + label + '.json', JSON.stringify(results, null, 2))
    }
  }
