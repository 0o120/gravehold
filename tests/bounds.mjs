// Measure the moving silhouette of each clip independently. Retain soft
// glow and a 3-unit sampling guard, with a symmetric horizontal anchor.
import { chromium } from 'playwright'
import { readFileSync, writeFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  await page.addScriptTag({
    content: stripTypeScriptTypes(readFileSync('src/art.ts', 'utf8')).replaceAll('export ', ''),
  })
  const data = await page.evaluate(() => {
    const buffer = document.createElement('canvas')
    buffer.width = 520
    buffer.height = 480
    const g = buffer.getContext('2d', { willReadFrequently: true })
    const result = {}
    for (const name of [
      'mender',
      'siege',
      'acolyte',
      'sapper',
      'inquisitor',
      'colossus',
      'barracks',
      'outpost',
      'knell',
      'guard',
      'reaper',
      'hexer',
      'rider',
      'cantor',
      'warden',
      'ranger',
      'knight',
      'archer',
      'bulwark',
      'herald',
      'hound',
      'captain',
      'marshal',
      'priest',
      'ballista',
      'wisp',
      'mortar',
      'pyre',
      'organ',
      'lens',
      'roost',
      'frost',
      'beacon',
      'gatehouse',
      'well',
    ]) {
      const [w, h] = pieceSize(name),
        slots = []
      const building = [
        'outpost',
        'barracks',
        'ballista',
        'wisp',
        'mortar',
        'pyre',
        'organ',
        'lens',
        'roost',
        'frost',
        'beacon',
        'gatehouse',
        'well',
      ].includes(name)
      for (const base of [0, 4, 12]) {
        let dx = 0,
          dy = 0
        for (let d = 0; d < 8; d++) {
          if (building && name !== 'ballista' && d !== 2) continue
          for (let frame = 0; frame < 24; frame++) {
            g.resetTransform()
            g.clearRect(0, 0, 520, 480)
            g.translate(260, 455)
            drawPiece(g, name, d, base + frame / 6)
            const buf = g.getImageData(260 - w / 2, 465 - h, w, h).data
            for (let i = 3; i < buf.length; i += 4) {
              if (buf[i] < 3) continue
              const pixel = (i - 3) / 4
              dx = Math.max(dx, Math.abs((pixel % w) - w / 2))
              dy = Math.max(dy, h - 10 - Math.floor(pixel / w))
            }
          }
        }
        slots.push([Math.min(w, Math.ceil(dx + 4) * 2), Math.min(h, Math.ceil(dy + 14))])
      }
      result[name] = [w, h, ...slots.flat()]
    }
    return result
  })
  writeFileSync('reports/bounds.json', JSON.stringify(data, null, 2))
  const sizes = Object.fromEntries(
    Object.entries(data).map(([kind, [w, h, iw, ih, mw, mh, aw, ah]]) => [
      kind,
      [
        Math.min(w, Math.max(iw, mw) + 3),
        Math.min(h, Math.max(ih, mh) + 3),
        Math.min(w, aw + 3),
        Math.min(h, ah + 3),
      ],
    ]),
  )
  if (process.argv.includes('--write'))
    writeFileSync('src/clip-bounds.json', JSON.stringify(sizes, null, 2) + '\n')
  else {
    const actual = JSON.parse(readFileSync('src/clip-bounds.json', 'utf8'))
    for (const [kind, required] of Object.entries(sizes))
      for (const [i, size] of required.entries()) {
        if ((actual[kind]?.[i] ?? 0) < size)
          throw Error('Increase ' + kind + ' atlas bounds with node tests/bounds.mjs --write')
      }
  }
  console.log('Moving bounds checked for', Object.keys(sizes).length, 'assets.')
} finally {
  await browser.close()
}
