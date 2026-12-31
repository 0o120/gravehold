import { strict as assert } from 'node:assert'
import { mkdirSync, writeFileSync } from 'node:fs'
import { expedition, campaign } from './expedition'
import { HZ, Match } from '../src/sim'
import { fieldRecord } from '../src/ledger'
import { FORTS } from '../src/frontier'
import { isTroop } from '../src/units'

const full = process.argv.includes('--sweep')
const results: object[] = []
mkdirSync('reports', { recursive: true })

// Snapshots are taken directly from an unmodified, command-only match.
// Feed the rest of its real commands to a new match as replay traffic.
function resume(snap: string, m: Match) {
  const c = Match.load(snap),
    s = c.state,
    log = m.state.log
  let n = s.log.length
  while (s.tick < m.state.tick) {
    const tick = s.tick
    if (m.seats > 1) c.selectSeat((Math.floor(tick / 37) % m.seats) + 1)
    while (n < log.length && log[n].tick === tick) assert.equal(c.apply(log[n++]), '')
    c.step()
    assert.equal(s.tick, tick + 1)
  }
  assert.equal(n, log.length)
  assert(c.save() === m.save(), 'Resuming from a forward base changed the final state')
}
const tests: [number, string, number, boolean][] = []
if (full) {
  for (const n of [192, 256])
    for (const seed of ['ivy', 'lily']) for (const count of [1, 2, 4]) tests.push([n, seed, count, false])
  for (const n of [192, 256])
    for (const seed of ['blackthorn', 'crossing', 'nightfall'])
      for (const count of [1, 3]) tests.push([n, seed, count, true])
} else {
  tests.push(
    [192, 'ivy', 1, false],
    [256, 'lily', 1, false],
    [192, 'blackthorn', 3, true],
    [256, 'ivy', 4, false],
  )
}
for (const [n, seed, seats, eclipse] of tests) {
  const { m, shot, win, first } = campaign(n, seed, seats, eclipse)
  const s = m.state,
    w = s.war!
  assert.equal(s.status, 'won')
  assert.equal(w.victories!.length, 4)
  assert(w.captured.every(Boolean) && m.hearts().length > 0)
  assert(new Set(w.victories!.map((v) => v.fort)).size === 4)
  for (const i of w.bosses) assert(!m.unitByID(i))
  assert(w.secured.some(Boolean))
  assert(s.units.some((u) => u.kind === 'outpost' && u.linked))
  assert(!s.units.some((u) => u.kind === 'barracks' || u.post))
  assert(!s.log.some((c) => c.payload.kind === 'barracks'))
  const actions = new Set(s.log.map((r) => r.action))
  for (const a of ['claim', 'train', 'march', 'build', 'upgrade', 'rite', 'warp'])
    assert(actions.has(a), 'Missing ' + a)
  for (let i = 1; i <= seats; i++) assert(s.log.some((r) => r.playerId === i && r.action === 'build'))
  assert(s.units.some((u) => isTroop(u.kind) && u.hp > 0))
  const report = fieldRecord(m)
  assert.equal(report.campaign?.keepers.length, seats)
  assert.equal(
    report.campaign?.keepers.reduce((n, t) => n + t.kills, 0),
    s.stats.kills,
  )
  assert.equal(report.campaign?.victories.length, FORTS.length)
  assert(m.save() === Match.load(m.save()).save())
  assert(m.save() === Match.replay(m.history()).save(), 'Command replay diverged')
  if (!full || (seed === 'ivy' && seats === 1)) resume(first, m)
  const row = {
    map: m.world.code,
    seats,
    eclipse,
    seconds: s.tick / HZ,
    wave: s.wave,
    wins: w.victories,
    sites: w.secured.filter(Boolean).length,
    rebirths: s.stats.deaths,
    enemies: s.stats.kills,
    posts: s.units.filter((t) => t.kind === 'outpost' && t.linked).length,
    towersAndTroops: s.stats.built,
    bone: s.bone,
    verified: true,
  }
  results.push(row)
  if (n === 192 && seed === 'ivy' && seats === 1) {
    assert(shot && first && win)
    for (const [name, data] of [
      ['conquest-demo', m.save()],
      ['forward', first],
      ['assault', shot],
      ['conquest-last', win],
    ]) {
      writeFileSync('reports/' + name + '.json', data)
    }
  }
  if (n === 256 && seed === 'lily' && seats === 1) writeFileSync('reports/assault-grand.json', shot)
  if (n === 256 && seed === 'ivy' && seats === 4) writeFileSync('reports/assault-four.json', shot)
}
for (const n of [192, 256]) {
  const m = expedition(n, 'ivy')
  const s = m.state
  const horizon = 15 * 60 * HZ
  let last = ''
  for (let i = 0; i < horizon && s.status !== 'lost'; i++) {
    if (s.tick % 40 === 0 && m.crypt.hp < m.crypt.maxHp * 0.4) last = m.save()
    m.step()
  }
  assert.equal(s.status, 'lost', 'Unattended base had no invasion pressure on ' + m.world.code)
  assert(!s.war!.captured.some(Boolean))
  assert.equal(m.hearts().length, 0)
  assert(m.save() === Match.replay(m.history()).save())
  if (n === 192 && last) writeFileSync('reports/conquest-loss.json', last)
  console.log(m.world.code, 'undefended lost', s.tick / HZ, 's, wave', s.wave)
}
writeFileSync(
  'reports/' + (full ? 'conquest-sweep' : 'conquest-campaign') + '.json',
  JSON.stringify(results, null, 2),
)
console.log(results.length, 'campaigns verified from opening to final capture, plus two unattended losses.')
