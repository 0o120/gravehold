import { chromium, webkit } from 'playwright'
import { preview } from 'vite'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const web = process.argv.includes('--webkit')
const dev = process.argv.includes('--dev')
const port = web ? 4397 : 4396
const server = dev ? null : await preview({ preview: { host: '127.0.0.1', port, strictPort: true } })
const b = await (web
  ? webkit.launch()
  : chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch()))
const errors = [],
  checks = []
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, hasTouch: web, isMobile: web })
  p.setDefaultTimeout(11000)
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(dev ? 'http://localhost:4290/?test' : 'http://127.0.0.1:' + port + '/?test')
  await p.waitForFunction(() => !!window.game)
  await p.fill('#seed', 'GH1-S-ivy')
  const btn = (id) => p.locator('[data-act="' + id + '"]').first()
  const tap = async (id) => (web ? btn(id).tap() : btn(id).click())
  await tap('new')
  await tap('begin')
  await tap('crypt')
  await p.waitForFunction(() => !game.a.goal)
  await tap('upgrade')
  await p.waitForSelector('[data-act=mastery]')
  await p.waitForTimeout(340)
  assert.equal(await p.locator('#context .shortfall').innerText(), 'Need 70 more Bone.')
  if (!web) {
    await p.locator('#context').screenshot({ path: 'captures/upgrade-unavailable.png' })
    await p.screenshot({ path: 'captures/desktop-unavailable.png' })
  }
  await tap('mastery')
  await tap('special0')
  assert.equal(await p.evaluate(() => game.m.crypt.level), 2)
  await tap('backInfo')
  await p.evaluate(() => {
    game.paused = true
    document.getElementById('toast').textContent = ''
  })
  for (const [width, height] of [
    [1440, 900],
    [940, 680],
    [390, 844],
    [360, 800],
    [320, 568],
    [844, 390],
    [568, 320],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(110)
    await p.evaluate(() => {
      game.a.fly(game.m.crypt, game.a.build, false, false)
      for (let i = 0; i < 10; i++) game.r.draw(game.m, game.v, 0.7)
      game.hud()
    })
    const data = await p.evaluate(() => {
      const g = game,
        m = g.m,
        u = m.crypt
      const rgb = (str) =>
        [...str.matchAll(/rgba?\((\d+),\s*(\d+),\s*(\d+)/g)].map((t) => t.slice(1, 4).map(Number))
      const lum = (arr) =>
        arr.reduce((a, x, i) => {
          const s = x / 255
          return a + [0.2126, 0.7152, 0.0722][i] * (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4)
        }, 0)
      const contrast = (x, y) => (Math.max(lum(x), lum(y)) + 0.05) / (Math.min(lum(x), lum(y)) + 0.05)
      const checkButton = (id) => {
        const button = document.querySelector('#context [data-act="' + id + '"]'),
          style = getComputedStyle(button)
        const colors = rgb(style.backgroundImage)
        if (!colors.length) colors.push(...rgb(style.backgroundColor))
        const label = rgb(style.color)[0],
          price = rgb(getComputedStyle(button.querySelector('.cost')).color)[0]
        const cap = button.querySelector('.key-hint')
        const capStyle = getComputedStyle(cap)
        const shortcut = cap.clientWidth
          ? Math.min(...rgb(capStyle.backgroundImage).map((bg) => contrast(rgb(capStyle.color)[0], bg)))
          : null
        const minimum = (fg) => Math.min(...colors.map((bg) => contrast(fg, bg)))
        return {
          id,
          label: minimum(label),
          price: minimum(price),
          shortcut,
          opacity: style.opacity,
          missing: button.classList.contains('insufficient'),
          primary: button.classList.contains('primary'),
        }
      }
      const checkFit = () => {
        const errors = []
        for (const e of document.querySelectorAll('#context,#context *')) {
          if (!e.clientWidth) continue
          if (e.scrollWidth > e.clientWidth + 1)
            errors.push((e.id || e.className || e.nodeName) + ' text overflow')
          if (e.tagName === 'BUTTON') {
            const r = e.getBoundingClientRect()
            if (r.width < 43.9 || r.height < 43.9) errors.push(e.dataset.act + ' small')
            if (!e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)))
              errors.push(e.dataset.act + ' obscured')
          }
        }
        return errors
      }
      const checks = [],
        bugs = [],
        branchText = []
      const checkChoices = () => {
        for (const b of document.querySelectorAll('#context .choices button.unavailable')) {
          if (getComputedStyle(b).opacity !== '1') bugs.push(b.dataset.act + ' faded')
          const bg = rgb(getComputedStyle(b).backgroundColor)[0]
          for (const span of b.querySelectorAll('span')) {
            const fg = rgb(getComputedStyle(span).color)[0]
            branchText.push(contrast(fg, bg))
          }
        }
      }
      for (const tier of [1, 2, 3, 4]) {
        u.level = tier
        u.maxHp = tier === 1 ? 1800 : 2790
        u.hp = u.maxHp - 300
        u.path = tier >= 3 ? 0 : undefined
        u.temper = tier >= 4 ? 0 : undefined
        m.state.council.ranks = [2, 0, 0]
        m.state.stats.cleared = 4
        for (const bone of [0, 800]) {
          m.state.bone = bone
          g.inspection = 'stats'
          g.hud()
          const test = checkButton(['', 'upgrade', 'mastery', 'temper', 'bond'][tier])
          checks.push({ ...test, expectBlocked: bone === 0 })
          checks.push({ ...checkButton('repair'), expectBlocked: bone === 0 })
          bugs.push(...checkFit())
          if (tier >= 2) {
            g.inspection = ['', '', 'mastery', 'temper', 'bond'][tier]
            g.hud()
            bugs.push(...checkFit())
            checkChoices()
          }
        }
      }
      m.state.bone = 130
      u.level = 2
      u.path = u.temper = undefined
      m.state.stats.cleared = 0
      m.state.council.ranks = [0, 0, 0]
      u.hp = u.maxHp
      g.inspection = 'stats'
      g.hud()
      return { checks, bugs, branchText }
    })
    const unavailable = data.checks.filter((q) => q.expectBlocked)
    const ratio = Math.min(...unavailable.flatMap((q) => [q.label, q.price]))
    const visibleKeys = data.checks.map((q) => q.shortcut).filter((value) => value !== null)
    if (!web && width >= 930 && height >= 541) assert.equal(visibleKeys.length, data.checks.length)
    if (web) assert.equal(visibleKeys.length, 0)
    const shortcutRatio = visibleKeys.length ? Math.min(...visibleKeys) : null
    if (shortcutRatio !== null) assert(Number.isFinite(shortcutRatio) && shortcutRatio >= 7)
    const branchRatio = Math.min(...data.branchText)
    assert(data.branchText.length >= 21)
    assert(branchRatio >= 7)
    checks.push({
      width,
      height,
      ratio,
      shortcutRatio,
      branchRatio,
      branchText: data.branchText.length,
      bugs: data.bugs,
      count: data.checks.length,
    })
    console.log(width, ratio.toFixed(2), data.bugs)
    assert(
      data.checks.every(
        (q) => q.expectBlocked === q.missing && (!q.missing || !q.primary) && q.opacity === '1',
      ),
    )
    assert(ratio >= 7)
    assert.deepEqual(data.bugs, [])
    if (width === 390 && !web) await p.screenshot({ path: 'captures/phone-unavailable.png' })
  }
  assert.deepEqual(errors, [])
} finally {
  writeFileSync(
    'reports/contrast-' + (web ? 'webkit' : 'chrome') + '.json',
    JSON.stringify({ checks, errors }, null, 2),
  )
  await b.close()
  await server?.close()
}
