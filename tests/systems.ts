import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Match, type Kind, type Payload, type Unit } from '../src/sim'
import { frontierWorld } from '../src/frontier'
import { LEGACY_EXPANSION } from '../src/units'
import { generate, type Point } from '../src/map'
import {
  MASTERY,
  interval,
  power,
  incomeFrom,
  reach,
  relicCount,
  SONG_TICKS,
  hpGain,
  duration,
  blastRadius,
  pulses,
  jumps,
  pierces,
  chill,
} from '../src/progression'
import { frameFor, atlasClip, STRIKE } from '../src/animation'
const w = generate(192, 'lily')
const ok = (m: Match, a: string, p: Payload = {}) =>
  assert.equal(m.command(a, p), '', a + ' ' + JSON.stringify(p))
const fail = (m: Match, a: string, p: Payload = {}) => {
  const prev = m.save()
  assert.ok(m.command(a, p))
  assert.equal(m.save(), prev)
}
const step = (m: Match, n = 1) => {
  for (let i = 0; i < n; i++) m.step()
}
const until = (m: Match, test: () => boolean, limit = 750) => {
  for (let t = 0; t < limit; t++) {
    if (test()) return
    m.step()
  }
  assert.fail('Timeout at tick ' + m.state.tick + ' · ' + m.state.notice)
}
const xy = (m: Match, x: number, y: number) => ({ x: m.crypt.x + x, y: m.crypt.y + y })
function stroke(a: Point, b: Point) {
  return { x: a.x, y: a.y, endX: b.x, endY: b.y }
}

