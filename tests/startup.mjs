import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import { preview } from 'vite'
const server = await preview({ preview: { port: 4283, host: '127.0.0.1', strictPort: true } })
const b = await chromium.launch({ channel: 'chrome' })
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } })
  await p.goto('http://127.0.0.1:4283/?test')
  p.on('pageerror', (e) => console.error(e.message))
  await p.waitForFunction(() => !!window.game)
  await p.evaluate(() => {
    const trace = (window.trace = [])
    const g = game,
      zero = performance.now()
    let prev = zero
    const now = () => Math.round(performance.now() - zero)
    const event = (label, n = 0) => trace.push([now(), label, Math.round(n)])
    new PerformanceObserver((list) => {
      for (const t of list.getEntries()) event('long task', t.duration)
    }).observe({ entryTypes: ['longtask'] })
    for (const [object, method] of [
      [g, 'frame'],
      [g.r, 'draw'],
      [g.r.app, 'render'],
      [g, 'hud'],
      [g.r.terrain, 'load'],
      [g.r.terrain, 'tile'],
    ]) {
      const original = object[method]
      object[method] = function (...args) {
        const start = performance.now()
        if (method === 'frame') {
          if (start - prev > 40) event('GAP', start - prev)
          prev = start
        }
        const res = original.apply(this, args)
        const diff = performance.now() - start
        if (diff > 12) event(method, diff)
        return res
      }
    }
    window.jump = (what) => {
      event(what)
      const start = performance.now()
      game.action(what)
      event(what + ' done', performance.now() - start)
    }
  })
  await p.fill('#seed', 'GH1-G-lily')
  await p.locator('#learn').uncheck()
  await p.waitForTimeout(950)
  await p.evaluate(() => jump('new'))
  await p.waitForTimeout(950)
  await p.evaluate(() => jump('begin'))
  await p.waitForTimeout(3000)
  const result = await p.evaluate(() => ({ trace, missed: game.metrics.missed, atlas: game.r.atlas }))
  const begin = result.trace.find((e) => e[1] === 'begin')[0]
  console.log(
    'Longest frame interval during the initial camera move',
    Math.max(0, ...result.trace.filter((x) => x[0] > begin && x[1] === 'GAP').map((x) => x[2])),
    'ms. Missed simulation ticks',
    result.missed,
  )
  writeFileSync('reports/startup.json', JSON.stringify(result, null, 2))
} finally {
  await b.close()
  await server.close()
}
