import { preview } from 'vite'
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { readFileSync, writeFileSync } from 'node:fs'
const fixture = (k) => readFileSync('reports/' + k + '.json', 'utf8')
const server = await preview({ preview: { port: 4271, host: '127.0.0.1', strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome', headless: true }).catch(() => chromium.launch())
const results = [],
  errors = []
const note = (s) => {
  results.push(s)
  console.log(s)
}
try {
  for (const [width, height, n] of [
    [1440, 900, 192],
    [360, 800, 256],
    [390, 844, 192],
    [844, 390, 256],
  ]) {
    const touch = width < 1000
    const p = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: touch ? 2 : 1,
      isMobile: touch,
      hasTouch: touch,
    })
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text())
    })
    p.setDefaultTimeout(6000)
    const click = async (s) => {
      const all = p.locator('[data-act="' + s + '"]')
      const b = s === 'pause' ? all.last() : all.first()
      if (touch) await b.tap()
      else await b.click()
    }
    const ground = async (pt, right = false) => {
      const [x, y] = await p.evaluate(([x, y]) => {
        const b = game.a.screen({ x, y })
        return [b.x, b.y]
      }, pt)
      if (touch) await p.touchscreen.tap(x, y)
      else await p.mouse.click(x, y, { button: right ? 'right' : 'left' })
    }
    const ev = (fn, arg) => p.evaluate(fn, arg)
    const settled = async () => {
      await p.waitForFunction(() => !game.a.goal)
      await p.waitForTimeout(160)
    }
    const checkFit = async () =>
      assert(
        await ev(() => {
          const { a, m } = game
          return (
            a.overview &&
            [...m.world.gates, { x: 0, y: 0 }, { x: a.n, y: a.n }].every((p) => {
              const q = a.screen(p)
              return q.x > 0 && q.y > a.top && q.x < a.w && q.y < a.h - a.bottom
            })
          )
        }),
      )
    const size = async () => {
      const bugs = await ev(() =>
        [...document.querySelectorAll('button')]
          .filter((el) => {
            const b = el.getBoundingClientRect()
            return (
              !el.hidden &&
              b.width > 0 &&
              getComputedStyle(el).visibility === 'visible' &&
              (b.x < -0.1 ||
                b.y < -0.1 ||
                b.right > innerWidth + 0.1 ||
                b.bottom > innerHeight + 0.1 ||
                b.height < 43.9 ||
                b.width < 43.9)
            )
          })
          .map((el) => el.dataset.act),
      )
      assert.deepEqual(bugs, [], 'Off-screen or undersized controls ' + JSON.stringify(bugs) + ' at ' + width)
      assert(
        await ev(
          () =>
            document.body.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth,
        ),
      )
    }
    await p.goto('http://127.0.0.1:4271/?test')
    await p.waitForFunction(() => window.game)
    await click(n === 192 ? 'standard' : 'grand')
    await p.fill('#seed', 'lily')
    await click('new')
    await settled()
    await checkFit()
    await size()
    await click('site1')
    await settled()
    assert.equal(await ev(() => game.m.state.site), 1)
    await click('map')
    await settled()
    await checkFit()
    await click('site0')
    await settled()
    await click('begin')
    await settled()
    await size()
    const h = await ev(() => [game.m.crypt.x, game.m.crypt.y])
    const [x, y] = h
    await ground([x + 5.5, y + 4.5], !touch)
    await p.waitForFunction(() => game.lesson === 1)
    await click('card1')
    // A deliberate Shift-click retains the inspection workflow on desktop.
    if (!touch) await p.keyboard.down('Shift')
    await ground([x + 5, y - 2])
    if (!touch) await p.keyboard.up('Shift')
    await settled()
    await size()
    assert(await ev(() => game.pinned))
    const check = await ev(() => [game.v.preview.x, game.v.preview.y, game.v.preview.ok])
    assert.deepEqual(
      check,
      [x + 5, y - 2, true],
      'build tap ' + check + ' vs ' + [x + 5, y - 2] + ' at ' + width,
    )
    const before = await ev(() => game.m.state.bone)
    if (touch) {
      const cd = await p.context().newCDPSession(p)
      const t = (type, pts) =>
        cd.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) })
      const c = width / 2,
        d = height / 2
      const old = await ev(() => game.a.z)
      await t('touchStart', [[c - 38, d]])
      await t('touchStart', [
        [c - 38, d],
        [c + 38, d],
      ])
      await t('touchMove', [
        [c - 49, d - 8],
        [c + 53, d - 8],
      ])
      await t('touchEnd', [])
      assert((await ev(() => game.a.z)) > old)
      await t('touchStart', [[c, d]])
      await t('touchCancel', [])
      await cd.detach()
    } else {
      await p.mouse.move(780, 425)
      await p.mouse.wheel(0, -90)
      await settled()
    }
    assert.deepEqual(
      await ev(() => [game.v.preview.x, game.v.preview.y, game.m.state.bone, game.m.state.jobs.length]),
      [x + 5, y - 2, before, 0],
    )
    await click('confirm')
    await p.waitForFunction(() => game.m.state.units.some((u) => u.kind === 'ballista'))
    await click('bell0')
    await settled()
    await checkFit()
    await size()
    await click('confirm')
    await p.waitForFunction(() => !game.m.state.tutorial)
    await settled()
    await click('hero')
    await settled()
    await click('map')
    await settled()
    await checkFit()
    await click('map')
    await settled()
    assert(await ev(() => game.a.follow && Math.abs(game.a.z - game.a.combat) < 0.1))
    await click('pause')
    const tick = await ev(() => game.m.state.tick)
    await p.waitForTimeout(200)
    assert.equal(await ev(() => game.m.state.tick), tick)
    await click('pause')
    if (width === 360) {
      await p.setViewportSize({ width: 844, height: 390 })
      await p.waitForTimeout(280)
      await size()
      assert(await ev(() => game.m.world.n === 256 && game.m.state.stats.built === 1))
      await p.setViewportSize({ width, height })
      await p.waitForTimeout(300)
    }
    await click('chime')
    await settled()
    await ground([x + 4, y + 6])
    await click('confirm')
    assert(await ev(() => game.m.state.chime > 0))
    await click('pause')
    await p.reload()
    await p.waitForFunction(() => window.game)
    await click('continue')
    assert(await ev(() => game.paused && game.m.state.stats.built === 1 && game.m.state.chime > 0))
    await click('pause')
    await click('hero')
    await settled()
    if (width === 1440) {
      await ground([x + 5, y - 2])
      await click('upgrade')
      assert(await ev(() => game.m.state.units.some((u) => u.kind === 'ballista' && u.level === 2)))
      await click('cancel')
      await click(
        'card' +
          (await ev(() =>
            game.cards.findIndex((k) =>
              ['rider', 'guard', 'hexer', 'cantor', 'ranger', 'reaper', 'warden'].includes(k),
            ),
          )),
      )
      await ground([x + 3.5, y + 5.5])
      assert(await ev(() => !game.v.building && game.m.state.log.at(-1)?.action === 'build'))
      await p.waitForFunction(() =>
        game.m.state.units.some((u) =>
          ['rider', 'guard', 'hexer', 'cantor', 'ranger', 'reaper', 'warden'].includes(u.kind),
        ),
      )
      await click('squad')
      await click('hold')
      await click('rally')
      await ground([x + 7.5, y + 3.5])
      assert(await ev(() => game.m.state.log.some((c) => c.action === 'rally')))
      await click('cancel')
      await click('start')
      await p.waitForTimeout(1200)
      assert.equal(await ev(() => game.m.state.status), 'wave')
      const box = await p.locator('#mini').boundingBox()
      await p.mouse.move(box.x + 10, box.y + 10)
      await p.mouse.down()
      await p.mouse.move(box.x + 120, box.y + 110, { steps: 8 })
      await p.mouse.up()
      assert(await ev(() => game.a.x > game.a.n * 0.65 && !game.a.follow))
      await p.keyboard.press('Space')
      await settled()
      assert(await ev(() => game.a.follow))
      await click('pause')
      await click('retry')
      await settled()
      assert.equal(await ev(() => game.m.state.wave), 0)
      await click('map')
      await settled()
      const out = await ev(() => {
        const { x, y } = game.m.world.outposts.find(
          (p) => Math.hypot(p.x - game.m.hero.x, p.y - game.m.hero.y) > 32,
        )
        return [x, y]
      })
      await ground(out)
      await settled()
      await click('card1')
      const spot = await ev(([x, y]) => game.a.screen({ x, y }), out)
      await p.mouse.move(spot.x, spot.y)
      await p.waitForFunction(() => game.v.preview?.ok && game.v.preview.eta > 50)
      await ground(out)
      assert.equal(await ev(() => !!game.v.building), false)
      assert.equal(await ev(() => game.m.state.jobs.length), 1)
      await click('speed')
      await p.waitForFunction(() => game.m.state.stats.built === 1, null, { timeout: 25000 })
      note(
        'Mouse orders, minimap drag, squad rally, upgrades, speed, retry and completed distant outpost passed',
      )
      for (const name of ['preloss', 'prewin']) {
        await ev((data) => game.start(game.m.constructor.load(data)), fixture(name))
        await p.waitForFunction(() => game.over)
        assert.equal(await ev(() => game.m.state.status), name === 'preloss' ? 'lost' : 'won')
        await click('retry')
        assert.equal(await ev(() => game.m.state.wave), 0)
      }
      const result = await ev((data) => {
        const s = JSON.parse(data),
          m = new game.m.constructor(game.m.world, s.site, s.lesson)
        const fresh = game.m.constructor.load(data)
        const replay = game.m.constructor.replay(fresh.history())
        const same = replay.save() === fresh.save()
        for (let i = 0; i < 80; i++) replay.step()
        return { same, ended: replay.state.status, waves: replay.state.wave }
      }, fixture('prewin'))
      assert.deepEqual(result, { same: true, ended: 'won', waves: 12 })
      note(
        'Full command log replay identical through wave 12. Real-time final win, loss and both retries passed',
      )
    }
    note(
      width +
        '×' +
        height +
        ' ' +
        n +
        ' scout A/B, map fit, camera return, lesson, exact build, ' +
        (touch ? 'pinch and cancel' : 'wheel') +
        ', practice ring, Last Chime, pause and reload passed',
    )
    await p.close()
  }
  assert.deepEqual(errors, [])
  writeFileSync(
    'reports/playtest.md',
    '# Chrome production playtest\n\n' +
      results.map((s) => '- ' + s).join('\n') +
      '\n\nTouch input used Chromium viewport and CDP touch emulation. No page or console errors.\n',
  )
} finally {
  console.log('Browser errors', errors)
  await browser.close()
  await server.close()
}
