import assert from 'node:assert/strict'
import { generate, type Point } from '../src/map'
import { BELL, CHIME, DEFS, HZ, Match, bannerHit, type Kind, type Payload } from '../src/sim'
import { isTroop } from '../src/units'
import { bot } from './commander'

function ok(m: Match, action: string, payload: Payload = {}) {
  const error = m.command(action, payload)
  assert.equal(error, '', action + ' failed · ' + error)
}
function steps(m: Match, count: number) {
  for (let i = 0; i < count; i++) m.step()
}
function near(m: Match, dx: number, dy: number) {
  return { x: m.crypt.x + dx, y: m.crypt.y + dy }
}
function until(m: Match, condition: () => boolean, limit = 1200) {
  for (let i = 0; i < limit && !condition(); i++) m.step()
  assert.ok(condition(), 'Condition unmet after ' + limit + ' ticks at ' + m.state.tick)
}
function place(m: Match, kind: Kind, p: Point) {
  const previous = m.state.stats.built
  ok(m, 'build', { kind, ...p })
  until(m, () => m.state.stats.built > previous)
  return m.state.units.find((u) => u.kind === kind && u.x === p.x && u.y === p.y)!
}
const map = generate(192, 'lily')
{
  const m = new Match(map, 0, true),
    s = m.state
  const initial = m.save()
  assert.equal(new Match(map, 0, true).save(), initial)
  assert.ok(m.apply({ playerId: 2, sequence: 1, tick: 0, action: 'start', payload: {} }))
  assert.ok(m.apply({ playerId: 1, sequence: 1, tick: 1, action: 'start', payload: {} }))
  assert.ok(m.apply({ playerId: 1, sequence: 2, tick: 0, action: 'start', payload: {} }))
  assert.ok(m.command('build', { kind: 'ballista', x: NaN, y: 4 }))
  assert.ok(m.command('move', { ids: [1], x: Infinity, y: 1 }))
  assert.ok(m.command('build', { kind: 'ballista', x: m.crypt.x, y: m.crypt.y }))
  assert.ok(!m.preview('fence', map.gates[0]!.x, map.gates[0]!.y).ok)
  assert.equal(m.save(), initial, 'Rejected commands must be inert')
  const initialBone = s.bone
  steps(m, 900)
  assert.equal(s.wave, 0)
  assert.equal(s.bone, initialBone)
  ok(m, 'bell', { index: 0 })
  assert.equal(s.bells[0], 0, 'Practice ring is free')
  ok(m, 'learned')
  steps(m, HZ)
  assert.equal(s.bone, initialBone + 2)
  const start = s.bone,
    deck = [...s.choices]
  assert.ok(deck.includes('cantor'))
  const spot = near(m, -3.5, -4.5)
  ok(m, 'build', { kind: 'cantor', ...spot })
  assert.equal(s.bone, start - DEFS.cantor.cost)
  assert.equal(s.echo, 0)
  assert.equal(new Set(s.choices).size, 4)
  assert.deepEqual(
    s.choices.filter((_, i) => i !== deck.indexOf('cantor')),
    deck.filter((k) => k !== 'cantor'),
  )
  assert.ok(m.command('build', { kind: 'fence', ...spot }))
  assert.ok(m.command('move', { ids: [1], ...spot }))
  ok(m, 'cancel')
  assert.equal(s.bone, start)
  assert.equal(s.echo, 0)
  assert.deepEqual(s.choices, deck)
  assert.ok(m.command('cancel'))
  assert.equal(s.bone, start)
  const g = place(m, 'cantor', spot)
  assert.ok(g)
  const dest = near(m, -4.5, 2.5)
  ok(m, 'rally', { ids: [g.id], ...dest })
  until(m, () => g.order === 'hold')
  assert.ok(Math.hypot(dest.x - g.x, dest.y - g.y) < 0.15)
  ok(m, 'move', { ids: [g.id], ...near(m, -5.5, 3.5) })
  steps(m, 8)
  ok(m, 'hold', { ids: [g.id] })
  assert.equal(g.dest, null)
  const b = place(m, 'ballista', near(m, 5, -3))
  assert.ok(b)
  const cost = m.price(b).upgrade,
    bone = s.bone
  ok(m, 'upgrade', { id: b.id })
  assert.equal(s.bone, bone - cost)
  assert.equal(b.level, 2)
  assert.ok(m.command('upgrade', { id: b.id }))
  const refund = m.price(b).salvage
  ok(m, 'salvage', { id: b.id })
  assert.equal(s.bone, bone - cost + refund)
  assert.ok(m.preview('ballista', b.x, b.y).ok)
  assert.ok(m.command('salvage', { id: m.crypt.id }))
  const before = s.bone
  ok(m, 'refresh')
  assert.equal(s.bone, before)
  ok(m, 'refresh')
  assert.equal(s.bone, before - 12)
  assert.equal(s.echo, 0)
  assert.equal(Match.replay(m.history()).save(), m.save())
}
{
  const m = new Match(map, 0)
  const cantor = place(m, 'cantor', near(m, 4.5, -3.5))
  const site = near(m, 4.5, -4.5)
  ok(m, 'build', { kind: 'ballista', ...near(m, -6, 6) })
  ok(m, 'build', { kind: 'fence', ...site })
  ok(m, 'move', { ids: [cantor.id], ...site })
  until(m, () => !m.state.jobs.length)
  assert.equal(m.state.stats.spent, DEFS.cantor.cost + DEFS.ballista.cost)
  assert.match(m.state.notice, /refunded/, 'Recheck occupancy when queued work commits')
  ok(m, 'rally', { ids: [cantor.id, m.hero.id], ...near(m, -4.5, 3.5) })
  until(m, () => !cantor.dest && !m.hero.dest)
  assert.ok(Math.hypot(cantor.x - m.hero.x, cantor.y - m.hero.y) > 1)
  assert.equal(m.save(), Match.replay(m.history()).save())
}
{
  const m = new Match(map, 0)
  const p = map.outposts[0]!
  assert.ok(m.state.choices.includes('vault'))
  const preview = m.preview('vault', p.x + 0.5, p.y + 0.5)
  assert.ok(preview.ok && preview.path.length > 5 && preview.eta > 0 && preview.bonus)
  ok(m, 'build', { kind: 'vault', x: preview.x, y: preview.y })
  const reserve = m.state.bone
  steps(m, 10)
  assert.equal(m.state.bone, reserve)
  const restored = Match.load(m.save())
  until(m, () => m.state.jobs.length === 0)
  steps(restored, m.state.tick - 10)
  assert.equal(m.save(), restored.save())
  assert.ok(m.state.units.some((u) => u.kind === 'vault' && u.bonus))
  const start = m.state.bone
  steps(m, HZ)
  assert.equal(m.state.bone - start, 4)
}
// Two forward openings. Tithe covers a mortar before preparation ends.
for (const [n, seed, x, y] of [
  [192, 'ivy', 79.5, 50.5],
  [256, 'violet', 148.5, 176.5],
] as const) {
  const m = new Match(generate(n, seed), 0)
  const start = m.upcoming()
  while (!m.state.choices.includes('vault')) ok(m, 'refresh')
  ok(m, 'build', { kind: 'vault', x: x + 5, y })
  ok(m, 'build', { kind: 'ballista', x: x + 3.5, y: y - 3.5 })
  steps(m, 250)
  while (!m.state.choices.includes('mortar')) ok(m, 'refresh')
  ok(m, 'build', { kind: 'mortar', x: x - 4.5, y: y + 1.5 })
  steps(m, 360)
  ok(m, 'rite', { index: 0 })
  until(m, () => m.state.stats.cleared === 1, 2000)
  assert.ok(m.state.units.some((u) => u.kind === 'vault' && u.bonus))
  assert.equal(m.crypt.hp, m.crypt.maxHp)
  assert.deepEqual(m.state.wavePlan, start)
}
{
  const m = new Match(map, 0)
  ok(m, 'start')
  let chosen = -1
  until(m, () => {
    chosen = [0, 1, 2].findIndex((i) => m.bell(i).ids.length >= 3)
    return chosen >= 0
  })
  const preview = m.bell(chosen)
  assert.ok(preview.path.length && preview.range > 0)
  ok(m, 'bell', { index: chosen })
  assert.equal(m.state.lockout, BELL.lockout)
  assert.ok(m.command('bell', { index: (chosen + 1) % 3 }))
  assert.deepEqual(
    m.state.units.filter((u) => u.goal === chosen).map((u) => u.id),
    preview.ids,
  )
  assert.ok(preview.ids.every((id) => !m.bell(chosen).ids.includes(id)))
  const target = m.state.units.find((u) => u.id === preview.ids[0])!
  ok(m, 'attack', { ids: [m.hero.id], id: target.id })
  assert.equal(m.hero.focus, target.id)
  ok(m, 'chime', { x: target.x, y: target.y })
  assert.ok(m.command('chime', { x: target.x, y: target.y }))
  steps(m, CHIME.windup)
  assert.ok(m.state.effects.some((e) => e.kind === 'chime'))
  assert.ok(m.state.shots.some((e) => e.kind === 'echo'))
  const copy = Match.load(m.save())
  steps(m, 10)
  steps(copy, 10)
  assert.equal(copy.save(), m.save())
  assert.ok(m.state.effects.some((e) => e.kind === 'echo'))
  assert.equal(Match.replay(m.history()).save(), m.save())
  assert.ok(bannerHit(0.01) && !bannerHit(0.65) && bannerHit(1.1))
}
{
  const m = new Match(map, 0)
  ok(m, 'start')
  until(m, () => m.crypt.hp < m.crypt.maxHp)
  if (m.state.reform) {
    assert.match(m.command('repair', { id: m.crypt.id }), /reforming/)
    until(m, () => !m.state.reform)
  }
  ok(m, 'repair', { id: m.crypt.id })
  until(m, () => !m.state.jobs.length)
  assert.ok(m.crypt.hp > m.crypt.maxHp * 0.9)
  until(m, () => m.state.status === 'lost', 3000)
  assert.equal(m.crypt.hp, 0)
  const end = m.save()
  steps(m, 100)
  assert.equal(m.save(), end)
  assert.ok(m.command('start'))
  assert.equal(new Match(map, 0).state.tick, 0)
}
// A deliberate last stand tests death and reform even when the winning
// commander keeps Knell out of danger for an entire run.
{
  const m = new Match(map, 0)
  const gate = map.gates[m.upcoming().gates[0]]
  ok(m, 'move', { ids: [m.hero.id], x: gate.x, y: gate.y })
  steps(m, 200)
  ok(m, 'start')
  until(m, () => m.state.reform > 0, 2000)
  assert.equal(m.hero.hp, 0)
  const save = Match.load(m.save())
  until(m, () => m.hero.hp > 0 && m.state.reform === 0)
  assert.equal(m.hero.hp, m.hero.maxHp)
  steps(save, m.state.tick - save.state.tick)
  assert.equal(save.save(), m.save())
  assert.equal(Match.replay(m.history()).save(), m.save())
}
let restoredShot = false
for (const n of [192, 256]) {
  const m = new Match(generate(n, 'lily'), 0),
    s = m.state
  let marshal = false
  while (s.tick < 27000 && s.status !== 'lost' && s.status !== 'won') {
    if (s.tick % 20 === 0) bot(m)
    if (s.wave === 12 && s.units.some((u) => u.kind === 'marshal')) marshal = true
    if (!restoredShot && s.shots.some((e) => e.kind === 'ballista')) {
      const copy = Match.load(m.save())
      const replay = Match.replay(m.history())
      steps(copy, 32)
      steps(replay, 32)
      assert.equal(copy.save(), replay.save())
      restoredShot = true
    }
    m.step()
  }
  assert.equal(s.status, 'won')
  assert.equal(s.stats.cleared, 12)
  assert.equal(s.stats.spawned, s.stats.kills)
  assert.ok(marshal)
  assert.ok(s.tick / HZ > 720 && s.tick / HZ < 1080)
  if (n === 192) assert.equal(Match.replay(m.history()).save(), m.save(), 'Full match replay diverged')
  console.log(
    m.world.code,
    'won in',
    s.tick / HZ,
    's, kills',
    s.stats.kills,
    'diverted',
    s.stats.diverted,
    'deaths',
    s.stats.deaths,
  )
}
assert.ok(restoredShot)
{
  const m = new Match(map, 0)
  m.stress(2500, true)
  const s = m.state
  const counts = () => {
    assert.equal(s.units.filter((u) => u.team === 2).length, 2500)
    assert.equal(s.units.filter((u) => isTroop(u.kind)).length, 40)
    assert.ok(s.units.filter((u) => u.team === 1 && !DEFS[u.kind].speed && u.kind !== 'crypt').length >= 30)
  }
  counts()
  const bell = [0, 1, 2].find((i) => m.bell(i).ids.length > 0)!
  assert.ok(m.bell(bell).ids.every((id) => !DEFS[s.units.find((u) => u.id === id)!.kind].elite))
  ok(m, 'bell', { index: bell })
  const f = near(m, 2.5, -0.5)
  ok(m, 'build', { kind: 'fence', ...f })
  steps(m, 60)
  assert.ok(s.units.some((u) => u.kind === 'fence'))
  counts()
  assert.ok(s.stats.spawned > 2500)
}
console.log(
  'Passed economy, queue, squads, construction, repair, abilities, diversion, death/reform, victory, loss, restart, stress and replay.',
)
