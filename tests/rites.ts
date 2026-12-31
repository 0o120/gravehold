import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { generate } from '../src/map'
import { DEFS, Match, HZ, type Unit, type Kind, type Payload } from '../src/sim'
import { DRAW_POOL, role } from '../src/units'
import {
  RITE_COST,
  capacity,
  rank,
  council,
  deal,
  redrawCost,
  pinLimit,
  hasAura,
  bondRadius,
  bondOwner,
  bondBlocked,
  travelTime,
  studyBlocked,
} from '../src/rites'
import {
  reach,
  interval,
  moveSpeed,
  duration,
  chimePower,
  armor,
  power,
  rideLength,
} from '../src/progression'
import { breakdown } from '../src/ledger'

const world = generate(192, 'ivy')
const ok = (m: Match, a: string, p: Payload = {}) =>
  assert.equal(m.command(a, p), '', a + ' ' + JSON.stringify(p))
const reject = (m: Match, a: string, p: Payload = {}) => {
  const old = m.save()
  const error = m.command(a, p)
  assert.ok(error, 'Accepted ' + a + ' ' + JSON.stringify(p))
  assert.equal(m.save(), old, 'Partial change on rejected ' + a)
  return error
}
function step(m: Match, n = 1) {
  for (let j = 0; j < n; j++) m.step()
}
function until(m: Match, test: () => boolean, n = 800) {
  for (let i = 0; i < n && !test(); i++) m.step()
  assert.ok(test(), 'Timeout at ' + m.state.tick + ' ' + m.state.notice)
}
function sandbox(rules?: number) {
  const m = new Match(world, 0, true, rules)
  m.state.bone = 20000
  return m
}
function build(m: Match, kind: Kind, dx = 5, dy = -4) {
  const s = m.state
  for (let i = 0; i < 20 && kind !== 'fence' && kind !== 'ballista' && !s.choices.includes(kind); i++)
    ok(m, 'refresh')
  const id = s.nextId
  ok(m, 'build', { kind, x: m.crypt.x + dx, y: m.crypt.y + dy })
  until(m, () => s.jobs.length === 0)
  const u = s.units.find((u) => u.id >= id && u.kind === kind)
  assert.ok(u, 'Could not build ' + kind)
  return u
}
function tiers(m: Match, u: Unit, path = 0, temper = 0) {
  const id = u.id
  ok(m, 'upgrade', { id })
  ok(m, 'upgrade', { id, index: path })
  ok(m, 'upgrade', { id, index: temper })
  assert.equal(u.level, 4)
}
function mix(m: Match, indices: number[]) {
  for (const index of indices) ok(m, 'rite', { index })
}
function enemy(m: Match, u: Unit, k: Kind, dx: number, dy = 0, hp = 10000) {
  const s = m.state
  s.spawns.push({ at: s.tick + 1, gate: 0, kind: k })
  step(m)
  const t = s.units.at(-1)!
  assert.equal(t.kind, k)
  t.x = t.px = u.x + dx
  t.y = t.py = u.y + dy
  t.hp = t.maxHp = hp
  t.stun = 700
  return t
}
function fullHand(choices: Kind[]) {
  assert.equal(choices.length, 4)
  assert.equal(new Set(choices).size, 4)
  for (const k of choices) assert.ok(DRAW_POOL.includes(k), k)
  for (const r of ['Tower', 'Troop', 'Support'])
    assert(
      choices.some((k) => role(k) === r),
      'Missing ' + r + ' in ' + choices.join(),
    )
}

