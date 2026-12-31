import assert from 'node:assert/strict'
import { Match } from '../src/sim'
import { generate } from '../src/map'
import { writeFileSync } from 'node:fs'

const results: {
  code: string
  site: number
  turn: number
  length: number
  built: number
  reason: string
  time: number
}[] = []
for (const n of [192, 256]) {
  for (let seed = 0; seed < 18; seed++) {
    const w = generate(n, 'wall-' + seed)
    for (const site of [0, 1])
      for (const turn of [0, 1, 2]) {
        const m = new Match(w, site, true)
        const out = w.outposts[(seed * 3 + site) % w.outposts.length]
        const dir = seed % 2 === 0 ? 1 : -1
        const from = turn
          ? { x: out.x - 3 * dir, y: out.y - 3 * dir }
          : { x: out.x - (site ? 0 : 4 * dir), y: out.y - (site ? 4 * dir : 0) }
        const to = turn
          ? { x: out.x + 3 * dir, y: out.y + 3 * dir }
          : { x: out.x + (site ? 0 : 4 * dir), y: out.y + (site ? 4 * dir : 0) }
        const line = m.previewLine(from, to, turn)
        assert(line.ok, w.code + ' ' + line.reason)
        if (turn) {
          assert.equal(line.segments!.length, 13)
          assert.deepEqual(line.segments![6], turn === 1 ? { x: to.x, y: from.y } : { x: from.x, y: to.y })
          assert.deepEqual(line.segments!.at(-1), to)
          assert.equal(new Set(line.segments!.map((p) => p.x + p.y * n)).size, 13)
        }
        const err = m.command('wall', { ...from, endX: to.x, endY: to.y, turn })
        assert.equal(err, '')
        for (let i = 0; i < 1800 && m.state.jobs.length; i++) m.step()
        const s = m.state
        results.push({
          code: w.code,
          site,
          turn,
          length: line.segments!.length,
          built: s.stats.built,
          reason: s.notice,
          time: s.tick / 20,
        })
        assert.equal(s.bone + 8 * s.stats.built + s.jobs.reduce((sum, j) => sum + j.cost, 0), 250)
      }
  }
}
const failures = results.filter((r) => r.built !== r.length)
const report = {
  accepted: results.length,
  completed: results.length - failures.length,
  segments: results.reduce((a, b) => a + b.built, 0),
  failures,
}
console.log(report)
writeFileSync('reports/walls.json', JSON.stringify(report, null, 2))
assert.equal(failures.length, 0)
