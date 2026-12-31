import { chromium, webkit } from 'playwright'
import { preview } from 'vite'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const apple = process.argv.includes('--webkit'),
  dev = process.argv.includes('--dev')
const port = apple ? 4323 : 4322
const server = dev ? null : await preview({ preview: { port, host: '127.0.0.1', strictPort: true } })
const b = apple
  ? await webkit.launch()
  : await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
const report = [],
  errors = []
const read = (k) => readFileSync('reports/' + k + '.json', 'utf8')
try {
  const sizes = apple
    ? [
        [390, 844],
        [844, 390],
      ]
    : [
        [1440, 900],
        [320, 568],
        [390, 844],
        [568, 320],
        [844, 390],
      ]
  for (const [width, height] of sizes) {
    if (process.argv.includes('--quick') && width !== (apple ? 390 : 320)) continue
    const touch = width < 1000
    const p = await b.newPage({
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
      deviceScaleFactor: 1,
    })
    p.setDefaultTimeout(9800)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    p.on('requestfailed', (r) => {
      if (!r.failure()?.errorText.includes('ABORTED'))
        errors.push(r.failure()?.errorText + ' ' + r.url().slice(0, 138))
    })
    const ev = (fn) => p.evaluate(fn)
    // The old showcase had enough cash for three immediate purchases.
    // Run the actual simulation between decisions until each is affordable.
    const earn = () =>
      ev(() => {
        const m = game.m,
          s = m.state,
          until = s.tick + 3200
        while (s.bone < m.price(m.crypt).upgrade && s.tick < until && !['won', 'lost'].includes(s.status))
          m.step()
        if (s.bone < m.price(m.crypt).upgrade) throw Error('No funds for next star at tick ' + s.tick)
        game.hud()
      })
    const choose = async (act, root = '') => {
      if (!root)
        root = (await p.locator('#desk[open]').count())
          ? '#desk'
          : (await p.locator('#menu').isVisible())
            ? '#menu'
            : '#ui'
      const loc = p.locator(root + ' [data-act="' + act + '"]').first()
      await loc.scrollIntoViewIfNeeded()
      const rect = await loc.boundingBox()
      assert(rect && rect.height >= 43.9 && rect.width >= 43.9, 'Small target ' + act)
      if (touch) await loc.tap()
      else await loc.click()
    }
    const capture = async (key) => {
      await p.waitForTimeout(150)
      if (!apple && [390, 844, 1440].includes(width)) {
        const tag = width === 390 ? 'phone' : width === 844 ? 'landscape' : 'desktop'
        await p.screenshot({ path: 'captures/' + tag + '-' + key + '.png' })
      }
    }
    const start = (key) =>
      p.evaluate((raw) => {
        const m = game.m.constructor.load(raw)
        game.start(m)
        game.a.fly(m.crypt, game.a.build, false, false)
        game.hud()
      }, read(key))
    try {
      await p.goto(dev ? 'http://localhost:4290/?test' : 'http://127.0.0.1:' + port + '/?test')
      await p.waitForFunction(() => !!window.game)
      await p.fill('#seed', 'GH1-G-lily')
      await choose('new')
      await choose('begin')
      await p.waitForFunction(() => !game.a.goal)
      assert.deepEqual(await ev(() => game.cards), [
        'fence',
        'ballista',
        'roost',
        'hexer',
        'gatehouse',
        'rider',
      ])
      assert.equal(await p.locator('[data-act=armory],#echo').count(), 0)
      assert(
        await ev(() =>
          [...document.querySelectorAll('#edges button:not([hidden])')].every((e) => {
            const a = e.getBoundingClientRect(),
              b = document.querySelector('#intel').getBoundingClientRect()
            return a.bottom <= b.top || a.top >= b.bottom || a.left >= b.right || a.right <= b.left
          }),
        ),
      )
      if (!touch) {
        await p.keyboard.press('6')
        assert.equal(await ev(() => game.v.building), 'rider')
        await p.keyboard.press('Escape')
      }
      if (!touch) await p.keyboard.press('i')
      else await choose('plan', '.purse')
      const pausedAt = await ev(() => game.m.state.tick)
      assert(await ev(() => game.paused))
      assert.match(await p.locator('.war-table .fronts').innerText(), /12 attackers/)
      await choose('planWave2')
      assert.match(await p.locator('.enemy-plan').innerText(), /Dawn Hound/)
      await choose('planEnemy1')
      assert.match(await p.locator('.enemy-plan').innerText(), /Archer/)
      await capture('war-table')
      await choose('planPin3')
      assert.deepEqual(await ev(() => game.m.state.council.pinned), ['hexer'])
      await choose('planPin3')
      assert.equal(await ev(() => game.m.state.tick), pausedAt)
      await choose('takeCard2')
      assert.equal(await ev(() => game.v.building), 'roost')
      assert.equal(await ev(() => game.m.state.bone), 250)
      await choose('cancel')
      await choose('card0')
      await p.evaluate(() => {
        const g = game,
          c = g.m.crypt
        g.a.fly({ x: c.x - 3, y: c.y - 3 }, g.a.build, false, false)
        g.wallFrom = { x: c.x - 5.5, y: c.y - 5.5 }
        g.pinned = true
        g.preview({ x: c.x - 3.5, y: c.y - 3.5 })
        g.hud()
      })
      if (!touch) await p.keyboard.press('c')
      else await choose('turnWall')
      assert.equal(await ev(() => game.v.preview.segments.length), 5)
      assert(await ev(() => game.v.preview.ok))
      await choose('turnWall')
      assert.equal(await ev(() => game.wallTurn), 2)
      if (!apple && [1440, 390, 844].includes(width)) await p.waitForTimeout(2940)
      await capture('corner')
      await choose('confirm')
      assert.equal(await ev(() => game.m.state.jobs.length), 5)
      await choose('undo')
      assert.equal(await ev(() => game.m.state.bone), 250)
      await choose('card2')
      await choose('pin')
      await choose('cancel')
      if (!touch) await p.keyboard.press('f')
      else await choose('refresh')
      assert.equal(await ev(() => game.cards[2]), 'roost')
      assert.equal(await ev(() => game.m.state.bone), 250)
      await capture('pinned')
      await choose('refresh')
      assert.equal(await ev(() => game.m.state.bone), 238)
      if (!touch) await p.keyboard.press('b')
      else await choose('rites')
      const tick = await ev(() => game.m.state.tick)
      await choose('learn-0')
      await choose('ritesBack')
      assert.equal(await ev(() => game.m.state.bone), 238)
      await choose('learn-1')
      await choose('study-1')
      await choose('learn-2')
      await choose('study-2')
      assert.equal(await ev(() => game.m.state.tick), tick)
      assert.equal(await ev(() => game.m.state.bone), 88)
      assert.deepEqual(await ev(() => game.m.state.council.ranks), [0, 1, 1])
      await choose('learn-0')
      assert.equal(await p.locator('[data-act=study-0]').count(), 0)
      await choose('pause')
      await choose('pause')
      await p.reload()
      await p.waitForFunction(() => !!window.game)
      await choose('continue')
      assert.deepEqual(await ev(() => game.m.state.council.pinned), ['roost'])
      assert.deepEqual(await ev(() => game.m.state.council.ranks), [0, 1, 1])
      assert(await ev(() => game.m.constructor.replay(game.m.history()).save() === game.m.save()))
      await choose('pause')
      await start('showcase')
      await choose('card2')
      assert.equal(await ev(() => game.v.building), 'mortar')
      await choose('match')
      assert.equal(await ev(() => game.unit.kind), 'mortar')
      await p.waitForFunction(() => !game.a.goal)
      await capture('trade')
      assert(await ev(() => game.tradingFor === game.unit.id))
      await choose('trade')
      assert(!(await ev(() => game.tradingFor)))
      await choose('trade')
      const stats = await ev(() => ({
        level: game.unit.level,
        price: game.m.price(game.unit, true),
        spent: game.m.state.stats.spent,
      }))
      await choose('upgrade')
      assert.equal(await ev(() => game.unit.level), stats.level + 1)
      assert.equal(await ev(() => game.m.state.stats.spent), stats.spent + stats.price.upgrade)
      assert(!(await ev(() => game.cards.includes('mortar'))))
      assert(await ev(() => game.m.constructor.replay(game.m.history()).save() === game.m.save()))
      await start('showcase')
      await choose('plan', '.purse')
      assert.match(await p.locator('.enemy-plan').innerText(), /Siege Priest/)
      await choose('planWave1')
      assert.match(await p.locator('.enemy-plan').innerText(), /Shield Captain/)
      await choose('planEnemy1')
      assert.match(await p.locator('.enemy-plan').innerText(), /Sun Bulwark/)
      const original = await ev(() => game.m.state.bone)
      await choose('planRoll')
      assert.equal(await ev(() => game.m.state.bone), original)
      await choose('pause')
      await choose('crypt')
      await p.waitForFunction(() => !game.a.goal)
      await choose('details')
      assert.match(await p.locator('#context').innerText(), /Bone earned/)
      await capture('full-stats')
      await choose('backInfo', '#context .profile')
      if (!touch) await p.keyboard.press('u')
      else await choose('mastery')
      await choose('special1')
      await choose('temper')
      await capture('temper')
      await earn()
      await choose('temper0')
      await earn()
      await choose('bond')
      await capture('bonds')
      assert.match(await p.locator('[data-act=bond0]').innerText(), /Bound to/)
      const cash = await ev(() => game.m.state.bone)
      await choose('bond0')
      assert.equal(await ev(() => game.m.crypt.level), 4)
      assert((await ev(() => game.m.state.bone)) >= cash)
      await choose('bond1')
      assert.deepEqual(await ev(() => [game.m.crypt.level, game.m.crypt.bond]), [5, 1])
      await capture('five-star')
      await choose('unbind')
      await choose('backInfo')
      await choose('unbind')
      await choose('release')
      assert.equal(await ev(() => game.m.crypt.level), 4)
      await choose('bond')
      // Rebinding charges the full price. Wait for actual income if
      // the captured battle has not earned enough for a second bond.
      await earn()
      await choose('bond1')
      assert.equal(await ev(() => game.m.crypt.level), 5)
      await choose('pause')
      await choose('report')
      assert((await p.locator('.contribution').count()) > 3)
      await capture('report')
      for (const i of [1, 2, 3]) {
        await choose('tabReport' + i)
        assert((await p.locator('.contribution').count()) > 0)
      }
      await choose('dismissDesk')
      await choose('pause')
      await choose('cancel')
      await start('prewin')
      await p.waitForSelector('.result.victory')
      await choose('report')
      assert.match(await p.locator('.report-brief').innerText(), /899 slain/)
      await choose('dismissDesk')
      await choose('exit')
      await choose('history')
      await choose('record-0')
      assert.match(await p.locator('.report-brief').innerText(), /899 slain/)
      await choose('history')
      await choose('dismissDesk')
      // Challenge mode chosen before scouting. Check state through Retry and Continue.
      await choose('difficulty')
      await capture('difficulty')
      await choose('eclipseMode')
      assert.match(await p.locator('#difficulty').innerText(), /Eclipse/)
      await p.fill('#seed', 'GH1-S-lily')
      await choose('new')
      await choose('site1')
      await choose('begin')
      assert(await ev(() => game.m.state.eclipse && game.m.state.site === 1))
      await choose('plan', '.purse')
      await choose('planWave2')
      assert.match(await p.locator('.enemy-plan').innerText(), /Dawn Herald/)
      await choose('pause')
      await choose('pause')
      await choose('retry')
      assert(await ev(() => game.m.state.eclipse))
      await choose('pause')
      await p.reload()
      await p.waitForFunction(() => !!window.game)
      await choose('continue')
      assert(await ev(() => game.m.state.eclipse && game.paused))
      await choose('pause')
      await start('eclipse-battle')
      await p.evaluate(() => {
        const { a, m } = game
        a.fly({ x: m.crypt.x - 8, y: m.crypt.y }, Math.min(43, a.combat), false, false)
      })
      await capture('eclipse')
      await p.evaluate(() => {
        const t = game.m.state.units.find((u) => u.kind === 'ballista')
        game.a.fly(t, game.a.build, false, false)
        game.select([t.id])
        game.hud()
      })
      await choose('priority0')
      await choose('priority3')
      assert.equal(await ev(() => game.unit.priority), 3)
      await capture('banner')
      await choose('cancel')
      await choose('pause')
      await choose('exit')
      assert.deepEqual(errors, [])
      console.log(
        width,
        height,
        'War Table, corners, pins, redraw, card discounts, rites, reload, live paths, unbind, battle reports and archive passed',
      )
      report.push({ width, height, passed: true })
    } catch (e) {
      await p.screenshot({ path: 'reports/rites-error-' + width + '.png' })
      console.log('At', width, await p.locator('#menu:visible,#context:visible,#desk[open]').allInnerTexts())
      throw e
    } finally {
      await p.close()
    }
  }
} finally {
  writeFileSync(
    'reports/rites-' + (apple ? 'webkit' : 'chrome') + '.json',
    JSON.stringify({ report, errors }, null, 2),
  )
  await b.close()
  await server?.close()
}