for (const [version, file] of [
  [1, 'legacy'],
  [2, 'legacy-v2'],
  [3, 'legacy-v3'],
  [4, 'legacy-v4'],
] as const) {
  const raw = readFileSync('tests/' + file + '.json', 'utf8')
  const m = Match.load(raw),
    s = m.state
  assert.equal(s.version, version)
  assert.equal(m.save(), raw)
  assert.equal(Match.replay(m.history()).save(), raw)
  const old = [...s.choices]
  const money = s.bone + s.echo * 12
  if (version === 1 && !s.updated) ok(m, 'update')
  if (!s.council) ok(m, 'renew')
  reject(m, 'renew')
  if (!s.ledger) ok(m, 'tally')
  reject(m, 'tally')
  assert.equal(s.bone, money)
  assert.equal(s.echo, 0)
  assert.deepEqual(s.choices.slice(0, old.length), old)
  fullHand(s.choices)
  ok(m, 'pin', { kind: old[1] })
  ok(m, 'refresh')
  step(m, 59)
  assert.equal(Match.load(m.save()).save(), m.save())
  assert.equal(Match.replay(m.history()).save(), m.save())
}
console.log('All four prior save generations replay and convert without losing old offers.')

// Draws and input sequences never influence what comes through the gates.
{
  const m = new Match(world, 0),
    twin = new Match(world, 0)
  const s = m.state
  const original = s.bone,
    initial = s.choices[0]
  reject(m, 'pin', { kind: 'fence' })
  ok(m, 'pin', { kind: initial })
  const prices = [0, 12, 24, 36, 48, 60, 60]
  for (const price of prices) {
    assert.equal(redrawCost(s), price)
    const balance = s.bone
    ok(m, 'refresh')
    fullHand(s.choices)
    assert.equal(s.choices[0], initial)
    assert.equal(s.bone, balance - price)
  }
  assert.equal(
    original - s.bone,
    prices.reduce((x, y) => x + y),
  )
  reject(m, 'refresh')
  ok(m, 'start')
  ok(twin, 'start')
  assert.deepEqual(s.spawns, twin.state.spawns)
  assert.equal(s.rng, twin.state.rng)
  step(m, 100)
  step(twin, 100)
  assert.deepEqual(s.units, twin.state.units)
  assert.equal(Match.replay(m.history()).save(), m.save())
}
// Queue restoration, repeats, distinct roles and full redraw coverage.
{
  const m = sandbox(),
    s = m.state
  const seen = new Set<Kind>()
  let samples = 0
  for (let seed = 0; seed < 400; seed++) {
    s.council = council(seed)
    s.bag = []
    s.choices = []
    for (let i = 0; i < 20; i++) {
      const old = s.choices.slice()
      const held = old.length ? old.slice(0, seed % 3) : []
      s.council.pinned = held
      deal(s)
      fullHand(s.choices)
      for (const [j, k] of s.choices.entries()) {
        seen.add(k)
        if (j < held.length) assert.equal(k, old[j])
        else assert(!old.includes(k), 'Redraw repeated ' + k)
      }
      samples++
      const slot = (seed + i) % 4,
        prev = s.choices.slice()
      deal(s, slot)
      fullHand(s.choices)
      assert.notEqual(prev[slot], s.choices[slot])
      for (let j = 0; j < 4; j++) if (j !== slot) assert.equal(s.choices[j], prev[j])
    }
  }
  assert.equal(seen.size, 18)
  console.log(samples, 'whole hands and slot replacements, 18 unique rotating blueprints')
}
{
  const m = sandbox(),
    s = m.state,
    initial = [...s.choices]
  ok(m, 'pin', { kind: initial[0] })
  ok(m, 'pin', { kind: initial[2] })
  assert.deepEqual(s.council?.pinned, [initial[2]])
  assert.equal(pinLimit(s), 1)
  const order = { kind: initial[2], x: m.crypt.x + 5, y: m.crypt.y + 2 }
  const before = s.bone,
    bag = s.bag.slice(),
    seed = s.council!.seed
  ok(m, 'build', order)
  const replacement = [...s.choices]
  assert.deepEqual(replacement, initial)
  assert.deepEqual(s.council?.pinned, [initial[2]])
  ok(m, 'cancel')
  assert.deepEqual(s.council?.pinned, [initial[2]])
  assert.deepEqual(s.choices, initial)
  assert.deepEqual(s.bag, bag)
  assert.equal(s.council!.seed, seed)
  assert.equal(s.bone, before)
  ok(m, 'build', order)
  assert.deepEqual(s.choices, replacement)
  ok(m, 'cancel')
  s.stats.cleared = 4
  ok(m, 'relic', { index: 4 })
  assert.equal(pinLimit(s), 2)
  ok(m, 'pin', { kind: initial[1] })
  ok(m, 'refresh')
  assert.equal(redrawCost(s), 0)
  ok(m, 'refresh')
  assert.equal(redrawCost(s), 12)
  assert.equal(s.choices[2], initial[2])
  assert.equal(s.choices[1], initial[1])
}
{
  const m = sandbox(),
    s = m.state
  reject(m, 'rite', { index: -1 })
  reject(m, 'rite', { index: 3 })
  const t = build(m, 'wisp'),
    ally = build(m, 'guard', -5.5, 4.5)
  const range = reach(t, s),
    health = ally.maxHp,
    force = power(s, ally),
    before = s.bone
  mix(m, [0, 1])
  assert.equal(s.bone, before - 2 * RITE_COST[0])
  assert(reach(t, s) > range)
  assert.equal(ally.maxHp, health + Math.ceil(DEFS.guard.hp * 0.25))
  assert.equal(capacity(s), 2)
  assert.match(studyBlocked(s, 1), /wave 2/)
  reject(m, 'rite', { index: 1 })
  s.stats.cleared = 2
  mix(m, [1])
  assert(power(s, ally) > force)
  s.stats.cleared = 4
  assert.equal(capacity(s), 4)
  const reload = interval(s, t)
  mix(m, [0])
  tiers(m, t)
  tiers(m, ally)
  ok(m, 'upgrade', { id: t.id, index: 0 })
  step(m)
  assert(armor(t) > 2)
  assert.equal(bondOwner(s, 0), t)
  assert.equal(bondRadius(s, t), 7)
  assert(hasAura(t, 0))
  assert(hasAura(m.crypt, 0))
  assert(!hasAura(ally, 0))
  assert(interval(s, t) < reload)
  assert.match(bondBlocked(s, 0), /Bound/)
  reject(m, 'upgrade', { id: ally.id, index: 0 })
  ok(m, 'upgrade', { id: ally.id, index: 1 })
  s.songs = [20, 0, 0]
  step(m)
  assert.equal(bondRadius(s, t), 14)
  assert(hasAura(ally, 0))
  const healthAfter = t.hp,
    bones = s.bone
  ok(m, 'release', { id: t.id })
  step(m)
  assert.equal(t.level, 4)
  assert(t.hp < healthAfter)
  assert.equal(bones, s.bone)
  assert(!hasAura(ally, 0))
  assert(hasAura(ally, 1))
  assert(!bondOwner(s, 0))
  ok(m, 'salvage', { id: ally.id })
  assert(!bondOwner(s, 1))
  s.stats.cleared = 8
  mix(m, [2, 2])
  reject(m, 'rite', { index: 2 })
  assert.deepEqual(s.council!.ranks, [2, 2, 2])
}
{
  const m = sandbox(),
    s = m.state
  s.stats.cleared = 8
  const tower = build(m, 'lens')
  const castle = m.crypt
  const timer = interval(s, tower)
  mix(m, [0, 0, 0, 2, 2, 2])
  assert.equal(rank(s, 0), 3)
  assert(interval(s, tower) < timer)
  assert.equal(chimePower(s, m.hero), 143)
  const site = world.outposts[0]
  const placement = { x: site.x + 0.5, y: site.y + 0.5 }
  ok(m, 'build', { kind: 'ballista', ...placement })
  until(m, () => !s.jobs.length, 1600)
  assert.equal(m.outposts(), 1)
  assert.equal(m.incomeRate(), 0, 'Excess test funds have filled the reserve')
  s.bone = 10
  assert.equal(m.incomeRate(), 3)
  const before = s.bone
  ok(m, 'learned')
  step(m, HZ)
  assert.equal(s.bone, before + 3)
  const point = m.world.approaches[0]
  enemy(m, castle, 'knight', point.x - castle.x, point.y - castle.y)
  ok(m, 'bell', { index: 0 })
  assert.equal(s.songs?.[0], 400)
}
{
  const m = sandbox(),
    s = m.state
  const t = build(m, 'gatehouse')
  reject(m, 'warp', { id: m.hero.id })
  tiers(m, t)
  assert.equal(travelTime(t), 7.5)
  ok(m, 'warp', { id: t.id })
  assert(Math.hypot(t.x - m.hero.x, t.y - m.hero.y) < 2.5)
  assert.equal(s.council!.warp, 150)
  reject(m, 'warp', { id: m.crypt.id })
  const restored = Match.load(m.save())
  step(m, 150)
  step(restored, 150)
  assert.equal(restored.save(), m.save())
  ok(m, 'build', { kind: 'fence', x: m.crypt.x - 6, y: m.crypt.y })
  reject(m, 'warp', { id: m.crypt.id })
  ok(m, 'cancel')
  ok(m, 'warp', { id: m.crypt.id })
  assert.equal(s.council!.warp, 700)
  const speed = moveSpeed(m.hero),
    time = duration(s, 'well')
  tiers(m, m.hero, 0, 1)
  assert(moveSpeed(m.hero) > speed)
  assert(duration(s, 'well') < time)
}

