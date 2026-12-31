import { chromium, webkit } from 'playwright'
import { preview } from 'vite'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'

const apple = process.argv.includes('--webkit')
const dev = process.argv.includes('--dev')
const port = Number(process.env.PLAY_PORT) || (apple ? 4329 : 4328)
const server = dev
  ? null
  : await preview({
      build: { outDir: process.env.PLAY_DIR || 'dist' },
      preview: { host: '127.0.0.1', port, strictPort: true },
    })
const b = apple
  ? await webkit.launch()
  : await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
const url = dev ? 'http://localhost:4290/?test' : 'http://127.0.0.1:' + port + '/?test'
const read = (k) => readFileSync('reports/' + k + '.json', 'utf8')
const sizes = apple
  ? [
      [390, 844],
      [844, 390],
    ]
  : [
      [1440, 900],
      [390, 844],
      [320, 568],
      [568, 320],
      [844, 390],
    ]
const issues = [],
  report = []
mkdirSync('reports', { recursive: true })
mkdirSync('captures', { recursive: true })
try {
  for (const [width, height] of sizes) {
    if (process.env.WIDTH && width !== Number(process.env.WIDTH)) continue
    const mobile = width < 1000
    const p = await b.newPage({ viewport: { width, height }, hasTouch: mobile, isMobile: mobile })
    p.setDefaultTimeout(9500)
    const tag = (apple ? 'ios-' : '') + width
    const ev = (f, x) => p.evaluate(f, x)
    const until = (f, args, timeout = 9000) => p.waitForFunction(f, args, { timeout })
    const navigate = () => until(() => !game.a.goal)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.stack))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 300))
    })
    let stage = '',
      count = 0
    const snap = async (name, force = false) => {
      stage = name
      await p.waitForTimeout(100)
      if (force || !apple || process.env.WIDTH)
        await p.screenshot({ path: 'reports/qa-' + tag + '-' + name + '.png' })
    }
    const control = async (name, scope = '') => {
      stage = name
      if (!scope)
        scope = (await p.locator('#desk[open]').count())
          ? '#desk'
          : (await p.locator('#menu').isVisible())
            ? '#menu'
            : '#ui'
      const btn = p.locator(scope + ' [data-act="' + name + '"]').first()
      await btn.scrollIntoViewIfNeeded()
      const box = await btn.boundingBox()
      assert(
        box && box.width >= 43.9 && box.height >= 43.9,
        'Target too small ' + name + ' ' + JSON.stringify(box),
      )
      if (mobile) await btn.tap()
      else await btn.click()
      count++
    }
    const ground = async (point, hover = false) => {
      const result = await ev(({ x, y }) => {
        const a = game.a.screen({ x, y })
        a.x = Math.round(a.x)
        a.y = Math.round(a.y)
        return {
          ...a,
          hit: document.elementFromPoint(a.x, a.y)?.closest('#field')
            ? ''
            : document.elementFromPoint(a.x, a.y)?.outerHTML.slice(0, 100) || 'outside',
        }
      }, point)
      assert(!result.hit, 'Field obstructed ' + JSON.stringify(result))
      if (mobile) await p.touchscreen.tap(result.x, result.y)
      else if (hover) await p.mouse.move(result.x, result.y)
      else await p.mouse.click(result.x, result.y)
    }
    const place = async (point, name, scout = false) => {
      await ground(point, true)
      await until(({ x, y }) => game.v.preview?.ok && game.v.preview.x === x && game.v.preview.y === y, point)
      if (scout) assert(await ev(() => game.v.preview.scout))
      assert(await ev(() => !game.m.state.jobs.length))
      await check(name)
      if (mobile) await control('confirm')
      else await ground(point)
      assert(await ev(() => !game.v.building && game.m.state.jobs.length === 1))
    }
    const site = async (kind, min = 3, max = 9) => {
      await navigate()
      const q = await ev(
        ({ kind, min, max }) => {
          const { m, a } = game
          const center = m.exploring ? m.hero : m.crypt
          for (let r = min; r <= max; r++)
            for (let i = 0; i < 30; i++) {
              const angle = (i * Math.PI) / 15
              const x = center.x + Math.cos(angle) * r,
                y = center.y + Math.sin(angle) * r
              const where =
                kind === 'open' || kind === 'heart'
                  ? { x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5 }
                  : m.preview(kind, x, y)
              const { x: px, y: py } = a.screen(where)
              if (
                px < 24 ||
                px > innerWidth - 24 ||
                py < 50 ||
                py > innerHeight - 40 ||
                !document.elementFromPoint(Math.round(px), Math.round(py))?.closest('#field')
              )
                continue
              if (kind === 'heart') {
                const dest = m.survey({ x: Math.round(x), y: Math.round(y) })
                if (dest.ok && m.world.sites.every((p) => Math.hypot(dest.x - p.x, dest.y - p.y) > 5))
                  return { x: dest.x, y: dest.y }
              } else if (kind === 'open') {
                if (m.nav.dist(where, m.nav.fields[0]) >= 0) return where
              } else if (where.ok) return { x: where.x, y: where.y }
            }
        },
        { kind, min, max },
      )
      assert(q, 'No accessible place for ' + kind)
      return q
    }
    const checkpoint = async (name) => {
      await ev((raw) => {
        const m = game.m.constructor.load(raw)
        game.start(m)
        game.a.fly(m.hero, game.a.combat, true, false)
        game.hud()
      }, read(name))
    }
    const check = async (name) => {
      await p.waitForTimeout(80)
      const out = await ev(() => {
        const bad = []
        const areas = document.querySelectorAll(
          '#survey,.settlement,.war-room,.war-room .book-content,.war-room .tabs,.war-room .works,.war-room .row,.war-room .saved-squads,#context .panel,.choose-game,.resume-games',
        )
        for (const el of areas) {
          if (!el.clientWidth || getComputedStyle(el).visibility === 'hidden') continue
          if (el.scrollWidth > el.clientWidth + 2)
            bad.push([el.id || el.className, Math.round(el.scrollWidth - el.clientWidth)])
        }
        const buttons = document.querySelectorAll('button')
        for (const el of buttons) {
          if (
            !el.clientHeight ||
            el.closest('[inert]') ||
            getComputedStyle(el).visibility === 'hidden' ||
            el.closest('#desk:not([open])')
          )
            continue
          if (document.querySelector('#desk[open]') && !el.closest('#desk')) continue
          if (
            !el.closest(
              '#survey,#front-rail,.war-room,#seat-switch,.choose-game,.resume-games,#context,[data-act="conquest"]',
            )
          )
            continue
          if (el.clientWidth + 2 < el.scrollWidth || el.clientHeight + 3 < el.scrollHeight)
            bad.push([
              'text',
              el.dataset.act,
              el.clientWidth,
              el.scrollWidth,
              el.clientHeight,
              el.scrollHeight,
            ])
          if (el.closest('.book-content')) continue
          const r = el.getBoundingClientRect()
          if (r.top < -0.1 || r.left < -0.1 || r.bottom > innerHeight + 0.1 || r.right > innerWidth + 0.1)
            bad.push(['outside', el.dataset.act])
          const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
          if (hit?.closest('button') !== el)
            bad.push(['covered', el.dataset.act, hit?.closest('button')?.dataset.act || hit?.className])
        }
        return bad
      })
      if (out.length) {
        issues.push([tag, name, out])
        console.log('Layout', tag, name, JSON.stringify(out).slice(0, 550))
      }
      await snap(name)
    }
    try {
      console.log('Opening', tag)
      await p.goto(url)
      await until(() => !!window.game)
      await p.fill('#seed', 'ivy')
      await check('title')
      await control('conquest')
      await check('lobby')
      await control('venture')
      await navigate()
      await check('survey')
      assert(await ev(() => game.m.exploring && game.m.seats === 1 && !game.m.state.wave))
      const pin = await ev(() => game.v.fortPins?.find((k) => k.fort === 0))
      assert(pin && pin.x >= pin.width / 2 && pin.x + pin.width / 2 <= width)
      if (mobile) await p.touchscreen.tap(pin.x, pin.y)
      else await p.mouse.click(pin.x, pin.y)
      await until(() => !game.a.overview && !game.a.goal)
      assert(await ev(() => !game.v.claim && game.m.exploring))
      await check('fort-view')
      await control('map')
      await navigate()
      await control('roam')
      const walk = await site('open', 3, 6)
      await ground(walk)
      await until(() => !game.m.hero.dest)
      assert(await ev((t) => Math.hypot(game.m.hero.x - t.x, game.m.hero.y - t.y) < 1.2, walk))
      await control('roam')
      const free = await site('heart', 3, 6)
      await ground(free)
      await check('settle')
      assert(await ev(() => game.v.claim?.ok && game.v.site === -1))
      await control('claim')
      await until(() => !game.m.exploring)
      await navigate()
      assert(await ev((p) => game.m.crypt.x === p.x && game.m.crypt.y === p.y, free))
      await check('home')
      await control('hideTip')
      await control('card1')
      const defense = await site('ballista', 4)
      await place(defense, 'tower')
      await until(() => game.m.state.units.some((t) => t.kind === 'ballista'))
      await control('posts')
      await check('bases')
      assert.deepEqual(await p.locator('.works').evaluateAll((list) => list.map((el) => el.dataset.act)), [
        'place-outpost',
      ])
      assert(!/Barracks/.test(await p.locator('#menu').innerText()))
      await control('place-outpost')
      const outpost = await site('outpost', 5, 11)
      await place(outpost, 'beacon')
      await until(() => game.m.state.units.some((t) => t.kind === 'outpost' && t.linked))
      const id = await ev(() => game.m.state.units.find((t) => t.kind === 'outpost').id)
      await navigate()
      await ground({ x: outpost.x, y: outpost.y - 0.65 })
      await check('inspector')
      assert(await ev((id) => game.v.selected[0] === id, id))
      await control('recruit' + id)
      await check('train')
      await control('setFlag' + id)
      await navigate()
      const flag = await site('open', 3, 8)
      await ground(flag)
      assert(await ev((id) => !!game.m.unitByID(id).rallyPoint, id))
      await control('recruit' + id)
      await check('flag')
      const options = await p
        .locator('#menu .choice-recruit')
        .evaluateAll((buttons) => buttons.map((b) => b.dataset.act))
      const offer = await ev(() => game.m.state.choices[1])
      assert.deepEqual(options, ['raise-' + id + '-' + offer])
      await control('postPin1')
      await control('refresh', '#menu')
      assert(await ev((k) => game.m.state.choices[1] === k && game.m.state.council.pinned.includes(k), offer))
      const trained = await ev(() => game.m.state.nextId)
      await control('raise-' + id + '-' + offer)
      assert(
        await ev(
          (k) =>
            game.m.state.choices.includes(k) &&
            !!document.querySelector('#kit .card.reserved')?.getClientRects().length,
          offer,
        ),
      )
      await until(({ k, n }) => game.m.state.units.some((u) => u.kind === k && u.id >= n), {
        k: offer,
        n: trained,
      })
      assert(
        await ev((k) => !game.m.state.choices.includes(k) && !game.m.state.council.pinned.includes(k), offer),
      )
      assert(await ev(() => !game.info))
      await control('posts')
      await control('travel' + id)
      assert(
        await ev(
          (id) =>
            game.m.state.council.warp > 0 &&
            Math.hypot(game.m.hero.x - game.m.unitByID(id).x, game.m.hero.y - game.m.unitByID(id).y) < 7,
          id,
        ),
      )
      await control('campaign')
      await check('forts')
      await control('tactics')
      await control('selAll')
      await control('form-line')
      await control('remember0')
      await check('squads')
      await control('issue-patrol')
      await navigate()
      await ground(await site('open', 4, 9))
      await check('patrol')
      assert(
        await ev(
          (k) =>
            game.m.state.units.some((u) => u.kind === k && u.patrol) &&
            game.m.company.groups[0].length === 1 &&
            game.m.company.formation === 'line',
          offer,
        ),
      )
      await control('tactics')
      await control('recall0')
      await control('tactics')
      await control('issue-hold')
      assert(await ev(() => game.m.unitByID(game.v.selected[0]).order === 'hold'))
      await control('cancel')
      await control('campaign')
      await control('stage0')
      const spend = await ev(() => game.m.state.stats.spent)
      await control('extend0')
      await navigate()
      await check('planned-post')
      assert(
        await ev(
          (x) =>
            game.v.building === 'outpost' &&
            game.v.preview.ok &&
            game.pinned &&
            game.m.state.stats.spent === x &&
            !game.m.state.jobs.length,
          spend,
        ),
      )
      await control('cancel')
      await control('campaign')
      await control('stage0')
      await control('raid-0')
      await p.locator('#lead-with-knell').check()
      await check('raid')
      await control('dispatch0all')
      assert(
        await ev(
          () =>
            game.m.hero.dest?.x === game.m.world.frontier.camps[0].x &&
            game.m.hero.order === 'march' &&
            game.v.selected.includes(game.m.hero.id),
        ),
      )
      await until(() => !game.a.goal)
      await control('posts')
      await control('place-outpost')
      await control('map')
      await navigate()
      const relay = await ev(() => {
        const m = game.m
        for (let j = 0; j < 100; j++) {
          const x = m.crypt.x + 29 * Math.cos(j / 16),
            y = m.crypt.y + 29 * Math.sin(j / 16)
          const t = m.preview('outpost', x, y)
          const pt = game.a.screen(t)
          if (
            t.ok &&
            t.scout &&
            document.elementFromPoint(Math.round(pt.x), Math.round(pt.y))?.closest('#field')
          )
            return { x: t.x, y: t.y }
        }
      })
      assert(relay)
      await ground(relay)
      await navigate()
      assert(await ev(() => !game.a.overview && !game.m.state.jobs.length))
      await place(relay, 'relay', true)
      assert(await ev(() => game.m.state.jobs[0]?.kind === 'outpost'))
      await control('undo')
      assert(await ev(() => game.m.state.jobs.length === 0))
      await control('campaign')
      await control('charted')
      await check('scout')
      const mark = await p.locator('.discovery [data-act^=walkLand]').first().getAttribute('data-act')
      await control(mark)
      await until(() => !!game.m.hero.dest)
      await control('pause')
      const saved = await ev(() => game.m.save())
      await control('exit')
      await control('new')
      await control('begin')
      await control('pause')
      await control('exit')
      await check('two-slots')
      await control('resumeOther')
      assert(
        await ev((x) => game.paused && game.m.save() === x, saved),
        'Saved Conquest changed through Survival',
      )
      await control('exit')
      await p.fill('#seed', 'ivy')
      await control('conquest')
      await control('seats4')
      await control('venture')
      await navigate()
      await check('four')
      await control('suggest0')
      await control('claim')
      await control('switch2')
      await control('suggest0')
      assert(await ev(() => !game.v.claim.ok))
      for (let i = 1; i < 4; i++) {
        if (i > 1) await control('switch' + (i + 1))
        await control('suggest' + i)
        await control('claim')
      }
      await until(() => !game.m.exploring)
      await navigate()
      await check('four-home')
      await control('team')
      await check('team')
      await control('switch2')
      assert(await ev(() => game.m.owner === 2 && game.m.crypt.id === 4 && game.v.selected[0] === 3))
      await control('pause')
      const fromTeam = await ev(() => game.m.save())
      await control('exit')
      await control('continue')
      assert(await ev((x) => game.m.owner === 2 && game.m.save() === x, fromTeam), 'Team save failed')
      await control('pause')
      await checkpoint('forward')
      await control('posts')
      const post = await ev(() => game.m.state.units.find((t) => t.kind === 'outpost' && t.linked).id)
      await control('recruit' + post)
      assert.equal(await p.locator('.hand-pins button').count(), 4)
      assert.equal(await p.locator('[data-act^=automatic]').count(), 0)
      await check('forward-hand')
      await control('campaign')
      await control('stage0')
      await check('dispatch')
      await control('dispatch0hero')
      assert(await ev(() => game.m.hero.order === 'march'))
      await checkpoint('assault')
      await check('siege')
      await control('map')
      await navigate()
      await check('empire')
      await checkpoint('conquest-last')
      await until(() => game.over)
      assert(await ev(() => game.m.state.status === 'won' && game.m.state.war.captured.every(Boolean)))
      assert(
        await ev(
          () => !!localStorage.getItem('gravehold.solo.1') && !localStorage.getItem('gravehold.conquest.1'),
        ),
      )
      await check('victory')
      const last = await ev(() => game.m.save())
      await control('report')
      assert.equal(await p.locator('.march-log img').count(), 4)
      await check('after-action')
      await control('dismissDesk')
      await control('watch')
      await until(() => game.review?.done)
      assert(await ev((x) => game.m.save() === x, last), 'Replay must reproduce the final capture exactly')
      await control('finishReview')
      await control('revisit-0')
      assert(await ev(() => game.m.exploring && game.m.world.code === 'GC1-S-ivy'))
      await checkpoint('conquest-loss')
      await until(() => game.over)
      assert(await ev(() => game.m.state.status === 'lost' && !game.m.hearts().length))
      await check('defeat')
      await control('retry')
      assert(
        await ev(
          () =>
            game.m.exploring && game.m.world.code === 'GC1-S-ivy' && !game.m.state.war.captured.some(Boolean),
        ),
      )
      await checkpoint('conquest-loss')
      await until(() => game.over)
      await control('newmap')
      assert(await ev(() => game.m.exploring && game.m.world.code !== 'GC1-S-ivy' && game.m.world.n === 192))
      assert.equal(errors.length, 0, errors.slice(0, 3).join(' '))
      report.push({ tag, count })
      console.log(tag, count, 'interactions passed')
    } catch (e) {
      console.error(
        'Failed',
        tag,
        stage,
        await ev(() => [
          game?.m?.state.tick,
          game?.m?.owner,
          game?.v?.selected,
          game?.paused,
          document.getElementById('toast')?.textContent,
        ]),
        errors.slice(0, 3),
      )
      await snap('failure', true)
      throw e
    } finally {
      await p.close()
    }
  }
  assert.deepEqual(issues, [])
} finally {
  writeFileSync(
    'reports/' + (apple ? 'conquest-webkit' : 'conquest-browser') + '.json',
    JSON.stringify({ report, issues }, null, 2),
  )
  await b.close()
  await server?.close()
}
