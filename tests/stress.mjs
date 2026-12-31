// Measure the production bundle. A smoke check is useful for validating
// instrumentation but deliberately never replaces the sustained results.
import { preview } from 'vite'
import { chromium } from 'playwright'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { cpus, release, platform, totalmem } from 'node:os'
import { strict as assert } from 'node:assert'

const smoke = process.argv.includes('--smoke')
const detailOnly = process.argv.includes('--detail')
const warmupMs = smoke ? 1200 : 5000
const durationMs = smoke ? 3500 : 30000
const output = 'reports/stress' + (smoke ? '-smoke' : detailOnly ? '-detail' : '')
const cases = []
for (const count of [250, 1000, 2500]) {
  cases.push({ name: 'Combat ' + count, count, crowd: false })
  cases.push({ name: 'District ' + count, count, crowd: true })
}
cases.push(
  { name: 'District · detail', count: 2500, crowd: true, detail: true },
  { name: 'District · low', count: 2500, crowd: true, low: true },
  { name: 'Map travel', count: 2500, crowd: true, travel: true },
  { name: 'Phone viewport · low', count: 2500, crowd: true, low: true, phone: true },
)
const selected = smoke ? [cases[0], ...cases.slice(-2)] : detailOnly ? cases.filter((c) => c.detail) : cases
const round = (n) => Math.round(n * 100) / 100
function distribution(arr) {
  if (!arr.length) return null
  arr = arr.slice().sort((a, b) => a - b)
  const q = (k) => round(arr[Math.min(arr.length - 1, Math.floor(k * arr.length))])
  return {
    samples: arr.length,
    min: q(0),
    median: q(0.5),
    p95: q(0.95),
    p99: q(0.99),
    max: q(1),
    mean: round(arr.reduce((a, b) => a + b, 0) / arr.length),
  }
}
async function environment(page) {
  return page.evaluate(() => {
    const game = window.game,
      canvas = game.r.app.canvas
    const gl = game.r.app.renderer.gl ?? canvas.getContext('webgl2') ?? canvas.getContext('webgl')
    const ext = gl?.getExtension('WEBGL_debug_renderer_info')
    return {
      browser: navigator.userAgent,
      logicalProcessors: navigator.hardwareConcurrency,
      glVersion: gl?.getParameter(gl.VERSION),
      gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl?.getParameter(gl.RENDERER),
      renderer: game.r.app.renderer.constructor.name,
    }
  })
}
async function measure(page, scene) {
  await page.evaluate((o) => {
    const g = window.game
    g.stress(o.count, o.crowd, !!o.detail, !!o.low)
    if (o.travel) g.a.fly(g.m.crypt, g.a.fit, false, false)
  }, scene)
  await page.waitForTimeout(warmupMs)
  const raw = await page.evaluate(
    async ({ o, ms }) => {
      const { a, r, m, metrics } = window.game
      const s = m.state
      if (document.hidden || window.game.paused) throw Error('Background or paused browser')
      const data = {
        active: [],
        visible: [],
        drawn: [],
        fighting: [],
        groups: [],
        groupMembers: [],
        sprites: [],
        effects: [],
        fits: [],
        fitVisible: [],
        travel: [],
        input: [],
        wall: [],
        ring: [],
        submit: [],
        voices: [],
      }
      const mix = window.game.audio.mix
      const initial = mix.stats
      const starts = Object.values(initial.played).reduce((n, v) => n + v, 0)
      const info = {
        voiceCap: mix.limit,
        map: m.world.code,
        viewport: [innerWidth, innerHeight],
        resolution: [r.app.canvas.width, r.app.canvas.height],
        dpr: devicePixelRatio,
        generationMs: metrics.generation,
        zoom: a.z,
        fit: a.fit,
        startTick: s.tick,
        startKills: s.stats.kills,
        startSpawned: s.stats.spawned,
        structures: s.units.filter(
          (u) =>
            u.team === 1 &&
            ['wisp', 'ballista', 'mortar', 'frost', 'pyre', 'organ', 'lens', 'roost'].includes(u.kind),
        ).length,
        defenders: s.units.filter(
          (u) =>
            u.team === 1 &&
            ['guard', 'cantor', 'ranger', 'warden', 'rider', 'reaper', 'hexer'].includes(u.kind),
        ).length,
      }
      const targets = m.world.outposts
        .slice()
        .sort(
          (a, b) => Math.hypot(b.x - m.hero.x, b.y - m.hero.y) - Math.hypot(a.x - m.hero.x, a.y - m.hero.y),
        )
      const lastBuild = s.stats.built
      let click,
        zoomed = false,
        reset = false,
        transitionUntil = -1,
        wallUntil = -1,
        ringUntil = -1
      let nextTrip = 0.08,
        leg = 0,
        lastSample = -1000,
        nextTry = 0.38,
        ring = false,
        start
      let peak = 0,
        atlas = 0,
        travelCount = 0,
        lastFrame = 0
      function frame() {
        return new Promise((resolve) => requestAnimationFrame(resolve))
      }
      await frame()
      const draw = r.draw
      r.draw = function (...args) {
        const before = performance.now()
        draw.apply(this, args)
        data.submit.push(performance.now() - before)
      }
      metrics.frames.length = metrics.ticks.length = 0
      metrics.missed = 0
      start = performance.now()
      for (;;) {
        await frame()
        const now = performance.now(),
          elapsed = now - start,
          fraction = elapsed / ms
        const dt = metrics.frames.at(-1)
        peak = Math.max(peak, r.terrain.cache.size + r.terrain.district.size / 4)
        atlas = Math.max(atlas, r.atlas.mib)
        if (metrics.frames.length > lastFrame) {
          if (now < transitionUntil) data.travel.push(dt)
          if (now < wallUntil) data.wall.push(dt)
          if (now < ringUntil) data.ring.push(dt)
          if (o.travel && a.overview) {
            data.fits.push(dt)
            data.fitVisible.push(r.visible)
          }
          lastFrame = metrics.frames.length
        }
        if (click && Math.abs(a.z - click.z) > 0.001) {
          data.input.push(now - click.at)
          click = null
        }
        if (elapsed - lastSample >= 100) {
          lastSample = elapsed
          data.active.push(s.units.reduce((n, u) => n + Number(u.team === 2 && u.hp > 0), 0))
          data.visible.push(r.visible)
          data.voices.push(mix.stats.count)
          data.drawn.push(r.drawn)
          data.fighting.push(r.fighting)
          data.effects.push(r.effects)
          data.sprites.push(r.idx)
          let groups = 0,
            members = 0
          for (const v of r.groups.values())
            if (v.team === 2) {
              groups++
              members += v.ids.length
            }
          data.groups.push(groups)
          data.groupMembers.push(members)
        }
        if (fraction >= 1) break
        // Route through the actual button handlers, measuring the first
        // subsequent drawn camera change from the instant of DOM dispatch.
        if ((!zoomed && fraction >= 0.025) || (!reset && fraction >= 0.05)) {
          const action = zoomed ? 'z−' : 'z+'
          const button = document.querySelector('[data-act="' + action + '"]')
          if (!button) throw Error('Zoom button missing')
          click = { at: performance.now(), z: a.z }
          button.click()
          if (zoomed) reset = true
          zoomed = true
        }
        if (o.travel && fraction >= nextTrip) {
          nextTrip += 0.04
          const stop = leg % 5
          if (stop === 0) a.fly(m.hero, a.combat, true)
          if (stop === 1) a.fly(targets[travelCount % targets.length], a.build)
          if (stop === 2) {
            // A fast ground pan at build scale to a second clearing.
            const target = targets[(travelCount + 5) % targets.length]
            a.pan((a.x - target.x) * a.z, (a.y - target.y) * a.z * Math.sin((55 * Math.PI) / 180))
          }
          if (stop === 3) a.fly(m.hero, a.combat, true)
          if (stop === 4) {
            a.fly(m.crypt, a.fit)
            travelCount++
          }
          leg++
          transitionUntil = now + 750
        }
        if (fraction >= nextTry && s.stats.built === lastBuild && !s.jobs.length) {
          // Let the normal builder and the placement rules commit the change.
          // In dense combat the target may fill before the hammer lands.
          nextTry = fraction + 0.025
          wallUntil = now + 900
          let accepted = false
          for (let ring = 1; ring <= 5 && !accepted; ring++)
            for (let k = 0; k < ring * 8; k++) {
              const a = (k * Math.PI) / 4 / ring
              const x = m.hero.x + Math.round(Math.cos(a) * ring),
                y = m.hero.y + Math.round(Math.sin(a) * ring)
              if (!m.command('build', { kind: 'fence', x, y })) {
                accepted = true
                break
              }
            }
        }
        if (!ring && fraction > 0.82) {
          ringUntil = now + 1000
          const best = [0, 1, 2]
            .map((index) => ({ index, count: m.bell(index).ids.length }))
            .sort((a, b) => b.count - a.count)[0]
          const result = m.command('bell', { index: best.index })
          if (result) throw Error('Bell did not ring: ' + result)
          info.eligible = best.count
          info.diverted = s.stats.diverted
          ring = true
        }
      }
      r.draw = draw
      return {
        ...info,
        data,
        elapsedMs: performance.now() - start,
        frames: metrics.frames,
        ticks: metrics.ticks,
        missed: metrics.missed,
        audio: {
          status: mix.stats.context,
          score: mix.stats.playing,
          failed: mix.stats.failed,
          decodedMiB: mix.stats.bufferMiB,
          sounds: Object.values(mix.stats.played).reduce((n, v) => n + v, 0) - starts,
          suppressed: mix.stats.dropped - initial.dropped,
        },
        peakTerrainMiB: peak,
        peakArtMiB: Math.round(atlas * 100) / 100,
        roundTrips: travelCount,
        wallCommits: s.stats.built - lastBuild,
        endTick: s.tick,
        spawned: s.stats.spawned,
        kills: s.stats.kills - info.startKills,
        finalActive: s.units.reduce((n, u) => n + Number(u.team === 2 && u.hp > 0), 0),
      }
    },
    { o: scene, ms: durationMs },
  )
  const { data, frames, ticks, ...base } = raw
  if (!frames.length || !ticks.length) throw Error('No frame or tick metrics for ' + scene.name)
  return {
    scene,
    ...base,
    elapsedMs: round(base.elapsedMs),
    generationMs: round(base.generationMs),
    fps: round((1000 * frames.length) / base.elapsedMs),
    simHz: round((1000 * (base.endTick - base.startTick)) / base.elapsedMs),
    frameMs: distribution(frames),
    tickMs: distribution(ticks),
    sample: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, distribution(v)])),
  }
}

