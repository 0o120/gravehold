import assert from 'node:assert/strict'
import { Match, DEFS, HZ, type Payload, type Unit, type Kind } from '../src/sim'
import { generate, type Point } from '../src/map'
import { within, frontierWorld, FORTS } from '../src/frontier'
import { guardCycle, planPost } from '../src/conquest'
import { interceptLimit } from '../src/intent'
import { isTroop } from '../src/units'
import { expedition } from './expedition'
const ok = (m: Match, a: string, p: Payload = {}) =>
  assert.equal(m.command(a, p), '', a + ' ' + JSON.stringify(p))
function bad(m: Match, a: string, p: Payload = {}) {
  const snapshot = m.save()
  const msg = m.command(a, p)
  assert(msg, 'Should reject ' + a + ' ' + JSON.stringify(p))
  assert.equal(m.save(), snapshot)
  return msg
}
function step(m: Match, n = 1) {
  for (let i = 0; i < n; i++) m.step()
}
function until(m: Match, test: () => boolean, limit = 750) {
  for (let i = 0; i < limit && !test(); i++) m.step()
  assert(test(), 'Timed out at ' + m.state.tick + ' ' + m.state.notice)
}
function xy(origin: Point, x: number, y: number) {
  return { x: origin.x + x, y: origin.y + y }
}
function at(m: Match, x: number, y: number) {
  return xy(m.crypt, x, y)
}
function place(m: Match, kind: Kind, p: Point) {
  const s = m.state,
    id = s.nextId
  ok(m, 'build', { kind, ...p })
  until(m, () => !s.jobs.length)
  const built = s.units.find((u) => u.id >= id && u.kind === kind && u.team === 1)
  assert(built, kind + ' ' + s.notice)
  return built
}
function move(u: Unit, p: Point) {
  u.x = u.px = p.x
  u.y = u.py = p.y
}
function mob(m: Match, p: Point, kind: Kind = 'knight', hp = 80) {
  const s = m.state
  s.spawns.push({ kind, gate: 0, at: s.tick + 1 })
  step(m)
  const t = s.units.at(-1)!
  assert.equal(t.kind, kind)
  move(t, p)
  t.stun = 700
  t.hp = t.maxHp = hp
  return t
}
function poke(m: Match, u: Unit, damage: number) {
  const s = m.state
  s.shots.push({
    kind: 'archer',
    x: u.x,
    y: u.y,
    tx: u.x,
    ty: u.y,
    source: 0,
    target: u.id,
    damage,
    due: s.tick + 1,
    radius: 0,
    angle: 0,
    duration: 1,
    hits: [],
  })
  step(m)
}
function solo() {
  const m = new Match(generate(192, 'lily'), 0, true)
  m.state.bone = 5000
  const u = place(m, 'hexer', at(m, -4.5, -4.5))
  // Use the public troop offer stream for a short-range Guard.
  for (let i = 0; i < 30 && !m.state.choices.includes('guard'); i++) ok(m, 'refresh')
  ok(m, 'salvage', { id: u.id })
  const guard = place(m, 'guard', at(m, -4.5, -4.5))
  m.hero.stun = 10000
  return { m, g: guard, ids: [guard.id] }
}
{
  const { m, g, ids } = solo(),
    home = { x: g.x, y: g.y }
  const t = mob(m, xy(g, 6, 0))
  step(m, 8)
  assert(g.moving && g.pursue === t.id && g.x > home.x + 1, 'Guard ignored visible intruder')
  until(m, () => !m.unitByID(t.id))
  until(m, () => within(g, home, 0.7))
  const another = mob(m, xy(g, 5, 0), 'knight', 10000)
  step(m, 11)
  assert(g.pursue === another.id)
  for (let i = 0; i < 120; i++) {
    move(another, xy(home, Math.min(16, 6 + i * 0.19), 0))
    m.step()
    assert(within(g, home, interceptLimit(g) + 0.5), 'Guard abandoned its post')
  }
  assert(within(g, home, 0.7))
  ok(m, 'hold', { ids })
  const fixed = { x: g.x, y: g.y }
  move(another, xy(g, 4, 0))
  step(m, 35)
  assert(within(g, fixed, 0.01) && another.hp === 10000)
  move(another, xy(g, 1.3, 0))
  step(m, 22)
  assert(another.hp < 10000 && within(g, fixed, 0.01))
  ok(m, 'guard', { ids })
  move(another, xy(g, 5.4, 0))
  step(m, 12)
  assert(!within(g, fixed, 0.5))
  console.log('Guard intercept, pursuit limit, return and hold passed.')
}
{
  const { m, g, ids } = solo(),
    a = { x: g.x, y: g.y },
    b = xy(a, 9, 0)
  ok(m, 'patrol', { ids, ...b })
  until(m, () => within(g, b, 0.45))
  until(m, () => within(g, a, 0.45))
  ok(m, 'march', { ids, ...b })
  const foe = mob(m, xy(a, 4, 1.5), 'knight', 45)
  until(m, () => !foe.hp)
  until(m, () => !g.dest && within(g, b, 0.4))
  assert.equal(g.order, 'guard')
  const enemy = mob(m, xy(b, -4, 1), 'knight', 90)
  ok(m, 'move', { ids, ...a })
  until(m, () => !g.dest)
  assert.equal(enemy.hp, 90, 'Direct move interrupted')
  assert(within(g, a, 0.5))
}
{
  const { m, g, ids } = solo()
  ok(m, 'hold', { ids })
  const t = mob(m, xy(g, 0, -4), 'knight', 1000)
  t.stun = 0
  until(m, () => !!t.pursue || !!t.windup, 20)
  assert(t.pursue === g.id || t.target === g.id)
  until(m, () => g.hp < g.maxHp)
  assert.equal(t.target, g.id)
}
{
  const m = expedition(),
    s = m.state
  const f = m.world.frontier!
  const patrol = s.units.find((t) => t.assignment?.type === 'patrol' && t.kind === 'knight')!
  const home = patrol.assignment!.home
  const start = { x: patrol.x, y: patrol.y }
  step(m, 40)
  assert(!within(patrol, start, 0.7))
  m.hero.stun = 500
  move(m.hero, xy(home, 0, 2))
  until(m, () => !!patrol.pursue || patrol.target === m.hero.id, 45)
  move(m.hero, at(m, 4, 0))
  step(m, 110)
  assert(within(patrol, home, 8), 'Patrol left its region')
  const guard = s.units.find((t) => t.assignment?.type === 'boss' && t.assignment.fort === 1)!
  assert(!m.visible(guard))
  bad(m, 'attack', { ids: [1], id: guard.id })
  const damage = () => {
    s.shots.push({
      kind: 'ranger',
      source: 1,
      target: guard.id,
      x: guard.x,
      y: guard.y,
      tx: guard.x,
      ty: guard.y,
      due: s.tick + 1,
      angle: 0,
      hits: [],
      duration: 1,
      radius: 0,
      damage: 10000,
    })
    step(m)
  }
  damage()
  assert.equal(guard.hp, guard.maxHp, 'Sniped commander through sealed ward')
  move(m.hero, xy(f.keeps[1], 1, 0))
  damage()
  assert(s.war!.captured[1] && m.hero.hp > 0)
  assert(!m.upcoming().gates.includes(1) && !m.forecast(9).mix.acolyte)
  assert.equal(s.status, 'prep')
  for (const i of [2, 3, 0]) {
    const t = m.unitByID(s.war!.bosses[i])!
    move(m.hero, xy(f.keeps[i], 1, 0))
    poke(m, t, 10000)
  }
  assert.equal(s.status, 'won')
  assert(s.war!.captured.every(Boolean))
  console.log('Patrol response, ward, expedition rewards, suppressing reinforcements and victory passed.')
}
{
  // Archives retain post recruitment, free guards and original income.
  const m = expedition(192, 'ivy', 1, false, undefined, 5),
    s = m.state
  s.bone = 2000
  const post = place(m, 'outpost', at(m, 7, 4))
  const position = xy(post, -2.5, 1.5)
  assert(post.linked && m.incomeRate() === 3)
  ok(m, 'postRally', { id: post.id, ...position })
  const money = s.bone
  ok(m, 'train', { id: post.id, kind: 'mender' })
  bad(m, 'train', { id: post.id, kind: 'siege' })
  ok(m, 'cancelTrain', { id: post.id })
  assert.equal(s.bone, money)
  ok(m, 'train', { id: post.id, kind: 'mender' })
  const loaded = Match.load(m.save())
  step(loaded, 85)
  step(m, 85)
  assert(m.save() === loaded.save())
  const healer = s.units.find((t) => t.kind === 'mender')!
  assert(healer && within(position, healer, 0.75))
  m.hero.hp -= 140
  move(m.hero, xy(healer, -2, 0))
  until(m, () => m.hero.hp >= 250)
  assert(s.ledger!.rows[healer.id].healing > 0)
  const hall = place(m, 'barracks', at(m, -5.5, 3.5))
  step(m, guardCycle(hall) + 1)
  assert(s.units.some((t) => t.post === hall.id))
  ok(m, 'autoGuard', { id: hall.id })
  step(m, guardCycle(hall) + 1)
  assert.equal(s.units.filter((t) => t.post === hall.id).length, 1)
  assert(s.wave >= 1)
}
{
  const w = frontierWorld(192, 'ivy')
  const m = new Match(w, 0, false, 5, 4),
    s = m.state
  const target = w.sites[0],
    before = m.save()
  bad(m, 'claim', { x: NaN, y: -1 })
  bad(m, 'claim', w.frontier!.keeps[0])
  bad(m, 'start')
  assert.equal(m.save(), before)
  ok(m, 'claim', target)
  m.selectSeat(2)
  bad(m, 'claim', target)
  ok(m, 'claim', w.sites[1])
  step(m, 100)
  assert(m.exploring && m.hearts().length === 2)
  assert.equal(m.state.bone, 300)
  const checkpoint = m.save()
  const copy = Match.load(checkpoint)
  step(m, 75 * HZ - 100)
  step(copy, 75 * HZ - 100)
  assert.equal(m.save(), copy.save())
  assert.equal(m.hearts().length, 4)
  assert(!m.exploring)
  assert(m.hero.owner === 2)
  const firstHero = m.keeper(1),
    firstHeart = m.heart(1)
  const first = m.board(1)
  const other = m.state
  bad(m, 'salvage', { id: firstHeart.id })
  bad(m, 'upgrade', { id: firstHero.id })
  bad(m, 'move', { ids: [firstHero.id], ...at(m, 5, 2) })
  bad(m, 'move', { ids: [firstHero.id, m.hero.id], ...at(m, 5, 2) })
  assert(!m.selectSeat(5))
  ok(m, 'upgrade', { id: m.crypt.id })
  assert.equal(m.state.bone, 180)
  assert.equal(first.bone, 300)
  const deck = first.choices.slice()
  ok(m, 'refresh')
  assert.deepEqual(first.choices, deck)
  assert(!first.council!.redraws)
  const where = at(m, 5, 4)
  ok(m, 'build', { kind: 'outpost', ...where })
  assert(!first.jobs.length)
  m.selectSeat(1)
  assert.match(bad(m, 'build', { kind: 'ballista', ...where }), /queued/)
  until(m, () => !other.jobs.length)
  const post = s.units.find((u) => u.kind === 'outpost')!
  assert.equal(post.owner, 2)
  bad(m, 'upgrade', { id: post.id })
  bad(m, 'train', { id: post.id, kind: 'guard' })
  ok(m, 'warp', { id: post.id })
  assert(within(m.hero, post, 4))
  assert(m.visible(m.heart(4)))
  const replay = Match.replay(m.history())
  assert(m.save() === replay.save())
  const original = s.bone
  poke(m, m.heart(2), 10000)
  assert.equal(m.hearts().length, 3)
  assert(s.status !== 'lost' && m.keeper(2).hp > 0)
  ok(m, 'rebuild', { id: m.heart(2).id })
  assert.equal(s.bone, original - 110)
  m.selectSeat(3)
  bad(m, 'rebuild', { id: m.heart(2).id })
  until(m, () => m.heart(2).hp > 0)
  assert(m.hearts().length === 4)
  for (let i = 1; i <= 4; i++) poke(m, m.heart(i), 50000)
  assert.equal(m.state.status, 'lost')
  console.log(
    'Shared opening, four seats, contested foundations, isolated economies, ownership, rescue and last Heart loss passed.',
  )
}
{
  const m = expedition(256, 'lily')
  const s = m.state
  const forces = FORTS.map((f) => f.raider)
  for (const wave of [5, 10, 12, 13, 22]) {
    const v = m.forecast(wave)
    for (const foe of forces) assert(v.mix[foe])
  }
  s.wave = 12
  s.status = 'wave'
  s.spawns = []
  step(m, 1)
  assert.equal(s.status, 'prep')
  assert.equal(s.stats.cleared, 12)
  ok(m, 'start')
  step(m, 40)
  assert.equal(s.wave, 13)
  assert(s.units.some((u) => u.invading))
  const units = s.units.filter((u) => isTroop(u.kind) || u.kind === 'knell')
  assert(units.every((u) => DEFS[u.kind].speed > 0))
}
console.log('Waves after twelve passed.')
{
  const m = expedition(192, 'ivy', 1, false, [{ x: 163, y: 117 }])
  const first = place(m, 'outpost', { x: 168, y: 141 })
  const start = m.save(),
    site = planPost(m, 3)
  assert(site?.ok && within(first, site, 31) && !within(first, site, 9.99))
  assert(m.save() === start)
  const b = place(m, 'outpost', { x: site.x, y: site.y })
  assert(b.linked && within(b, m.world.frontier!.keeps[3], 32))
  assert(m.save() === Match.replay(m.history()).save())
}
{
  // Both commands are legal, but Keeper 1 walks through Keeper 2's
  // foundation on the way to a more distant site. Neither claim may vanish.
  const m = new Match(frontierWorld(192, 'cross-0'), 0, false, 5, 2)
  const near = { x: 106, y: 98 },
    far = { x: 119, y: 98 }
  ok(m, 'claim', far)
  m.selectSeat(2)
  ok(m, 'claim', near)
  bad(m, 'move', { ids: [m.hero.id], ...far })
  until(m, () => !m.exploring, 130)
  assert(within(m.heart(1), far, 0) && within(m.heart(2), near, 0))
  assert(m.save() === Match.replay(m.history()).save())
  console.log('Overlapping survey routes preserve both accepted reservations.')
}

