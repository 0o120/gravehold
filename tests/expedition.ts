import { frontierWorld, FORTS, within, squared, toward } from '../src/frontier'
import { supply, POST_SPACING, planPost } from '../src/conquest'
import { type Point } from '../src/map'
import { Match, DEFS, HZ, type Payload, type Kind, type Unit } from '../src/sim'
import { isTroop, TOWERS } from '../src/units'
import { CURRENT_RULES, usesCardEconomy, buildPrice } from '../src/economy'
import { relicCount } from '../src/progression'
import { writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'

export function expedition(
  n = 192,
  seed = 'ivy',
  seats = 1,
  eclipse = false,
  starts?: Point[],
  rules = CURRENT_RULES,
) {
  const m = new Match(frontierWorld(n, seed), 0, false, rules, seats)
  if (eclipse) assert.equal(m.command('eclipse'), '')
  for (let owner = 1; owner <= seats; owner++) {
    m.selectSeat(owner)
    const site = starts?.[owner - 1] ?? m.world.sites[owner - 1]
    assert.equal(m.command('claim', site), '')
  }
  m.selectSeat(1)
  for (let i = 0; i < 1700 && m.exploring; i++) m.step()
  assert(!m.exploring)
  return m
}
export type RecruitPlan = 'station' | 'noRoll' | 'regroup'
export function ai(m: Match, owner = 1, verbose = false, plan: RecruitPlan = 'station') {
  let target = -1,
    camp = 0,
    waiting = 0,
    task = 'home',
    spot: Point | undefined,
    attackAt = 0,
    tries = 0,
    lastLog = '',
    last = 0,
    fail = ''
  const f = m.world.frontier!
  const near = (p: Point, q: Point) => squared(p, q)
  return () => {
    m.selectSeat(owner)
    const s = m.state,
      w = s.war!,
      h = m.hero,
      c = m.crypt
    const home = (u: Unit) => within(u, c, 14)
    const allies = s.units.filter((u) => m.owns(u) && u.hp > 0)
    const army = allies.filter((t) => isTroop(t.kind))
    const towers = allies.filter((t) => TOWERS.includes(t.kind) && home(t))
    const posts = allies.filter((t) => t.kind === 'outpost' && t.linked)
    const doIt = (a: string, p: Payload = {}) => {
      const err = m.command(a, p)
      if (err) {
        fail = a + ' ' + err
        return false
      }
      if (verbose && !['move', 'bell'].includes(a))
        console.log(Math.floor(s.tick / 20), owner, a, JSON.stringify(p).slice(0, 78))
      fail = ''
      return true
    }
    if (s.status === 'lost' || s.status === 'won' || m.exploring) return
    const tryPlace = (k: Kind, p: Point, min = 0, max = 3) => {
      if (s.jobs.length || s.bone < buildPrice(s, k) || s.reform) return false
      for (let i = min; i <= max; i++)
        for (let j = 0; j < Math.max(1, i * 7); j++) {
          const theta = (2 * Math.PI * j) / (i * 7 || 1)
          const x = p.x + Math.cos(theta) * i,
            y = p.y + Math.sin(theta) * i
          if (m.preview(k, x, y).ok && doIt('build', { kind: k, x, y })) return true
        }
      return false
    }
    if (target < 0 || w.captured[target]) {
      const order = [0, 1, 2, 3]
        .filter((i) => !w.captured[i])
        .sort((a, b) => near(f.keeps[a], h) - near(f.keeps[b], h))
      target = order[(owner - 1) % order.length]
      task = 'expand'
      tries = 0
      spot = undefined
    }
    const goal = f.keeps[target]
    const dist = Math.floor(Math.sqrt(near(h, goal)))
    const post = posts.slice().sort((a, b) => near(a, goal) - near(b, goal))[0]
    const line = towers.length + '/' + army.length + '/' + posts.length
    const info = [s.wave, task, target, line, FORTS[target].tag, w.captured.filter(Boolean).length].join(' ')
    if (verbose && (lastLog !== info || s.tick - last > 400)) {
      console.log(
        Math.floor(s.tick / 20),
        owner,
        info,
        'Bone',
        s.bone,
        'Heart',
        c.hp,
        'HP',
        h.hp,
        'distance',
        dist,
        'job',
        s.jobs[0]?.kind,
        fail,
      )
      lastLog = info
      last = s.tick
    }
    if (!s.reform && !s.chime && !h.ability) {
      const t = s.units.find((v) => v.team === 2 && within(v, h, 6))
      if (t) doIt('chime', { x: t.x, y: t.y })
    }
    if (s.status === 'wave' && !s.lockout)
      for (const i of [s.wave % 3, (s.wave + 1) % 3, (s.wave + 2) % 3]) {
        if (!s.bells[i] && m.bell(i).ids.length >= Math.min(12, 3 + s.wave) && doIt('bell', { index: i }))
          break
      }
    if (relicCount(s)) {
      const i = [2, 3, 0, 1, 5, 4].find((i) => !s.relics?.includes(i))!
      doIt('relic', { index: i })
    }
    if (s.jobs.length || s.reform) return
    if (!c.hp) {
      if (s.bone >= 110 && !m.orders.some((j) => j.repair === c.id)) doIt('rebuild', { id: c.id })
      return
    }
    if (c.hp < c.maxHp * 0.55 && doIt('repair', { id: c.id })) return
    const needed = Math.min(9, 3 + Math.floor(s.stats.cleared / 2))
    if (towers.length < needed) {
      const pick =
        s.choices.find((k) => TOWERS.includes(k) && !towers.some((u) => u.kind === k)) ?? 'ballista'
      if (s.bone >= buildPrice(s, pick)) {
        if (!home(h) && !s.council!.warp) {
          doIt('warp', { id: c.id })
          return
        }
        if (tryPlace(pick, c, 4, 9)) return
      }
      return
    }
    if (c.level === 1) {
      if (s.bone >= 120) doIt('upgrade', { id: c.id })
      return
    }
    if (c.level === 2 && s.wave >= 2) {
      if (s.bone >= 200) doIt('upgrade', { id: c.id, index: 0 })
      return
    }
    if (s.status === 'prep' && s.wave >= 2) {
      const t = towers.find((u) => u.level === 1)
      if (t && s.bone >= m.price(t).upgrade + 45 && doIt('upgrade', { id: t.id })) return
    }
    const route = [1, 1, 0, 2, 2, 0]
    const ranks = s.council!.ranks.reduce((a, b) => a + b)
    if (ranks < route.length && s.bone > 140 && doIt('rite', { index: route[ranks] })) return
    if (target < 0) return
    if (!post || !within(post, goal, 32)) {
      task = 'expand'
      if (usesCardEconomy(s) && s.bone >= DEFS.outpost.cost) {
        const next = planPost(m, target)
        if (next?.ok && doIt('build', { kind: 'outpost', x: next.x, y: next.y })) return
      }
      const from = [...m.hearts(), ...s.units.filter((t) => t.kind === 'outpost' && t.linked)].sort(
        (a, b) => near(a, goal) - near(b, goal),
      )[0]
      if (!spot) {
        const mid = toward(from, goal, Math.min(26, Math.max(12, Math.sqrt(near(from, goal)) - 22)))
        const candidates: Point[] = []
        for (let i = -11; i < 12; i++)
          for (let j = -11; j < 12; j++) {
            const p = { x: Math.round(mid.x) + i, y: Math.round(mid.y) + j }
            if (
              !supply(s, p, true) ||
              s.units.some((t) => t.kind === 'outpost' && t.hp > 0 && squared(t, p) < POST_SPACING ** 2) ||
              within(goal, p, 17) ||
              !within(from, p, 30) ||
              near(p, goal) >= near(from, goal) - 1
            )
              continue
            if (m.nav.check(p, 2)) continue
            candidates.push(p)
          }
        candidates.sort((a, b) => near(mid, a) - near(mid, b))
        spot = candidates[0]
      }
      if (!spot) {
        task = 'no land'
        return
      }
      if (!m.known(spot)) {
        if (!h.dest) doIt('move', { ids: [h.id], x: spot.x + 0.5, y: spot.y + 0.5 })
        return
      }
      if (tryPlace('outpost', spot, 0, 5)) {
        spot = undefined
        return
      }
      if (++tries > 10) spot = undefined
      return
    }
    const draft = usesCardEconomy(s)
    if (!draft && !allies.some((u) => u.kind === 'barracks' && u.linked && within(u, post, 13))) {
      task = 'barracks'
      if (!within(post, h, 14) && !s.council!.warp) doIt('warp', { id: post.id })
      else tryPlace('barracks', post, 3, 10)
      return
    }
    if (plan === 'regroup' && post.id !== camp) {
      camp = post.id
      const veterans = army.filter((t) => !within(t, post, 42))
      if (
        veterans.length &&
        doIt('march', { ids: veterans.map((t) => t.id), x: post.x + 2.5, y: post.y + 1.5 })
      ) {
        waiting = s.tick + HZ * 18
      }
    }
    const recruits = army.filter((u) => within(u, post, 42))
    if (!post.drill && recruits.length < 10 && s.tick >= waiting) {
      const k: Kind = !recruits.some((u) => u.kind === 'mender')
        ? 'mender'
        : !recruits.some((u) => u.kind === 'siege')
          ? 'siege'
          : !recruits.some((u) => u.kind === 'ranger')
            ? 'ranger'
            : recruits.length % 2
              ? 'warden'
              : 'guard'
      if (draft) {
        const wish: Kind[] = [
          k,
          'siege',
          'mender',
          'ranger',
          'warden',
          'hexer',
          'rider',
          'guard',
          'reaper',
          'cantor',
        ]
        const choice = wish.find((t) => s.choices.includes(t))
        if (!choice && recruits.length < 7) {
          if (plan !== 'noRoll') doIt('refresh')
          else {
            const offer = s.choices.slice().sort((a, b) => DEFS[a].cost - DEFS[b].cost)
            const match = allies.find((t) => t.level === 1 && m.price(t).saving)
            if (match && doIt('upgrade', { id: match.id, kind: match.kind })) return
            if (tryPlace(offer[0], post, 3, 10)) return
          }
        }
        if (
          choice &&
          plan !== 'noRoll' &&
          (k === 'mender' || k === 'siege') &&
          k !== choice &&
          s.council!.redraws < 3 &&
          s.bone >= 75 &&
          doIt('refresh')
        )
          return
        if (choice) doIt('train', { id: post.id, kind: choice })
      } else doIt('train', { id: post.id, kind: k })
    }
    if (task !== 'storm' || s.tick > attackAt + 700) {
      task = 'prepare'
      if (!within(post, h, 30) && !s.council!.warp) doIt('warp', { id: post.id })
      if (recruits.length >= 7) {
        const ids = [h, ...recruits].map((u) => u.id)
        if (doIt('march', { ids, x: goal.x, y: goal.y })) {
          task = 'storm'
          attackAt = s.tick
        }
      }
    } else if ((s.tick - attackAt) % 80 === 0) {
      const ids = recruits.filter((u) => !u.dest && !within(u, goal, 11)).map((u) => u.id)
      if (ids.length) doIt('march', { ids, ...goal })
    }
  }
}
export function campaign(
  n: number,
  seed: string,
  seats = 1,
  eclipse = false,
  verbose = false,
  starts?: Point[],
) {
  const m = expedition(n, seed, seats, eclipse, starts),
    s = m.state
  const keepers = wizards(m, seats, verbose)
  let win = ''
  let best = 0,
    shot = '',
    first = ''
  while (s.status !== 'lost' && s.status !== 'won' && s.tick < 39000) {
    if (s.tick % HZ === 0) for (const think of keepers) think()
    m.selectSeat(1)
    m.step()
    if (s.tick % 20 === 0 && s.units.some((u) => u.kind === 'outpost' && u.drill) && !first) first = m.save()
    if (
      s.tick % 4 === 0 &&
      s.war!.captured.filter(Boolean).length < 3 &&
      m.world.frontier!.keeps.some((p, i) => !s.war!.captured[i] && within(m.hero, p, 12))
    ) {
      const nearby = s.units.filter((u) => within(u, m.hero, 13))
      const score = nearby.length + s.effects.length * 0.45
      if (score > best) {
        best = score
        shot = m.save()
      }
    }
    if (s.war!.captured.filter(Boolean).length === 3 && s.tick % 10 === 0) win = m.save()
  }
  console.log(
    m.world.code,
    seats,
    eclipse,
    s.status,
    Math.round(s.tick / 20),
    s.wave,
    s.war!.captured,
    s.stats.built,
    s.stats.deaths,
    s.bone,
  )
  return { m, shot, win, first }
}
const wizards = (m: Match, n: number, verbose: boolean) =>
  Array.from({ length: n }, (_, index) => ai(m, index + 1, verbose))
if (process.argv.includes('--demo')) {
  mkdirSync('reports', { recursive: true })
  const { m, shot, win, first } = campaign(
    192,
    process.argv[3] || 'ivy',
    Number(process.argv[4] || 1),
    false,
    true,
  )
  writeFileSync('reports/conquest-demo.json', m.save())
  if (shot) writeFileSync('reports/assault.json', shot)
  if (first) writeFileSync('reports/forward.json', first)
  if (win) writeFileSync('reports/conquest-last.json', win)
  assert.equal(m.state.status, 'won')
  assert.ok(Match.replay(m.history()).save() === m.save())
}