// Interleaved cancellations must never erase an entire role, even when
// the wildcard became the only card of another type in the meantime.
for (const rules of [5, 6]) {
  const m = sandbox(rules),
    s = m.state
  for (let i = 0; i < 5; i++) ok(m, 'refresh')
  assert.deepEqual(s.choices, ['mortar', 'reaper', 'vault', 'frost'])
  const id = s.nextId,
    balance = s.bone
  ok(m, 'build', { kind: 'frost', x: m.crypt.x - 5, y: m.crypt.y + 4 })
  ok(m, 'build', { kind: 'reaper', x: m.crypt.x + 5, y: m.crypt.y + 4 })
  ok(m, 'cancel', { id })
  fullHand(s.choices)
  assert(s.choices.includes(rules === 5 ? 'rider' : 'reaper'))
  ok(m, 'cancel')
  assert.equal(s.bone, balance)
  if (rules === 6) assert.deepEqual(s.choices, ['mortar', 'reaper', 'vault', 'frost'])
  fullHand(s.choices)
}
// Pin targets in front of real weapons. Mobs enter through the spawn loop,
// so the tests cover IDs, projectile travel, support passes and attribution.
for (const marked of [false, true]) {
  const m = sandbox(),
    s = m.state
  const t = build(m, 'ballista')
  const shield = enemy(m, t, 'bulwark', 2.2),
    second = enemy(m, t, 'knight', 4.2)
  if (marked) {
    shield.marked = 25
    shield.markTicks = 65
  }
  step(m, 15)
  assert.equal(shield.hp, 10000 - (marked ? 53 : 13))
  assert.equal(second.hp, 10000 - (marked ? 42 : 0))
  assert.equal(s.ledger?.rows[t.id].damage, marked ? 95 : 13)
}
{
  const m = sandbox(),
    s = m.state
  const hex = build(m, 'hexer')
  tiers(m, hex, 1)
  const shield = enemy(m, hex, 'bulwark', 2),
    archer = enemy(m, hex, 'archer', 3.2)
  step(m, 12)
  assert.equal(shield.marked, 25)
  assert.equal(archer.marked, 25)
  ok(m, 'salvage', { id: hex.id })
  step(m, HZ * 6)
  assert(!shield.marked && !archer.marked)
  assert.ok(s.ledger!.rows[hex.id].damage > 0)
}
{
  const m = sandbox(),
    s = m.state
  const pyre = build(m, 'pyre'),
    a = enemy(m, pyre, 'knight', 2),
    b = enemy(m, pyre, 'knight', 3.2)
  until(m, () => !!a.fireTicks)
  const before = b.hp
  assert.equal(before, 9978)
  ok(m, 'salvage', { id: pyre.id })
  const saved = Match.load(m.save())
  step(m, HZ * 3)
  step(saved, HZ * 3)
  assert.equal(b.hp, before - 3 * 9)
  assert.equal(s.ledger?.rows[pyre.id].damage, (22 + 27) * 2)
  assert.equal(saved.save(), m.save())
}
{
  const m = sandbox(),
    s = m.state
  const organ = build(m, 'organ')
  const a = enemy(m, organ, 'knight', 2),
    b = enemy(m, organ, 'knight', 3.2)
  b.diverted = true
  step(m, 16)
  assert.equal(10000 - b.hp, 2 * (10000 - a.hp))
  ok(m, 'start')
  ok(m, 'upgrade', { id: organ.id })
  assert.equal(organ.refit, 40)
  reject(m, 'upgrade', { id: organ.id, index: 0 })
  const damage = s.ledger!.rows[organ.id].damage
  step(m, 39)
  assert.equal(s.ledger!.rows[organ.id].damage, damage)
  step(m, 1)
  assert(!organ.refit)
  ok(m, 'upgrade', { id: organ.id, index: 1 })
}
{
  const m = sandbox(),
    s = m.state
  const lens = build(m, 'lens'),
    boss = enemy(m, lens, 'captain', 3)
  const force = power(s, lens)
  step(m, 26)
  assert.equal(lens.focusTicks, 1)
  assert.equal(10000 - boss.hp, force + Math.round(force * 1.35))
  step(m, 110)
  assert.equal(lens.focusTicks, 4)
}
{
  const m = sandbox(),
    s = m.state
  const t = build(m, 'roost')
  tiers(m, t)
  const targets = [2, 3.5, 5].map((x) => enemy(m, t, 'knight', x))
  until(m, () => s.shots.length === 3)
  assert.equal(new Set(s.shots.map((p) => p.target)).size, 3)
  step(m, 10)
  assert(targets.every((t) => t.hp < 10000))
}
{
  const m = sandbox(),
    s = m.state
  const u = build(m, 'reaper')
  m.hero.stun = 99
  const a = enemy(m, u, 'knight', 1.4),
    b = enemy(m, u, 'priest', 2.6)
  a.hp = b.hp = 135
  step(m, 13)
  assert.equal(a.hp, 0)
  assert(b.hp > 0 && b.hp < 135)
  assert.equal(s.ledger!.rows[u.id].kills, 1)
  assert.equal(s.ledger!.rows[u.id].damage, 135 + power(s, u))
}
{
  const m = sandbox(),
    s = m.state
  const rider = build(m, 'rider', -5.5, 3.5)
  ok(m, 'rally', { ids: [rider.id], x: rider.x + 7, y: rider.y })
  until(m, () => !rider.dest)
  assert.equal(rider.gallop, rideLength(rider))
  m.hero.stun = 220
  const a = enemy(m, rider, 'knight', 1.9),
    b = enemy(m, rider, 'knight', 3.4)
  m.hero.stun = 200
  step(m, 10)
  assert.equal(10000 - a.hp, power(s, rider) * 3)
  assert.equal(a.hp, b.hp)
  assert.equal(rider.gallop, 0)
}
{
  const m = sandbox(),
    s = m.state
  s.stats.cleared = 4
  mix(m, [1, 1, 1])
  const g = build(m, 'guard'),
    f = build(m, 'ranger', -4.5, -3.5)
  tiers(m, g)
  ok(m, 'upgrade', { id: g.id, index: 1 })
  ok(m, 'start')
  g.hp = f.hp = 1
  // A pair of live, aimed archer shots in the same tick.
  for (const target of [g, f]) {
    s.shots.push({
      kind: 'archer',
      x: target.x,
      y: target.y,
      tx: target.x,
      ty: target.y,
      source: 0,
      target: target.id,
      damage: 100,
      due: s.tick + 1,
      radius: 0,
      angle: 0,
      duration: 1,
      hits: [],
    })
  }
  step(m)
  assert.equal(g.hp, g.maxHp)
  assert.equal(g.level, 5)
  assert.equal(f.hp, 0)
  assert.equal(s.council?.rescueWave, s.wave)
  assert.equal(bondOwner(s, 1), g)
  assert.equal(breakdown(m).find((t) => t.kind === 'ranger')!.alive, 0)
}
console.log(
  'Rites, bonds, refunds, cooldowns, all eight new blueprints, shield counters and combat totals passed.',
)

