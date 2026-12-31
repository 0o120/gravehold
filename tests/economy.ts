import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { generate, type Point } from '../src/map'
import { Match, HZ, DEFS, type Payload, type Kind, type Unit } from '../src/sim'
import { isTroop } from '../src/units'
import { deal, council, promotionCost } from '../src/rites'
import {
  buildListFor,
  availableCard,
  cardOrder,
  canRedraw,
  usesCardEconomy,
  buildPrice,
  RESERVE,
  campArmor,
  poolFor,
} from '../src/economy'
import { expedition } from './expedition'

function ok(m: Match, cmd: string, p: Payload = {}) {
  const result = m.command(cmd, p)
  assert.equal(result, '', cmd + ' ' + JSON.stringify(p) + ' at ' + m.state.tick + ' · ' + result)
}
function no(m: Match, cmd: string, p: Payload = {}) {
  const before = m.save()
  const err = m.command(cmd, p)
  assert(err, 'Accepted ' + cmd + ' ' + JSON.stringify(p))
  assert.equal(m.save(), before, 'Partial transaction ' + cmd)
  return err
}
function ticks(m: Match, n = HZ) {
  for (let i = 0; i < n; i++) m.step()
}
function wait(m: Match, done: () => boolean) {
  for (let i = 0; i < 1300 && !done(); i++) m.step()
  assert(done(), 'Timed out at ' + m.state.tick + ' ' + m.state.notice)
}
const at = (m: Match, x = 6, y = 3) => ({ x: m.crypt.x + x, y: m.crypt.y + y })
function place(m: Match, kind: Kind, p: Point) {
  const next = m.state.nextId
  ok(m, 'build', { kind, ...p })
  wait(m, () => !m.state.jobs.length)
  const made = m.state.units.find((t) => t.id >= next && t.kind === kind && m.owns(t))
  assert(made)
  return made
}
const seed = generate(192, 'ivy')
{
  const raw = readFileSync('tests/legacy-v5.json', 'utf8')
  const old = Match.load(raw)
  assert(!usesCardEconomy(old.state))
  assert(old.state.units.some((u) => u.kind === 'barracks'))
  assert(buildListFor(old.state).includes('barracks'))
  assert(old.save() === raw && Match.replay(old.history()).save() === raw)
  const m = expedition()
  const s = m.state
  assert(usesCardEconomy(s))
  assert.deepEqual(buildListFor(s), ['outpost'])
  assert(!poolFor(s).includes('barracks'))
  assert.equal(poolFor(s).length, 20)
  no(m, 'build', { kind: 'barracks', ...at(m) })
  no(m, 'autoGuard', { id: m.crypt.id })
  for (const kind of ['siege', 'mender'] as Kind[]) {
    assert(!s.choices.includes(kind))
    no(m, 'build', { kind, ...at(m) })
  }
  const post = place(m, 'outpost', at(m, 7, 4))
  assert.equal(m.incomeRate(), 2)
  assert.equal(m.economy().posts, 0)
  const initial = s.choices.slice()
  const k = initial.find(isTroop)!
  no(m, 'train', { kind: 'mender', id: post.id })
  no(m, 'train', { kind: 'ballista', id: post.id })
  ok(m, 'pin', { kind: k })
  const before = s.bone
  ok(m, 'train', { kind: k, id: post.id })
  assert.deepEqual(s.choices, initial)
  const bad = JSON.parse(m.save())
  bad.units.find((t: Unit) => t.id === post.id).drill.kind = 'mender'
  assert.throws(() => Match.load(JSON.stringify(bad)), /recruitment|inventory/)
  assert.deepEqual(cardOrder(s, k), { kind: 'train', id: post.id })
  assert.equal(m.economy().escrow, DEFS[k].cost)
  assert.equal(s.bone, before - DEFS[k].cost)
  no(m, 'build', { kind: k, ...at(m, -6, -3) })
  no(m, 'train', { kind: k, id: post.id })
  ok(m, 'cancelTrain', { id: post.id })
  assert(availableCard(s, k))
  assert.deepEqual(s.choices, initial)
  assert.equal(s.bone, before)
  assert.deepEqual(s.council!.pinned, [k])
  ok(m, 'train', { kind: k, id: post.id })
  ok(m, 'refresh')
  assert(s.choices.includes(k) && s.choices.some((t) => isTroop(t) && availableCard(s, t)))
  const held = s.choices.slice()
  const continued = Match.load(m.save())
  ticks(m, 100)
  ticks(continued, 100)
  assert(continued.save() === m.save())
  assert(!s.council!.pinned.includes(k) && !s.choices.includes(k))
  assert(s.units.some((t) => m.owns(t) && t.kind === k))
  assert.deepEqual(
    held.slice().filter((t) => t !== k),
    s.choices.filter((t) => held.includes(t)),
  )
  ticks(m, 26 * HZ)
  assert(!s.units.some((u) => u.post))
  assert(m.save() === Match.replay(m.history()).save())
  console.log(
    'Legacy replay, retired barracks, real training, no free troops, refund, pin, redraw and reload passed',
  )
}

