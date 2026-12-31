import { strict as assert } from 'node:assert'
import { chromium, webkit } from 'playwright'
import { preview } from 'vite'
import { mkdirSync, readFileSync } from 'node:fs'
const dev = process.argv.includes('--dev')
const published = process.argv.includes('--published')
const server =
  dev || published
    ? undefined
    : await preview({ preview: { port: 4362, strictPort: true, host: '127.0.0.1' } })
const url = published
  ? 'https://0o120.github.io/gravehold/'
  : dev
    ? 'http://localhost:4290/'
    : 'http://127.0.0.1:4362/'
mkdirSync('captures', { recursive: true })
try {
  for (const [width, height, apple] of [
    [1440, 900, false],
    [390, 844, true],
    [320, 568, false],
    [844, 390, true],
  ]) {
    if (process.env.WIDTH && Number(process.env.WIDTH) !== width) continue
    const touch = width < 1000,
      tag = apple ? 'wk' + width : 'cr' + width
    const b = apple
      ? await webkit.launch()
      : await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
    const p = await b.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text().slice(0, 150))
    })
    p.setDefaultTimeout(13000)
    const read = (fn, x) => p.evaluate(fn, x)
    const act = async (id, root = '') => {
      if (!root)
        root = (await p.locator('#desk[open]').count())
          ? '#desk'
          : (await p.locator('#menu').isVisible())
            ? '#menu'
            : '#ui'
      const btn = p.locator(root + ' [data-act="' + id + '"]:visible').first()
      if (touch) await btn.tap()
      else await btn.click()
    }
    const snap = async (name) => {
      await p.waitForTimeout(100)
      await p.screenshot({ path: 'captures/economy-' + tag + '-' + name + '.png' })
      const bad = await read(() => {
        const list = []
        for (const target of document.querySelectorAll(
          '.war-room button,.post-hand,.war-table .tithe,.war-table .book-content,#context .panel,#kit .card,.war-room .book-content,.tithe>summary,.tithe .income-sources',
        )) {
          if (!target.clientWidth || getComputedStyle(target).visibility === 'hidden') continue
          if (target.scrollWidth > target.clientWidth + 1)
            list.push([
              target.dataset.act || target.className,
              'text overflow',
              target.scrollWidth - target.clientWidth,
            ])
          if (target.matches('button,summary')) {
            const r = target.getBoundingClientRect()
            if (r.height < 43.9 || r.width < 43.9)
              list.push([target.dataset.act || target.className, 'small', r.width, r.height])
          }
        }
        return list
      })
      assert.deepEqual(bad, [], tag + ' ' + name + ' ' + JSON.stringify(bad))
    }
    const idle = () => p.waitForFunction(() => !game.a.goal)
    try {
      await p.goto(url + '?test', { timeout: 50000 })
      await p.waitForSelector('#seed')
      await act('guide0')
      assert.doesNotMatch(await p.locator('#desk').innerText(), /barracks/i)
      await act('guide1')
      assert.doesNotMatch(await p.locator('#desk').innerText(), /barracks/i)
      await act('dismissDesk')
      await p.fill('#seed', 'GC1-S-ivy')
      await act('conquest')
      await act('venture')
      await act('suggest0')
      await act('claim')
      await p.waitForFunction(() => game.m && !game.m.exploring && !game.a.goal)
      assert.equal(await read(() => game.m.state.version), 6)
      await act('posts')
      assert.equal(await p.locator('.works').count(), 1)
      assert.doesNotMatch(await p.locator('#menu').innerText(), /barracks/i)
      await act('place-outpost')
      await idle()
      const pt = await read(() => {
        const { a, m } = game
        for (let i = 5; i <= 12; i++)
          for (let j = 0; j < 48; j++) {
            const q = m.preview('outpost', m.crypt.x + i * Math.cos(j / 7), m.crypt.y + i * Math.sin(j / 7))
            const pt = a.screen(q)
            if (q.ok && document.elementFromPoint(pt.x, pt.y)?.closest('#field')) return pt
          }
      })
      assert(pt)
      if (touch) {
        await p.touchscreen.tap(pt.x, pt.y)
        await act('confirm')
      } else await p.mouse.click(pt.x, pt.y)
      await p.waitForFunction(() => game.m.state.units.some((u) => u.kind === 'outpost' && u.linked))
      const id = await read(() => game.m.state.units.find((u) => u.kind === 'outpost').id)
      await act('posts')
      await snap('bases')
      await act('recruit' + id)
      const start = await read(() => [game.m.state.bone, game.m.state.choices])
      assert.deepEqual(start[1], ['organ', 'reaper', 'vault', 'gatehouse'])
      const recruit = (k) => 'raise-' + id + '-' + k
      assert.equal(await p.locator('.post-offers button').count(), 1)
      await snap('post')
      await act(recruit('reaper'))
      await act('card3')
      const reserved = await read(() => game.m.economy().escrow)
      assert.equal(reserved, 65)
      assert(await p.locator('.reserve-line').isVisible())
      await snap('reserved')
      await act('stopDrill' + id)
      assert.deepEqual(await read(() => game.m.state.choices), start[1])
      assert(await read((n) => game.m.state.bone >= n, start[0]))
      assert.equal(await read(() => game.m.economy().escrow), 0)
      // Seeded slots become Reaper → Cantor → Beacon, leaving a building hand.
      for (const kind of ['reaper', 'cantor']) {
        await act(recruit(kind))
        await p.waitForFunction((id) => !game.m.unitByID(id).drill, id)
        await act('posts')
        await act('recruit' + id)
      }
      assert.equal(await p.locator('.post-offers button').count(), 0)
      assert(await p.locator('.empty-recruits').isVisible())
      await snap('no-troops')
      await act('postPin2')
      const bank = await read(() => game.m.state.bone)
      if (touch) await act('refresh', '#menu')
      else await p.keyboard.press('f')
      assert.equal(await read(() => game.m.state.bone), bank)
      assert.equal(await read(() => game.m.state.choices[2]), 'vault')
      assert((await p.locator('.choice-recruit').count()) > 0)
      await snap('rolled')
      await act('pause')
      await act('plan', '.purse')
      const summary = p.locator('details.tithe summary')
      if (touch) await summary.tap()
      else await summary.click()
      assert.match(await p.locator('.tithe').innerText(), /500 Bone/)
      await snap('ledger')
      // The field runs between closing the post and opening the War Table.
      const beforeRoll = await read(() => game.m.state.bone)
      await act('planRoll')
      assert.equal(await read(() => game.m.state.bone), beforeRoll - 12)
      assert(await p.locator('.tithe[open]').count())
      await act('pause')
      await act('pause', '.transport')
      const raw = await read(() => game.m.save())
      assert(await read(() => game.m.constructor.replay(game.m.history()).save() === game.m.save()))
      await p.reload({ timeout: 45000 })
      await act('continue')
      assert(await read((raw) => game.paused && game.m.save() === raw, raw))
      await act('pause')
      // The previous release remains playable, including its existing Barracks.
      await read(
        (raw) => {
          game.start(game.m.constructor.load(raw))
          game.action('posts')
        },
        readFileSync('tests/legacy-v5.json', 'utf8'),
      )
      assert.equal(await p.locator('.works').count(), 4)
      assert.match(await p.locator('#menu').innerText(), /Barracks/)
      await act('pause')
      await act('pause', '.transport')
      assert.match(await p.locator('#menu').innerText(), /Legacy rules/)
      await act('retry')
      assert(await read(() => game.m.state.version === 6 && game.m.exploring))
      assert.deepEqual(errors, [])
      console.log(
        tag,
        'one post, hand reservation and refund, wild refill, empty troop hand, pin and redraw, income, save, replay and version 5 passed',
      )
    } catch (e) {
      console.log(
        tag,
        await p
          .locator('#menu:visible,#context:visible')
          .allInnerTexts()
          .catch(() => []),
      )
      await p.screenshot({ path: 'reports/market-failed-' + tag + '.png' }).catch(() => {})
      throw e
    } finally {
      await b.close()
    }
  }
} finally {
  await server?.close()
}
