import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Match } from '../src/sim'
import { campaign } from './showcase'
const m = campaign(),
  s = m.state
const builds = new Set(s.log.filter((c) => c.action === 'build').map((c) => c.payload.kind))
const verbs = new Set(s.log.map((c) => c.action))
console.log(
  s.tick / 20,
  s.stats,
  s.status,
  s.wave,
  m.crypt.hp,
  'HP',
  s.bone,
  'Bone',
  builds.size,
  'blueprints',
)
assert.equal(s.status, 'won')
assert.equal(s.stats.kills, s.stats.spawned)
assert.equal(s.stats.cleared, 12)
const records = Object.values(s.ledger!.rows)
assert.equal(
  records.reduce((n, row) => n + row.kills, 0),
  s.stats.kills,
)
assert.equal(records.length, 2 + s.stats.built)
assert(records.find((t) => t.kind === 'well')!.healing > 0)
assert(records.find((t) => t.kind === 'vault')!.bone > 0)
assert.equal(s.echo, 0)
assert.deepEqual(s.council?.ranks, [2, 2, 2])
assert.equal(new Set(s.units.filter((u) => u.bond !== undefined).map((u) => u.bond)).size, 3)
for (const verb of ['rite', 'warp', 'chime', 'priority', 'wall', 'pin', 'upgrade', 'bell', 'relic'])
  assert.ok(verbs.has(verb), verb)
for (const kind of ['organ', 'pyre', 'lens', 'roost', 'rider', 'hexer', 'reaper', 'gatehouse'] as const)
  assert.ok(builds.has(kind), kind)
assert.equal(new Set(s.log.filter((c) => c.action === 'bell').map((c) => c.payload.index)).size, 3)
const forecast = new Match(m.world, s.site)
const order = m.history()
const previews = Array.from({ length: 12 }, (_, i) => forecast.forecast(i + 1))
assert.equal(forecast.state.log.length, 0)
let cursor = 0,
  verified = 0
while (forecast.state.tick < order.tick) {
  while (order.log[cursor]?.tick === forecast.state.tick)
    assert.equal(forecast.apply(order.log[cursor++]), '')
  forecast.step()
  if (forecast.state.wave > verified) {
    const now = forecast.upcoming()
    assert.deepEqual(now, previews[verified])
    const scheduled: Record<string, number> = {}
    for (const u of forecast.state.units) if (u.team === 2) scheduled[u.kind] = (scheduled[u.kind] ?? 0) + 1
    for (const entry of forecast.state.spawns) scheduled[entry.kind] = (scheduled[entry.kind] ?? 0) + 1
    assert.deepEqual(scheduled, now.mix)
    verified++
  }
}
assert.equal(verified, 12)
assert.equal(forecast.save(), m.save())
console.log('All twelve forecast gate lists and rosters matched actual waves.')
assert.equal(Match.replay(m.history()).save(), m.save())
assert.equal(Match.load(m.save()).save(), m.save())
writeFileSync('reports/campaign.json', m.save())
