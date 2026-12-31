import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium, webkit } from 'playwright'
import { preview } from 'vite'

const apple = process.argv.includes('--webkit')
const dev = process.argv.includes('--dev')
const url = process.argv.includes('--published')
  ? 'https://0o120.github.io/gravehold/'
  : dev
    ? 'http://localhost:4290/'
    : 'http://127.0.0.1:4357/'
const server = url.includes('127.0.0.1')
  ? await preview({ preview: { host: '127.0.0.1', port: 4357, strictPort: true } })
  : undefined
const browser = apple
  ? await webkit.launch()
  : await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
try {
  // Exercise real mouse and finger events on the same screen. A touch-capable
  // laptop must not lock a connected mouse into touch controls or vice versa.
  const p = await browser.newPage({ viewport: { width: 1366, height: 820 }, hasTouch: !apple })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.stack))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 160))
  })
  p.setDefaultTimeout(10500)
  const ev = (fn, arg) => p.evaluate(fn, arg)
  const key = (k) => p.keyboard.press(k)
  const btn = (id) => p.locator('[data-act="' + id + '"]:visible').first()
  const click = (id) => btn(id).click()
  const at = (x, y) =>
    ev(
      ([x, y]) => {
        const m = game.m
        const pt = game.a.screen({ x: m.crypt.x + x, y: m.crypt.y + y })
        if (!document.elementFromPoint(pt.x, pt.y)?.closest('#field'))
          throw Error('Target covered at ' + JSON.stringify(pt))
        return [pt.x, pt.y]
      },
      [x, y],
    )
  const budget = () =>
    ev(() => [
      game.m.state.bone,
      game.m.state.jobs.length,
      game.m.state.log.filter((x) => ['build', 'wall'].includes(x.action)).length,
    ])
  const badge = async (action, k, caption = k) => {
    const control = btn(action)
    assert.equal(await control.getAttribute('aria-keyshortcuts'), k)
    assert.equal(await control.locator('.key-hint').innerText(), caption)
    assert(await control.locator('.key-hint').isVisible(), action + ' badge missing')
  }
  const waitForCamera = () => p.waitForFunction(() => !game.a.goal)
  const pending = () => ev(() => [game.v.building, game.pinned, game.repeat])
  await p.goto(url + '?test', { timeout: 45000 })
  await p.waitForFunction(() => !!window.game)
  await p.fill('#seed', 'GH1-S-ivy')
  await click('new')
  await click('begin')
  await waitForCamera()
  await ev(() => document.fonts.ready)
  const blank = await ev(() => game.m.save())
  const reset = async () => {
    await ev((raw) => game.start(game.m.constructor.load(raw)), blank)
    await waitForCamera()
    assert.deepEqual(await budget(), [250, 0, 0])
  }
  // A moving pointer can be one frame ahead of the ghost. The released cell
  // and the simulation's real reservation, not the old ghost, decide the order.
  await click('card1')
  await badge('repeat', 'R')
  await badge('cancel', 'Escape', 'Esc')
  assert.equal(await btn('confirm').count(), 0)
  const start = await at(5, -2)
  await p.mouse.move(...start)
  await p.waitForFunction(() => game.v.preview?.ok && game.v.preview.x === game.m.crypt.x + 5)
  await p.mouse.click(...(await at(0, 0)))
  assert.deepEqual(await budget(), [250, 0, 0])
  assert(await ev(() => !game.v.preview.ok && !!game.v.preview.reason))
  await p.mouse.move(...start)
  await p.mouse.down()
  assert.deepEqual(await budget(), [250, 0, 0])
  const cancel = await btn('cancel').boundingBox()
  await p.mouse.move(cancel.x + 10, cancel.y + 10, { steps: 3 })
  await p.mouse.up()
  assert.deepEqual(await budget(), [250, 0, 0])
  assert.equal((await pending())[0], 'ballista')
  // Simulate the browser taking capture while drawing. Losing a gesture
  // must not turn the subsequent mouseup into a purchase.
  await ev(() => {
    document
      .getElementById('field')
      .addEventListener('pointerdown', (e) => (window.captured = e.pointerId), { once: true })
  })
  await p.mouse.move(...start)
  await p.mouse.down()
  await p.mouse.move(start[0] + 9, start[1])
  await ev(() => document.getElementById('field').releasePointerCapture(window.captured))
  await p.mouse.move(...start)
  await p.mouse.up()
  assert.deepEqual(await budget(), [250, 0, 0])
  await p.mouse.move(...start)
  await p.mouse.down()
  await key('Escape')
  await p.mouse.up()
  assert.deepEqual(await budget(), [250, 0, 0])
  assert.equal((await pending())[0], undefined)
  await key('2')
  await p.mouse.click(...start, { button: 'right' })
  assert.deepEqual(await budget(), [250, 0, 0])
  assert.equal((await pending())[0], undefined)
  await key('2')
  await p.mouse.move(...start)
  await p.mouse.down()
  await p.mouse.wheel(0, -90)
  await waitForCamera()
  await p.mouse.up()
  assert.deepEqual(await budget(), [250, 0, 0])
  console.log(
    'No order for occupied sites, HUD releases, lost capture, Escape, right-click or wheel during placement',
  )
  await reset()
  await p.mouse.move(...(await at(-4, 0)))
  await key('2')
  assert(await ev(() => game.v.preview?.x === game.m.crypt.x - 4 && game.v.preview.y === game.m.crypt.y))
  await key('m')
  await waitForCamera()
  assert(await ev(() => game.a.overview))
  await p.mouse.click(...(await at(5, -2)))
  await waitForCamera()
  assert.deepEqual(await budget(), [250, 0, 0])
  assert(await ev(() => game.canPlaceHere))
  await p.mouse.move(...(await at(5, -2)))
  await p.keyboard.down('d')
  try {
    await p.waitForFunction(() => game.v.preview?.x >= game.m.crypt.x + 6)
  } finally {
    await p.keyboard.up('d')
  }
  await p.waitForFunction(() => {
    const p = game.a.ground(game.hover)
    return Math.abs(p.x - game.v.preview.x) <= 0.5 && Math.abs(p.y - game.v.preview.y) <= 0.5
  })
  await p.mouse.click(...(await at(5, -2)))
  assert.deepEqual(await budget(), [186, 1, 1])
  assert(
    await ev(
      () =>
        !game.v.building &&
        game.m.state.jobs[0].x === game.m.crypt.x + 5 &&
        game.m.state.jobs[0].y === game.m.crypt.y - 2,
    ),
  )
  await badge('queue', 'J')
  await click('undo')
  assert.deepEqual(await budget(), [250, 0, 1])
  console.log(
    'Overview zoom, stationary cursor while panning, single-click placement, exact reservation and undo',
  )
  await reset()
  await key('2')
  await key('r')
  assert.deepEqual(await pending(), ['ballista', false, true])
  await p.mouse.click(...(await at(5, -2)))
  await p.mouse.click(...(await at(5, -2)))
  assert.deepEqual(await budget(), [186, 1, 1])
  await p.mouse.click(...(await at(-4, 0)))
  assert.deepEqual(await budget(), [122, 2, 2])
  assert.deepEqual(await pending(), ['ballista', false, true])
  await key('Escape')
  await reset()
  await key('1')
  await p.mouse.click(...(await at(1.5, 5.5)))
  assert.deepEqual(await budget(), [242, 1, 1])
  await click('undo')
  await key('1')
  await key('c')
  await p.mouse.move(...(await at(1.5, 5.5)))
  await p.mouse.down()
  await p.mouse.move(...(await at(4.5, 3.5)), { steps: 5 })
  assert(await ev(() => game.v.preview?.segments?.length === 6 && game.v.preview.ok))
  assert.deepEqual(await budget(), [250, 0, 1])
  await p.mouse.up()
  assert.deepEqual(await budget(), [202, 6, 2])
  assert(
    await ev(() => game.m.state.log.at(-1).action === 'wall' && game.m.state.log.at(-1).payload.turn === 1),
  )
  await click('undo')
  assert.deepEqual(await budget(), [250, 0, 2])
  await key('1')
  await p.mouse.move(...(await at(5.5, 0.5)))
  await p.mouse.down()
  await p.mouse.move(...(await at(0.5, 0.5)), { steps: 4 })
  assert(await ev(() => !game.v.preview.ok))
  await p.mouse.up()
  await key('Enter')
  assert.deepEqual(await budget(), [250, 0, 2])
  assert.equal((await pending())[0], 'fence')
  await p.mouse.click(...(await at(1.5, 5.5)))
  assert.deepEqual(await budget(), [242, 1, 3])
  console.log('Repeat, duplicate rejection, single fence, six-tile corner, batch refund and obstructed drag')

  await reset()
  await key('2')
  await p.keyboard.down('Shift')
  await p.mouse.click(...(await at(5, -2)))
  await p.keyboard.up('Shift')
  await badge('confirm', 'Enter')
  assert.deepEqual(await pending(), ['ballista', true, false])
  await p.mouse.move(...(await at(-4, 0)))
  assert.deepEqual(await budget(), [250, 0, 0])
  await key('Enter')
  assert(await ev(() => game.m.state.jobs[0].x === game.m.crypt.x + 5))
  assert.deepEqual(await budget(), [186, 1, 1])
  await reset()
  if (!apple) {
    await click('card1')
    const stylus = await p.context().newCDPSession(p)
    const [x, y] = await at(5, -2)
    for (const type of ['mousePressed', 'mouseReleased']) {
      await stylus.send('Input.dispatchMouseEvent', {
        type,
        x,
        y,
        pointerType: 'pen',
        button: 'left',
        buttons: type === 'mousePressed' ? 1 : 0,
        clickCount: 1,
      })
    }
    await stylus.detach()
    assert.deepEqual(await budget(), [250, 0, 0])
    assert.deepEqual(await pending(), ['ballista', true, false])
    assert(await btn('confirm').isVisible())
    await key('Escape')
    await btn('card1').tap()
    await p.touchscreen.tap(...(await at(5, -2)))
    assert.deepEqual(await pending(), ['ballista', true, false])
    assert.deepEqual(await budget(), [250, 0, 0])
    assert.equal(await p.locator('#ui .key-hint:visible').count(), 0)
    await btn('confirm').tap()
    assert.deepEqual(await budget(), [186, 1, 1])
    await click('card1')
    await badge('repeat', 'R')
    await p.mouse.click(...(await at(-4, 0)))
    assert.deepEqual(await budget(), [122, 2, 2])
    await reset()
    // Start with a mouse, tap the map and switch back to the mouse without
    // changing cards. A touch keeps its ghost until a confirming action.
    await click('card1')
    await p.touchscreen.tap(...(await at(5, -2)))
    assert.deepEqual(await budget(), [250, 0, 0])
    await p.mouse.click(...(await at(-4, 0)))
    assert.deepEqual(await budget(), [186, 1, 1])
    assert(await ev(() => game.m.state.jobs[0].x === game.m.crypt.x - 4))
    await reset()
    await click('crypt')
    await waitForCamera()
    await badge('upgrade', 'U')
    // Tap the portion that would disappear if the shortcut disappeared
    // immediately on pointerdown. Exactly one upgrade should be purchased.
    const upgrade = await btn('upgrade').boundingBox()
    await p.touchscreen.tap(upgrade.x + 6, upgrade.y + upgrade.height / 2)
    assert.equal(await ev(() => game.m.crypt.level), 2)
    assert.equal(await p.locator('#ui .key-hint:visible').count(), 0)
    await reset()
    console.log('Touch confirmation, live mouse/touch switching and the first tap on an Upgrade button edge')
  }
  await key('5')
  await p.mouse.click(...(await at(5, -2)))
  assert.deepEqual(await budget(), [156, 1, 1])
  await p.waitForFunction(() => game.m.state.units.some((u) => u.kind === 'vault'))
  await p.mouse.click(...(await at(5, -2)))
  assert.equal(await ev(() => game.unit?.kind), 'vault')
  await badge('upgrade', 'U')
  await badge('salvage', 'Delete', 'Del')
  await key('r')
  assert.equal(await ev(() => game.repeat), false)
  // Give the constructed Vault the damage in the reported screenshot.
  // The following quotes, reservations, refunds, upgrade and sale are real.
  await ev(() => {
    game.unit.hp = 372
    game.hud()
  })
  await badge('repair', 'R')
  const stats = await ev(() => {
    const { m, unit } = game
    return { id: unit.id, price: m.price(unit), bone: m.state.bone }
  })
  assert.equal(stats.price.upgrade, 71)
  assert.equal(stats.price.repair, 3)
  const layout = await ev(() =>
    [...document.querySelectorAll('#context .purchases button')].map((button) => {
      const r = button.getBoundingClientRect(),
        cap = button.querySelector('.key-hint').getBoundingClientRect()
      return {
        name: button.dataset.act,
        ok:
          button.scrollWidth <= button.clientWidth + 1 &&
          cap.left > r.left &&
          cap.right < r.right &&
          cap.top > r.top &&
          cap.bottom < r.bottom &&
          r.height >= 44,
      }
    }),
  )
  assert.deepEqual(
    layout.map((b) => b.name),
    ['upgrade', 'repair', 'salvage'],
  )
  assert(
    layout.every((b) => b.ok),
    JSON.stringify(layout),
  )
  if (!apple && !process.argv.includes('--published')) {
    mkdirSync('captures', { recursive: true })
    const { x, y, width, height } = await p.locator('#context .inspector').boundingBox()
    await p.screenshot({
      path: 'captures/desktop-shortcuts.png',
      clip: { x: x - 10, y: y - 10, width: width + 20, height: height + 20 },
    })
  }
  await key('p')
  for (const k of ['r', 'u', 'Delete']) await key(k)
  assert(await ev(() => game.paused && game.inspection === 'stats' && game.unit.level === 1))
  assert.deepEqual(await budget(), [156, 0, 1])
  await key('Escape')
  await key('r')
  assert(await ev((id) => game.m.state.jobs[0]?.repair === id, stats.id))
  assert.equal(await ev(() => game.m.state.bone), stats.bone - stats.price.repair)
  await badge('stopRepair', 'R')
  await key('r')
  assert.deepEqual(await budget(), [156, 0, 1])
  await key('u')
  assert.equal(await ev(() => game.unit.level), 2)
  assert.deepEqual(await budget(), [85, 0, 1])
  await badge('mastery', 'U')
  await key('u')
  assert.equal(await ev(() => game.inspection), 'mastery')
  await key('Delete')
  assert.equal(await ev(() => game.inspection), 'mastery')
  await key('Escape')
  assert.equal(await ev(() => game.inspection), 'stats')
  for (const decline of ['escape', 'focus', 'confirm']) {
    await key('Delete')
    await key('Delete')
    await badge('sell', 'Enter')
    await badge('backInfo', 'Escape', 'Esc')
    assert(await ev(() => game.inspection === 'salvage' && game.unit?.kind === 'vault'))
    if (decline === 'focus') await btn('backInfo').focus()
    await key(decline === 'escape' ? 'Escape' : 'Enter')
    if (decline !== 'confirm')
      assert(await ev(() => game.inspection === 'stats' && game.unit?.kind === 'vault'))
  }
  assert(
    await ev(
      (id) =>
        !game.m.state.units.some((u) => u.id === id && u.hp > 0) &&
        game.m.state.log.filter((c) => c.action === 'salvage').length === 1,
      stats.id,
    ),
  )
  await click('crypt')
  await key('Delete')
  assert(await ev(() => game.unit.kind === 'crypt' && game.inspection === 'stats'))
  console.log(
    'Vault shortcuts and prices, pause, repair refund, upgrade path, safe salvage and protected Heart',
  )
  await reset()
  await ev(() => {
    game.m.state.bone = 1
    game.hud()
  })
  await key('2')
  await p.mouse.click(...(await at(5, -2)))
  assert.deepEqual(await budget(), [1, 0, 0])
  assert.equal((await pending())[0], 'ballista')
  await key('Escape')
  await click('crypt')
  await key('u')
  assert.equal(await ev(() => game.m.crypt.level), 1)
  assert.deepEqual(await budget(), [1, 0, 0])
  console.log('No purchase for an unaffordable tower or upgrade')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server?.close()
}
