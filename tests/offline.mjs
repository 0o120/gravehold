import { chromium, webkit } from 'playwright'
import { pathToFileURL } from 'node:url'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const reports = []
for (const engine of [chromium, webkit]) {
  const b = await (engine === chromium
    ? engine.launch({ channel: 'chrome' }).catch(() => engine.launch())
    : engine.launch())
  const data = { browser: engine.name(), version: b.version(), requests: [], errors: [] }
  try {
    const folder = pathToFileURL('release/Gravehold.html')
    folder.search = '?test'
    const p = await b.newPage({ offline: true, viewport: { width: 1280, height: 800 } })
    p.on('pageerror', (e) => data.errors.push(e.message))
    p.on('console', (e) => {
      if (e.type() === 'error') data.errors.push(e.text().slice(0, 130))
    })
    p.on('request', (r) => {
      if (!/^(blob:|data:)/.test(r.url())) data.requests.push(r.url().slice(0, 140))
    })
    p.setDefaultTimeout(9000)
    await p.goto(folder.href)
    await p.waitForFunction(() => window.game)
    await p.fill('#seed', 'GH1-G-violet')
    const click = (id) =>
      p
        .locator('[data-act="' + id + '"]')
        .first()
        .click()
    await click('new')
    await p.waitForFunction(() => game.audio.mix.stats.playing === 'vespers')
    await click('begin')
    await p.waitForFunction(() => !game.a.goal)
    assert.equal(await p.locator('#kit .card').count(), 6)
    await p.locator('.purse [data-act=plan]').click()
    await click('planWave2')
    assert.match(await p.locator('.enemy-plan').innerText(), /Dawn Hound/)
    await click('planPin2')
    await click('planRoll')
    const pinned = await p.evaluate(() => game.m.state.council.pinned[0])
    assert.equal(pinned, 'pyre')
    await p.locator('#menu [data-act=pause]').click()
    await click('card1')
    const q = await p.evaluate(() => game.a.screen({ x: game.m.crypt.x + 5, y: game.m.crypt.y - 2 }))
    await p.mouse.click(q.x, q.y)
    assert(await p.evaluate(() => !game.v.building && game.m.state.jobs[0]?.kind === 'ballista'))
    await p.waitForFunction(() => game.m.state.stats.built === 1)
    await click('skip')
    await click('start')
    await p.waitForFunction(() => game.audio.mix.stats.playing === 'charge')
    await p.waitForTimeout(800)
    await p.waitForFunction(
      () => game.audio.mix.stats.mode !== 'media' || game.audio.mix.stats.position > 0.25,
    )
    const summary = await p.evaluate(() => ({
      music: game.audio.mix.stats,
      atlas: game.r.atlas,
      wave: game.m.state.wave,
      built: game.m.state.stats.built,
    }))
    data.summary = summary
    assert.equal(summary.wave, 1)
    assert.ok(summary.music.played.horn > 0)
    assert.deepEqual(summary.music.failed, [])
    await p.screenshot({ path: 'reports/audio/offline-' + data.browser + '.png' })
    await click('pause')
    await p.reload()
    await p.waitForSelector('[data-act=continue]')
    await click('continue')
    assert(await p.evaluate(() => game.m.state.stats.built === 1 && game.paused))
    assert.equal(await p.evaluate(() => game.m.state.council.pinned[0]), pinned)
    assert(await p.evaluate(() => game.m.constructor.replay(game.m.history()).save() === game.m.save()))
    data.pinned = pinned
    const restoredTick = await p.evaluate(() => game.m.state.tick)
    await p.waitForFunction(() => {
      const terrain = game.r.terrain
      return terrain.cache.size + terrain.district.size > 0 && !terrain.waiting && !terrain.changed
    })
    assert.equal(await p.evaluate(() => game.m.state.tick), restoredTick)
    data.tiles = await p.evaluate(() => ({
      async: game.r.terrain.asynchronous,
      full: game.r.terrain.cache.size,
      small: game.r.terrain.district.size,
    }))
    assert(data.tiles.full + data.tiles.small > 0)
    await click('exit')
    await p.fill('#seed', 'GC1-G-lily')
    await click('conquest')
    await click('venture')
    await click('suggest1')
    await click('claim')
    await p.waitForFunction(() => !game.m.exploring && !game.a.goal)
    await click('campaign')
    assert.equal(await p.locator('.fort-card').count(), 4)
    await p.locator('#menu [data-act=posts]').click()
    await click('place-outpost')
    const site = await p.evaluate(() => game.a.screen({ x: game.m.crypt.x + 6, y: game.m.crypt.y + 3 }))
    await p.mouse.click(site.x, site.y)
    assert(await p.evaluate(() => !game.v.building && game.m.state.jobs[0]?.kind === 'outpost'))
    await p.waitForFunction(() => game.m.state.units.some((t) => t.kind === 'outpost' && t.linked))
    await click('pause')
    const original = await p.evaluate(() => game.m.save())
    await p.reload()
    await p.waitForSelector('.resume-games')
    await click('continue')
    assert(
      await p.evaluate(
        (raw) =>
          game.paused && game.m.save() === raw && game.m.constructor.replay(game.m.history()).save() === raw,
        original,
      ),
    )
    data.conquest = await p.evaluate(() => ({
      map: game.m.world.code,
      income: game.m.incomeRate(),
      linked: game.m.state.units.some((t) => t.kind === 'outpost' && t.linked),
    }))
    assert.equal(data.conquest.map, 'GC1-G-lily')
    assert(data.conquest.linked)
    await click('exit')
    await click('resumeOther')
    assert(await p.evaluate(() => !game.m.state.war && game.m.state.council.pinned[0] === 'pyre'))
    const localMusic = pathToFileURL('release/audio/').href
    assert(
      !data.requests.some((url) => url !== folder.href && !(engine === webkit && url.startsWith(localMusic))),
    )
    assert.deepEqual(data.errors, [])
    data.passed = true
  } finally {
    console.log(data.browser, data.passed, data.errors, data.summary?.music?.mode, data.requests)
    reports.push(data)
    writeFileSync('reports/audio/offline.json', JSON.stringify(reports, null, 2))
    await b.close()
  }
}
