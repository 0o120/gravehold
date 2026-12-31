import { frontierWorld, frontierFallback, CHART, FORTS, CITADEL_BUFFER, within } from '../src/frontier'
import { Nav, masks, cell, parseCode, type Point, type World, GRAND_ENEMY_SPEED } from '../src/map'
import { Match, DEFS, BELL } from '../src/sim'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
const total = Number(process.argv[2] || 500)
const results = []
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const routeLength = (path: Point[]) => path.reduce((sum, p, i) => (i ? sum + distance(path[i - 1], p) : 0), 0)
function singleHeart(w: World, site: number) {
  const home = w.sites[site],
    nav = new Nav(w, site)
  const paths = w.gates.map((g) => nav.path(g, nav.fields[0]))
  const first =
    Math.min(...paths.map(routeLength)) / (DEFS.knight.speed * (w.n === 256 ? GRAND_ENEMY_SPEED : 1))
  const directions = new Set(
    paths.map((path) => {
      const gate = path.find((q) => within(q, home, 12))
      assert(gate, w.code + ' no approach')
      return Math.round((Math.atan2(gate.y - home.y, gate.x - home.x) * 4) / Math.PI) & 7
    }),
  )
  const useful = w.bells.filter((bell, i) => {
    const goal = w.approaches[i]
    const back = routeLength(nav.path(goal, nav.fields[0]))
    assert(back > 0, w.code + ' no return from bell')
    // A straight line to the bell is a lower bound on actual travel.
    // Even that optimistic trip must add at least sixteen tiles.
    return paths.some((path) =>
      path.some(
        (p, k) =>
          within(p, bell, (BELL.range * w.n) / 192) &&
          !within(p, home, 14) &&
          distance(p, goal) + back >= 16 + routeLength(path.slice(k)),
      ),
    )
  }).length
  assert(directions.size >= 2 && first >= 8 && useful >= 2, w.code + ' angle, opening time or bell choice')
  return { first, approaches: directions.size, useful }
}
/** Test the permanent grid before the player spends anything on a
 * forward network. Simultaneous placements prove the plots are distinct. */
