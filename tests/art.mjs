import { chromium } from 'playwright'
import { stripTypeScriptTypes } from 'node:module'
import { readFileSync } from 'node:fs'
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1800, height: 1600 } })
  await page.setContent(
    '<style>*{margin:0;padding:0}body{background:linear-gradient(#313e5b,#3c4965)}</style><canvas width="1800" height="1600"></canvas>',
  )
  await page.addScriptTag({
    content: stripTypeScriptTypes(readFileSync('src/art.ts', 'utf8')).replaceAll('export ', ''),
  })
  const issues = await page.evaluate(() => {
    const t = document.querySelector('canvas').getContext('2d')
    const aux = document.createElement('canvas')
    aux.width = 700
    aux.height = 800
    const g = aux.getContext('2d', { willReadFrequently: true })
    const items = [
      'knell',
      'knight',
      'archer',
      'guard',
      'cantor',
      'captain',
      'priest',
      'marshal',
      'fence',
      'ballista',
      'wisp',
      'mortar',
      'vault',
      'crypt',
      'gate',
      'bell0',
      'bell1',
      'bell2',
      'frost',
      'beacon',
      'well',
      'ranger',
      'warden',
      'hound',
      'pyre',
      'organ',
      'lens',
      'roost',
      'gatehouse',
      'reaper',
      'hexer',
      'rider',
      'bulwark',
      'herald',
    ]
    function show(k, x, y, dir = 2, f = 0, s = 1) {
      t.save()
      t.translate(x, y)
      t.scale(s, s)
      drawPiece(t, k, dir, f)
      t.restore()
    }
    function label(s, x, y) {
      t.textAlign = 'center'
      t.font = '600 19px Georgia'
      t.fillStyle = '#d8d2cb'
      t.fillText(s, x, y)
    }
    for (const [i, dir] of [1, 2, 4, 5, 3, 0].entries()) {
      const x = 150 + i * 298
      show('knell', x, 259, dir, [0, 11, 5, 0, 8, 9][i], 1)
      label(['Knell', 'Blink', 'Glide', 'Turn', 'Wind-up', 'Key strike'][i], x, 285)
    }
    for (const [i, k] of items.slice(1, 8).entries()) {
      const x = [142, 360, 590, 799, 1026, 1275, 1600][i]
      for (let j = 0; j < 3; j++) show(k, x, 552 + j * 220, [1, 4, 6][j], [0, 9, 6][j], i > 3 ? 0.6 : 0.98)
      label(
        [
          'Infantry',
          'Archer',
          'Risen Guard',
          'Grave Cantor',
          'Shield Captain',
          'Siege Priest',
          'Dawn Marshal',
        ][i],
        x,
        1029,
      )
    }
    show('crypt', 220, 1540, 2, 0, 0.77)
    label('Heart Crypt', 220, 1576)
    for (const [i, k] of ['fence', 'ballista', 'mortar', 'wisp', 'vault', 'gate'].entries()) {
      const x = [512, 713, 925, 1122, 1348, 1620][i]
      show(k, x, 1261, 2, 0, [1.29, 0.68, 0.72, 0.58, 0.51, 0.44][i])
      label(
        ['Bone Fence', 'Rib Ballista', 'Ossuary Mortar', 'Wisp Lantern', 'Tithe Vault', 'Gate'][i],
        x,
        1297,
      )
    }
    for (const i of [0, 1, 2]) {
      const x = 515 + i * 216
      show('bell' + i, x, 1540, 2, 0, 0.55)
      label(['Moon', 'Thorn', 'Ember'][i], x, 1576)
    }
    for (let d = 0; d < 5; d++) show('ballista', 1160 + d * 138, 1540, d, 0, 0.54)
    label('Rib Ballista facings', 1435, 1576)
    t.fillStyle = '#eee0ce42'
    for (const y of [312, 1057]) t.fillRect(40, y, 1720, 2)
    const out = []
    for (const k of items) {
      const [w, h] = pieceSize(k)
      const low = (x, y, dx, dy) => g.getImageData(x, y, dx, dy).data.some((v, i) => i % 4 === 3 && v > 95)
      const bad = new Set()
      for (let dir = 0; dir < 8; dir++)
        for (const f of [
          ...Array.from({ length: 48 }, (_, f) => f / 6),
          8,
          9,
          10,
          11,
          ...Array.from({ length: 25 }, (_, f) => 12 + f / 6),
        ]) {
          const animated = [
            'ballista',
            'wisp',
            'mortar',
            'ranger',
            'warden',
            'hound',
            'well',
            'frost',
            'beacon',
            'pyre',
            'organ',
            'lens',
            'roost',
            'reaper',
            'hexer',
            'rider',
            'bulwark',
            'herald',
          ]
          if (
            items.indexOf(k) >= 8 &&
            ![
              'ballista',
              'ranger',
              'warden',
              'hound',
              'reaper',
              'hexer',
              'rider',
              'bulwark',
              'herald',
            ].includes(k) &&
            dir !== 2
          )
            continue
          if (items.indexOf(k) >= 8 && !animated.includes(k) && f >= 4) continue
          g.resetTransform()
          g.clearRect(0, 0, 700, 800)
          g.translate(350, h + 40)
          drawPiece(g, k, dir, f)
          if (!low(350 - w / 2, 50, w, h)) bad.add('empty')
          for (const [name, x, y, a, b] of [
            ['top', 350 - w / 2, 30, w, 21],
            ['left', 350 - w / 2 - 20, 50, 21, h],
            ['right', 350 + w / 2 - 1, 50, 21, h],
            ['base', 350 - w / 2, 49 + h, w, 21],
          ])
            if (low(x, y, a, b)) bad.add(name)
        }
      if (bad.size) out.push([k, ...bad])
    }
    return out
  })
  await page.screenshot({ path: 'reports/pieces.png' })
  await page.evaluate(() => {
    const t = document.querySelector('canvas').getContext('2d')
    t.clearRect(0, 0, 1800, 1600)
    for (const [i, k] of ['frost', 'beacon', 'well', 'ranger', 'warden', 'hound'].entries()) {
      for (const [j, f] of [0, 4.7, 5.9, 13, 14, 14.5].entries()) {
        t.save()
        t.translate(145 + j * 295, [312, 642, 907, 1134, 1388, 1581][i])
        t.scale(0.9, 0.9)
        drawPiece(t, k, [2, 0, 5, 1, 2, 7][j], f)
        t.restore()
      }
    }
  })
  await page.screenshot({ path: 'reports/armory-art.png' })
  await page.evaluate(() => {
    const t = document.querySelector('canvas').getContext('2d')
    t.clearRect(0, 0, 1800, 1600)
    t.font = 'bold 24px Georgia'
    t.textAlign = 'center'
    for (const [j, k] of ['pyre', 'organ', 'lens', 'roost', 'gatehouse'].entries()) {
      t.save()
      t.translate(176 + 360 * j, 375)
      drawPiece(t, k, 2, 0)
      t.restore()
      t.fillStyle = '#ece1c5'
      t.fillText(
        ['Cinder Pyre', 'Dirge Organ', 'Soul Lens', 'Raven Roost', 'Waystone'][j],
        176 + 360 * j,
        421,
      )
    }
    for (const [i, k] of ['reaper', 'hexer', 'rider', 'bulwark'].entries()) {
      const y = [689, 964, 1288, 1562][i]
      for (const [j, f] of [0, 5.2, 6.6, 13, 14, 14.5].entries()) {
        t.save()
        t.translate(142 + j * 295, y)
        t.scale(0.91, 0.91)
        drawPiece(t, k, [2, 0, 5, 1, 2, 7][j], f)
        t.restore()
      }
    }
  })
  await page.screenshot({ path: 'reports/bell-rites-art.png' })
  await page.evaluate(() => {
    const c = document.querySelector('canvas'),
      t = c.getContext('2d')
    t.clearRect(0, 0, c.width, c.height)
    for (const [i, f] of [0, 4.5, 6, 13, 14, 14.5].entries()) {
      t.save()
      t.translate(153 + i * 299, 304)
      drawPiece(t, 'herald', [2, 0, 5, 1, 2, 7][i], f)
      t.restore()
    }
  })
  await page.screenshot({ path: 'reports/eclipse-art.png', clip: { x: 0, y: 0, width: 1800, height: 324 } })
  const props = stripTypeScriptTypes(
    readFileSync('src/painting.ts', 'utf8').split('// Give WebGL')[0] +
      readFileSync('src/props.ts', 'utf8').replace(/^type C =.*$/m, ''),
  )
  await page.addScriptTag({
    content: '{' + props.replace(/^import .*$/gm, '').replaceAll('export ', '') + ';window.drawProp=prop;}',
  })
  const propIssues = await page.evaluate(() => {
    const t = document.querySelector('canvas').getContext('2d')
    t.clearRect(0, 0, t.canvas.width, t.canvas.height)
    const c = document.createElement('canvas')
    c.width = 190
    c.height = 350
    const g = c.getContext('2d', { willReadFrequently: true }),
      bad = []
    for (const [row, k] of [2, 1, 3, 5, 7, 8, 9, 10].entries()) {
      for (let v = 0; v < 5; v++) {
        g.resetTransform()
        g.clearRect(0, 0, 190, 350)
        g.translate(95, 340)
        g.save()
        drawProp(g, k, v)
        g.restore()
        for (const [name, x, y, a, b] of [
          ['top', 0, 0, 190, 1],
          ['left', 0, 0, 1, 350],
          ['right', 189, 0, 1, 350],
          ['base', 0, 349, 190, 1],
        ])
          if (g.getImageData(x, y, a, b).data.some((v, i) => i % 4 === 3 && v > 159)) bad.push([k, v, name])
        const x = 116 + v * 202,
          y = [386, 623, 808, 972, 1148, 1272, 1492, 1574][row]
        t.drawImage(c, x - 95, y - 340)
      }
    }
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 9; j++) {
        const k = [2, 1, 3, 5, 7, 8, 9, 10][i]
        const x = 1140 + j * 72,
          y = [354, 600, 786, 950, 1130, 1251, 1468, 1553][i]
        t.save()
        t.translate(x, y)
        t.scale(0.6, 0.6)
        drawProp(t, k, j % 5)
        t.restore()
      }
    return bad
  })
  issues.push(...propIssues)
  await page.screenshot({ path: 'reports/props.png' })
  console.log(
    issues.length
      ? issues
      : 'Artwork check passed, including sprite clipping for actors, buildings and decor.',
  )
  if (issues.length) process.exitCode = 1
} finally {
  await browser.close()
}
