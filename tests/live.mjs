import { preview } from 'vite'
import { chromium } from 'playwright'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { strict as assert } from 'node:assert'
const conquest = process.argv.includes('--conquest')
const port = conquest ? 4334 : 4277
const output = conquest ? 'reports/live-conquest' : 'reports/live'
const server = await preview({ preview: { port, host: '127.0.0.1', strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
const source = readFileSync(conquest ? 'reports/conquest-demo.json' : 'reports/campaign.json', 'utf8')
const plan = JSON.parse(source)
const progress = { code: plan.code, waves: [], errors: [], timing: {}, verified: false }
const timings = [],
  ticks = []
function persist() {
  writeFileSync(output + '.json', JSON.stringify(progress, null, 2))
}
mkdirSync(output, { recursive: true })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  page.on('console', (e) => {
    if (e.type() === 'error') progress.errors.push(e.text())
  })
  page.on('pageerror', (e) => {
    progress.errors.push(e.message)
  })
  await page.goto('http://127.0.0.1:' + port + '/?test')
  await page.waitForFunction(() => !!window.game)
  await page.fill('#seed', plan.code)
  await page.locator('#learn').uncheck()
  await page.locator(conquest ? '[data-act=conquest]' : '[data-act=new]').click()
  await page.waitForFunction(
    () => game.audio.mix.stats.cues > 0 && game.audio.mix.stats.playing === 'vespers',
  )
  await page.waitForTimeout(700)
  await page.evaluate(
    ({ log, conquest }) => {
      game.action(conquest ? 'venture' : 'begin')
      let index = 0
      const m = game.m,
        step = m.step.bind(m)
      m.step = () => {
        while (log[index]?.tick === m.state.tick) {
          const c = log[index++],
            error = m.apply(c)
          if (error) {
            game.pause()
            throw Error(error)
          }
        }
        step()
        if (conquest && m.state.tick === 140) game.a.fly(m.hero, game.a.combat, true)
      }
      game.metrics.frames.length = 0
      game.metrics.ticks.length = 0
    },
    { log: plan.log, conquest },
  )
  const start = Date.now()
  let lastTick = 0,
    stuck = 0,
    previous = '',
    screens = new Set()
  for (;;) {
    await page.waitForTimeout(3000)
    const state = await page.evaluate(() => {
      const { m, a, r, metrics, speed } = game,
        s = m.state
      return {
        tick: s.tick,
        wave: s.wave,
        forts: s.war?.captured.filter(Boolean).length,
        sites: s.war?.secured.filter(Boolean).length,
        posts: s.units.filter((u) => u.kind === 'outpost' && u.linked).length,
        assaults: s.war?.captured.some((v, i) => !v && m.assaulting(i)),
        status: s.status,
        bone: s.bone,
        rites: s.council.ranks,
        bearers: s.units.filter((u) => u.bond !== undefined).length,
        health: m.crypt.hp,
        total: s.stats.spawned,
        enemies: s.units.filter((u) => u.team === 2).length,
        visible: r.visible,
        kills: s.stats.kills,
        commands: s.log.length,
        rings: s.stats.rings,
        size: r.atlas.mib,
        atlasPending: r.atlas.pending,
        fighting: r.fighting,
        knell: m.hero.hp,
        paused: game.paused,
        missed: metrics.missed,
        audio: game.audio.mix.stats,
        frames: metrics.frames.splice(0),
        ticks: metrics.ticks.splice(0),
        speed,
      }
    })
    const { frames, ticks: cost, ...current } = state
    timings.push(...frames)
    ticks.push(...cost)
    progress.current = current
    if (state.status + ' ' + state.wave !== previous) {
      previous = state.status + ' ' + state.wave
      console.log(
        'Live campaign',
        previous,
        'tick',
        state.tick,
        'kills',
        state.kills,
        'atlas MiB',
        state.size.toFixed(1),
      )
      progress.waves.push(current)
    }
    if (conquest && state.assaults && !screens.has('keep' + state.forts)) {
      screens.add('keep' + state.forts)
      await page.screenshot({ path: output + '/keep-' + state.forts + '.png' })
    }
    if (state.status === 'wave' && state.visible >= 3 && !screens.has(state.wave)) {
      screens.add(state.wave)
      await page.screenshot({ path: output + '/wave-' + state.wave + '.png' })
    }
    persist()
    assert.equal(state.speed, 1)
    assert.equal(state.audio.context, 'running')
    assert.deepEqual(state.audio.failed, [])
    assert.ok(state.audio.max <= state.audio.limit)
    assert.ok(state.audio.cues > 0)
    assert.deepEqual(progress.errors, [])
    if (state.status === 'won' || state.status === 'lost') break
    if (state.tick === lastTick) stuck++
    else stuck = 0
    lastTick = state.tick
    if (stuck >= 4 || state.tick > plan.tick + 200) throw Error('Campaign did not advance as expected.')
  }
  progress.elapsed = (Date.now() - start) / 1000
  const result = await page.evaluate(() => game.m.save())
  const dist = (arr) => {
    arr.sort((a, b) => a - b)
    return {
      samples: arr.length,
      median: arr[Math.floor(arr.length * 0.5)],
      p95: arr[Math.floor(arr.length * 0.95)],
      p99: arr[Math.floor(arr.length * 0.99)],
      max: arr.at(-1),
    }
  }
  progress.timing = { frames: dist(timings), ticks: dist(ticks) }
  await page.screenshot({ path: output + '/victory.png' })
  if (result !== source) writeFileSync(output + '-actual.json', result)
  progress.verified = result === source
  const used = progress.current.audio.played
  if (conquest) {
    assert.equal(progress.current.forts, 4)
    assert(progress.current.posts > 0 && progress.current.sites > 0 && used.horn && used.chime && used.mortar)
  } else assert(used.horn && used.moon && used.thorn && used.ember && used.bolt && used.mortar)
  assert.equal(progress.current.audio.name, 'triumph')
  persist()
  assert(progress.verified, 'Browser outcome differs from headless campaign')
  console.log(progress.elapsed, progress.timing, progress.verified)
} finally {
  persist()
  await browser.close()
  await server.close()
}
