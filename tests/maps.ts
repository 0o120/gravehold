import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { generate, Nav, masks, parseCode, cell, GRAND_ENEMY_SPEED, type Point, type World } from '../src/map'
import { BELL, DEFS, HZ, Match } from '../src/sim'

const count = Number(process.argv[2] || 500)
if (!Number.isInteger(count) || count < 1) throw Error('Choose a positive integer number of seeds')
const round = (n: number) => Math.round(n * 1000) / 1000
const series = (arr: number[]) => {
  const values = arr.slice().sort((a, b) => a - b)
  const q = (f: number) => round(values[Math.min(values.length - 1, Math.floor(values.length * f))] ?? 0)
  return { min: q(0), median: q(0.5), p95: q(0.95), max: q(1) }
}
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const length = (path: Point[]) => path.reduce((d, p, i) => d + (i ? distance(p, path[i - 1]) : 0), 0)
function provePath(nav: Nav, start: Point, index: number) {
  const f = nav.fields[index],
    n = nav.world.n
  const path = nav.path(start, f)
  assert(path.length > 0 && nav.dist(path[path.length - 1], f) === 0, 'route failure: missing destination')
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i]
    assert(Math.abs(b.x - a.x) <= 1 && Math.abs(b.y - a.y) <= 1, 'route failure: skipped cell')
    for (const p of [b, { x: a.x, y: b.y }, { x: b.x, y: a.y }]) {
      assert(!nav.blocked[cell(n, p)], 'route failure: insufficient clearance')
    }
  }
  return path
}

function proveCapacity(nav: Nav, allOutposts: boolean) {
  const w = nav.world,
    c = w.sites[nav.site]
  const hero = { x: c.x + 3.5, y: c.y + 2.5 }
  let total = 0
  // Each live check guarantees the builder can approach the footprint and
  // remains connected to all gates, the crypt and each bell after placement.
  const place = (p: Point, x: number, y: number, k: 'ballista' | 'vault' | 'fence') => {
    const pos = { x: p.x + x, y: p.y + y },
      size = DEFS[k].size
    assert(Math.max(Math.abs(x), Math.abs(y)) + size / 2 <= (p === c ? 14 : 6.5))
    const reason = nav.check(pos, size, hero)
    assert(!reason, 'capacity failure: ' + [k, x, y, p.x, p.y, reason].join(' '))
    nav.set(pos, size, true)
    total++
  }
  for (const x of [-4, -1, 1, 4]) for (const y of [-7, -4, 4, 7]) place(c, x, y, 'ballista')
  for (const x of [-6.5, 6.5]) for (const y of [-1.5, 1.5]) place(c, x, y, 'vault')
  for (const y of [-9.5, 9.5])
    for (const x of [-6.5, -5.5, -4.5, -3.5, -2.5, -1.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5])
      place(c, x, y, 'fence')
  assert.equal(total, 44)
  if (allOutposts)
    for (const p of w.outposts) {
      place(p, 0, 0, 'vault')
      for (const x of [-3.5, 3.5]) for (const y of [-3.5, -0.5, 2.5]) place(p, x, y, 'ballista')
    }
  const home = nav.fields[0]
  for (const p of [hero, ...w.approaches, ...w.gates])
    assert(nav.dist(p, home) >= 0, 'route failure after construction')
  return total
}

function testMap(w: World, site: number) {
  const m = new Match(w, site),
    nav = m.nav
  const travel: number[] = [],
    routes: Point[][] = []
  const start = w.sites[site]
  const sections = new Set<number>()
  const speed = DEFS.knight.speed * (w.n === 256 ? GRAND_ENEMY_SPEED : 1)
  for (const g of w.gates) {
    const path = provePath(nav, g, 0)
    const p = path.find((p) => distance(p, start) < 12)!
    sections.add((Math.round((Math.atan2(p.y - start.y, p.x - start.x) * 4) / Math.PI) + 8) & 7)
    travel.push(length(path) / speed)
    routes.push(path)
  }
  assert(sections.size >= 2, 'route failure: only one approach')
  assert(Math.min(...travel) >= 8, 'unsafe opening')
  const detours: number[] = []
  const range = (BELL.range * w.n) / 192
  for (const [j, approach] of w.approaches.entries()) {
    const back = length(provePath(nav, approach, 0))
    let useful = 0
    for (const [i, g] of w.gates.entries()) {
      provePath(nav, g, j + 1)
      const path = routes[i],
        eligible = path.findIndex((q) => distance(q, w.bells[j]) <= range && distance(q, start) > 14)
      if (eligible < 0) continue
      const via = length(provePath(nav, path[eligible], j + 1)) + back
      useful = Math.max(useful, via - length(path.slice(eligible)))
    }
    detours.push(useful)
  }
  assert(detours.filter((v) => v >= 16).length >= 2, 'route failure: fewer than two useful bell diversions')
  const selected = m.upcoming().gates[0]
  m.command('start')
  // Real first damage, including spawn jitter, separation and weapon wind-up.
  while (m.state.tick < 60 * HZ && m.state.stats.firstContact < 0) m.step()
  assert(m.state.stats.firstContact > 0, 'route failure: no opening encounter after 60s')
  const placed = proveCapacity(nav, true)
  const share = masks(w, site).share
  assert(share >= 0.35, 'tower share less than 35%')
  return {
    placed,
    travel,
    sections: sections.size,
    detours,
    share,
    selected,
    firstContact: m.state.stats.firstContact / HZ,
  }
}