async function restarts(page) {
  const cdp = await page.context().newCDPSession(page)
  const samples = []
  for (let i = 0; i <= 6; i++) {
    if (i) {
      await page.evaluate(() => window.game.stress(2500, true, false, false))
      await page.waitForTimeout(950)
    }
    await cdp.send('HeapProfiler.collectGarbage')
    const { usedSize, embedderHeapUsedSize, backingStorageSize } = await cdp.send('Runtime.getHeapUsage')
    const counts = await page.evaluate(() => ({
      nodes: document.getElementsByTagName('*').length,
      chunks: game.r.terrain.cache.size,
      districtChunks: game.r.terrain.district.size,
      art: game.r.atlas,
      pooledSprites: game.r.pool.length,
    }))
    samples.push({
      restarts: i,
      jsMiB: round(usedSize / 2 ** 20),
      embedderMiB: round(embedderHeapUsedSize / 2 ** 20),
      backingMiB: round(backingStorageSize / 2 ** 20),
      ...counts,
    })
  }
  await cdp.detach()
  return samples
}

function report(record) {
  const { platform: os, hardware, browser, measurements: measured, memory } = record
  const pair = (d) => (d ? d.median + ' / ' + d.p95 : '—')
  const parts = [
    '# Production horde measurements',
    '',
    hardware.cpu +
      ' on ' +
      os +
      ', ' +
      hardware.ramGiB +
      ' GiB RAM. ' +
      browser.browser +
      '. ' +
      browser.glVersion +
      ', ' +
      browser.gpu +
      '.',
    '',
    'Run `npm run build` and `npm run stress`. Each scene uses Grand map GH1-G-lily at normal speed after ' +
      warmupMs / 1000 +
      ' s of warm-up. Each timed window lasts at least ' +
      durationMs / 1000 +
      ' s. Desktop uses 1440×900 CSS pixels. The phone row uses Chromium touch viewport emulation at 390×844, not a physical phone. See [raw data](stress.json) for render-buffer dimensions and percentiles.',
    '',
    'Each case starts with 40 friendly troops from all seven classes, 30 attacking buildings across all eight tower types, Knell and the crypt. Fallen enemies are replenished. Stress defenders recover on lethal hits. Active counts are sampled simultaneously during real combat. The spawn column reports cumulative arrivals including replacements since setup. The script commands one fence and rings a bell late in the sample so most of the run measures sustained fighting.',
    '',
    '| Scene | FPS | Frame ms median / p95 | Tick ms median / p95 | Draw ms median / p95 | Sim Hz | Missed ticks | Spawned | Active min–max | Kills |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
    ...measured.map((r) =>
      [
        '',
        r.scene.name,
        r.fps,
        pair(r.frameMs),
        pair(r.tickMs),
        pair(r.sample.submit),
        r.simHz,
        r.missed,
        r.spawned,
        r.sample.active.min + '–' + r.sample.active.max,
        r.kills,
        '',
      ]
        .join(' | ')
        .trim(),
    ),
    '',
    'Counts below show median and p95 across 100 ms samples. Visible counts enemy centers in the viewport. Drawn counts individual enemy sprites. Each other visible enemy belongs to a counted group. Fighting includes enemies winding up or recovering across the map. Sprites include terrain, props, units and shadows. Effects are drawn combat events.',
    '',
    '| Scene | Visible | Drawn | Enemy groups | Fighting | Sprites | Effects | Diverted | Fence |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|',
    ...measured.map((r) =>
      [
        '',
        r.scene.name,
        ...['visible', 'drawn', 'groups', 'fighting', 'sprites', 'effects'].map((k) => pair(r.sample[k])),
        r.diverted,
        r.wallCommits,
        '',
      ]
        .join(' | ')
        .trim(),
    ),
    '',
    'Sound was unlocked with a browser click before each set of cases. Voices count one-shot effects, excluding the continuous soundtrack and ambient bed. Suppressed cues include per-sound cooldowns and priority limits.',
    '',
    '| Scene | Sounds started | Repeats suppressed | Observed max voices / cap | Audio buffers MiB |',
    '|---|---:|---:|---:|---:|',
    ...measured.map((r) =>
      [
        '',
        r.scene.name,
        r.audio.sounds,
        r.audio.suppressed,
        r.sample.voices.max + ' / ' + r.voiceCap,
        r.audio.decodedMiB,
        '',
      ]
        .join(' | ')
        .trim(),
    ),
    '',
    'The camera test cycles from full fit to Knell, a distant clearing, a fast pan to another clearing, back to Knell and then to fit. Pan and zoom spikes use the first 750 ms of each leg. Input response measures scripted zoom-button dispatch to the next observed frame with changed zoom. It excludes hardware input, composition and display latency. Each 512×512 RGBA terrain chunk takes 1 MiB before overhead. A 256×256 district chunk takes 0.25 MiB. Peak sprites measures the sampled RGBA payload of sprite sheets in memory. Texture figures exclude other resources, driver storage and CPU copies.',
    '',
    '| Scene | Generation ms | Input ms | Peak terrain MiB | Peak sprites MiB | Wall window max ms | Bell window max ms |',
    '|---|---:|---:|---:|---:|---:|---:|',
    ...measured.map((r) =>
      [
        '',
        r.scene.name,
        r.generationMs,
        r.sample.input?.median ?? '—',
        r.peakTerrainMiB,
        r.peakArtMiB,
        r.sample.wall?.max ?? '—',
        r.sample.ring?.max ?? '—',
        '',
      ]
        .join(' | ')
        .trim(),
    ),
  ]
  const trip = measured.find((r) => r.scene.travel)
  if (trip)
    parts.push(
      '',
      'Map travel completed ' +
        trip.roundTrips +
        ' round trips. Full-fit frames took ' +
        pair(trip.sample.fits) +
        ' ms at median / p95 with up to ' +
        (trip.sample.fitVisible?.max ?? '—') +
        ' visible enemies. Travel frames took ' +
        pair(trip.sample.travel) +
        ' ms with a ' +
        (trip.sample.travel?.max ?? '—') +
        ' ms maximum.',
    )
  if (memory.length)
    parts.push(
      '',
      'JavaScript heap after garbage collection, before and after six consecutive crowded restarts, measured ' +
        memory.map((q) => q.jsMiB).join(', ') +
        ' MiB. This excludes GPU allocations.',
    )
  const normal = measured.find((r) => r.scene.name === 'District 2500')
  const low = measured.find((r) => r.scene.name === 'District · low')
  const detail = measured.find((r) => r.scene.detail)
  if (normal && low && detail)
    parts.push(
      '',
      'At 2,500 active enemies, forcing individual sprites took ' +
        detail.frameMs.p95 +
        ' ms at p95. Automatic grouping took ' +
        normal.frameMs.p95 +
        ' ms. Low power took ' +
        low.frameMs.p95 +
        ' ms, combining the smaller effect budget and lower render resolution.',
    )
  const limiting = measured.find((r) => !r.scene.phone && !r.scene.travel && r.frameMs.p95 > 16.9)
  if (limiting)
    parts.push(
      '',
      'The first scene above a 60 FPS frame budget was ' +
        limiting.scene.name +
        '. Its p95 simulation tick, draw submission and full frame took ' +
        limiting.tickMs.p95 +
        ', ' +
        limiting.sample.submit.p95 +
        ' and ' +
        limiting.frameMs.p95 +
        ' ms respectively. ' +
        (limiting.tickMs.p95 >= 50
          ? 'Simulation exceeded its fixed-tick budget.'
          : limiting.sample.submit.p95 > 16.9
            ? 'Rendering work on the main thread exceeded the frame budget.'
            : 'The frame interval exceeded the budget while tick and draw times were each below it. Browser scheduling and asynchronous graphics costs are included in the interval and cannot be isolated here.'),
    )
  for (const fps of [60, 30]) {
    const best = measured
      .filter(
        (r) =>
          !r.scene.phone &&
          !r.scene.travel &&
          r.frameMs.p95 <= 1000 / fps + 0.2 &&
          r.missed === 0 &&
          r.simHz >= 19.8,
      )
      .sort((a, b) => b.scene.count - a.scene.count || b.sample.visible.median - a.sample.visible.median)[0]
    parts.push(
      '',
      best
        ? 'At ' +
            fps +
            ' FPS, the largest passing case was ' +
            best.scene.name +
            ' with ' +
            best.scene.count +
            ' active and ' +
            best.sample.visible.median +
            ' visible at median.'
        : 'No desktop case met the sustained ' + fps + ' FPS criterion.',
    )
  }
  parts.push(
    '',
    'The sustained criterion requires p95 within 0.2 ms of the frame budget, no missed ticks and at least 19.8 simulation ticks per second. A pass is specific to this renderer, viewport and scenario.',
  )
  return parts.join('\n') + '\n'
}