// A matching rotating card is optional. It buys one promotion, never a
// different unit, an invalid branch, a permanent basic or a double refund.
{
  const m = sandbox(),
    s = m.state
  const t = build(m, 'pyre')
  const find = () => {
    for (let i = 0; i < 20 && !s.choices.includes(t.kind); i++) ok(m, 'refresh')
    assert(s.choices.includes(t.kind))
  }
  reject(m, 'upgrade', { id: t.id, kind: t.kind })
  const basic = build(m, 'ballista', -5, -4)
  reject(m, 'upgrade', { id: basic.id, kind: basic.kind })
  find()
  const pin = { kind: t.kind },
    id = t.id
  ok(m, 'pin', pin)
  const first = m.price(t, true)
  reject(m, 'upgrade', { id, kind: 'mortar' })
  assert(first.upgrade < first.full && first.saving === Math.floor(first.full * 0.35))
  const before = s.bone
  ok(m, 'upgrade', { id })
  assert.equal(s.bone, before - first.full)
  assert(s.choices.includes(t.kind) && s.council!.pinned.includes(t.kind))
  reject(m, 'upgrade', { id, ...pin })
  const deal = m.price(t, true),
    balance = s.bone
  s.bone = deal.upgrade - 1
  reject(m, 'upgrade', { id, ...pin, index: 1 })
  s.bone = balance
  const initial = s.choices.slice()
  ok(m, 'upgrade', { id, ...pin, index: 1 })
  assert.equal(s.bone, balance - deal.upgrade)
  assert(!s.council!.pinned.includes(t.kind))
  assert.deepEqual(
    initial.filter((k) => k !== t.kind),
    s.choices.filter((_, i) => i !== deal.slot),
  )
  assert.equal(t.invested, first.full + deal.upgrade)
  fullHand(s.choices)
  ok(m, 'upgrade', { id, index: 0 })
  const spent = t.invested
  find()
  reject(m, 'upgrade', { id, index: 2, ...pin })
  s.stats.cleared = 4
  mix(m, [2, 2])
  const crown = m.price(t, true)
  ok(m, 'upgrade', { id, index: 2, ...pin })
  assert.equal(t.invested, spent + crown.upgrade)
  assert.equal(m.price(t).salvage, Math.floor(0.55 * (DEFS[t.kind].cost + t.invested)))
  ok(m, 'release', { id })
  assert.equal(t.invested, spent)
  reject(m, 'upgrade', { id, index: 2, ...pin })
}
console.log('Optional blueprint discounts, pins and salvage accounting passed.')

