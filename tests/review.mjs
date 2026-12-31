import { chromium, webkit } from 'playwright'
import { strict as assert } from 'node:assert'
import { readFileSync, writeFileSync } from 'node:fs'
import { preview } from 'vite'
const web = process.argv.includes('--webkit')
const port = web ? 4379 : 4378
const server = await preview({ preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = web
  ? await webkit.launch()
  : await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
const errors = [],
  results = []
const raw = readFileSync('reports/campaign.json', 'utf8')
try {
  const p = await browser.newPage({
    viewport: web ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    hasTouch: web,
    isMobile: web,
  })
  p.setDefaultTimeout(10000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text().slice(0, 220))
  })
  const control = async (k) => {
    const activeDesk = await p.locator('#desk[open]').count()
    const loc = p.locator((activeDesk ? '#desk ' : '') + '[data-act="' + k + '"]').first()
    if (web) await loc.tap()
    else await loc.click()
  }
  const shot = async (key) => {
    await p.waitForTimeout(250)
    await p.screenshot({ path: 'captures/' + (web ? 'phone-' : 'desktop-') + key + '.png' })
  }
  await p.goto('http://127.0.0.1:' + port + '/?test')
  await p.waitForFunction(() => !!window.game)
  await p.fill('#seed', 'GH1-G-lily')
  await control('guide0')
  await control('guide2')
  await control('dismissDesk')
  assert.equal(await p.inputValue('#seed'), 'GH1-G-lily')
  await control('history')
  assert.equal(await p.locator('.run-row').count(), 0)
  await control('dismissDesk')
  await control('new')
  await control('begin')
  await p.evaluate((source) => {
    const M = game.m.constructor,
      s = JSON.parse(source)
    const tick = s.tick - 860,
      log = s.log.filter((c) => c.tick <= tick)
    const m = M.replay({ ...s, tick, log })
    game.start(m)
    let i = log.length
    while (m.state.tick < s.tick - 15) {
      while (s.log[i]?.tick === m.state.tick) {
        const e = m.apply(s.log[i++])
        if (e) throw Error(e)
      }
      m.step()
      if (m.state.tick % 100 === 0) game.chronicle.recorder.mark(m)
    }
  }, raw)
  await p.waitForFunction(() => game.over)
  assert.equal(await p.evaluate(() => localStorage.getItem('gravehold.solo.1')), null)
  assert(await p.evaluate((source) => game.m.save() === source, raw))
  await shot('victory')
  await control('watch')
  await p.waitForFunction(() => game.review?.position > 5)
  await control('reviewPlay')
  assert(await p.evaluate(() => game.paused))
  await control('map')
  await p.waitForFunction(() => game.a.overview)
  await control('hero')
  await p.waitForFunction(() => !game.a.goal)
  await control('speed')
  const seek = (v) =>
    p.locator('#timeline').evaluate((el, v) => {
      el.value = String(Math.round(v * el.max))
      el.dispatchEvent(new Event('input', { bubbles: true }))
      el.dispatchEvent(new Event('change', { bubbles: true }))
    }, v)
  await seek(0.65)
  const checkpoint = await p.evaluate(() => game.m.save())
  await seek(0.1)
  await seek(0.65)

  assert(await p.evaluate((s) => s === game.m.save(), checkpoint), 'rewind mismatch')
  await shot('replay')
  await seek(0.97)
  await control('reviewPlay')
  await p.waitForFunction(() => game.review.done)
  assert(await p.evaluate((s) => s === game.m.save(), raw), 'final replay mismatch')
  await control('reviewPlay')
  assert(await p.evaluate(() => game.review.position < 100 && !game.paused))
  await control('finishReview')
  await p.waitForSelector('#desk[open]')
  await shot('chronicle')
  await control('revisit-0')
  assert.equal(await p.evaluate(() => game.m.world.code), 'GH1-G-lily')
  await control('begin')
  await control('pause')
  await control('exit')
  const saved = await p.evaluate(() => localStorage.getItem('gravehold.solo.1'))
  assert.ok(saved)
  await p.reload()
  await p.waitForFunction(() => !!window.game)
  await control('history')
  await control('watch')
  await p.waitForFunction(() => game.review.position > 5)
  await p.keyboard.press('1')
  assert(!(await p.evaluate(() => !!game.v.building)))
  await p.evaluate(() => window.dispatchEvent(new Event('pagehide')))
  assert(await p.evaluate(() => game.paused))
  await p.evaluate(() => window.dispatchEvent(new Event('pageshow')))
  await control('finishReview')
  assert.equal(await p.evaluate(() => localStorage.getItem('gravehold.solo.1')), saved)
  assert.equal(await p.evaluate(() => game.chronicle.records.games), 1)
  assert.equal(await p.evaluate(() => game.chronicle.records.wins), 1)
  await control('dismissDesk')
  await control('continue')
  assert(await p.evaluate(() => game.paused && !game.review))
  await p.evaluate(
    (data) => game.start(game.m.constructor.load(data)),
    readFileSync('reports/preloss.json', 'utf8'),
  )
  await p.waitForFunction(() => game.over)
  await shot('defeat')
  assert.equal(await p.evaluate(() => game.chronicle.records.games), 2)
  assert.equal(await p.evaluate(() => game.chronicle.records.wins), 1)
  await control('exit')
  await control('history')
  assert.equal(await p.locator('.run-row').count(), 2)
  assert(!errors.length, JSON.stringify(errors))
  results.push(
    'Guide before play, victory, loss, seek, rewind, timescale, exact final state, read-only replay, resume and no duplicate wins passed',
  )
  console.log(results[0])
} finally {
  writeFileSync(
    'reports/review-' + (web ? 'webkit' : 'chrome') + '.json',
    JSON.stringify({ browser: browser.version(), results, errors }, null, 2),
  )
  console.log('Errors', errors.slice(0, 4))
  await browser.close()
  await server.close()
}
