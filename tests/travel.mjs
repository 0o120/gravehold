import { preview } from 'vite'
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
const server = await preview({ preview: { port: 4328, host: '127.0.0.1', strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto('http://127.0.0.1:4328/?test')
  await p.waitForFunction(() => !!window.game)
  await p.locator('[data-act=new]').click()
  await p.evaluate(() => {
    game.stress(2500, true)
    game.a.fly(game.m.crypt, game.a.fit, false, false)
  })
  await p.waitForTimeout(2000)
  const samples = await p.evaluate(async () => {
    const { r, a, m } = game,
      terrain = r.terrain
    const data = []
    const originalDraw = r.draw,
      originalTile = terrain.tile,
      originalRender = r.app.render,
      originalOverlay = r.overlay
    let tile = 0,
      render = 0,
      overlay = 0,
      created = 0
    terrain.tile = function (i, j, small) {
      const start = performance.now()
      if (!(small ? terrain.district : terrain.cache).has(j * 16 + i)) created++
      const t = originalTile.call(this, i, j, small)
      tile += performance.now() - start
      return t
    }
    r.app.render = function () {
      const start = performance.now()
      originalRender.call(this)
      render += performance.now() - start
    }
    r.overlay = function (...args) {
      const start = performance.now()
      originalOverlay.apply(this, args)
      overlay += performance.now() - start
    }
    r.draw = function (...args) {
      tile = render = overlay = created = 0
      const start = performance.now()
      originalDraw.apply(this, args)
      const total = performance.now() - start
      data.push({
        submit: +total.toFixed(1),
        tile: +tile.toFixed(1),
        render: +render.toFixed(1),
        overlay: +overlay.toFixed(1),
        setup: +(total - tile - render - overlay).toFixed(1),
        created,
        z: +a.z.toFixed(1),
        sprites: r.idx,
        atlas: +r.atlas.mib.toFixed(1),
        pending: r.atlas.pending,
      })
    }
    const targets = m.world.outposts
      .slice()
      .sort((a, b) => Math.hypot(b.x - m.hero.x, b.y - m.hero.y) - Math.hypot(a.x - m.hero.x, a.y - m.hero.y))
    for (let i = 0; i < 3; i++) {
      a.fly(m.hero, a.combat, true)
      await new Promise((r) => setTimeout(r, 825))
      a.fly(targets[i], a.build)
      await new Promise((r) => setTimeout(r, 800))
      a.fly(targets[i + 5], a.build, false, false)
      await new Promise((r) => setTimeout(r, 600))
      a.fly(m.hero, a.combat, true)
      await new Promise((r) => setTimeout(r, 805))
      a.fly(m.crypt, a.fit)
      await new Promise((r) => setTimeout(r, 900))
    }
    return data
  })
  if (errors.length) throw Error(errors.join())
  writeFileSync('reports/travel.json', JSON.stringify(samples))
  const ranked = samples.slice().sort((a, b) => b.submit - a.submit)
  console.log(
    'Travel samples',
    samples.length,
    'p95',
    ranked[Math.floor(0.05 * samples.length)].submit,
    'p99',
    ranked[Math.floor(0.01 * samples.length)].submit,
    'peak atlas',
    Math.max(...samples.map((f) => f.atlas)),
  )
  console.table(ranked.slice(0, 7))
} finally {
  await browser.close()
  await server.close()
}