// Eclipse is an explicit opening command. It never changes a standard
// match, its seed or a checkpoint loaded without an Eclipse selection.
{
  const m = sandbox()
  ok(m, 'eclipse')
  reject(m, 'eclipse')
  const s = m.state
  const gun = build(m, 'ballista')
  const normal = enemy(m, gun, 'knight', 2, 0)
  const carrier = enemy(m, gun, 'herald', 4, 0)
  m.hero.stun = 500
  step(m, 12)
  assert.equal(normal.banner, carrier.id)
  assert.equal(normal.hp, 10000 - Math.round(power(s, gun) * 0.6))
  const previous = normal.hp
  carrier.marked = 25
  carrier.markTicks = 45
  step(m, 1)
  assert(!normal.banner)
  step(m, 33)
  assert.equal(previous - normal.hp, 42)
  carrier.marked = 0
  carrier.markTicks = 0
  ok(m, 'priority', { id: gun.id, index: 3 })
  gun.cooldown = gun.windup = 0
  step(m)
  assert.equal(gun.target, carrier.id)
  carrier.diverted = true
  step(m)
  assert(!normal.banner)
  const without = sandbox(),
    t = build(without, 'ballista')
  reject(without, 'priority', { id: t.id, index: 3 })
  reject(without, 'eclipse')
}
console.log('Eclipse opt-in, banner protection, targeting and silencing passed.')
