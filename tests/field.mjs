import { preview } from 'vite'
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
const server = await preview({ preview: { port: 4274, host: '127.0.0.1', strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto('http://127.0.0.1:4274/?test')
  await p.waitForFunction(() => !!window.game)
  const click = (k) =>
    p
      .locator('[data-act="' + k + '"]')
      .first()
      .click({ timeout: 3500 })
  await p.fill('#seed', 'GH1-S-ivy')
  await click('new')
  await click('begin')
  await p.waitForFunction(() => !game.a.goal)
  await click('card1')
  await p.mouse.move(857, 510)
  await p.waitForTimeout(220)
  const cell = await p.evaluate(() => [game.v.preview.x, game.v.preview.y])
  await p.mouse.wheel(0, -90)
  await p.waitForFunction(() => !game.a.goal)
  assert.deepEqual(await p.evaluate(() => [game.v.preview.x, game.v.preview.y]), cell)
  await click('cancel')
  await click('skip')
  await click('start')
  const seen = await p.evaluate(async () => {
    const { m, a } = game
    let first = -1
    for (let i = 0; i < 350 && first < 0; i++) {
      const u = m.state.units.find((t) => t.team === 2)
      if (u) {
        a.fly(u, a.combat, false, false)
        first = m.state.tick
      }
      await new Promise((r) => setTimeout(r, 50))
    }
    return first
  })
  assert(seen >= 0)
  await p.waitForTimeout(1300)
  await p.screenshot({ path: 'reports/first-wave.png' })
  await p.evaluate(
    (json) => {
      game.start(game.m.constructor.load(json))
    },
    readFileSync('reports/showcase.json', 'utf8'),
  )
  await p.waitForTimeout(670)
  const idx = await p.evaluate(
    () => [0, 1, 2].sort((a, b) => game.m.bell(b).ids.length - game.m.bell(a).ids.length)[0],
  )
  await click('bell' + idx)
  await p.waitForFunction(() => game.a.overview)
  const diverted = await p.evaluate((i) => {
    const { m } = game,
      b = m.bell(i)
    document.querySelector('[data-act=confirm]').click()
    return [
      b.ids.length,
      m.state.stats.diverted,
      m.state.effects.some((e) => e.kind === 'ring'),
      b.ids.every((id) => m.state.units.find((u) => u.id === id).goal === i),
    ]
  }, idx)
  assert(diverted[0] > 0 && diverted[0] === diverted[1] && diverted[2] && diverted[3])
  await p.waitForTimeout(600)
  const pocket = await p.evaluate(() => game.m.state.log.length)
  await p.mouse.move(645, 306)
  await p.mouse.down({ button: 'middle' })
  await p.mouse.move(317, 340, { steps: 4 })
  await p.mouse.up({ button: 'middle' })
  await p.keyboard.press('Space')
  assert.equal(await p.evaluate(() => game.m.state.log.length), pocket)
  await p.evaluate(() => window.dispatchEvent(new Event('pagehide')))
  assert(await p.evaluate(() => game.paused))
  assert.deepEqual(errors, [])
  console.log(
    'First wave at normal speed, hover anchor, live bell with ' +
      diverted[0] +
      ' eligible targets, camera-only events and page interruption passed.',
  )
} finally {
  await browser.close()
  await server.close()
}