// Simultaneous seats share neither a card nor a reservation. Post removal
// releases the owning player's held card and refunds exactly once.
{
  const m = expedition(192, 'ivy', 2)
  const a = place(m, 'outpost', at(m, 7, 4))
  const s = m.state
  const k = s.choices.find(isTroop)!
  const amount = s.bone
  ok(m, 'train', { kind: k, id: a.id })
  m.selectSeat(2)
  const second = m.state.bone
  no(m, 'cancelTrain', { id: a.id })
  no(m, 'train', { id: a.id, kind: k })
  assert(!cardOrder(m.state, k))
  ok(m, 'refresh')
  assert.equal(m.state.bone, second)
  assert.deepEqual(cardOrder(s, k), { kind: 'train', id: a.id })
  m.selectSeat(1)
  const refund = m.price(a).salvage
  ok(m, 'salvage', { id: a.id })
  assert.equal(s.bone, amount + refund)
  assert(availableCard(s, k))
  no(m, 'cancelTrain', { id: a.id })
  assert(m.save() === Match.replay(m.history()).save())
}

{
  const m = expedition()
  const s = m.state
  const seen = new Set<Kind>()
  let wildcard = 0
  for (let i = 0; i < 300; i++) {
    s.council = council(i)
    s.bag = []
    s.choices = []
    for (let j = 0; j < 20; j++) {
      deal(s)
      assert.equal(new Set(s.choices).size, 4)
      assert(s.choices.some(isTroop))
      for (const t of s.choices) seen.add(t)
      const ix = s.choices.findIndex(isTroop)
      const other = s.choices.slice()
      deal(s, ix)
      if (!s.choices.some(isTroop)) wildcard++
      assert.notEqual(s.choices[ix], other[ix])
      assert(s.choices.every((k, index) => index === ix || other[index] === k))
    }
  }
  assert.equal(wildcard > 0, true)
  assert.deepEqual(seen, new Set(poolFor(s)))
  console.log(
    '6,000 Conquest hands, 20 unique offers and ' +
      wildcard +
      ' single-slot refills without a troop before rolling',
  )
}

