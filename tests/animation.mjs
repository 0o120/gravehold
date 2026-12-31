// Produce a 60 fps presentation sample by rendering the actual game with a
// fixed 1/60s shutter, three renderer samples per authoritative gameplay tick.
// This is a replay capture. Performance results are measured by tests/stress.mjs.
import { preview } from 'vite'
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'
const server = await preview({ preview: { host: '127.0.0.1', port: 4278, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
const demo = readFileSync('reports/showcase.json', 'utf8')
const errors = []
const ff = spawn(
  'ffmpeg',
  [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-f',
    'image2pipe',
    '-framerate',
    '60',
    '-vcodec',
    'mjpeg',
    '-i',
    'pipe:0',
    '-c:v',
    'libx264',
    '-threads',
    '4',
    '-crf',
    '17',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    'captures/animation-60.mp4',
  ],
  { stdio: ['pipe', 'inherit', 'inherit'], windowsHide: true },
)
const done = once(ff, 'close')
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto('http://127.0.0.1:4278/?test')
  await p.waitForFunction(() => !!window.game)
  await p.evaluate((raw) => {
    game.scout(256, 'lily')
    const Match = game.m.constructor,
      source = Match.load(raw).history()
    window.prepareClip = (battle) => {
      const tick = battle ? source.tick - 210 : 8300
      const before = source.log.filter((c) => c.tick <= tick)
      const m = Match.replay({ ...source, tick, log: before })
      game.start(m)
      game.paused = true
      game.a.fly(m.hero, battle ? game.a.combat : game.a.max, true, false)
      game.lastUI = 1
      let cursor = before.length
      window.presentFrame = (i) => {
        const a = game.a,
          s = m.state
        if (i % 3 === 0) {
          if (!battle && (i === 0 || i === 84)) {
            const order = i === 0 ? [-6.5, 3.5] : [4.5, -1.5]
            const error = m.command('move', { ids: [1], x: m.crypt.x + order[0], y: m.crypt.y + order[1] })
            if (error) throw Error(error)
          }
          m.step()
          if (battle)
            while (source.log[cursor]?.tick === s.tick) {
              const error = m.apply(source.log[cursor++])
              if (error) throw Error(error)
            }
          if (i % 6 === 0) game.hud()
        }
        if (battle && i === 140) a.fly(m.hero, a.max * 0.9, true)
        if (battle && i === 370) a.fly(m.hero, a.combat, true)
        const k = (i % 3) / 3,
          h = m.hero
        a.update(1000 / 60, { x: h.px + (h.x - h.px) * k, y: h.py + (h.y - h.py) * k })
        game.r.draw(m, game.v, k)
      }
    }
  }, demo)
  for (const battle of [false, true]) {
    const length = battle ? 480 : 204
    // First pass populates terrain and animation atlases without affecting
    // the recorded replay, which starts again from the same checkpoint.
    await p.evaluate((b) => prepareClip(b), battle)
    for (let i = 0; i < length; i += 3) await p.evaluate((i) => presentFrame(i), i)
    await p.waitForFunction(() => !game.r.atlas.pending)
    await p.evaluate((b) => prepareClip(b), battle)
    await p.waitForTimeout(200)
    for (let i = 0; i < length; i++) {
      await p.evaluate((i) => presentFrame(i), i)
      if (i % 120 === 0) console.log(battle ? 'Battle' : 'March', i, 'of', length)
      if (errors.length) throw Error(errors[0])
      const frame = await p.screenshot({ type: 'jpeg', quality: 96 })
      if (!ff.stdin.write(frame)) await once(ff.stdin, 'drain')
    }
  }
  assert.deepEqual(errors, [])
} finally {
  ff.stdin.end()
  const [code] = await done
  await browser.close()
  await server.close()
  assert.equal(code, 0)
}
