import { generate } from '../src/map'
import { Match } from '../src/sim'
import { commander } from './strategy'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const m = new Match(generate(192, 'lily'), 0)
const s = m.state
assert.equal(m.command('eclipse'), '')
const plan = m.forecast(3)
assert.equal(plan.mix.herald, 2)
let recorded = '',
  best = 0,
  found = false
while (s.tick < 27000 && s.status !== 'lost' && s.status !== 'won') {
  if (s.tick % 20 === 0) commander(m, 'draft')
  m.step()
  if (s.wave === 3) assert.deepEqual(s.wavePlan, plan)
  if (s.wave >= 3 && s.wave <= 11 && s.status === 'wave' && m.hero.hp > 0) {
    const near = s.units.filter((u) => u.team === 2 && Math.hypot(u.x - m.crypt.x, u.y - m.crypt.y) < 14)
    const flags = near.filter((t) => t.kind === 'herald' && !t.marked && !t.diverted)
    if (!flags.length) continue
    found = true
    if (!s.units.some((t) => t.kind === 'ballista' && t.hp > 0)) continue
    const value =
      Math.min(20, near.length) +
      flags.length * 6 +
      near.filter((t) => t.banner).length +
      Math.min(14, s.effects.length)
    if (value > best) {
      best = value
      recorded = m.save()
    }
  }
}
assert(found)
assert.equal(s.status, 'won')
assert(s.log.some((c) => c.action === 'upgrade' && c.payload.kind))
assert(s.log.some((c) => c.action === 'priority' && c.payload.index === 3))
assert.equal(Match.replay(m.history()).save(), m.save())
assert(recorded)
const game = Match.load(recorded)
assert.equal(Match.replay(game.history()).save(), recorded)
writeFileSync('reports/eclipse-battle.json', recorded)
writeFileSync('reports/eclipse-campaign.json', m.save())
console.log(
  'Eclipse campaign verified',
  s.tick / 20,
  'seconds,',
  s.stats.kills,
  'slain,',
  s.log.filter((c) => c.action === 'upgrade' && c.payload.kind).length,
  'discounts. Battle checkpoint',
  game.state.wave,
  game.state.tick,
)