if (!existsSync('dist/index.html')) throw Error('Run npm run build before stress.')
mkdirSync('reports', { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 4268, strictPort: true, open: false } })
let browser
try {
  browser = await chromium
    .launch({ channel: 'chrome', headless: true })
    .catch(() => chromium.launch({ headless: true }))
  const record = {
    platform: platform() + ' ' + release(),
    hardware: { cpu: cpus()[0].model, ramGiB: round(totalmem() / 2 ** 30) },
    browser: null,
    durationMs,
    warmupMs,
    measurements: [],
    memory: [],
    errors: [],
  }
  const write = () => {
    writeFileSync(output + '.json', JSON.stringify(record, null, 2) + '\n')
    writeFileSync(output + '.md', report(record))
  }
  let page
  for (const scene of selected) {
    if (!page || scene.phone) {
      if (page) {
        if (!smoke) record.memory = await restarts(page)
        await page.close()
      }
      page = await browser.newPage(
        scene.phone
          ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 }
          : { viewport: { width: 1440, height: 900 } },
      )
      page.on('pageerror', (e) => record.errors.push(String(e)))
      await page.goto('http://127.0.0.1:4268/?test')
      await page.waitForFunction(() => window.game?.stress !== undefined)
      await page.locator('[data-act=grand]').click()
      await page.waitForFunction(
        () => window.game.audio.mix.stats.cues === 46 && window.game.audio.mix.stats.ambience,
      )
      if (!record.browser) record.browser = await environment(page)
    }
    console.log('Measuring', scene.name)
    const result = await measure(page, scene)
    console.log(
      'fps',
      result.fps,
      'p95 ms',
      result.frameMs.p95,
      'visible',
      result.sample.visible.median,
      'fighting',
      result.sample.fighting.median,
      'diverted',
      result.diverted,
      'built',
      result.wallCommits,
    )
    record.measurements.push(result)
    write()
  }
  assert.deepEqual(record.errors, [])
  for (const t of record.measurements) {
    assert(t.elapsedMs >= durationMs)
    assert.equal(t.sample.active.min, t.scene.count)
    assert.equal(t.sample.active.max, t.scene.count)
    assert.equal(t.structures, 30)
    assert.equal(t.audio.status, 'running')
    assert.equal(t.audio.score, 'charge')
    assert.deepEqual(t.audio.failed, [])
    assert(t.audio.sounds > 0)
    assert(t.sample.voices.max <= t.voiceCap)
    assert.equal(t.defenders, 40)
    assert(t.diverted > 0 && t.diverted === t.eligible)
    assert(t.sample.input?.samples > 0)
    if (!smoke) {
      assert(t.wallCommits > 0)
      assert(t.kills > 0)
    }
  }
} finally {
  await browser?.close()
  await server.close()
}
