// Screen bounds alone don't prove a map is usable. Check the live HUD
// against the projected rectangle, including camera and touch controls.
import { chromium, webkit } from 'playwright'
import { preview } from 'vite'
import { strict as assert } from 'node:assert'
import { writeFileSync, mkdirSync } from 'node:fs'
const dev = process.argv.includes('--dev'),
  apple = process.argv.includes('--webkit')
const server = dev ? null : await preview({ preview: { host: '127.0.0.1', port: 4354, strictPort: true } })
const browser = apple
  ? await webkit.launch()
  : await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
const report = [],
  errors = []
mkdirSync('reports', { recursive: true })
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(dev ? 'http://localhost:4290/?test' : 'http://127.0.0.1:4354/?test')
  await p.waitForFunction(() => !!window.game)
  for (const n of [192, 256])
    for (const mode of ['scout', 'survival', 'survey', 'team', 'conquest', 'co-op']) {
      await p.evaluate(
        ({ mode, n }) => {
          const g = game
          g.learn = false
          const seats = ['team', 'co-op'].includes(mode) ? 4 : 1
          if (['scout', 'survival'].includes(mode)) {
            g.scout(n, 'lily')
            if (mode === 'survival') g.action('begin')
          } else {
            g.conquer(n, 'ivy', seats)
            if (mode === 'conquest' || mode === 'co-op') {
              for (let i = 0; i < seats; i++) {
                g.m.selectSeat(i + 1)
                if (g.m.command('claim', g.m.world.sites[i])) throw Error('claim failed')
              }
              g.m.selectSeat(1)
              for (let i = 0; i < 1700 && g.m.exploring; i++) g.m.step()
              if (g.m.exploring) throw Error('Survey failed')
            }
          }
          g.hud()
          g.paused = true
          g.a.reduced = true
          g.a.fly(g.m.hero, g.a.fit, false, false)
          g.hud()
        },
        { mode, n },
      )
      const cases = [
        [320, 568],
        [360, 800],
        [390, 844],
        [568, 320],
        [844, 390],
        [1440, 900],
        [768, 1024],
        [390, 844, 47, 34],
        [844, 390, 0, 21, 47, 47],
        [1024, 768, 24, 20],
        [393, 852, 59, 34],
        [640, 480],
        [940, 675],
        [532, 775],
        [1000, 490],
      ]
      for (const [width, height, ...safe] of cases) {
        await p.setViewportSize({ width, height })
        const result = await p.evaluate((insets) => {
          for (const [i, side] of ['top', 'bot', 'left', 'right'].entries())
            document.documentElement.style.setProperty('--' + side, (insets[i] || 0) + 'px')
          const g = game
          g.resize()
          g.a.fly(g.m.hero, g.a.fit, false, false)
          g.hud()
          const { a, m } = g,
            n = a.n
          const tl = a.screen({ x: 0, y: 0 }),
            br = a.screen({ x: n, y: n })
          const failed = []
          if (
            tl.x < (insets[2] || 0) ||
            tl.y < (insets[0] || 0) ||
            br.x > innerWidth - (insets[3] || 0) ||
            br.y > innerHeight - (insets[1] || 0)
          )
            failed.push('outside')
          for (const el of document.querySelectorAll(
            '#ui button,#ui .plate,#intel .strip,#ui .settlement,#ui .scout,#mini',
          )) {
            const r = el.getBoundingClientRect()
            if (
              r.width < 1 ||
              getComputedStyle(el).visibility !== 'visible' ||
              getComputedStyle(el).opacity === '0'
            )
              continue
            const dx = Math.min(r.right, br.x) - Math.max(r.left, tl.x),
              dy = Math.min(r.bottom, br.y) - Math.max(r.top, tl.y)
            if (dx > 1 && dy > 1)
              failed.push([el.dataset.act || el.id || el.className, Math.round(dx), Math.round(dy)].join(' '))
          }
          for (const point of [...m.world.gates, ...m.world.bells, ...m.world.sites]) {
            const q = a.screen(point)
            const hit = document.elementFromPoint(q.x, q.y)
            if (!hit?.closest('#field'))
              failed.push('landmark ' + (hit?.closest('button')?.dataset.act || hit?.id || hit?.tagName))
          }
          return { tl, br, failed }
        }, safe)
        if (result.failed.length)
          console.log(n, mode, width, height, safe.join('.'), result.failed.join(', ').slice(0, 180))
        report.push({ n, mode, width, height, safe, ...result })
      }
    }
  const invalid = report.filter((row) => row.failed.length)
  console.log(report.length, 'overview checks', invalid.length, 'failures', errors)
  writeFileSync('reports/overview' + (apple ? '-webkit' : '') + '.json', JSON.stringify(report, null, 2))
  assert.equal(invalid.length, 0)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server?.close()
}
