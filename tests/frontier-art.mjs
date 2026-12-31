import { chromium } from 'playwright'
import { stripTypeScriptTypes } from 'node:module'
import { readFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('reports', { recursive: true })
const b = await chromium.launch()
try {
  const p = await b.newPage({ viewport: { width: 1640, height: 1500 } })
  await p.setContent(
    '<style>*{margin:0}body{background:#404962}</style><canvas width=1640 height=1500></canvas>',
  )
  await p.addScriptTag({
    content: stripTypeScriptTypes(readFileSync('src/art.ts', 'utf8')).replaceAll('export ', ''),
  })
  const defects = await p.evaluate(() => {
    const canvas = document.querySelector('canvas'),
      c = canvas.getContext('2d')
    const aux = document.createElement('canvas')
    aux.width = 820
    aux.height = 940
    const ctx = aux.getContext('2d', { willReadFrequently: true })
    const problems = []
    const show = (k, x, y, scale, d = 2, f = 0) => {
      c.save()
      c.translate(x, y)
      c.scale(scale, scale)
      drawPiece(c, k, d, f)
      c.restore()
    }
    const buildings = [
      'fort0',
      'fort1',
      'fort2',
      'fort3',
      'outpost',
      'barracks',
      'camp',
      'hamlet',
      'relicShrine',
      'cache',
      'arch',
    ]
    const actors = ['mender', 'siege', 'sapper', 'acolyte', 'inquisitor', 'colossus']
    for (const [i, k] of buildings.slice(0, 4).entries()) show(k, 205 + i * 408, 450, 0.55)
    for (const [i, k] of buildings.slice(4).entries()) show(k, 125 + i * 235, 758, 0.66)
    for (const [i, k] of actors.entries())
      for (const [j, f] of [0, 4.66, 6.4, 13, 14, 14.56].entries()) {
        const large = i > 3,
          x = i < 4 ? 131 + i * 189 : 1004 + (i - 4) * 399
        show(k, x, 886 + j * 119, large ? 0.305 : 0.44, [2, 0, 5, 1, 2, 7][j], f)
      }
    for (const k of [...actors, ...buildings]) {
      const [w, h] = pieceSize(k),
        bad = new Set()
      const low = (x, y, l, m) => ctx.getImageData(x, y, l, m).data.some((v, i) => i % 4 === 3 && v > 95)
      for (const dir of buildings.includes(k) ? [2] : [0, 1, 2, 3, 4, 5, 6, 7]) {
        for (let j = 0; j < (buildings.includes(k) ? 12 : 72); j++) {
          ctx.resetTransform()
          ctx.clearRect(0, 0, 820, 940)
          ctx.translate(410, h + 45)
          drawPiece(ctx, k, dir, j < 48 ? j / 6 : 12 + (j - 48) / 6)
          if (!low(409, 55, 2, h)) bad.add('empty')
          for (const [label, x, y, a, b] of [
            ['left', 410 - w / 2 - 20, 55, 21, h],
            ['right', 410 + w / 2 - 1, 55, 21, h],
            ['top', 410 - w / 2, 35, w, 21],
            ['feet', 410 - w / 2, h + 54, w, 25],
          ])
            if (low(x, y, a, b)) bad.add(label)
        }
      }
      if (bad.size) problems.push([k, ...bad])
    }
    return problems
  })
  await p.screenshot({ path: 'reports/frontier-art.png' })
  console.log(defects)
  assert.deepEqual(defects, [])
} finally {
  await b.close()
}
