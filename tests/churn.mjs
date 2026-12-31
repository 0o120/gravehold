import { chromium } from 'playwright'
import { preview } from 'vite'
import { readFileSync, writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
const server = await preview({ preview: { port: 4279, host: '127.0.0.1', strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
const saved = readFileSync('reports/campaign.json', 'utf8')
const checks = []
try {
  for (const [width, height, low] of [
    [1280, 800, false],
    [390, 844, false],
    [390, 844, true],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: width > 500 ? 1 : 2,
      isMobile: width < 500,
      hasTouch: width < 500,
    })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    await p.goto('http://127.0.0.1:4279/?test')
    await p.waitForFunction(() => !!window.game)
    const result = await p.evaluate(
      async ({ saved, low }) => {
        const s = JSON.parse(saved)
        game.learn = false
        game.scout(s.n, s.seed)
        game.start()
        game.paused = true
        game.v.low = low
        game.resize()
        game.lastUI = 1
        const { a, r, m, v } = game
        let at = 0,
          renders = 0
        const samples = []
        let last = -1,
          peak = 0
        while (m.state.tick < s.tick) {
          while (s.log[at]?.tick === m.state.tick) {
            const error = m.apply(s.log[at++])
            if (error) throw Error(error)
          }
          m.step()
          if (m.state.tick % 18 === 0) {
            if (m.state.tick % 180 < 90) a.fly(m.hero, a.combat, false, false)
            else a.fly(m.crypt, a.build, false, false)
            r.draw(m, v, 0.75)
            renders++
            if (renders % 3 === 0) await new Promise((res) => requestAnimationFrame(res))
            peak = Math.max(peak, r.atlas.mib)
            if (m.state.wave !== last) {
              samples.push([m.state.wave, r.atlas.mib])
              last = m.state.wave
            }
          }
          if (m.state.status === 'lost') throw Error('Unexpected campaign loss')
        }
        // Wait for all outstanding worker replies, then measure retained
        // sheets after the last visible poses have settled.
        for (let i = 0; i < 480 && (i < 20 || r.atlas.pending || r.terrain.waiting); i++) {
          r.draw(m, v, 0.5)
          await new Promise((res) => requestAnimationFrame(res))
        }
        // A final reply may have arrived between the last draw and rAF.
        // Retire any idle clips before sampling the retained working set.
        for (let i = 0; i < 6; i++) r.draw(m, v, 0.5)
        return { identical: m.save() === saved, peak, final: r.atlas, renders, samples }
      },
      { saved, low },
    )
    console.log(width, 'low', low, result.identical, result.peak, result.final)
    checks.push({ width, height, low, ...result, errors })
    writeFileSync('reports/atlas.json', JSON.stringify(checks, null, 2))
    await p.close()
    assert.deepEqual(errors, [])
    assert(result.identical)
    assert.equal(result.final.pending, 0)
    assert(result.final.mib <= result.final.budgetMiB + 2)
  }
} finally {
  await browser.close()
  await server.close()
}
