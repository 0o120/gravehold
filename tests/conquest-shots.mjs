// Render the real campaign at selected ticks. Camera changes do not modify
// the simulation. The keep priorities are read back from the victory log.
import { preview } from 'vite'
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { readFileSync, mkdirSync } from 'node:fs'
const server = await preview({ preview: { host: '127.0.0.1', port: 4330, strictPort: true } })
const b = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
const files = ['conquest-demo', 'assault-grand', 'assault-four', 'forward', 'assault']
const saved = Object.fromEntries(files.map((k) => [k, readFileSync('reports/' + k + '.json', 'utf8')]))
const errors = []
mkdirSync('captures', { recursive: true })
try {
  for (const [layout, width, height] of [
    ['desktop', 1440, 900],
    ['phone', 390, 844],
    ['wide', 844, 390],
  ]) {
    const mobile = layout !== 'desktop'
    const p = await b.newPage({
      viewport: { width, height },
      isMobile: mobile,
      hasTouch: mobile,
      deviceScaleFactor: layout === 'phone' ? 2 : 1,
    })
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(15000)
    await p.goto('http://127.0.0.1:4330/?test')
    await p.waitForFunction(() => window.game)
    await p.evaluate(() => document.fonts.ready)
    const shot = async (key) => {
      await p.waitForTimeout(360)
      await p.screenshot({ path: 'captures/' + layout + '-conquest-' + key + '.png' })
    }
    const act = async (id) => p.evaluate((k) => game.action(k), id)
    const pause = async () =>
      p.evaluate(() => {
        game.paused = true
        game.pauseFrames = 6
        game.hud()
      })
    const freeze = async (key, offset, pose = 'battle') => {
      await p.evaluate(
        ({ raw, offset, pose }) => {
          const g = game,
            M = g.m.constructor,
            m = M.load(raw)
          let match = m
          if (offset) {
            const replay = m.history(),
              tick = m.state.war.victories.find((v) => v.fort === 2).tick - offset
            match = M.replay({ ...replay, tick, log: replay.log.filter((c) => c.tick <= tick) })
          }
          g.start(match)
          const a = g.a,
            h = match.hero,
            s = match.state,
            f = match.world.frontier
          let loc = h,
            z = a.combat
          if (pose === 'fort') {
            const keep = f.keeps[2]
            loc = { x: keep.x - 2.4, y: keep.y - 0.9 }
            z = a.combat * (a.w < 600 ? 0.95 : 1.12)
          }
          if (pose === 'overview') {
            loc = f.spawn
            z = a.fit
          }
          if (pose === 'bridge') {
            loc =
              f.crossings.find((t) => match.visible(t)) ||
              f.crossings.find((t) => match.known(t)) ||
              f.crossings[0]
            z = Math.max(a.build * 0.9, 14)
          }
          if (pose === 'forward') {
            const post = s.units.find((t) => t.drill) ?? s.units.find((t) => t.kind === 'outpost' && t.linked)
            loc = { x: post.x, y: post.y - 2 }
            z = a.combat
          }
          a.fly(loc, z, false, false)
          g.hud()
        },
        { raw: saved[key], offset, pose },
      )
      await pause()
      await p.waitForFunction(() => !game.r.terrain.waiting && !game.r.atlas.pending)
    }
    await p.fill('#seed', 'ivy')
    await shot('title')
    await act('conquest')
    await shot('lobby')
    await act('venture')
    await shot('survey')
    await act('suggest0')
    await p.waitForFunction(() => !game.a.goal)
    await shot('ridge')
    await freeze('forward', 0, 'forward')
    await shot('post')
    await act('campaign')
    await shot('objectives')
    await act('posts')
    await shot('bases')
    const id = await p.evaluate(() => game.m.state.units.find((t) => t.kind === 'outpost' && t.linked).id)
    await act('recruit' + id)
    await shot('recruits')
    await freeze('conquest-demo', 196, 'fort')
    await shot('colossus')
    await freeze('conquest-demo', 139, 'fort')
    await shot('foundry')
    await freeze('conquest-demo', 58, 'fort')
    await shot('breach')
    await freeze('conquest-demo', 158, 'bridge')
    await shot('bridge')
    await freeze('conquest-demo', 126, 'overview')
    await shot('kingdom')
    await freeze('assault', 0)
    await shot('captain')
    await act('tactics')
    await act('selAll')
    await shot('squads')
    await freeze('assault-grand', 0)
    await shot('grand')
    await freeze('assault-four', 0, 'overview')
    await shot('allies')
    await act('team')
    await shot('team')
    await p.close()
    console.log(layout, 'captured')
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
  await server.close()
}
