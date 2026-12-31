import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { generate, Nav, cell, type Point } from '../src/map'
import { frontierWorld } from '../src/frontier'
import { Match, isTroop } from '../src/sim'

// Check target-directed searches against the original complete reverse
// field. An equal-length detour is insufficient for deterministic replays.
let compared = 0
for (const size of [192, 256]) {
  for (const seed of ['ivy', 'lily', 'crossing', 'mushroom']) {
    for (const w of [generate(size, seed), frontierWorld(size, seed)]) {
      const nav = new Nav(w, 0)
      for (const goal of [...w.gates, ...w.approaches]) {
        const full = nav.field(goal)
        for (const start of [...w.outposts, ...w.gates]) {
          const expected = nav.path(start, full)
          if (!expected.length) continue
          assert.deepEqual(nav.individualPath(start, goal), expected)
          compared++
        }
      }
      const a = { ...w.gates[0] },
        b = w.approaches[1]
      const route = nav.path(a, nav.field(b))
      assert.deepEqual(nav.individualStep(a, b), route[1])
      const spot = route.find((q) => !nav.check(q, 1, a))!
      assert(spot)
      nav.set(spot, 1, true)
      const detour = nav.path(a, nav.field(b))
      assert(!detour.some((p) => cell(size, p) === cell(size, spot)))
      assert.deepEqual(nav.individualStep(a, b), detour[1])
      assert.deepEqual(nav.individualPath(a, b), detour)
      assert.equal(nav.individualStep(a, spot), undefined)
      nav.set(spot, 1, false)
      assert.deepEqual(nav.individualPath(a, b), route)
    }
  }
}

function patrol() {
  const m = new Match(generate(256, 'lily'), 0)
  // Isolate the 40-soldier maneuver from enemy timing.
  m.stress(0, false)
  const company = m.state.units.filter((t) => isTroop(t.kind))
  const dest = m.world.outposts.find((q) => Math.hypot(q.x - m.crypt.x, q.y - m.crypt.y) > 55)!
  assert.equal(company.length, 40)
  assert.equal(m.command('patrol', { ids: company.map((t) => t.id), ...dest }), '')
  return m
}
const m = patrol(),
  reference = patrol()
// An independent baseline retains all the full fields for this short test.
const cache = new Map<number, Int32Array>()
reference.nav.individualStep = (u: Point, p: Point) => {
  const key = cell(reference.world.n, p)
  let f = cache.get(key)
  if (!f) {
    f = reference.nav.field(p)
    cache.set(key, f)
  }
  return reference.nav.dist(u, f) < 0 ? undefined : reference.nav.next(u, f)
}
const original = m.nav.field.bind(m.nav)
let fields = 0
m.nav.field = (...args) => {
  fields++
  return original(...args)
}
let copy: Match | undefined,
  windowFields = 0
const times: number[] = []
for (let tick = 1; tick <= 1400; tick++) {
  const before = performance.now()
  m.step()
  if (tick >= 641 && tick <= 680) times.push(performance.now() - before)
  if (tick === 640) windowFields = fields
  if (tick === 680) windowFields = fields - windowFields
  reference.step()
  if (copy) copy.step()
  if (tick === 655) copy = Match.load(m.save())
  if (tick % 40 === 0) {
    assert(m.save() === reference.save(), 'A soldier changed route at ' + tick)
    if (copy) assert(copy.save() === m.save(), 'Resuming changed a patrol at ' + tick)
  }
}
assert(fields < 20 && windowFields < 4, 'Rebuilding a field for each soldier every tick')
const report = {
  compared,
  fields,
  windowFields,
  meanMs: times.reduce((a, b) => a + b, 0) / times.length,
  worstMs: Math.max(...times),
}
mkdirSync('reports', { recursive: true })
writeFileSync('reports/patrol.json', JSON.stringify(report, null, 2))
console.log(report)