// Never replace a real user's save. This is a campaign file generated with the first rules.
{
  const raw = readFileSync('tests/legacy.json', 'utf8')
  const m = Match.load(raw)
  assert.equal(m.state.version, 1)
  assert.equal(Match.replay(m.history()).save(), raw)
  ok(m, 'update')
  fail(m, 'update')
  step(m, 400)
  assert.equal(Match.replay(m.history()).save(), m.save())
}
// A failed line, even when only the far side is blocked, is one rejected command.
for (const n of [192, 256]) {
  const m = new Match(generate(n, 'ivy'), 0, true),
    s = m.state
  const row = (y: number) => [xy(m, -5.5, y), xy(m, 5.5, y)] as const
  const initial = s.bone
  fail(m, 'wall', stroke(...row(0.5)))
  fail(m, 'wall', stroke(...row(2.5)))
  fail(m, 'wall', { ...xy(m, 4, -3), endX: NaN, endY: 92 })
  fail(m, 'wall', stroke(xy(m, -5.5, -5.5), xy(m, 30.5, -5.5)))
  const points = row(-4.5),
    line = m.previewLine(...points)
  assert.equal(line.segments?.length, 12)
  assert.ok(line.ok, line.reason)
  ok(m, 'wall', stroke(...points))
  assert.equal(s.bone, initial - 12 * 8)
  const batch = s.jobs[0].batch!
  assert(s.jobs.every((x) => x.batch === batch))
  fail(m, 'wall', stroke(...points))
  const restored = Match.load(m.save())
  until(m, () => s.stats.built >= 4)
  step(restored, s.tick)
  assert.equal(restored.save(), m.save())
  ok(m, 'cancelBatch', { id: batch })
  assert.equal(s.jobs.length, 0)
  assert.equal(s.bone, initial - 4 * 8)
  fail(m, 'cancelBatch', { id: batch })
  assert.equal(m.save(), Match.replay(m.history()).save())
  const down = stroke(xy(m, 5.5, -5.5), xy(m, 5.5, 5.5))
  ok(m, 'wall', down)
  until(m, () => !s.jobs.length)
  assert.equal(s.stats.built, 16, 'Builder did not finish the line')
  assert.equal(m.save(), Match.replay(m.history()).save())
}
{
  const m = new Match(w, 0, true)
  const p = xy(m, 5, 3)
  ok(m, 'build', { kind: 'ballista', ...p })
  until(m, () => !m.state.jobs.length)
  const b = m.state.units.at(-1)!
  b.hp -= 100
  const before = m.state.bone
  ok(m, 'repair', { id: b.id })
  assert.ok(m.state.bone < before)
  const salvage = m.price(b).salvage
  ok(m, 'salvage', { id: b.id })
  assert.equal(m.state.jobs.length, 0)
  assert.equal(m.state.bone, before + salvage)
}
// Exercise the full set of masteries, tempers and bonds.
// Use an isolated rich test sandbox, then check production commands on a second real campaign.
function owned(kind: Kind) {
  // Exercise both historical barracks paths on their original ruleset.
  const m = new Match(
      LEGACY_EXPANSION.includes(kind) ? frontierWorld(192, 'ivy') : w,
      0,
      true,
      kind === 'barracks' ? 5 : undefined,
    ),
    s = m.state
  if (s.war) {
    ok(m, 'claim', m.world.sites[0])
    until(m, () => !m.exploring)
    s.tutorial = true
  }
  s.bone = 10000
  let u = kind === 'knell' ? m.hero : kind === 'crypt' ? m.crypt : undefined
  if (!u) {
    for (
      let i = 0;
      i < 40 &&
      kind !== 'outpost' &&
      kind !== 'barracks' &&
      kind !== 'fence' &&
      kind !== 'ballista' &&
      !s.choices.includes(kind);
      i++
    )
      ok(m, 'refresh')
    ok(m, 'build', { kind, ...xy(m, 4, -3) })
    until(m, () => !s.jobs.length)
    u = s.units.at(-1)
  }
  assert.equal(u?.kind, kind)
  return { m, s, u: u! }
}
let options = 0
for (const kind of Object.keys(MASTERY) as Kind[]) {
  for (const index of [0, 1]) {
    const { m, s, u } = owned(kind)
    const id = u.id
    const health = u.hp
    fail(m, 'upgrade', { id, index })
    const fee = m.price(u)
    const expected = u.hp + hpGain(u)
    const { bone, echo } = s
    ok(m, 'upgrade', { id })
    assert.equal(u.maxHp, expected)
    assert.equal(u.hp, expected)
    assert.equal(s.bone, bone - fee.upgrade)
    assert.equal(s.echo, echo - fee.echo)
    fail(m, 'upgrade', { id })
    fail(m, 'upgrade', { id, index: 3 })
    const before = { ...u },
      next = m.price(u)
    const held = s.bone
    s.bone = next.upgrade - 1
    fail(m, 'upgrade', { id, index })
    s.bone = held
    ok(m, 'upgrade', { id, index })
    assert.equal(u.level, 3)
    assert.equal(u.path, index)
    assert.equal(s.echo, 0)
    assert.equal(s.bone, bone - fee.upgrade - next.upgrade)
    assert(u.hp > before.hp && u.hp > health)
    fail(m, 'upgrade', { id, index: 2 })
    if (kind === 'crypt') assert.equal(incomeFrom(u), index ? 3 : 5)
    if (kind === 'knell' && index === 0) {
      ok(m, 'chime', xy(m, 7, 1))
      assert.equal(s.chime, 180)
    }
    if (kind === 'fence' && index === 0) assert.equal(u.hp, before.hp * 2)
    if (kind === 'ballista')
      assert(index ? interval(s, u) < interval(s, before) : pierces(u) === 7 && reach(u) > reach(before))
    if (kind === 'frost') assert(index ? blastRadius(u) > blastRadius(before) : chill(u) === 65)
    if (kind === 'mortar')
      assert(index ? power(s, u) > power(s, before) : blastRadius(u) > blastRadius(before))
    if (kind === 'wisp' && !index) assert.equal(jumps(u), 8)
    if (kind === 'well') assert(index ? interval(s, u) < interval(s, before) : pulses(u) === 7)
    if (kind === 'beacon') assert(index ? power(s, u) === 35 : reach(u) === 10)
    step(m, 40)
    const cost = m.price(u).upgrade,
      prior = s.bone
    ok(m, 'upgrade', { id, index: 1 - index })
    assert.equal(u.level, 4)
    assert.equal(u.temper, 1 - index)
    assert.equal(s.bone, prior - cost)
    assert.equal(u.path, index)
    fail(m, 'upgrade', { id, index })
    ok(m, 'rite', { index })
    ok(m, 'rite', { index })
    fail(m, 'upgrade', { id, index })
    s.stats.cleared = 4
    const crown = m.price(u).upgrade,
      previous = s.bone
    ok(m, 'upgrade', { id, index })
    assert.equal(u.level, 5)
    assert.equal(u.bond, index)
    assert.equal(s.bone, previous - crown)
    fail(m, 'upgrade', { id, index })
    const saved = Match.load(m.save())
    step(saved, 30)
    step(m, 30)
    assert.equal(saved.save(), m.save())
    options++
  }
}
// Use matching encounter fixtures to force a target into the edge of range.
function mob(m: Match, p: Point, k: Kind = 'knight') {
  const s = m.state
  s.spawns = [{ at: s.tick + 1, gate: 0, kind: k }]
  step(m)
  const enemy = s.units.at(-1)!
  enemy.x = enemy.px = p.x
  enemy.y = enemy.py = p.y
  enemy.hp = enemy.maxHp = 9999
  enemy.stun = 500
  return enemy
}
{
  const { m, u } = owned('ballista')
  const a = mob(m, xy(m, 6, -3)),
    b = mob(m, xy(m, -2, -3), 'captain')
  b.hp = 30000
  for (const [i, id] of [
    [0, a.id],
    [1, b.id],
    [2, b.id],
  ]) {
    u.windup = u.cooldown = 0
    ok(m, 'priority', { id: u.id, index: i })
    step(m)
    assert.equal(u.target, id)
  }
  fail(m, 'priority', { id: u.id, index: 9 })
  fail(m, 'priority', { id: m.crypt.id, index: 1 })
}
{
  const { m, u } = owned('frost')
  const a = mob(m, xy(m, 5, -3)),
    b = mob(m, xy(m, 6, -3), 'captain')
  step(m, 14)
  assert(a.hp < 9999 && b.hp < 9999)
  assert.equal(a.slowed, 35)
  assert.equal(b.slowed, 17.5)
  ok(m, 'salvage', { id: u.id })
  step(m, 60)
  assert(!a.slowed && !b.slowed)
}
{
  const { m, s, u } = owned('beacon')
  ok(m, 'build', { kind: 'ballista', ...xy(m, 5, 1) })
  until(m, () => !s.jobs.length)
  const tower = s.units.at(-1)!
  step(m)
  assert.equal(tower.boost, 18)
  assert.equal(power(s, tower), 50)
  ok(m, 'upgrade', { id: u.id })
  step(m)
  assert.equal(tower.boost, 25)
  ok(m, 'salvage', { id: u.id })
  step(m)
  assert(!tower.boost)
}
{
  const { m, s } = owned('well')
  m.crypt.hp -= 200
  until(m, () => m.crypt.hp > 1600)
  assert.equal(m.crypt.hp, 1626)
  assert(s.effects.some((e) => e.kind === 'well'))
}
for (const kind of ['warden', 'ranger'] as Kind[]) {
  const { m, u } = owned(kind)
  const a = mob(m, xy(m, 5, -3)),
    b = mob(m, xy(m, 5, -4))
  if (kind === 'ranger') {
    ok(m, 'upgrade', { id: u.id })
    ok(m, 'upgrade', { id: u.id, index: 1 })
  }
  step(m, 24)
  assert(a.hp < 9999 && b.hp < 9999)
  ok(m, 'rally', { ids: [u.id], ...xy(m, 0, 6) })
  assert.equal(u.order, 'rally')
}
for (let i = 0; i < 3; i++) {
  const { m, s, u } = owned('ballista')
  const b = m.world.approaches[i]
  mob(m, b)
  const original = power(s, u)
  m.crypt.hp -= 100
  s.tutorial = false
  ok(m, 'bell', { index: i })
  assert.equal(s.songs?.[i], SONG_TICKS)
  if (i === 0) assert.equal(interval(s, u), 24)
  if (i === 2) assert.equal(power(s, u), Math.round(original * 1.3))
  step(m, 20)
  if (i === 1) assert.equal(m.crypt.hp, 1710)
  step(m, SONG_TICKS)
  assert.equal(s.songs?.[i], 0)
  assert.equal(power(s, u), original)
}
{
  const { m, s, u } = owned('ranger')
  fail(m, 'relic', { index: 0 })
  s.stats.cleared = 4
  assert.equal(relicCount(s), 1)
  ok(m, 'relic', { index: 1 })
  assert.equal(duration(s, 'well'), 18)
  fail(m, 'relic', { index: 2 })
  s.stats.cleared = 8
  fail(m, 'relic', { index: 1 })
  const original = power(s, u)
  ok(m, 'relic', { index: 2 })
  assert.equal(power(s, u), Math.round(original * 1.25))
  assert.equal(relicCount(s), 0)
}
for (const k of [
  'knell',
  'guard',
  'ranger',
  'warden',
  'knight',
  'captain',
  'priest',
  'archer',
  'hound',
  'cantor',
  'marshal',
  'bulwark',
  'herald',
  'hexer',
  'reaper',
  'rider',
] as Kind[]) {
  const u = { kind: k, moving: true, id: 61, lastAction: -110, windup: 0 } as Unit
  const poses = new Set<number>()
  for (let t = 0; t < 27; t += 0.25) {
    const id = frameFor(u, t, false),
      clip = atlasClip(k, id)
    assert(id - clip.base >= 0 && id - clip.base < clip.count)
    poses.add(id)
  }
  assert.equal(poses.size, 24)
  u.moving = false
  u.lastAction = 90
  assert.equal(frameFor(u, 90, false), STRIKE + 12)
}
console.log(
  options,
  'masteries and tempers through five stars, three songs, relics, priority, movement, line transactions and legacy replay passed.',
)
