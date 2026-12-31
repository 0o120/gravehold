import { chromium } from 'playwright'
import { readFileSync, writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { preview } from 'vite'
const dev = process.argv.includes('--dev')
const server = dev
  ? undefined
  : await preview({ preview: { host: '127.0.0.1', port: 4286, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1278, height: 720 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(10000)
  const fixture = readFileSync('tests/legacy.json', 'utf8')
  await page.addInitScript((snapshot) => {
    // Isolated context. Exercise migration plus a browser lacking the worker API.
    Object.defineProperty(window, 'Worker', { value: undefined })
    localStorage.setItem(
      'gravehold.solo.1',
      JSON.stringify({
        wave: 8,
        state: snapshot,
        lesson: 0,
        speed: 2,
        camera: { x: 141, y: 100, z: 11, follow: true },
      }),
    )
  }, fixture)
  await page.goto((dev ? 'http://localhost:5173' : 'http://127.0.0.1:4286') + '/?test')
  const click = (id) =>
    page
      .locator('[data-act="' + id + '"]')
      .last()
      .click()
  await click('continue')
  const migrated = await page.evaluate(() => ({
    wave: game.m.state.wave,
    updated: game.m.state.updated,
    paused: game.paused,
    speed: game.speed,
    replay: game.m.constructor.replay(game.m.history()).save() === game.m.save(),
  }))
  assert.deepEqual(migrated, { wave: 8, updated: true, paused: true, speed: 2, replay: true })
  await click('pause')
  await click('speed')
  await click('crypt')
  await page.waitForFunction(() => !game.a.goal)
  const upgrade = page.locator('[data-act=upgrade]')
  const box = await upgrade.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  // A health update while a button is held must not destroy that button.
  assert(
    await page.evaluate(() => {
      const original = document.querySelector('[data-act=upgrade]')
      game.m.crypt.hp -= 30
      game.hud()
      return original === document.querySelector('[data-act=upgrade]')
    }),
  )
  await page.mouse.up()
  assert.equal(await page.evaluate(() => game.m.crypt.level), 2)
  await page.evaluate(() => {
    game.learn = false
    game.scout(192, 'ivy')
    game.action('begin')
    for (const p of game.m.world.outposts.slice(0, 3)) {
      const error = game.m.command('build', { ...p, kind: 'ballista' })
      if (error) throw Error(error)
    }
    game.hud()
  })
  await click('queue')
  const id = await page.evaluate(() => game.m.state.jobs[1].id)
  await click('refund-' + id)
  assert.equal(await page.evaluate(() => game.m.state.jobs.length), 2)
  await click('cancelJobs')
  await click('dropJobs')
  assert(await page.evaluate(() => !game.paused && !game.m.state.jobs.length && game.m.state.bone >= 250))
  await page.waitForTimeout(450)
  assert(!(await page.evaluate(() => game.r.atlas.worker)))
  assert.deepEqual(errors, [])
  console.log(
    'Migrated a 1.0 save with exact replay, retained the held button through a health update, handled refunds, and verified fallback artwork.',
    dev ? 'Dev' : 'Production',
  )
  writeFileSync(
    'reports/compat-' + (dev ? 'dev' : 'prod') + '.json',
    JSON.stringify({ migrated, held: true, queue: true, fallback: true, errors }, null, 2),
  )
} finally {
  await browser.close()
  await server?.close()
}