// Reserve all four rotating slots using the original seeded hand. No
// charge or advance of the random stream while every offer is in use.
{
  const m = new Match(seed, 0, true)
  const s = m.state
  s.bone = 1500
  const hand = [...s.choices]
  const start = s.council!.seed
  for (const [i, k] of hand.entries()) {
    const p = at(m, (i % 2 === 0 ? 1 : -1) * 5, i < 2 ? -4 : 4)
    ok(m, 'build', { kind: k, ...p })
    no(m, 'build', { kind: k, ...at(m, 0, 6) })
    assert(!availableCard(s, k))
  }
  assert(!canRedraw(s))
  no(m, 'refresh')
  while (s.jobs.length) ok(m, 'cancel', { id: s.jobs[0].id })
  assert.equal(s.council!.seed, start)
  assert.deepEqual(s.choices, hand)
  assert.equal(s.bone, 1500)
  const [k] = hand
  const unit = place(m, k, at(m, -5, 4))
  for (let i = 0; i < 12 && !s.choices.includes(k); i++) ok(m, 'refresh')
  assert(m.price(unit, true).saving > 0)
  ok(m, 'build', { kind: k, ...at(m, 5, 4) })
  assert.equal(m.price(unit, true).saving, 0)
  no(m, 'upgrade', { id: unit.id, kind: k })
  ok(m, 'cancel')
  ok(m, 'upgrade', { id: unit.id, kind: k })
  assert(!s.choices.includes(k))
  console.log(
    'Interleaved refunds preserve hand and RNG. Reserved cards cannot buy a second unit or a discount.',
  )
}

// The reserve includes refundable work, but never confiscates earned loot.
{
  const m = new Match(seed, 0)
  const s = m.state
  s.bone = RESERVE - 1
  const before = s.stats.earned
  ticks(m, HZ * 3)
  assert.equal(s.bone, RESERVE)
  assert.equal(s.stats.earned, before + 1)
  assert.equal(m.incomeRate(), 0)
  ok(m, 'build', { kind: 'ballista', ...at(m, -5, 3) })
  assert.equal(m.economy().escrow, 64)
  ticks(m, 20)
  assert.equal(m.incomeRate(), 0)
  ok(m, 'cancel')
  assert.equal(s.bone, RESERVE)
  ok(m, 'upgrade', { id: m.crypt.id })
  assert.equal(m.incomeRate(), 3)
  ok(m, 'upgrade', { id: m.crypt.id, index: 0 })
  assert.equal(m.incomeRate(), 5)
  s.bone = 2000
  ok(m, 'upgrade', { id: m.crypt.id, index: 0 })
  s.bone = 0
  assert.equal(m.economy().gross, 7)
  assert.equal(m.incomeRate(), 6)
  ticks(m, HZ)
  assert.equal(s.bone, 6)
  s.stats.cleared = 4
  assert.equal(m.incomeRate(), 7)
  assert.equal(promotionCost('crypt', 4), 480)
  assert.equal(promotionCost('crypt', 4, 5), 384)
  s.bone = RESERVE + 55
  ticks(m, HZ)
  assert.equal(s.bone, RESERVE + 55)
}

{
  const m = new Match(seed, 0, true)
  const s = m.state
  s.bone = 3000
  const sites = [
    [-5, 3],
    [5, -2],
    [-5, -3],
    [3, 6],
    [-2, 6],
    [-1, -6],
    [7, 3],
    [-5, 0],
  ]
  for (const [i, price] of [64, 64, 64, 76, 88, 100, 112, 112].entries()) {
    assert.equal(buildPrice(s, 'ballista'), price)
    const [dx, dy] = sites[i]
    const pos = at(m, dx, dy)
    const before = s.bone
    ok(m, 'build', { kind: 'ballista', ...pos })
    assert.equal(s.bone, before - price)
    assert.equal(s.jobs.at(-1)!.cost, price)
  }
  ok(m, 'cancel', { id: s.jobs.at(-1)!.id })
  assert.equal(buildPrice(s, 'ballista'), 112)
  wait(m, () => !s.jobs.length)
  const built = s.units.filter((u) => u.kind === 'ballista')
  assert.equal(built.length, 7)
  const fourth = built[3]
  assert.equal(fourth.builtFor, 76)
  assert.equal(m.price(fourth).salvage, Math.floor(76 * 0.55))
  ok(m, 'salvage', { id: fourth.id })
  assert.equal(buildPrice(s, 'ballista'), 112)
  ok(m, 'salvage', { id: built[0].id })
  assert.equal(buildPrice(s, 'ballista'), 100)
  const clone = Match.load(m.save())
  assert.equal(buildPrice(clone.state, 'ballista'), 100)
  assert.equal(clone.save(), m.save())
  console.log('Reserve, growth, wallet, repeat pricing, cancellation, salvage and archived promotions passed')
}

