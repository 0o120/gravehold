import { preview } from 'vite'
import { chromium } from 'playwright'
import { readFileSync, mkdirSync, renameSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const server = await preview({ preview: { port: 4272, host: '127.0.0.1', strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome', headless: true }).catch(() => chromium.launch())
mkdirSync('captures', { recursive: true })
const save = readFileSync('reports/showcase.json', 'utf8')
const clip = process.argv.includes('--clip')
try {
  for (const [width, height, name] of clip
    ? [[1280, 800, 'clip']]
    : [
        [1440, 900, 'desktop'],
        [390, 844, 'phone'],
        [844, 390, 'landscape'],
      ]) {
    const size = { width, height },
      mobile = width < 1000
    const context = await browser.newContext({
      viewport: size,
      hasTouch: mobile,
      isMobile: mobile,
      deviceScaleFactor: name === 'phone' ? 2 : 1,
      recordVideo: clip ? { dir: 'captures', size } : undefined,
    })
    const page = await context.newPage()
    page.on('pageerror', (e) => {
      throw e
    })
    await page.goto('http://127.0.0.1:4272/?test')
    await page.waitForFunction(() => window.game)
    const shot = async (key) => {
      await page.waitForTimeout(480)
      await page.screenshot({ path: 'captures/' + name + '-' + key + '.png' })
    }
    if (!clip) await shot('title')
    await page.fill('#seed', 'GH1-G-lily')
    await page.locator('[data-act=new]').click()
    if (!clip) await shot('scouting')
    await page.locator('[data-act=begin]').click()
    await page.evaluate((json) => {
      const g = game
      g.start(g.m.constructor.load(json))
      g.a.fly(g.m.hero, g.a.combat, true, false)
    }, save)
    if (clip) {
      const start = await page.evaluate(() => performance.now())
      await page.waitForTimeout(2200)
      for (const [target, ms] of [
        ['map', 1350],
        ['outpost', 1850],
        ['district', 1600],
        ['hero', 3500],
      ]) {
        await page.evaluate((key) => {
          if (key === 'outpost') game.a.fly({ x: 176.5, y: 113.5 }, game.a.build)
          else if (key === 'district') game.a.fly({ x: 156, y: 104 }, game.a.district)
          else game.action(key)
        }, target)
        await page.waitForTimeout(ms)
      }
      await context.close()
      const src = await page.video().path()
      const result = spawnSync('ffmpeg', [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-sseof',
        '-10.4',
        '-i',
        src,
        '-c:v',
        'libx264',
        '-crf',
        '18',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        'captures/gravehold.mp4',
      ])
      if (result.status === 0) renameSync(src, 'reports/recording.webm')
      else console.log('Video in ' + src)
      continue
    }
    await shot('combat')
    await page.evaluate(() => game.action('card1'))
    await page.evaluate(() => {
      const { a, v, m } = game
      a.fly({ x: m.crypt.x + 1, y: m.crypt.y + 4 }, a.build, false, false)
      for (const [dx, dy] of [
        [5, 7],
        [6, 8],
        [3, 9],
        [-8, 5],
        [-7, 6],
      ]) {
        game.preview({ x: m.crypt.x + dx, y: m.crypt.y + dy })
        if (v.preview.ok) break
      }
      game.hud()
    })
    await shot('build')
    await page.evaluate(() => {
      game.action('cancel')
      game.a.fly({ x: 156, y: 104 }, Math.min(game.a.district, innerWidth / 50), false, false)
    })
    await shot('district')
    await page.evaluate(() => game.a.fly({ x: 176.5, y: 113.5 }, game.a.combat, false, false))
    await shot('outpost')
    await page.evaluate(() => game.a.fly(game.m.crypt, game.a.fit, false, false))
    await shot('map')
    await page.evaluate(() => {
      const x = [0, 1, 2].sort((a, b) => game.m.bell(b).ids.length - game.m.bell(a).ids.length)[0]
      game.action('bell' + x)
    })
    await shot('bell')
    await context.close()
  }
} finally {
  await browser.close()
  await server.close()
}