{
  // Newly raised soldiers start as guards. When archers outside their
  // usual detection radius hit them, they investigate within the leash.
  const { m, g } = solo(),
    a = { x: g.x, y: g.y }
  const t = mob(m, xy(g, 8.6, 0), 'archer', 60)
  step(m, 6)
  assert(!g.pursue)
  m.state.shots.push({
    kind: 'archer',
    source: t.id,
    target: g.id,
    x: g.x,
    y: g.y,
    tx: g.x,
    ty: g.y,
    damage: 6,
    due: m.state.tick + 1,
    radius: 0,
    angle: 0,
    duration: 1,
    hits: [],
  })
  until(m, () => g.pursue === t.id, 15)
  until(m, () => !t.hp)
  until(m, () => within(g, a, 0.7))
}
{
  const m = expedition(),
    s = m.state
  const j = m.crypt
  function uncharted(origin: Point, minimum: number) {
    for (let dist = 30; dist >= 27; dist--)
      for (let i = 0; i < 144; i++) {
        const x = origin.x + Math.cos((i * Math.PI) / 72) * dist,
          y = origin.y + Math.sin((i * Math.PI) / 72) * dist
        const p = m.preview('outpost', x, y)
        if (
          p.ok &&
          p.scout &&
          !within(p, j, minimum) &&
          !m.nav.blocked[Math.floor(p.y) * s.n + Math.floor(p.x)]
        )
          return { x: p.x, y: p.y }
      }
    throw Error('No uncharted site near ' + JSON.stringify(origin))
  }
  const p = uncharted(j, 26)
  assert(!m.known(p))
  assert(!m.preview('barracks', p.x, p.y).ok)
  ok(m, 'build', { ...p, kind: 'outpost' })
  assert.match(bad(m, 'build', { ...xy(p, 1, 0), kind: 'outpost' }), /tiles between/)
  assert(!m.known(p))
  step(m, 17)
  const save = Match.load(m.save())
  assert.deepEqual(m.sight!.now, save.sight!.now)
  until(m, () => !s.jobs.length)
  step(save, m.state.tick - save.state.tick)
  assert(m.known(p) && m.visible(p) && m.save() === save.save())
  const a = s.units.find((t) => t.kind === 'outpost')!
  assert(a?.linked)
  const q = uncharted(a, 35)
  const b = place(m, 'outpost', q)
  assert(b.linked)
  const troop = s.choices.find(isTroop)!
  ok(m, 'train', { id: b.id, kind: troop })
  ok(m, 'salvage', { id: a.id })
  assert(!b.linked && !m.preview('ballista', b.x + 4, b.y).ok)
  bad(m, 'warp', { id: b.id })
  const wait = b.drill!.left
  step(m, 25)
  assert.equal(b.drill?.left, wait)
  const back = place(m, 'outpost', p)
  assert(back.linked && b.linked)
  until(m, () => !b.drill)
  assert(s.units.some((u) => u.kind === troop))
  assert.equal(m.save(), Match.replay(m.history()).save())
  console.log(
    'Uncharted construction, reservations, supply breaks, training pause, reconnection and exact sight on resume passed.',
  )
}
{
  const m = expedition(),
    s = m.state
  for (let i = 0; i < 12 && !s.choices.includes('siege'); i++) ok(m, 'refresh')
  const u = place(m, 'siege', at(m, 5, 4))
  const boss = m.unitByID(s.war!.bosses[0])!
  const f = m.world.frontier!
  for (const t of s.units) if (t.team === 2) t.stun = 300
  const dx = boss.x > 96 ? -1 : 1,
    dy = boss.y > 96 ? -1 : 1
  move(u, xy(f.keeps[0], 9 * dx, 9 * dy))
  u.level = 3
  u.path = 0
  step(m)
  assert(!m.assaulting(0))
  ok(m, 'march', { ids: [u.id], ...f.keeps[0] })
  until(m, () => m.assaulting(0), 65)
  until(m, () => boss.hp < boss.maxHp, 150)
  assert(boss.maxHp - boss.hp >= DEFS.siege.damage * 3)
  console.log('A lone ranged assault moved inside a sealed ward and fired its Breach projectile.')
}
{
  const m = expedition(192, 'ivy', 2),
    s = m.state
  const hand = [...s.choices],
    stock = [...s.bag],
    seed = s.council!.seed
  ok(m, 'pin', { kind: hand[0] })
  ok(m, 'build', { kind: s.choices[0], ...at(m, 5, 3) })
  assert.deepEqual(s.council!.pinned, [hand[0]])
  m.selectSeat(2)
  ok(m, 'refresh')
  m.selectSeat(1)
  ok(m, 'cancel')
  assert.deepEqual(hand, s.choices)
  assert.deepEqual(stock, s.bag)
  assert.equal(seed, s.council!.seed)
  assert.deepEqual(s.council!.pinned, [hand[0]])
  assert(m.save() === Match.replay(m.history()).save())
  s.stats.cleared = 4
  for (const id of [1, 2]) {
    m.selectSeat(id)
    m.state.bone = 2000
    for (let i = 0; i < 2; i++) ok(m, 'rite', { index: 0 })
    ok(m, 'upgrade', { id: m.crypt.id })
    for (let i = 0; i < 3; i++) ok(m, 'upgrade', { id: m.crypt.id, index: 0 })
    assert.equal(m.crypt.level, 5)
    assert.equal(m.crypt.bond, 0)
  }
  assert.equal(m.state.units.filter((t) => t.bond === 0).length, 2)
  bad(m, 'release', { id: m.heart(1).id })
  ok(m, 'release', { id: m.crypt.id })
  assert.equal(m.heart(1).level, 5)
  console.log('Another keeper cannot consume a pinned refund or lock a teammate out of a five-star bond.')
}
{
  const m = expedition(192, 'ivy', 1, false, undefined, 5),
    s = m.state
  const a = place(m, 'barracks', at(m, 6.5, 3.5))
  step(m, guardCycle(a) + 4)
  const auto = s.units.find((t) => t.post === a.id)!
  assert(auto && auto.free)
  assert.equal(m.price(auto).salvage, 0)
  ok(m, 'postRally', { id: a.id, ...at(m, 3, 4) })
  ok(m, 'postRally', { id: a.id, clear: true })
  assert(!a.rallyPoint)
  const before = s.bone
  ok(m, 'salvage', { id: auto.id })
  assert.equal(before, s.bone)
}