// A home attack field includes every open tile around the crypt. A walled
// pocket within that radius must not be a legal warp, rally or move target.
{
  const m = expedition(192, 'lily'),
    nav = m.nav
  const pocket = at(m, -0.5, 2.5)
  for (const x of [-1, 0, 1])
    for (const y of [-1, 0, 1]) {
      if (x || y) nav.set({ x: pocket.x + x, y: pocket.y + y }, 1, true)
    }
  assert.equal(nav.dist(pocket, nav.fields[0]), 0)
  assert(!nav.reachable(pocket))
  no(m, 'move', { ids: [m.hero.id], ...pocket })
  ok(m, 'warp', { id: m.crypt.id })
  assert(nav.reachable(m.hero))
  assert(Math.hypot(m.hero.x - pocket.x, m.hero.y - pocket.y) > 0.99)
}

function shot(m: Match, target: Unit, source = 1, damage = 100) {
  const s = m.state
  const hp = target.hp
  s.shots.push({
    kind: 'ranger',
    source,
    target: target.id,
    x: target.x,
    y: target.y,
    tx: target.x,
    ty: target.y,
    due: s.tick + 1,
    angle: 0,
    hits: [],
    duration: 1,
    radius: 0,
    damage,
  })
  m.step()
  return hp - target.hp
}
for (const hard of [false, true]) {
  const m = expedition(192, 'ivy', 1, hard),
    s = m.state
  const w = s.war!
  const boss = m.unitByID(w.bosses[0])!
  assert.equal(shot(m, boss), 0)
  m.hero.x = boss.x + 1
  m.hero.y = boss.y
  m.hero.stun = 400
  assert.equal(campArmor(s, 0), hard ? 50 : 35)
  assert.equal(shot(m, boss), hard ? 50 : 65)
  boss.marked = 25
  boss.markTicks = 4
  assert.equal(shot(m, boss), 125)
  boss.marked = 0
  w.camps[0] = true
  assert.equal(shot(m, boss), 100)
  assert.equal(m.economy().limit, 7)
  s.bone = RESERVE
  shot(m, boss, 1, 10000)
  assert(w.captured[0])
  assert.equal(m.economy().limit, 8)
  assert.equal(s.bone, RESERVE + 125 + 36)
  assert.equal(m.economy().rate, 0)
}

// With two Toll Collectors a single diversion must still pay only once.
{
  const m = new Match(seed, 0, true),
    s = m.state
  s.bone = 20000
  for (const dx of [5, -5]) {
    for (let i = 0; i < 20 && !s.choices.includes('vault'); i++) ok(m, 'refresh')
    const vault = place(m, 'vault', at(m, dx, -3))
    ok(m, 'upgrade', { id: vault.id })
    ok(m, 'upgrade', { id: vault.id, index: 1 })
  }
  s.spawns.push({ kind: 'knight', gate: 0, at: s.tick + 1 })
  m.step()
  const unit = s.units.at(-1)!
  const loc = m.world.approaches[0]
  unit.x = loc.x
  unit.y = loc.y
  unit.stun = 100
  assert.equal(m.bell(0).ids.length, 1)
  const amount = s.bone
  ok(m, 'bell', { index: 0 })
  assert.equal(s.bone, amount + 2)
  s.relics = [5]
  shot(m, unit, 1, 10000)
  assert.equal(s.bone, amount + 2 + 2 + 1)
  console.log(
    'Warp access, camp armor, Hexer counter, objective payouts and non-stacking diversion rewards passed',
  )
}
