import { chromium, webkit } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const dev = process.argv.includes('--dev')
const server = dev ? null : await preview({ preview: { host: '127.0.0.1', port: 4352, strictPort: true } })
const root = dev ? 'http://localhost:4290/?test' : 'http://127.0.0.1:4352/?test'
const report = []
mkdirSync('reports', { recursive: true })
try {
  for (const [engine, width, height] of [
    [chromium, 1440, 900],
    [chromium, 320, 568],
    [webkit, 390, 844],
    [webkit, 568, 320],
  ]) {
    const b =
      engine === webkit
        ? await webkit.launch()
        : await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
    const phone = width < 1000
    const p = await b.newPage({
      viewport: { width, height },
      isMobile: phone,
      hasTouch: phone,
      reducedMotion: 'reduce',
    })
    p.setDefaultTimeout(12000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.stack))
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text())
    })
    let last = 'start'
    const ev = (fn, arg) => p.evaluate(fn, arg)
    const button = async (id, area = '') => {
      last = id
      if (!area)
        area = (await p.locator('#desk[open]').count())
          ? '#desk'
          : (await p.locator('#menu').isVisible())
            ? '#menu'
            : '#ui'
      const target = p.locator(area + ' [data-act="' + id + '"]').first()
      if (phone) await target.tap()
      else await target.click()
    }
    const settle = () => p.waitForFunction(() => !game.a.goal)
    const field = async (q, options = {}) => {
      const { x, y } = await ev((p) => game.a.screen(p), q)
      assert(
        await ev(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('#field'), { x, y }),
        'Obstructed field ' + [x, y],
      )
      if (phone) await p.touchscreen.tap(x, y)
      else await p.mouse.click(x, y, options)
    }
    try {
      await p.goto(root)
      await p.waitForFunction(() => !!window.game)
      await p.fill('#seed', 'GC1-S-ivy')
      await button('conquest')
      await button('venture')
      await button('roam')
      await settle()
      await button('map')
      await settle()
      assert(await ev(() => game.a.overview && !game.v.plant))
      const before = await ev(() => game.m.state.sequence)
      await field({ x: 88.5, y: 96.5 })
      await settle()
      assert(
        await ev((t) => !game.a.overview && game.m.state.sequence === t && !game.m.hero.dest, before),
        'Overview tap moved Knell',
      )
      await button('suggest0')
      await button('claim')
      await p.waitForFunction(() => !game.m.exploring)
      const dest = await ev(() => {
        game.a.fly({ x: 58, y: 124 }, game.a.build, false, false)
        game.hud()
        return game.a.pose()
      })
      await button('map')
      await settle()
      assert(await ev(() => game.a.overview && !!game.a.back))
      await button('pause', '.transport')
      const check = await ev(() => game.m.save())
      await p.reload()
      await p.waitForFunction(() => !!window.game)
      await button('continue')
      assert(await ev((s) => game.paused && game.m.save() === s && game.a.overview && !!game.a.back, check))
      await button('pause', '#menu')
      await button('map')
      await settle()
      const actual = await ev(() => game.a.pose())
      for (const k of ['x', 'y', 'z'])
        assert(Math.abs(actual[k] - dest[k]) < 0.001, 'Reloaded map returned to ' + JSON.stringify(actual))
      assert.equal(actual.follow, dest.follow)
      await button('pause', '.transport')
      await button('exit')
      const protectedSave = await ev(() => localStorage.getItem('gravehold.conquest.1'))
      assert(protectedSave)
      for (const [text, id] of [
        ['GC1-G-any', 'new'],
        ['GH1-S-reed', 'conquest'],
        ['GC1-S-broken%', 'conquest'],
      ]) {
        await p.fill('#seed', text)
        await button(id)
        assert(
          await ev(
            (s) => !game.active && !game.desk.open && localStorage.getItem('gravehold.conquest.1') === s,
            protectedSave,
          ),
        )
        assert(
          await ev(() => {
            const r = document.querySelector('#toast').getBoundingClientRect()
            return (
              r.height > 0 &&
              [...document.querySelectorAll('.choose-game button,.setup [data-act="continue"]')].every(
                (el) => {
                  const t = el.getBoundingClientRect()
                  return t.right < r.left || t.left > r.right || t.top > r.bottom || t.bottom < r.top
                },
              )
            )
          }),
          'Map-code warning covers a control',
        )
      }
      // A shared code can exceed 120 bytes even for a short seed.
      const name = '月夜'.repeat(16)
      const code = 'GH1-G-' + encodeURIComponent(name)
      await p.fill('#seed', code)
      await button('new')
      assert(await ev((c) => game.v.scouting && game.m.world.code === c, code))
      // Emulate a browser that can't write the system clipboard, without
      // changing the user's real clipboard.
      await ev(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined }))
      assert(await ev(() => document.querySelector('.atlas').getBoundingClientRect().height <= 75))
      await button('copy')
      const manual = p.locator('#desk textarea')
      assert.equal(await manual.inputValue(), code)
      assert(await manual.evaluate((el) => el.selectionStart === 0 && el.selectionEnd === el.value.length))
      await button('dismissDesk')
      await button('exit')
      // Revisit a completed Conquest from the Chronicle while another
      // Conquest is in progress. Back must leave the current save intact.
      await ev(
        (raw) => {
          game.chronicle.finish(game.m.constructor.load(raw))
        },
        readFileSync('reports/conquest-demo.json', 'utf8'),
      )
      await button('history')
      await button('revisit-0')
      assert(await ev(() => !game.active && game.desk.open && !!game.desk.querySelector('.replace-note')))
      await button('dismissDesk')
      assert(await ev((s) => localStorage.getItem('gravehold.conquest.1') === s, protectedSave))
      await button('continue')
      await button('pause', '#menu')
      if (!phone) {
        await ev(
          (raw) => {
            const m = game.m.constructor.load(raw)
            game.start(m)
            const target = m.state.units.find((u) => u.assignment?.type === 'boss' && m.visible(u))
            if (!target) throw Error('No visible commander in fixture')
            game.a.fly(target, game.a.combat, false, false)
          },
          readFileSync('reports/assault.json', 'utf8'),
        )
        const enemy = await ev(() => {
          const m = game.m,
            t = m.state.units.find((u) => u.assignment?.type === 'boss' && m.visible(u))
          return { x: t.x, y: t.y - 0.3 }
        })
        await field(enemy, { button: 'right' })
        assert(
          await ev(() => game.m.hero.order === 'attack' && game.m.state.log.at(-1).action === 'attack'),
          'Right click should attack',
        )
        // Inspect the same visible enemy without issuing a new order.
        await p.keyboard.down('Shift')
        await field(
          await ev(() => {
            const t = game.m.unitByID(game.m.hero.focus)
            return { x: t.x, y: t.y - 0.32 }
          }),
        )
        await p.keyboard.up('Shift')
        assert(await ev(() => game.info && game.unit.team === 2))
        await button('map')
        await p.waitForFunction(() => game.a.overview && game.r.groups.size > 0)
        const marker = await ev(() => {
          const g = [...game.r.groups.values()].find(
            (g) =>
              g.marker &&
              document.elementFromPoint(g.marker.x, g.marker.y)?.closest('#field') &&
              !game.v.fortPins?.some(
                (k) => Math.abs(k.x - g.marker.x) < k.width / 2 + 4 && Math.abs(k.y - g.marker.y) < 22,
              ) &&
              game.m.world.frontier.keeps.every((q) => {
                const f = game.a.screen(q)
                return Math.hypot(f.x - g.marker.x, f.y - g.marker.y) > 25
              }),
          )
          return g ? { ...g.marker, ids: g.ids } : null
        })
        assert(marker)
        await p.mouse.click(marker.x, marker.y)
        assert(
          await ev((ids) => game.v.selected.some((id) => ids.includes(id)), marker.ids),
          'Visible marker did not select squad',
        )
      } else if (engine === chromium) {
        await button('pause', '.transport')
        await button('exit')
        await p.fill('#seed', 'GH1-S-ivy')
        await button('new')
        await button('begin')
        await settle()
        const cdp = await p.context().newCDPSession(p)
        const at = async (dx, dy) =>
          ev(([dx, dy]) => game.a.screen({ x: game.m.crypt.x + dx, y: game.m.crypt.y + dy }), [dx, dy])
        const hudPoint = async (id) =>
          p
            .locator('#ui [data-act="' + id + '"]')
            .first()
            .evaluate((el) => {
              const r = el.getBoundingClientRect()
              return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
            })
        const gesture = async (a, b) => {
          const first = { ...a, id: 1 },
            second = { ...b, id: 2 }
          for (const [type, touchPoints] of [
            ['touchStart', [first]],
            ['touchStart', [first, second]],
            ['touchEnd', [first]],
            ['touchEnd', []],
          ]) {
            await cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
          }
          await p.waitForTimeout(180)
        }
        const initial = await ev(() => game.m.state.sequence)
        await gesture(await at(5.5, 4.5), await hudPoint('z+'))
        assert.equal(
          await ev(() => game.m.state.sequence),
          initial,
          'Second touch on a UI control moved the keeper',
        )
        await button('card1')
        const ground = await at(5, -2)
        await p.touchscreen.tap(ground.x, ground.y)
        await p.waitForFunction(() => game.pinned && game.v.preview?.ok)
        const money = await ev(() => game.m.state.bone)
        await gesture(await hudPoint('confirm'), ground)
        assert(
          await ev(
            (original) =>
              game.m.state.bone === original && game.v.building === 'ballista' && !game.m.state.jobs.length,
            money,
          ),
        )
        await button('confirm')
        assert(await ev((original) => game.m.state.bone < original && game.m.state.jobs.length === 1, money))
        await cdp.detach()
      }
      // This page has its own Playwright storage. Damage the actor slots in
      // a copy, and make sure Continue cannot rewrite either saved game.
      const damage = await ev(
        (raw) => {
          game.title()
          const state = JSON.parse(raw)
          state.units = state.units.slice(2)
          const bad = JSON.stringify({
            state: JSON.stringify(state),
            wave: state.wave,
            savedAt: Date.now() + 1000,
          })
          localStorage.setItem('gravehold.solo.1', bad)
          game.title()
          return [bad, localStorage.getItem('gravehold.conquest.1')]
        },
        readFileSync('reports/showcase.json', 'utf8'),
      )
      await button('continue')
      assert(
        await ev(
          ([a, b]) =>
            !game.active &&
            localStorage.getItem('gravehold.solo.1') === a &&
            localStorage.getItem('gravehold.conquest.1') === b &&
            document.getElementById('toast').textContent.includes('unchanged'),
          damage,
        ),
      )
      await button('resumeOther')
      assert(await ev(() => game.paused && game.m.state.war))
      assert.deepEqual(errors, [])
      report.push({ engine: engine.name(), width, height, passed: true })
      console.log(
        engine.name(),
        width,
        height,
        'map taps, camera return, mode protection, code, Chronicle and commands passed',
      )
    } catch (e) {
      console.error(engine.name(), width, 'at', last, errors)
      await p.screenshot({ path: 'reports/navigation-failure-' + width + '.png' })
      throw e
    } finally {
      await b.close()
    }
  }
  writeFileSync('reports/navigation.json', JSON.stringify(report, null, 2))
} finally {
  await server?.close()
}
