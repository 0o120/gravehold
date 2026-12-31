import { frontierWorld, CHART, FORTS } from '../src/frontier'
import { Nav, parseCode } from '../src/map'
import { Match } from '../src/sim'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
const total = Number(process.argv[2] || 500)
const results = []
mkdirSync('reports', { recursive: true })
for (const n of [192, 256]) {
  const start = performance.now(),
    shares: number[] = [],
    generation: number[] = [],
    distance: number[] = [],
    families: Record<string, number> = {}
  const attempts: Record<number, number> = {}
  let settlements = 0,
    bridges = 0,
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
    const m = new Match(w, 0, false, 5, 4)
    for (let id = 1; id <= 4; id++) {
      m.selectSeat(id)
      const q = w.sites[id - 1]
      assert.equal(m.command('claim', q), '', w.code + ' · ' + id)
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
    replay,
    families,
    attempts,
    buildable: stats(shares),
    ms: stats(generation),
    stepsToNearest: stats(distance),
  })
  console.log(results.at(-1))
}
if (total >= 500) writeFileSync('reports/frontier-maps.json', JSON.stringify(results, null, 2))
