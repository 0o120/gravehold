import { chromium, webkit } from 'playwright'
import { preview } from 'vite'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const safari = process.argv.includes('--webkit')
const testDev = process.argv.includes('--dev')
const port = safari ? 4324 : 4323
const server = testDev ? null : await preview({ preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = safari
  ? await webkit.launch()
  : await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
const fixture = (k) => readFileSync('reports/' + k + '.json', 'utf8')
const report = { browser: browser.version(), errors: [], failed: [], checks: [] }
const log = (s, data) => {
  report.checks.push({ s, data })
  console.log(s, JSON.stringify(data) ?? '')
}
mkdirSync('reports/audio', { recursive: true })
try {
  const width = safari ? 390 : 1440,
    height = safari ? 844 : 900
  const p = await browser.newPage({
    viewport: { width, height },
    isMobile: safari,
    hasTouch: safari,
    deviceScaleFactor: safari ? 2 : 1,
  })
  const here = testDev ? 'http://localhost:5173/?test' : 'http://127.0.0.1:' + port + '/?test'
  p.setDefaultTimeout(7000)
  p.on('pageerror', (e) => report.errors.push(String(e)))
  p.on('console', (e) => {
    if (e.type() === 'error') report.errors.push(e.text().slice(0, 160))
  })
  const fetched = []
  p.on('response', (r) => {
    if (r.url().includes('/audio/') && r.url().endsWith('.mp3')) {
      fetched.push(r.url().split('/').at(-1))
      if (!r.ok()) report.failed.push(r.status())
    }
  })
  const ev = (fn, a) => p.evaluate(fn, a)
  const click = async (selector) => {
    const l = p.locator(selector).first()
    if (safari) await l.tap()
    else await l.click()
  }
  const control = (id) => click('[data-act="' + id + '"]')
  const shot = async (label) => {
    await p.waitForTimeout(210)
    await p.screenshot({ path: 'captures/' + label + '.png' })
  }
  const ready = () => p.waitForFunction(() => !!window.game)
  const score = async (name) => {
    await p.waitForFunction((n) => game.audio.mix.stats.playing === n, name)
  }
  const audioState = () => ev(() => game.audio.mix.stats)
  const monitor = async () => {
    await ev(() => {
      const m = game.audio.mix
      if (m.basic) {
        // This WebKit build has media elements but no AnalyserNode. Check
        // advancing playback and element mix levels, never report them as PCM.
        window.readPeak = () => {
          const bus = m.basic,
            voices = [...bus.voices].map((v) => v.element)
          const active = [bus.air, bus.score?.element, bus.fading?.element, ...voices].filter(
            (el) => el && !el.paused && el.readyState >= 2 && el.currentTime > 0 && !el.muted,
          )
          return Math.max(0, ...active.map((e) => e.volume))
        }
        return
      }
      const meter = m.ctx.createAnalyser()
      meter.fftSize = 2048
      m.master.connect(meter)
      window.readPeak = () => {
        const f = new Float32Array(meter.fftSize)
        meter.getFloatTimeDomainData(f)
        let amp = 0
        for (const v of f) amp = Math.max(Math.abs(v), amp)
        return amp
      }
    })
  }
  const peak = async (ms = 350) =>
    ev(async (ms) => {
      const t = performance.now()
      let max = 0
      do {
        await new Promise((r) => requestAnimationFrame(r))
        max = Math.max(readPeak(), max)
      } while (performance.now() - t < ms)
      return max
    }, ms)
  const set = async (id, value) =>
    p.locator('#volume-' + id).evaluate((e, value) => {
      e.value = String(value)
      e.dispatchEvent(new Event('input', { bubbles: true }))
    }, value)
  const checkDialog = async () => {
    const bugs = await ev(() =>
      [...document.querySelectorAll('dialog[open] button,dialog[open] input')]
        .filter((b) => {
          const r = b.getBoundingClientRect()
          return (
            !r.width ||
            r.height < 43.9 ||
            r.width < 43.9 ||
            b.scrollWidth > b.clientWidth + 1 ||
            r.right > innerWidth + 0.5 ||
            r.bottom > innerHeight + 0.5 ||
            r.left < 0 ||
            r.top < 0 ||
            !b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
          )
        })
        .map((b) => b.id || b.getAttribute('data-note')),
    )
    assert.deepEqual(bugs, [])
  }
  await p.goto(here)
  await ready()
  assert.equal(fetched.length, 0)
  await shot((safari ? 'phone' : 'desktop') + '-sound-title')
  await control('sound')
  await score('vespers')
  await p.waitForFunction(() => game.audio.mix.stats.cues === 46 && game.audio.mix.stats.ambience)
  await monitor()
  report.meter =
    (await audioState()).mode === 'media'
      ? 'Playing HTML media element volume (no PCM meter)'
      : 'Web Audio analyser, post-master peak'
  await checkDialog()
  await shot((safari ? 'phone' : 'desktop') + '-sound')
  const main = await peak(1000)
  assert(main > 0.005 && main < 1)
  log('Title unlock and nonzero output', { main, loaded: fetched.slice() })
  assert(!fetched.includes('marshal.mp3'))
  await set('music', 0)
  await set('ambience', 0)
  await p.waitForTimeout(200)
  assert((await peak()) < 0.0001, 'Channel isolation')
  for (let i = 0; i < 3; i++) {
    await click('[data-note="' + i + '"]')
    const level = await peak(520)
    assert(level > 0.01 && level < 1)
    log('Bell ' + i + ' audition', level)
  }
  await click('#mute-switch')
  await p.waitForTimeout(250)
  assert.equal(await peak(), 0)
  await click('#mute-switch')
  await set('master', 73)
  await set('effects', 64)
  await set('music', 48)
  await set('ambience', 25)
  await click('#sound-done')
  await p.waitForTimeout(100)
  await p.reload()
  await ready()
  assert.deepEqual(await ev(() => game.audio.mix.settings), {
    master: 73,
    music: 48,
    effects: 64,
    ambience: 25,
    muted: false,
  })
  await control('quiet')
  await p.reload()
  await ready()
  assert(await ev(() => game.audio.mix.silent))
  await p.fill('#seed', 'GH1-G-lily')
  await control('new')
  await control('begin')
  assert(await ev(() => game.audio.mix.silent))
  await control('pause')
  await click('#menu [data-act=sound]')
  await checkDialog()
  await click('#mute-switch')
  await score('vespers')
  await monitor()
  await click('#sound-reset')
  await click('#sound-done')
  await p.waitForTimeout(100)
  assert(await ev(() => game.paused))
  await click('#menu [data-act=pause]')
  await p.waitForFunction(() => game.audio.mix.stats.cues === 46)
  await control('bell1')
  await control('confirm')
  assert((await audioState()).played.thorn >= 1)
  await control('skip')
  await control('start')
  await score('charge')
  log('Settings, mute persistence, paused controls, practice ring and early wave', await audioState())
  if (!safari) {
    await p.keyboard.press('v')
    await p.waitForTimeout(200)
    assert.equal(await peak(200), 0)
    await p.keyboard.press('v')
    assert((await peak(700)) > 0.008)
  }
  await ev((raw) => {
    game.start(game.m.constructor.load(raw))
    game.a.fly(game.m.hero, game.a.combat, true, false)
  }, fixture('showcase'))
  await score('marshal')
  const previous = await ev(() => game.m.state.tick)
  await p.waitForTimeout(1800)
  const stats = await audioState()
  log('Loaded live combat', stats)
  assert.equal(stats.failed.length, 0)
  assert(stats.played.bolt || stats.played.arc || stats.played.mortar || stats.played.blade)
  assert((await ev(() => game.m.state.tick)) > previous + 15)
  await ev(() => window.dispatchEvent(new Event('pagehide')))
  await p.waitForFunction(() => game.audio.mix.stats.context === 'suspended')
  assert(await ev(() => game.paused))
  await ev(() => window.dispatchEvent(new Event('pageshow')))
  await click('#menu [data-act=pause]')
  await p.waitForFunction(() => game.audio.mix.stats.context === 'running')
  assert((await peak(480)) > 0.005)
  for (const [key, name] of [
    ['preloss', 'lament'],
    ['prewin', 'triumph'],
  ]) {
    await ev((raw) => game.start(game.m.constructor.load(raw)), fixture(key))
    await p.waitForFunction(() => game.over)
    await score(name)
    const amp = await peak(1200)
    log('Outcome ' + name, amp)
    assert(amp > 0.01 && amp < 1)
  }
  await control('retry')
  await score('vespers')
  await p.waitForTimeout(1400)
  assert.equal((await audioState()).playing, 'vespers')
  await ev(() => game.stress(2500, true, false, true))
  await score('charge')
  await p.waitForTimeout(2800)
  const stress = await audioState()
  log('2500 active, low-power audio', stress)
  assert(stress.count <= stress.limit)
  assert(stress.dropped > 0)
  assert(stress.played.bolt > 0 && stress.played.mortar > 0)
  await control('pause')
  await p.waitForTimeout(120)
  assert.equal((await audioState()).count, 0)
  await control('exit')
  await score('vespers')
  for (const [w, h] of [
    [320, 568],
    [360, 800],
    [390, 844],
    [568, 320],
    [844, 390],
    [1024, 768],
  ]) {
    await p.setViewportSize({ width: w, height: h })
    await p.waitForTimeout(170)
    await control('sound')
    await checkDialog()
    if (w === 844) await shot('landscape-sound')
    await click('#sound-done')
  }
  assert.deepEqual(report.failed, [])
  assert.deepEqual(report.errors, [])
  log('Background interruption, end transitions, restart, voice cap and six mixer layouts passed')
} finally {
  writeFileSync(
    'reports/audio/' + (testDev ? 'dev' : safari ? 'webkit' : 'chrome') + '.json',
    JSON.stringify(report, null, 2),
  )
  console.log('Playback errors', report.errors.slice(0, 4), report.failed)
  await browser.close()
  await server?.close()
}