{
  const m = expedition(192, 'ivy', 1, false, undefined, 5)
  const post = place(m, 'outpost', at(m, 7, 4))
  for (let i = 0; i < 7; i++) {
    ok(m, 'train', { id: post.id, kind: 'guard' })
    until(m, () => !post.drill)
  }
  const team = m.state.units.filter((t) => m.owns(t) && t.kind === 'guard')
  assert.equal(team.length, 7)
  const target = m.world.frontier!.spawn,
    ids = team.map((t) => t.id)
  const dx = target.x - team[0].x,
    dy = target.y - team[0].y
  const depth = () =>
    team.map((t) => {
      const q = t.formation!
      return (
        Math.round((((target.x - q.x) * dx + (target.y - q.y) * dy) * 100) / (Math.hypot(dx, dy) * 1.46)) + 0
      )
    })
  bad(m, 'formation', { formation: 'wrong' as 'line' })
  bad(m, 'group', { ids: 'bad' as unknown as number[], index: 0 })
  for (const formation of ['ranks', 'line', 'wedge', 'rows'] as const) {
    ok(m, 'formation', { formation })
    ok(m, 'move', { ids, ...target })
    assert(team.every((t) => t.formation))
    const rows = depth()
    if (formation === 'rows') assert.deepEqual(rows, [0, 0, 0, 0, 0, 100, 100])
    if (formation === 'line') assert.deepEqual(rows, [0, 0, 0, 0, 0, 0, 0])
    if (formation === 'wedge') assert.deepEqual(rows, [0, 82, 82, 164, 164, 246, 246])
    if (formation === 'ranks') assert(rows.some((v) => v < 0))
  }
  const places = team.map((t) => t.formation!)
  until(m, () => team.every((t) => t.order === 'guard'), 170)
  assert(team.every((t, i) => within(t, places[i], 0.5)))
  assert(m.save() === Match.replay(m.history()).save())
  console.log('Seven trained soldiers verified cluster, line, wedge and five-wide ranks.')
}