function constructionProof(nav: Nav) {
  const w = nav.world
  const builders = w.sites.map((p) => ({ x: p.x + 3.5, y: p.y + 2.5 }))
  let placed = 0
  const put = (origin: Point, dx: number, dy: number, k: 'vault' | 'ballista') => {
    const p = { x: origin.x + dx, y: origin.y + dy },
      size = DEFS[k].size
    if (
      w.frontier!.keeps.some((t) => within(t, p, CITADEL_BUFFER)) ||
      nav.check(p, size, builders[0], builders)
    )
      return false
    nav.set(p, size, true)
    placed++
    return true
  }
  for (const c of w.sites) {
    // Work within the innermost 18x18 area of the allowed 28x28 plot.
    // A deck may reach either side. Place the largest structures first
    // and use a shoulder away from the deck if a preferred spot is busy.
    for (const x of [-6.5, 6.5])
      for (const y of [-1.5, 1.5]) assert(put(c, x, y, 'vault'), w.code + ' economy space')
    let towers = 0
    for (const x of [-4, -1, 1, 4, -7, 7])
      for (const y of [-7, -4, 4, 7]) if (towers < 16 && put(c, x, y, 'ballista')) towers++
    assert.equal(towers, 16, w.code + ' 16 home towers')
    // Keep four six-tile runs. A bridge can enter a courtyard on one
    // side, so try the remaining sides before declaring a failure.
    let runs = 0
    for (const across of [true, false])
      for (const border of [-8.5, 8.5])
        for (const sign of [-1, 1]) {
          if (runs === 4) continue
          const line = Array.from({ length: 6 }, (_, i) => {
            const t = sign * (1.5 + i)
            return { x: c.x + (across ? t : border), y: c.y + (across ? border : t) }
          })
          const accepted: Point[] = []
          for (const p of line) {
            if (nav.check(p, 1, builders[0], builders)) break
            nav.set(p, 1, true)
            accepted.push(p)
          }
          if (accepted.length === 6) {
            placed += 6
            runs++
          } else for (const p of accepted) nav.set(p, 1, false)
        }
    assert.equal(runs, 4, w.code + ' clearance for 24 fence segments')
  }
  assert.equal(placed, 44 * w.sites.length)
  for (const p of w.outposts) {
    assert(put(p, 0, 0, 'vault'), w.code + ' clearing vault')
    let towers = 0
    for (const x of [-3.5, 3.5, -0.5, 2.5])
      for (const y of [-3.5, -0.5, 2.5, 4.5]) if (towers < 6 && put(p, x, y, 'ballista')) towers++
    assert.equal(towers, 6, w.code + ' 6 clearing towers')
  }
  assert(nav.connected([...builders, ...w.frontier!.crossings]), w.code + ' route lost after building')
  assert.equal(placed, 44 * w.sites.length + 7 * w.outposts.length)
  return placed
}
mkdirSync('reports', { recursive: true })
for (const n of [192, 256]) {
  const spare = frontierFallback(n, 'no valid choices')
  assert(spare.fallback && spare.share >= 0.35 && parseCode(spare.code)?.seed === spare.seed)
  assert.deepEqual(spare.terrain, frontierFallback(n, spare.seed).terrain)
  constructionProof(new Nav(spare, 0, spare.sites))
  const here = spare.frontier!.keeps[0]
  const custom = new Nav(spare, 0, [spare.sites[2]])
  const full = masks(spare, 0, custom),
    taken = masks(spare, 0, custom, [true])
  assert(!full.usable[cell(n, spare.sites[2])])
  assert(full.usable[cell(n, spare.sites[0])])
  assert(
    taken.share > full.share &&
      taken.usable.some(
        (v, i) => v && !full.usable[i] && within(here, { x: i % n, y: Math.floor(i / n) }, 16),
      ),
  )
  assert.match(custom.check(spare.frontier!.crossings[0], 1), /bridge/)
  const start = performance.now(),
    shares: number[] = [],
    generation: number[] = [],
    distance: number[] = [],
    families: Record<string, number> = {}
  const attempts: Record<number, number> = {}
  const opening: number[] = [],
    directions: number[] = [],
    bells: number[] = []
  let settlements = 0,
    bridges = 0,
    foundations = 0,
    clearings = 0,
    fallbacks = 0,
    replay = 0
  for (let i = 0; i < total; i++) {
    const seed = 'plot-' + i,
      begin = performance.now()
    const w = frontierWorld(n, seed),
      f = w.frontier!
    generation.push(performance.now() - begin)
    assert.deepEqual(parseCode(w.code), { n, seed, conquest: true })
    assert(w.share >= 0.35)
    shares.push(w.share)
    if (w.fallback) fallbacks++
    attempts[w.attempts] = (attempts[w.attempts] ?? 0) + 1
    families[w.family] = (families[w.family] ?? 0) + 1
    assert.equal(f.keeps.length, FORTS.length)
    assert.equal(w.outposts.length, n === 192 ? 26 : 44)
    assert.equal(new Set(f.districts).size, 7)
    assert.equal(
      new Set(f.keeps.map((q) => Math.floor(q.x / (n * 0.5)) + 2 * Math.floor(q.y / (n * 0.5)))).size,
      4,
    )
    assert.equal(f.crossings.length, n === 192 ? 8 : 10)
    assert.equal(w.zone!.filter((z) => z === CHART.bridge).length, f.crossings.length * 17 * 5)
    for (let j = 0; j < w.terrain.length; j++)
      if (w.zone![j] === CHART.bridge) {
        assert.equal(w.terrain[j], 0)
        assert(w.reserved[j])
        assert(w.road[j])
      }
    bridges += f.crossings.length
    const m = new Match(w, 0, false, undefined, 4)
    for (let id = 1; id <= 4; id++) {
      m.selectSeat(id)
      const q = w.sites[id - 1]
      assert.equal(m.command('claim', q), '', w.code + ' · ' + id)
      const test = singleHeart(w, id - 1)
      opening.push(test.first)
      directions.push(test.approaches)
      bells.push(test.useful)
      settlements++
    }
    m.selectSeat(1)
    for (let j = 0; j < 150 && m.exploring; j++) m.step()
    assert(!m.exploring, w.code + ' team still waiting')
    assert.equal(m.hearts().length, 4)
    assert.equal(m.state.units.filter((t) => t.assignment?.type === 'boss').length, 4)
    const all = [...w.outposts, ...f.camps, ...f.keeps, ...w.approaches, ...f.crossings]
    const nav = new Nav(w, 0, m.hearts())
    assert(nav.connected([...all, ...w.gates]))
    for (const q of w.gates) {
      const path = nav.path(q, nav.fields[0])
      assert(path.length && nav.dist(path.at(-1)!, nav.fields[0]) === 0, w.code)
      distance.push(path.length)
    }
    foundations += constructionProof(nav)
    clearings += w.outposts.length
    if (i % 50 === 0) {
      assert(Match.replay(m.history()).save() === m.save())
      assert(Match.load(m.save()).save() === m.save())
      replay++
      console.log('Frontier', n, i, Math.round((performance.now() - start) / 1000), 's')
    }
  }
  function stats(a: number[]) {
    a.sort((x, y) => x - y)
    const f = (q: number) => Number(a[Math.min(a.length - 1, Math.floor(a.length * q))].toFixed(4))
    return { min: f(0), median: f(0.5), p95: f(0.95), max: f(1) }
  }
  results.push({
    n,
    total,
    settlements,
    bridges,
    foundations,
    clearings,
    fallbacks,
    replay,
    families,
    soloNearestGateSeconds: stats(opening),
    soloApproaches: stats(directions),
    usefulBells: stats(bells),
    attempts,
    buildable: stats(shares),
    ms: stats(generation),
    stepsToNearest: stats(distance),
  })
  console.log(results.at(-1))
}
if (total >= 500) writeFileSync('reports/frontier-maps.json', JSON.stringify(results, null, 2))
