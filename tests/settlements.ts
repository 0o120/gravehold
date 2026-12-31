import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { frontierWorld, within } from '../src/frontier'
import { Match } from '../src/sim'
import { campaign } from './expedition'
import { planPost } from '../src/conquest'
import { type Point } from '../src/map'

const report: { code: string; starts: Point[]; ticks: number }[] = []
const timings: number[] = []
const total = Number(process.argv[2] || 50)
mkdirSync('reports', { recursive: true })
for (const n of [192, 256]) {
  for (let id = 0; id < total; id++) {
    const seed = id === 0 ? 'ivy' : id === 1 ? 'lily' : 'off-road-' + id
    const w = frontierWorld(n, seed)
    const m = new Match(w, 0, false, undefined, 4)
    const requests: Point[] = []
    for (let slot = 0; slot < 4; slot++) {
      m.selectSeat(slot + 1)
      const theta = (slot * Math.PI) / 2 + ((0.3 + id * 0.161) % 1.55)
      const root = w.frontier!.spawn
      let accepted = false
      for (let j = 0; j < 300 && !accepted; j++) {
        const a = theta + Math.sin(j * 1.65) * 0.4
        const dist = n * (0.29 + Math.cos(j * 3.8) * 0.07)
        const q = { x: Math.round(root.x + dist * Math.cos(a)), y: Math.round(root.y + dist * Math.sin(a)) }
        if (within(q, root, 42) || w.sites.some((site) => within(q, site, 18)) || m.nav.check(q, 4)) continue
        if (!m.command('claim', q)) {
          requests.push(q)
          accepted = true
        }
      }
      assert(accepted, 'No legal site ' + w.code + ' slot ' + slot)
    }
    for (let tick = 0; tick < 1000 && m.exploring; tick++) m.step()
    assert.equal(m.hearts().length, 4, w.code + ' ' + m.state.notice)
    assert(!m.exploring && m.state.tick < 1000, 'Team used fallback sites')
    for (let j = 0; j < 4; j++) {
      m.selectSeat(j + 1)
      const t = m.crypt
      assert.deepEqual({ x: t.x, y: t.y }, requests[j])
      assert(within(m.hero, t, 6))
      assert(m.visible(t))
      assert(m.nav.dist(m.hero, m.nav.fields[0]) >= 0)
      // The home needs room for a defensive tower outside the Heart.
      let built = false
      for (let r = 4; r < 12 && !built; r++)
        for (let k = 0; k < 24 && !built; k++) {
          const x = t.x + Math.cos((k * Math.PI) / 12) * r,
            y = t.y + Math.sin((k * Math.PI) / 12) * r
          if (m.preview('ballista', x, y).ok) built = true
        }
      assert(built, 'No legal nearby tower ' + w.code)
      const before = m.save()
      const t0 = performance.now()
      const site = planPost(m, j)
      timings.push(performance.now() - t0)
      assert(site?.ok, w.code + ' failed to scout a post toward fort ' + j)
      assert.equal(m.save(), before, 'Plan changed a wallet, job or command sequence')
    }
    report.push({ code: w.code, starts: requests, ticks: m.state.tick })
    if (id % 10 === 0) assert(m.save() === Match.replay(m.history()).save())
    if (id === 0) {
      const { m: solo } = campaign(n, seed, 1, false, false, requests)
      assert.equal(solo.state.status, 'won')
      assert(solo.save() === Match.replay(solo.history()).save())
      console.log(w.code, 'custom start victory at', requests[0])
    }
  }
  console.log(n, total * 4, 'distant settlements with a legal nearby defense')
}
timings.sort((a, b) => a - b)
console.log(
  timings.length,
  'forward posts checked, planning p95',
  timings[Math.floor(timings.length * 0.95)].toFixed(2),
  'ms',
)
writeFileSync('reports/settlements.json', JSON.stringify({ report, timings }, null, 2))
