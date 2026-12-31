import { chromium, webkit } from 'playwright'
import { readFileSync } from 'node:fs'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
const dev = process.argv.includes('--dev')
const conquest = process.argv.includes('--conquest')
const apple = process.argv.includes('--webkit')
const output = 'reports/' + (conquest ? 'conquest-' : '') + 'layouts' + (apple ? '-webkit' : '') + '.json'
const server = dev
  ? undefined
  : await preview({
      build: { outDir: process.env.PLAY_DIR || 'dist' },
      preview: { port: 4269, host: '127.0.0.1', strictPort: true },
    })
const b = apple
  ? await webkit.launch()
  : await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
const p = await b.newPage()
p.on('pageerror', (e) => console.error(e.message))
const results = []
try {
  await p.goto(dev ? 'http://localhost:4290/?test' : 'http://127.0.0.1:4269/?test')
  await p.waitForFunction(() => window.game)
  await p.evaluate(
    (data) => {
      game.scout(256, 'lily')
      game.start(game.m.constructor.load(data))
      game.a.reduced = true
      game.a.fly(game.m.hero, game.a.combat, true, false)
      game.paused = true
      game.speed = 1
      game.m.state.bone = 10426
      game.m.state.council.ranks = [2, 2, 2]
      // Layout iteration needs each rotating card to be selectable. A
      // training reservation would open its post instead of placement.
      for (const t of game.m.state.units) {
        if (t.drill && game.m.owns(t) && game.m.command('cancelTrain', { id: t.id }))
          throw Error('Training cancellation failed')
      }
    },
    readFileSync(conquest ? 'reports/assault-four.json' : 'reports/showcase.json', 'utf8'),
  )
  for (const [width, height, safe] of [
    [1440, 900],
    [1920, 1080],
    [1366, 768],
    [930, 541],
    [940, 675],
    [1024, 576],
    [740, 600],
    [820, 562],
    [800, 500],
    [1081, 700],
    [1101, 768],
    [1152, 720],
    [1220, 800],
    [1280, 720],
    [844, 390],
    [390, 844],
    [360, 800],
    [568, 320],
    [320, 568],
    [768, 1024],
    [640, 480],
    [1000, 490],
    [532, 775],
    [390, 844, [47, 34, 0, 0]],
    [844, 390, [0, 21, 47, 47]],
    [1024, 768, [24, 20, 0, 0]],
    [393, 852, [59, 34, 0, 0]],
  ]) {
    await p.setViewportSize({ width, height })
    await p.evaluate((safe) => {
      for (const [i, side] of ['top', 'bot', 'left', 'right'].entries())
        document.documentElement.style.setProperty('--' + side, (safe?.[i] || 0) + 'px')
      game.resize()
    }, safe)
    await p.waitForTimeout(130)
    const errors = await p.evaluate((safe) => {
      const g = game,
        s = g.m.state,
        a = g.a
      s.eclipse = true
      const bugs = new Set()
      const check = (k) => {
        const root = document.querySelector('#context')
        for (const e of [root, ...root.querySelectorAll('*'), ...document.querySelectorAll('button')]) {
          if (!e.clientWidth || getComputedStyle(e).visibility === 'hidden') continue
          const r = e.getBoundingClientRect()
          const name = k + ' ' + (e.dataset?.act || e.id || e.className || e.tagName)
          if (!e.classList.contains('round') && e.scrollWidth > e.clientWidth + 1)
            bugs.add(name + ' overflow ' + (e.scrollWidth - e.clientWidth))
          if (e.classList.contains('key-hint')) {
            const parent = e.closest('button').getBoundingClientRect()
            if (
              r.left < parent.left ||
              r.top < parent.top ||
              r.right > parent.right ||
              r.bottom > parent.bottom
            )
              bugs.add(name + ' shortcut outside button')
          }
          if (e.tagName !== 'BUTTON' || e.disabled) continue
          if (
            r.left < (safe?.[2] || 0) - 0.1 ||
            r.right > innerWidth + 0.1 - (safe?.[3] || 0) ||
            r.bottom > innerHeight + 0.1 - (safe?.[1] || 0) ||
            r.top < (safe?.[0] || 0) - 0.1
          )
            bugs.add(name + ' offscreen')
          if (r.height < 43.98 || r.width < 43.98) bugs.add(name + ' small')
          const covered = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
          if (!e.contains(covered))
            bugs.add(
              name +
                ' covered by ' +
                (covered?.closest('button')?.dataset.act || covered?.id || covered?.tagName),
            )
        }
      }
      g.paused = false
      g.a.fly(g.m.hero, g.a.combat, true, false)
      // Exercise the entire queue counter width range while the hand and
      // Conquest controls are on screen. No simulated time elapses here.
      g.select([g.m.hero.id], false)
      const originalJobs = s.jobs
      let button
      for (const left of [24, 10, 9, 1]) {
        s.jobs = Array.from({ length: left }, (_, i) => ({
          id: 100000 + i,
          kind: 'fence',
          x: g.m.crypt.x + 3 + i,
          y: g.m.crypt.y + 3,
          cost: 8,
          progress: 0,
        }))
        g.hud()
        check('queue ' + left)
        const undo = document.querySelector('#jobs [data-act=undo]')
        const panel = document.getElementById('jobs').getBoundingClientRect()
        for (const other of document.querySelectorAll('#ui button')) {
          if (other.closest('#jobs') || getComputedStyle(other).visibility !== 'visible') continue
          const r = other.getBoundingClientRect()
          const x = Math.min(r.right, panel.right) - Math.max(r.left, panel.left)
          const y = Math.min(r.bottom, panel.bottom) - Math.max(r.top, panel.top)
          if (x > 1 && y > 1)
            bugs.add('Orders overlap ' + other.dataset.act + ' by ' + Math.round(x) + ' × ' + Math.round(y))
        }
        const at = undo.getBoundingClientRect()
        if (button && (button.node !== undo || button.x !== at.x || button.y !== at.y))
          bugs.add('Undo moved as the queue counted down')
        button = { node: undo, x: at.x, y: at.y }
      }
      s.jobs = originalJobs
      g.hud()
      g.action('card1')
      g.action('repeat')
      s.jobs = [{ id: 100999, kind: 'ballista', x: g.m.crypt.x + 6, y: g.m.crypt.y, cost: 64, progress: 0 }]
      g.hud()
      check('repeat refunds')
      for (const item of ['queue', 'undo']) {
        const button = document.querySelector('#jobs [data-act=' + item + ']')
        if (!button?.clientWidth || getComputedStyle(button).visibility !== 'visible')
          bugs.add('Repeat hides ' + item)
      }
      s.jobs = originalJobs
      g.action('cancel')
      if (s.war) {
        g.select([g.m.hero.id], false)
        g.hud()
        check('campaign')
        g.a.fly(g.m.hero, g.a.fit, false, false)
        g.hud()
        check('overview')
        g.a.fly(g.m.hero, g.a.combat, true, false)
        g.hud()
        g.action('posts')
        g.action('place-outpost')
        g.hover = undefined
        g.pinned = true
        g.v.preview = {
          x: g.a.x,
          y: g.a.y,
          ok: true,
          scout: true,
          path: [],
          route: [],
          eta: 92,
          bonus: false,
          danger: false,
        }
        g.hud()
        check('scout and build')
        g.action('cancel')
      }
      const seen = new Set()
      for (const u of s.units)
        if (g.m.owns(u) && !seen.has(u.kind)) {
          seen.add(u.kind)
          const old = { ...u }
          for (const [mode, tier] of [
            ['stats', 1],
            ['mastery', 2],
            ['temper', 3],
            ['stats', 4],
            ['bond', 4],
            ['stats', 5],
            ['release', 5],
            ['salvage', 2],
          ]) {
            u.level = tier
            u.path = tier >= 3 ? 0 : undefined
            u.temper = tier >= 4 ? 0 : undefined
            u.bond = tier === 5 ? 0 : undefined
            u.hp = u.maxHp - 101
            g.select([u.id])
            g.inspection = mode
            g.hud()
            check(u.kind + ' ' + mode + ' ' + tier)
            if (mode === 'stats' && tier === 1 && document.querySelector('#context [data-act=repair]')) {
              const jobs = s.jobs
              s.jobs = [{ id: 100001, kind: u.kind, x: u.x, y: u.y, cost: 3, progress: 0, repair: u.id }]
              g.hud()
              check(u.kind + ' pending repair')
              s.jobs = jobs
            }
          }
          u.path = u.temper = u.bond = undefined
          Object.assign(u, old)
        }
      g.action('cancel')
      g.action('card0')
      g.wallFrom = { x: g.m.crypt.x + 4.5, y: g.m.crypt.y + 4.5 }
      g.preview({ x: g.m.crypt.x + 4.5, y: g.m.crypt.y + 9.5 })
      g.hud()
      check('wall')
      g.action('cancel')
      for (const i of [2, 3, 4, 5]) {
        g.action('card' + i)
        g.hud()
        check('offer ' + i)
        g.action('cancel')
      }
      // Hover messages should never push an upgrade or confirmation
      // away from a finger or pointer that's travelling towards it.
      g.action('card2')
      for (const pinned of [false, true]) {
        g.pinned = pinned
        const positions = []
        for (const dx of [0, 10, 15, 22, 30, 41]) {
          g.preview({ x: g.m.crypt.x + dx, y: g.m.crypt.y })
          g.hud()
          const action = pinned ? 'confirm' : 'cancel'
          const box = document.querySelector('#context [data-act=' + action + ']').getBoundingClientRect()
          positions.push([box.x, box.y])
        }
        if (
          positions.some(([x, y]) => Math.abs(x - positions[0][0]) > 1 || Math.abs(y - positions[0][1]) > 1)
        )
          bugs.add('Placement buttons shifted on hover')
      }
      g.action('cancel')
      g.action('bell1')
      g.hud()
      check('bell')
      g.action('cancel')
      g.action('hero')
      g.hud()
      g.paused = true
      return [...bugs]
    }, safe)
    console.log(width, height, safe || '', errors.length, errors.slice(0, 5))
    results.push({ width, height, insets: safe ?? [0, 0, 0, 0], errors })
  }
  writeFileSync(output, JSON.stringify(results, null, 2))
  assert(!results.some((r) => r.errors.length), 'See ' + output)
} finally {
  await b.close()
  await server?.close()
}
