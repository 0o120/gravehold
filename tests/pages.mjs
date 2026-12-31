import { chromium, webkit } from 'playwright'
import { strict as assert } from 'node:assert'
import { writeFileSync, mkdirSync } from 'node:fs'
import { preview, build } from 'vite'
const local = !process.argv.includes('--published')
let server
const report = 'reports/pages'
mkdirSync(report, { recursive: true })
const base = '/gravehold/'
if (local) {
  const options = { base, build: { outDir: 'reports/pages-build' }, logLevel: 'error' }
  await build(options)
  server = await preview({ ...options, preview: { host: '127.0.0.1', port: 4333, strictPort: true } })
}
const root = local ? 'http://127.0.0.1:4333' + base : 'https://0o120.github.io' + base
const records = []
try {
  for (const [browser, width, height, inspect] of local
    ? [[chromium, 1280, 800, true]]
    : [
        [chromium, 1366, 820, false],
        [webkit, 390, 844, true],
        [chromium, 412, 883, true],
      ]) {
    const touch = width < 500
    const b = await (browser === chromium
      ? chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
      : webkit.launch())
    const name = (local ? 'local-' : 'public-') + browser.name() + '-' + width
    const logs = [],
      issues = []
    try {
      const p = await b.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch })
      p.setDefaultTimeout(20000)
      p.on('pageerror', (e) => issues.push(e.message))
      p.on('response', (r) => {
        if (r.url().startsWith('http')) {
          logs.push([r.url(), r.status()])
          if (r.status() >= 400) issues.push('HTTP ' + r.status() + ' ' + r.url())
        }
      })
      p.on('console', (e) => {
        if (e.type() === 'error') issues.push(e.text().slice(0, 120))
      })
      const main = await p.goto(root + (inspect ? '?test' : ''), {
        waitUntil: 'domcontentloaded',
        timeout: 45000,
      })
      console.log(name, 'HTTP', main.status(), p.url(), await p.title())
      assert.equal(main.status(), 200)
      await p.waitForSelector('#seed')
      await p.evaluate(() => document.fonts.ready)
      const click = async (id, area = '') => {
        const q = p.locator(area + ' [data-act="' + id + '"]').first()
        if (touch) await q.tap()
        else await q.click()
      }
      await p.screenshot({ path: report + '/' + name + '-title.png' })
      await p.fill('#seed', 'GH1-S-ivy')
      await click('new')
      if (inspect) await p.waitForFunction(() => game.audio.mix.stats.playing === 'vespers')
      await click('begin')
      if (inspect) await p.waitForFunction(() => !game.a.goal)
      await p.waitForTimeout(900)
      assert.equal(await p.locator('#kit .card').count(), 6)
      await p.screenshot({ path: report + '/' + name + '-game.png' })
      await click('plan', '.purse')
      assert.equal(await p.locator('.blueprint').count(), 6)
      await click('planPin2')
      await click('planRoll')
      await click('pause', '#menu')
      await click('rites', '#tools')
      assert.equal(await p.locator('.rite-tree').count(), 3)
      await click('pause', '#menu')
      await click('crypt')
      if (touch) await click('upgrade')
      else {
        assert.equal(await p.locator('#context [data-act=upgrade] .key-hint').innerText(), 'U')
        await p.keyboard.press('u')
      }
      assert.match(await p.locator('#context .shortfall').innerText(), /70 more Bone/)
      await click('cancel', '#context')
      let actualMedia
      if (inspect) {
        await click('hero', '#dock')
        await p.waitForFunction(() => !game.a.goal)
        await click('card1')
        const target = await p.evaluate(() => game.a.screen({ x: game.m.crypt.x + 5, y: game.m.crypt.y - 2 }))
        if (touch) {
          await p.touchscreen.tap(target.x, target.y)
          assert(await p.evaluate(() => game.pinned && !game.m.state.jobs.length))
          await click('confirm', '#context')
        } else {
          await p.mouse.click(target.x, target.y)
          assert(await p.evaluate(() => !game.v.building && game.m.state.jobs[0]?.kind === 'ballista'))
        }
        await p.waitForFunction(() => game.m.state.stats.built === 1)
        await click('skip')
        await click('start')
        await p.waitForFunction(() => game.audio.mix.stats.playing === 'charge')
        await p.waitForTimeout(700)
        await p.screenshot({ path: report + '/' + name + '-wave.png' })
        await p.waitForFunction(
          () => game.audio.mix.stats.mode !== 'media' || game.audio.mix.stats.position > 0.4,
        )
        actualMedia = await p.evaluate(() => {
          const mix = game.audio.mix,
            score = mix.basic?.score?.element
          return score
            ? {
                src: score.currentSrc,
                time: score.currentTime,
                duration: score.duration,
                ready: score.readyState,
                playing: !score.paused,
                ambience: mix.basic.air.currentSrc,
              }
            : null
        })
        if (actualMedia) {
          console.log(actualMedia)
          assert.equal(actualMedia.src, root + 'audio/charge.mp3')
          assert(actualMedia.time > 0.3 && actualMedia.playing && actualMedia.ready >= 2)
        }
        const run = await p.evaluate(() => ({
          wave: game.m.state.wave,
          built: game.m.state.stats.built,
          pin: game.m.state.council.pinned[0],
          music: game.audio.mix.stats.playing,
          failed: game.audio.mix.stats.failed,
          sounds: game.audio.mix.stats.cues,
          worker: game.r.atlas.worker,
          tiles: game.r.terrain.cache.size + game.r.terrain.district.size,
        }))
        console.log(run)
        assert.equal(run.wave, 1)
        assert.equal(run.built, 1)
        assert.equal(run.pin, 'pyre')
        assert.equal(run.failed.length, 0)
        assert(run.tiles > 0)
      }
      await click('pause', '.transport')
      await p.reload({ waitUntil: 'domcontentloaded' })
      await click('continue')
      await p.waitForSelector('#menu [data-act=pause]')
      if (inspect)
        assert(
          await p.evaluate(() => game.m.crypt.level === 2 && game.m.state.stats.built === 1 && game.paused),
        )
      await click('exit', '#menu')
      await p.fill('#seed', 'GC1-S-ivy')
      await click('conquest')
      await click('venture', '#desk')
      await p.waitForSelector('#survey .suggestions')
      await click('suggest0')
      await click('claim')
      await p.waitForSelector('#front-rail [data-act=campaign]')
      await click('campaign', '#front-rail')
      assert.equal(await p.locator('.fort-card').count(), 4)
      await p.screenshot({ path: report + '/' + name + '-forts.png' })
      await click('posts', '#menu')
      assert.equal(await p.locator('.works').count(), 1)
      assert.equal(await p.locator('.works[data-act=place-outpost]').count(), 1)
      await click('tactics', '#menu')
      assert.equal(await p.locator('.orders-set button').count(), 6)
      await click('pause', '#menu')
      await click('pause', '.transport')
      await click('exit', '#menu')
      assert.equal(await p.locator('.resume-games [data-act]').count(), 2)
      await click('continue')
      await p.waitForSelector('#menu [data-act=pause]')
      if (inspect)
        assert(
          await p.evaluate(
            () => game.paused && game.m.state.war?.phase === 'siege' && game.m.world.code === 'GC1-S-ivy',
          ),
        )
      assert(logs.some(([url]) => url.includes('/gravehold/title.png')))
      assert(actualMedia?.playing || logs.some(([url]) => url.includes('/gravehold/audio/')))
      assert(
        logs.every(([url]) => url.startsWith(root)),
        'Unexpected path ' + JSON.stringify(logs.filter(([u]) => !u.startsWith(root))),
      )
      assert.deepEqual(issues, [])
      console.log('Ready', name, logs.length, 'successful requests')
      records.push({ name, requests: logs, issues, actualMedia })
    } catch (e) {
      console.log('Failures', issues.slice(0, 4), 'URLs', logs.slice(-6))
      throw e
    } finally {
      await b.close()
    }
  }
  writeFileSync(report + '/' + (local ? 'local' : 'deployed') + '.json', JSON.stringify(records, null, 2))
} finally {
  await server?.close()
}
