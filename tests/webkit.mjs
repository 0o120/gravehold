import { webkit } from 'playwright'
import { preview } from 'vite'
import { strict as assert } from 'node:assert'
const server = await preview({ preview: { port: 4273, host: '127.0.0.1', strictPort: true } })
const browser = await webkit.launch()
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  })
  p.on('console', (e) => {
    if (e.type() === 'error') console.error(e.text())
  })
  p.on('pageerror', (e) => console.error(e.message))
  await p.goto('http://127.0.0.1:4273/?test')
  p.setDefaultTimeout(7500)
  await p.waitForFunction(() => !!window.game)
  const click = (id) =>
    p
      .locator('[data-act="' + id + '"]')
      .first()
      .tap()
  await p.fill('#seed', 'GH1-G-violet')
  await click('new')
  await click('begin')
  await p.waitForFunction(() => game.a.follow && !game.a.goal)
  await click('card1')
  const b = await p.evaluate(() => game.a.screen({ x: game.m.crypt.x + 5, y: game.m.crypt.y - 2 }))
  await p.touchscreen.tap(b.x, b.y)
  await click('confirm')
  await p.waitForFunction(() => game.m.state.stats.built === 1)
  await click('map')
  await p.waitForFunction(() => game.a.overview)
  await p.setViewportSize({ width: 844, height: 390 })
  await p.waitForTimeout(360)
  assert(await p.evaluate(() => game.a.overview && game.m.state.stats.built === 1))
  await click('hero')
  await p.waitForFunction(() => game.a.follow && !game.a.goal)
  await p.screenshot({ path: 'reports/webkit.png' })
  console.log(
    'Windows WebKit ' + browser.version() + ' touch placement, landscape resize, map and portrait passed',
  )
} finally {
  await browser.close()
  await server.close()
}