function jam(n: number) {
  const m = new Match(generate(n, 'lily'), 0)
  const gate = m.upcoming().gates[0]
  const p = m.world.gates[gate]
  m.stress(2500, false)
  const cohort = m.state.units.filter((u) => u.team === 2)
  assert.equal(cohort.length, 2500)
  // Compress the initial company into a single 2.22×2.22 gate approach.
  // Keep references to that cohort so replacements cannot inflate progress.
  for (const [i, u] of cohort.entries()) {
    u.x = u.px = p.x + (((i % 50) - 24.5) * 2.22) / 49
    u.y = u.py = p.y + ((((i / 50) | 0) - 24.5) * 2.22) / 49
    assert(!m.nav.blocked[cell(n, u)])
  }
  for (let i = 0; i < HZ * 10; i++) m.step()
  const advance = cohort.map((u) => distance(p, u))
  const stuck = advance.filter((d) => d < 10).length
  assert.equal(stuck, 0, 'jammed gate')
  return {
    code: m.world.code,
    gate,
    seconds: 10,
    originalCohort: cohort.length,
    underTenTiles: stuck,
    displacementTiles: series(advance),
  }
}

function sweep(n: number) {
  const startTime = performance.now()
  console.log('Validating', count, 'maps of size', n)
  const generations: number[] = [],
    shares: number[] = [],
    density: number[] = [],
    travel: number[] = [],
    openings: number[] = [],
    approaches: number[] = [],
    initialShare: number[] = [],
    outposts: number[] = [],
    detours: number[] = []
  const families: Record<string, number> = {},
    openingGates = Array(8).fill(0)
  const repairs: string[] = [],
    fallbacks: string[] = [],
    fingerprints = new Set<string>()
  const failures: { code: string; site: number; message: string }[] = []
  let placed = 0,
    done = 0
  for (let k = 0; k < count; k++) {
    let site = -1
    const seed = 'plot-' + k
    try {
      const start = performance.now()
      const w = generate(n, seed)
      generations.push(performance.now() - start)
      assert.deepEqual(parseCode(w.code), { n, seed })
      const signature = [...w.terrain, ...w.road].reduce(
        (h, v) => Math.imul(h ^ v, 16777619) >>> 0,
        2166136261,
      )
      fingerprints.add(signature.toString(16))
      families[w.family] = (families[w.family] || 0) + 1
      if (w.attempts > 1) repairs.push(w.code)
      if (w.fallback) fallbacks.push(w.code)
      outposts.push(w.outposts.length)
      density.push((100 * w.terrain.filter(Boolean).length) / n ** 2)
      initialShare.push(w.share * 100)
      assert(w.share >= 0.35)
      assert(w.outposts.length >= (n === 192 ? 24 : 40))
      for (const [i, p] of w.outposts.entries())
        for (const q of w.outposts.slice(i + 1))
          assert(Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y)) >= 13)
      for (site = 0; site < 2; site++) {
        const t = testMap(w, site)
        travel.push(...t.travel)
        openings.push(t.firstContact)
        approaches.push(t.sections)
        shares.push(t.share * 100)
        detours.push(t.detours.filter((v) => v >= 16).length)
        openingGates[t.selected]++
        placed += t.placed
        done++
      }
    } catch (e) {
      const failure = { code: 'GH1-' + (n === 192 ? 'S' : 'G') + '-' + seed, site, message: String(e) }
      if (failures.length < 8) console.error(failure)
      failures.push(failure)
    }
    if ((k + 1) % 50 === 0)
      console.log(n, k + 1, 'checked in', Math.round((performance.now() - startTime) / 1000), 's')
  }
  return {
    size: n,
    seeds: count,
    verifiedStarts: done,
    failures,
    routeFailures: failures.filter((f) => f.message.includes('route failure')).length,
    regenerated: repairs,
    fallbacks,
    uniqueTerrainAndRoadSignatures: fingerprints.size,
    families,
    openingGates,
    emptyMapBuildablePercent: series(initialShare),
    occupiedCryptBuildablePercent: series(shares),
    terrainCoveragePercent: series(density),
    simultaneousOutposts: series(outposts),
    legalConstructionOrders: placed,
    entranceSectorsAt12Tiles: series(approaches),
    usefulBellDetours: series(detours),
    unopposedGateToCryptSeconds: series(travel),
    firstDamageSeconds: series(openings),
    generationMs: series(generations),
    elapsedSeconds: round((performance.now() - startTime) / 1000),
    gateStress: jam(n),
  }
}
const results = [sweep(192), sweep(256)]
console.log(JSON.stringify(results, null, 2))
if (count >= 500) {
  mkdirSync('reports', { recursive: true })
  const intro = [
    '# Map validation',
    '',
    'Run `npm run maps` to regenerate this report. Each grid uses seeds `plot-0` through `plot-' +
      (count - 1) +
      '`. Both starts use the shipped terrain, placement checks, flow fields and wave simulation. No viewport is involved.',
    '',
    'Buildable share counts the union of reachable legal 2×2 footprints once per cell. The occupied-crypt measurement excludes the chosen crypt. Entrance sectors use eight headings sampled twelve tiles from the Heart. Each route checks the destination and both flanks on diagonal steps for the largest 0.96-tile body. Bell tests require at least two gardens with an eligible diversion adding at least sixteen tiles before arrival.',
    '',
    'For each start, an incremental sequence places sixteen towers, four vaults and twenty-four fences in the 28×28 courtyard, then six towers and one vault at every outpost without clearing prior structures. These are placement and connectivity tests independent of economy and build timers. Outpost plots measure 13×13 and are disjoint. After construction, Knell, gates and all bell steps must remain connected to the Heart.',
    '',
    'Unopposed travel time divides measured path lengths by knight speed and includes every gate. First damage measures actual seconds from wave launch in an unattended match, including approach, attack wind-up and the possibility that Knell strikes first. This is the opening idle interval without any orders. The optional preparation clock is excluded.',
    '',
    'An initial sweep found a final fence cell inaccessible in Standard seeds 226, 327 and 379 and Grand seeds 63, 338 and 476. The plot prefix is the same as above. Mirroring the northern fence apron on half-tile centers and clearing its approach corrected the layout. Initial minimum / median tower land measured 70.806% / 73.554% on Standard and 72.891% / 74.310% on Grand. The table below reports the complete rerun.',
    '',
    '| Grid | Seeds | Starts | Failures | Repairs | Fallbacks | Tower land min / median | Outposts | First hit min / median / max (s) | Generation median / p95 (ms) |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
    ...results.map((r) =>
      [
        '',
        r.size,
        r.seeds,
        r.verifiedStarts,
        r.failures.length,
        r.regenerated.length,
        r.fallbacks.length,
        r.emptyMapBuildablePercent.min + '% / ' + r.emptyMapBuildablePercent.median + '%',
        r.simultaneousOutposts.min,
        [r.firstDamageSeconds.min, r.firstDamageSeconds.median, r.firstDamageSeconds.max].join(' / '),
        r.generationMs.median + ' / ' + r.generationMs.p95,
        '',
      ]
        .join(' | ')
        .trim(),
    ),
    '',
    'A separate congestion test places 2,500 enemies in the same 2.22×2.22 gate approach on each lily map. It tracks the original units through ten seconds of live simulation. Minimum displacement from the gate center measured ' +
      results[0].gateStress.displacementTiles.min +
      ' tiles on Standard and ' +
      results[1].gateStress.displacementTiles.min +
      ' tiles on Grand.',
    '',
    'See [raw measurements](maps.json) for the family, gate, capacity, route and failure breakdown.',
  ]
  writeFileSync('reports/maps.json', JSON.stringify(results, null, 2) + '\n')
  writeFileSync('reports/maps.md', intro.join('\n') + '\n')
}
for (const r of results) {
  assert.equal(r.failures.length, 0)
  assert.equal(r.uniqueTerrainAndRoadSignatures, count)
  if (count >= 500) {
    assert.equal(Object.keys(r.families).length, 3)
    assert(r.fallbacks.length < count * 0.01)
  }
}
