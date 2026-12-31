import { chromium, webkit } from 'playwright'
import { preview } from 'vite'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const testWebkit = process.argv.includes('--webkit')
const server = await preview({
  preview: { port: testWebkit ? 4282 : 4281, host: '127.0.0.1', strictPort: true },
})
const browser = testWebkit
  ? await webkit.launch()
  : await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
const fixture = readFileSync('reports/wave-eight-opening.json', 'utf8')
const notes = [],
  errors = []
const note = (s) => {
  notes.push(s)
  console.log(s)
}
try {
  for (const [width, height] of testWebkit
    ? [
        [390, 844],
        [844, 390],
      ]
    : [
        [1440, 900],
        [360, 800],
        [390, 844],
        [844, 390],
        [568, 320],
      ]) {
    if (process.argv.includes('--compact') && width !== 568) continue
    const touch = width < 1000
    const p = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: touch ? 2 : 1,
      hasTouch: touch,
      isMobile: touch,
    })
    p.setDefaultTimeout(6000)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text())
    })
    const ev = (fn, arg) => p.evaluate(fn, arg)
    const button = (k) => p.locator('[data-act="' + k + '"]')
    const click = async (k) => {
      const menu = await p.locator('#menu').isVisible()
      const sel = menu ? p.locator('#menu [data-act="' + k + '"]').first() : button(k).first()
      if (touch) await sel.tap()
      else await sel.click()
    }
    const settled = async () => {
      await p.waitForFunction(() => !game.a.goal)
      await p.waitForTimeout(130)
    }
    const screen = ([x, y]) =>
      ev(
        ([x, y]) => {
          const b = game.a.screen({ x: game.m.crypt.x + x, y: game.m.crypt.y + y })
          const hit = document.elementFromPoint(b.x, b.y)
          if (!hit?.closest('#field'))
            throw Error(
              'Tile behind UI ' +
                x +
                ' ' +
                y +
                ' screen ' +
                JSON.stringify(b) +
                ' pose ' +
                JSON.stringify(game.a.pose()) +
                ' ' +
                hit?.outerHTML.slice(0, 140),
            )
          return [b.x, b.y]
        },
        [x, y],
      )
    const tap = async (cell) => {
      const [x, y] = await screen(cell)
      if (touch) await p.touchscreen.tap(x, y)
      else await p.mouse.click(x, y)
    }
    const load = async () => {
      await ev((raw) => {
        game.start(game.m.constructor.load(raw))
        game.a.fly(game.m.crypt, game.a.combat, false, false)
      }, fixture)
      await p.waitForTimeout(150)
    }
    const save = async (k) => {
      await p.waitForTimeout(180)
      const prefix = touch ? (width === 390 ? 'phone' : width === 844 ? 'landscape' : '') : 'desktop'
      if (prefix && !testWebkit) await p.screenshot({ path: 'captures/' + prefix + '-' + k + '.png' })
    }
    await p.goto('http://127.0.0.1:' + (testWebkit ? 4282 : 4281) + '/?test')
    await p.waitForFunction(() => !!window.game)
    if (process.argv.includes('--trace')) {
      p.on('console', (e) => console.log(e.text()))
      await ev(() => {
        document.addEventListener(
          'pointerdown',
          (e) =>
            console.log(
              e.clientX,
              e.clientY,
              e.target.closest('button')?.dataset.act || e.target.id,
              JSON.stringify(game.a.pose()),
            ),
          true,
        )
        document.addEventListener(
          'click',
          (e) => console.log('click', e.target.closest('button')?.dataset.act || e.target.id),
          true,
        )
      })
    }
    await p.fill('#seed', 'GH1-S-ivy')
    await click('new')
    await click('begin')
    await settled()
    await click('crypt')
    await settled()
    assert.equal(await ev(() => game.unit.kind), 'crypt')
    await save('upgrade')
    // Repeat a placement at a site beside the crypt. Validate both reservation
    // and cancellation before continuing with a real multi-cell construction.
    await click('cancel')
    await click('hero')
    await settled()
    await click('card0')
    const start = [1.5, 5.5],
      end = [6.5, 5.5]
    if (!touch) {
      const [x, y] = await screen(start),
        [u, v] = await screen(end)
      await p.mouse.move(x, y)
      await p.mouse.down()
      await p.mouse.move(u, v, { steps: 8 })
    } else if (width === 360 && !testWebkit) {
      const cd = await p.context().newCDPSession(p)
      const [x, y] = await screen(start),
        [u, v] = await screen(end)
      const dispatch = (type, x, y) =>
        cd.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y, id: 0 }] })
      await dispatch('touchStart', x, y)
      for (let i = 1; i <= 5; i++) await dispatch('touchMove', x + ((u - x) * i) / 5, y + ((v - y) * i) / 5)
      await dispatch('touchEnd')
      await cd.detach()
    } else {
      await tap(start)
      await settled()
      await tap(end)
    }
    await settled()
    const preview = await ev(() => [
      game.v.preview.segments?.length,
      game.v.preview.reason,
      game.m.state.bone,
    ])
    assert.deepEqual(preview, [6, '', 250], width + ' preview ' + preview)
    await save('wall')
    if (touch) await click('confirm')
    else await p.mouse.up()
    assert(await ev(() => game.m.state.bone === 202 && game.m.state.log.at(-1).action === 'wall'))
    await click('queue')
    assert(await ev(() => game.paused))
    await click('cancelJobs')
    await click('queue')
    await save('orders')
    const undo = await p.locator('#jobs [data-act=undo]').elementHandle()
    const orders = await p.locator('#jobs [data-act=queue]').elementHandle()
    const remaining = await ev(() => game.m.state.jobs.length)
    await click('pause')
    await p.waitForFunction((count) => game.m.state.jobs.length < count, remaining)
    await p.waitForFunction(
      () => Number(document.getElementById('remainingJobs')?.textContent) === game.m.state.jobs.length,
    )
    assert(
      await undo.evaluate((e) => e === document.querySelector('#jobs [data-act=undo]')),
      'Undo was replaced during construction',
    )
    assert(
      await orders.evaluate((e) => e === document.querySelector('#jobs [data-act=queue]')),
      'Orders was replaced during construction',
    )
    await click('undo')
    assert(
      await ev(
        () => game.m.state.bone === 250 - game.m.state.stats.built * 8 && game.m.state.jobs.length === 0,
      ),
    )
    await click('hero')
    await settled()
    await click('card1')
    await click('repeat')
    await tap([5, -1])
    await settled()
    if (touch) await click('confirm')
    assert(await ev(() => game.v.building === 'ballista' && game.repeat))
    await tap([2, -3])
    await settled()
    if (touch) await click('confirm')
    assert(await ev(() => game.m.state.log.filter((c) => c.action === 'build').length === 2))
    await click('cancel')
    await p.waitForFunction(() => !game.m.state.jobs.length, null, { timeout: 10000 })
    await click('hero')
    await settled()
    await tap([5, -1])
    await p.waitForSelector('[data-act=upgrade]')
    await click('priority2')
    assert.equal(await ev(() => game.unit.priority), 2)
    await click('upgrade')
    assert.equal(await ev(() => game.unit.level), 2)
    await click('mastery')
    await click('special0')
    assert.equal(await ev(() => game.unit.level), 2, 'unaffordable mastery changed state')
    await click('backInfo')
    await click('fold')
    assert(!(await button('mastery').count()))
    await click('fold')
    await click('salvage')
    await click('backInfo')
    assert.equal(await ev(() => game.unit.kind), 'ballista')
    await click('salvage')
    await click('sell')
    assert.equal(await ev(() => game.m.state.units.filter((u) => u.kind === 'ballista').length), 1)
    assert.deepEqual(await ev(() => game.cards), ['fence', 'ballista', 'pyre', 'ranger', 'vault', 'reaper'])
    await save('hand')
    await click('card2')
    await click('pin')
    await click('cancel')
    const before = await ev(() => game.m.state.bone)
    await click('refresh')
    assert.equal(await ev(() => game.m.state.bone), before)
    assert.equal(await ev(() => game.cards[2]), 'pyre')
    assert.deepEqual(await ev(() => game.m.state.council.pinned), ['pyre'])
    await click('rites')
    assert(await ev(() => game.paused))
    await save('rites')
    await click('learn-0')
    await click('ritesBack')
    await click('pause')
    await click('card2')
    await click('hero')
    await settled()
    await tap([5, -1])
    await settled()
    if (touch) await click('confirm')
    await p.waitForFunction(() => game.m.state.units.some((u) => u.kind === 'pyre'))
    assert.equal(await ev(() => game.m.state.council.pinned.length), 0)
    await load()
    await click('crypt')
    await settled()
    await click('mastery')
    await save('mastery')
    await click('special1')
    assert.deepEqual(await ev(() => [game.m.crypt.level, game.m.crypt.path]), [3, 1])
    await click('relics')
    assert(await ev(() => game.paused))
    await click('guide1')
    await save('guide')
    await click('guide4')
    await click('relic2')
    await save('relics')
    await click('bind')
    assert.deepEqual(await ev(() => game.m.state.relics), [2])
    await click('pause')
    await click('cancel')
    await click('pause')
    await p.reload()
    await p.waitForFunction(() => !!window.game)
    await click('continue')
    assert.deepEqual(
      await ev(() => [game.paused, game.m.crypt.level, game.m.crypt.path, game.m.state.relics]),
      [true, 3, 1, [2]],
    )
    await click('pause')
    await click('squad')
    await click('hold')
    assert(
      await ev(
        () =>
          game.v.selected.length >= 4 && game.v.selected.every((id) => game.m.unitByID(id).order === 'hold'),
      ),
    )
    await p.close()
    note(
      width +
        '×' +
        height +
        ' passed upgrade, wall, refund, repeat, targeting, salvage, pin, redraw, Bell Rites, mastery, relic, Continue and Squad',
    )
  }
  assert.deepEqual(errors, [])
  if (!process.argv.includes('--compact'))
    writeFileSync(
      'reports/upgrade-' + (testWebkit ? 'webkit' : 'chrome') + '.md',
      '# ' +
        (testWebkit ? 'Windows WebKit' : 'Chrome') +
        ' ' +
        browser.version() +
        '\n\n' +
        notes.map((s) => '- ' + s).join('\n') +
        '\n\nInput used Playwright viewport emulation. No page or console errors.\n',
    )
} finally {
  console.log('Errors', errors.slice(0, 5))
  await browser.close()
  await server.close()
}
