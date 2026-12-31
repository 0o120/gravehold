// Capture the running WebGL+HUD page and ONLY its post-master game mix.
// No system capture, microphone, external soundtrack or replacement foley.
import { preview } from 'vite'
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { readFileSync, writeFileSync, mkdirSync, unlinkSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

const server = await preview({ preview: { port: 4327, host: '127.0.0.1', strictPort: true } })
const b = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
const fps = 30
const short = process.argv.includes('--quick')
const demonstrate = process.argv.includes('--strategy')
const conquest = process.argv.includes('--conquest')
const frames = [],
  errors = []
const dir = 'reports/audio'
mkdirSync(dir, { recursive: true })
mkdirSync('captures', { recursive: true })
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } })
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto('http://127.0.0.1:4327/?test')
  await p.waitForFunction(() => window.game)
  await p.fill('#seed', conquest ? 'GC1-S-ivy' : 'GH1-G-lily')
  await p.locator(conquest ? '[data-act=conquest]' : '[data-act=new]').click()
  if (conquest) await p.locator('[data-act=venture]').click()
  await p.waitForFunction(() => game.audio.mix.stats.cues === 46)
  await p.evaluate(
    async ({ raw, show, conquest }) => {
      const g = game,
        M = g.m.constructor,
        replay = M.load(raw).history()
      const start = conquest
        ? JSON.parse(raw).war.victories.find((v) => v.fort === 2).tick - 418
        : replay.tick - 352
      const battle = show
        ? M.load(raw)
        : M.replay({ ...replay, tick: start, log: replay.log.filter((c) => c.tick <= start) })
      if (show) {
        for (let j = 0; j < 1200 && battle.state.status === 'wave'; j++) battle.step()
        if (battle.state.stats.cleared !== 8) throw Error('No preparation window')
      }
      g.start(battle)
      if (conquest) g.a.fly(g.m.hero, g.a.build, true, false)
      else if (show) g.a.fly(g.m.crypt, g.a.combat, false, false)
      else g.a.fly(g.m.hero, g.a.combat, true, false)
      g.pause()
      const ctx = g.audio.mix.ctx
      const code = `class Recorder extends AudioWorkletProcessor{
   process(inputs){
    if(!inputs[0]?.length)return true
    const l=inputs[0][0],r=inputs[0][1]||l
    const pcm=new Int16Array(l.length*2)
    for(let i=0;i<l.length;i++){
      pcm[i*2]=Math.round(Math.min(1,Math.max(-1,l[i]))*32767)
      pcm[i*2+1]=Math.round(Math.min(1,Math.max(-1,r[i]))*32767)
    }
    this.port.postMessage({pcm,time:currentTime},[pcm.buffer]);return true
   }
  };registerProcessor('capture-gravehold',Recorder)`
      const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
      await ctx.audioWorklet.addModule(url)
      URL.revokeObjectURL(url)
      const rec = new AudioWorkletNode(ctx, 'capture-gravehold')
      const blocks = []
      let first
      rec.port.onmessage = (e) => {
        first ??= e.data.time
        blocks.push(e.data.pcm)
      }
      rec.connect(ctx.destination)
      g.audio.mix.master.connect(rec)
      window.finishCapture = () => {
        const timebase = performance.timeOrigin + performance.now() - 1000 * (ctx.currentTime - first)
        rec.disconnect()
        const bytes = blocks.reduce((n, x) => n + x.byteLength, 0),
          arr = new Uint8Array(bytes)
        let s = '',
          offset = 0
        for (const x of blocks) {
          arr.set(new Uint8Array(x.buffer), offset)
          offset += x.byteLength
        }
        for (let i = 0; i < arr.length; i += 32768) s += String.fromCharCode(...arr.subarray(i, i + 32768))
        return {
          timebase,
          audio: btoa(s),
          rate: ctx.sampleRate,
          stats: g.audio.mix.stats,
          screen: performance.timeOrigin + performance.now(),
        }
      }
      window.soundDemo = () => {
        g.pause()
        if (conquest) {
          // Replay the actual approach to the Foundry. Only the camera
          // differs from the player who issued the commands.
          let index = battle.state.sequence
          const step = battle.step.bind(battle)
          battle.step = () => {
            const t = battle.state.tick
            while (replay.log[index]?.tick === t) {
              const error = battle.apply(replay.log[index++])
              if (error) throw Error(error)
            }
            if (t === start + 45) g.action('map')
            if (t === start + 115) g.action('map')
            if (t === start + 150) g.a.fly(battle.hero, g.a.combat, true)
            if (t === start + 206) {
              const keep = battle.world.frontier.keeps[2]
              g.a.fly({ x: keep.x - 2, y: keep.y - 0.6 }, g.a.combat * 1.18)
            }
            if (t === start + 440) g.a.fly(battle.hero, g.a.build, true)
            step()
          }
          return performance.timeOrigin + performance.now()
        }
        if (show) {
          // CDP frame captures omit the hardware mouse pointer. The overlay
          // follows actual pointer events and cannot intercept game inputs.
          const cursor = document.createElement('div')
          cursor.style.cssText =
            'position:fixed;width:16px;height:22px;background:#ffecba;clip-path:polygon(0 0,100% 63%,64% 66%,84% 95%,64% 100%,43% 71%,14% 91%);z-index:2000;pointer-events:none;left:-20px;top:-20px;'
          document.body.append(cursor)
          window.addEventListener('pointermove', (e) => {
            cursor.style.left = e.clientX + 'px'
            cursor.style.top = e.clientY + 'px'
          })
          window.addEventListener('pointerdown', () => {
            cursor.style.background = '#7bffdc'
          })
          window.addEventListener('pointerup', () => {
            cursor.style.background = '#ffecba'
          })
          return performance.timeOrigin + performance.now()
        }
        const step = battle.step.bind(battle)
        let ring = false
        battle.step = () => {
          const t = battle.state.tick
          const cmd = replay.log.find((c) => c.tick === t && c.action === 'chime')
          if (cmd) g.send('chime', cmd.payload)
          if (t === start + 118) g.a.fly(g.m.hero, g.a.max * 0.84)
          if (t === start + 252) g.a.fly(g.m.hero, g.a.combat, true)
          if (t >= start + 360 && !ring) {
            ring = true
            const top = [0, 1, 2].sort((a, b) => battle.bell(b).ids.length - battle.bell(a).ids.length)[0]
            if (battle.bell(top).ids.length) {
              g.action('bell' + top)
              setTimeout(() => g.action('confirm'), 1250)
            }
          }
          step()
        }
        return performance.timeOrigin + performance.now()
      }
    },
    {
      raw: readFileSync(conquest ? 'reports/conquest-demo.json' : 'reports/showcase.json', 'utf8'),
      show: demonstrate,
      conquest,
    },
  )
  await p.waitForFunction(
    (scene) =>
      (scene ? game.audio.mix.stats.playing === scene : !!game.audio.mix.stats.playing) &&
      !game.r.atlas.pending &&
      !game.r.terrain.waiting,
    conquest ? '' : demonstrate ? 'vespers' : 'marshal',
  )
  await p.waitForTimeout(900)
  const client = await p.context().newCDPSession(p)
  client.on('Page.screencastFrame', ({ sessionId, data, metadata }) => {
    void client.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
    const ms = metadata.timestamp * 1000
    if (!Number.isFinite(ms)) return
    if (frames.length === 0 || ms - frames.at(-1).ms > 17)
      frames.push({ ms, data: Buffer.from(data, 'base64') })
  })
  await client.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 91,
    maxWidth: 1280,
    maxHeight: 800,
    everyNthFrame: 1,
  })
  const first = await p.evaluate(() => window.soundDemo())
  let seconds = short ? 7 : conquest ? 25 : 24
  if (demonstrate) {
    const pause = (ms) => p.waitForTimeout(ms)
    const choose = async (id, hold) => {
      const root = (await p.locator('#desk[open]').count())
        ? '#desk'
        : (await p.locator('#menu').isVisible())
          ? '#menu'
          : '#ui'
      const button = p.locator(root + ' [data-act="' + id + '"]').first()
      await button.scrollIntoViewIfNeeded({ timeout: 3200 }).catch(async (e) => {
        console.log(
          'At control',
          id,
          await p.locator('#menu:visible,#context:visible,#desk[open]').allInnerTexts(),
        )
        throw e
      })
      const box = await button.boundingBox()
      assert(box, id + ' not visible')
      await p.mouse.move(box.x + box.width * 0.59, box.y + box.height * 0.54, { steps: 9 })
      await pause(100)
      // A placement ghost can reflow the tip while the pointer crosses the field.
      // Let Playwright re-check the actual element at the moment of the click.
      await button.click({ delay: 85, timeout: 3800 })
      await pause(hold)
    }
    await pause(900)
    for (const [id, hold] of [
      ['plan', 1150],
      ['planEnemy1', 1050],
      ['planPin2', 950],
      ['planRoll', 1400],
      ['pause', 480],
      ['card2', 920],
      ['match', 1560],
      ['upgrade', 1080],
      ['cancel', 400],
      ['rites', 1700],
      ['learn-2', 1050],
      ['study-2', 1550],
      ['pause', 470],
      ['crypt', 900],
      ['mastery', 1590],
      ['special0', 1030],
      ['temper', 1470],
      ['temper1', 1040],
      ['bond', 1780],
      ['bond1', 1780],
      ['pause', 500],
      ['report', 2080],
      ['tabReport2', 1600],
      ['dismissDesk', 360],
      ['pause', 400],
      ['cancel', 1300],
    ])
      await choose(id, hold)
    const result = await p.evaluate(() => ({
      level: game.m.crypt.level,
      trade: game.m.state.log.some((c) => c.action === 'upgrade' && c.payload.kind === 'mortar'),
      rites: game.m.state.council.ranks,
      alive: game.m.crypt.hp > 0,
    }))
    assert.deepEqual(result, { level: 5, trade: true, rites: [2, 2, 2], alive: true })
    const elapsed = await p.evaluate(() => performance.timeOrigin + performance.now())
    seconds = Math.floor((elapsed - first - 240) / 1000)
  } else await p.waitForTimeout(seconds * 1000 + 300)
  await client.send('Page.stopScreencast')
  const sample = await p.evaluate(() => window.finishCapture())
  assert.deepEqual(errors, [])
  assert(frames.length > seconds * 5, 'Insufficient video frames')
  const start = first + 150
  const offset = Math.round(((start - sample.timebase) / 1000) * sample.rate) * 4
  const audio = Buffer.from(sample.audio, 'base64')
  assert(offset >= 0 && offset + sample.rate * 4 * seconds <= audio.length, 'Loopback clock out of range')
  assert(Math.abs(start - frames[0].ms) < 1100, 'Frame timestamps out of range')
  const raw = dir + (conquest ? '/conquest.raw' : demonstrate ? '/strategy.raw' : '/battle.raw')
  writeFileSync(raw, audio.subarray(offset, offset + sample.rate * 4 * seconds))
  const target = conquest
    ? 'captures/gravehold-conquest.mp4'
    : demonstrate
      ? 'captures/upgrade-walkthrough.mp4'
      : short
        ? dir + '/check.mp4'
        : 'captures/gravehold-sound.mp4'
  const ff = spawn(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-vcodec',
      'mjpeg',
      '-framerate',
      String(fps),
      '-i',
      'pipe:0',
      '-f',
      's16le',
      '-ar',
      String(sample.rate),
      '-ac',
      '2',
      '-i',
      raw,
      '-af',
      'afade=in:st=0:d=0.14,afade=out:st=' + (seconds - 0.52) + ':d=0.5',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-c:v',
      'libx264',
      '-threads',
      '5',
      '-crf',
      '18',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      target,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'], windowsHide: true },
  )
  const done = once(ff, 'close')
  let j = 0
  for (let i = 0; i < seconds * fps; i++) {
    const t = start + (i * 1000) / fps
    while (j + 1 < frames.length && frames[j + 1].ms <= t) j++
    if (!ff.stdin.write(frames[j].data)) await once(ff.stdin, 'drain')
  }
  ff.stdin.end()
  assert.equal((await done)[0], 0)
  unlinkSync(raw)
  const info = {
    frames: frames.length,
    seconds,
    rate: sample.rate,
    firstFrameOffsetMs: Math.round(start - frames[0].ms),
    stats: sample.stats,
  }
  writeFileSync(
    dir + (conquest ? '/conquest-capture.json' : demonstrate ? '/strategy-capture.json' : '/capture.json'),
    JSON.stringify(info, null, 2),
  )
  console.log(info)
} finally {
  await b.close()
  await server.close()
}
