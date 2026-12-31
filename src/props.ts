import { TAU, oval, rand, shape } from './painting'
type C = CanvasRenderingContext2D
// Build the five atlas variants once. Local coordinates run north from the
// front contact edge. Preserve a dark underside even for the palest capstone.
function ramp(c: C, x: number, y: number, w: number, h: number, colors: string[]) {
  const g = c.createLinearGradient(x, y, x + w, y + h)
  colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col))
  return g
}
function stroke(c: C, d: string, col: string | CanvasGradient, w = 2) {
  c.lineWidth = w
  c.strokeStyle = col
  c.stroke(new Path2D(d))
}
function plate(c: C, x: number, y: number, w: number, h: number, r: number, col: string | CanvasGradient) {
  c.fillStyle = col
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}
function glow(c: C, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = g
  c.fillRect(x - r, y - r, r * 2, r * 2)
}
function block(c: C, x: number, y: number, w: number, h: number, d: number, r: number) {
  const face = ramp(c, x, y, w, 0, ['#716889', '#736b91', '#656087', '#544d74', '#403654'])
  const slab = ramp(c, x, y, w, h, ['#d2bed3', '#aea2c5', '#9c92b7', '#877da7'])
  plate(c, x - 2, y - 2, w + 4, h + d + 4, r + 2, '#211c3a')
  plate(c, x, y + 5, w, h + d - 5, r, face)
  // Chamfered front edge and right shadow.
  plate(c, x + 2, y + h + d - 5, w - 4, 5, 2, '#322e5170')
  plate(c, x + 3, y + h - 4, 3, d - 1, 1, '#b0a1c164')
  plate(c, x + 4, y + 2, w - 4, h + 5, r, '#3d3756')
  plate(c, x, y, w, h + 3, r, '#75688d')
  plate(c, x, y, w, h, r, slab)
  stroke(
    c,
    `M${x + 2} ${y + h - r} v${-h + r * 2} q0 ${-r + 2} ${r} ${-r + 2} h${w - r * 2 - 5}`,
    '#fff3e9b8',
    3,
  )
  stroke(c, `M${x + 5} ${y + h - 3} h${w - 12}`, '#f2d6da55', 2)
  stroke(c, `M${x + w - 2} ${y + r} v${h - r * 2}`, '#40315b4d', 2.8)
}
function bramble(c: C, x: number, y: number, size: number, seed: number) {
  const r = rand(seed + 38)
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  const vine =
    'M-28 0 Q-48 -6 -34 -23 Q-20 -37 -17 -24 Q-12 -10 -25 -14 Q-31 -20 -21 -23 M-34 -1 Q-6 -11 8 0 Q21 3 32 -12'
  stroke(c, vine, '#172438', 5)
  for (let i = 0; i < 21; i++) {
    const a = r() * TAU,
      d = r() * 20
    c.save()
    c.translate(-23 + i * 2.1 + Math.sin(a) * d, -Math.abs(Math.cos(a) * d) - 4)
    c.rotate(a)
    shape(
      c,
      'M0 -10 Q15 1 0 8 Q-12 4 0 -10',
      ['#2a3c53', '#344b57', '#39565d', '#587369'][i % 4],
      '#1b2c3c',
      2,
    )
    stroke(c, 'M-1 -6 L0 1', '#83927b87', 1.8)
    c.restore()
  }
  c.restore()
}
function iron(c: C) {
  // Sparse twisted finials on broken runs of stone.
  c.save()
  c.translate(0, -116)
  for (const y of [-9, -46]) {
    stroke(c, `M-50 ${y} H50`, '#14182c', 9)
    stroke(c, `M-50 ${y - 1.4} H50`, '#495275', 3)
  }
  for (const x of [-37, 0, 37]) {
    c.save()
    c.translate(x, 0)
    c.rotate(x * 0.0024 - 0.025)
    const h = x === 0 ? -82 : -65
    stroke(c, `M0 -1 V${h}`, '#121327', 10)
    stroke(c, `M-1 -1 V${h}`, '#525578', 3)
    c.translate(0, h)
    shape(c, 'M-8 3 L0 -20 L9 3 L0 11Z', '#3a3958', '#12172e', 3)
    shape(c, 'M-6 1 L0 -15 L0 6Z', '#9487a0', '', 0)
    c.restore()
  }
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    stroke(c, 'M0 -11 Q33 -7 29 -29 Q24 -43 13 -32 Q9 -24 18 -23', '#1b1a33', 6)
    stroke(c, 'M0 -13 Q33 -9 28 -31 Q20 -40 14 -31', '#606486', 2)
    c.restore()
  }
  c.restore()
}
function lantern(c: C, blue: boolean) {
  // Black metal lantern with a warm street or mint shrine glass.
  const edge = blue ? '#68e6e0' : '#ffc363',
    hot = blue ? '#dcffec' : '#fff4af'
  shape(c, 'M-23 -9 L-31 -61 L-10 -83 L0 -94 L11 -82 L31 -61 L23 -9Z', '#30293e', '#161429', 5)
  shape(c, 'M-18 -13 L-22 -54 L-5 -48 L-2 -8Z', edge, '#17142c', 3)
  shape(c, 'M0 -9 L1 -48 L21 -54 L17 -13Z', blue ? '#39bcbf' : '#e4923c', '#17142c', 3)
  shape(c, 'M-11 -13 L-14 -49 L-8 -48 L-6 -13Z', hot, '', 0)
  stroke(c, 'M-29 -60 L-4 -52 L29 -60', '#746a89', 4)
  shape(c, 'M-24 -63 L-4 -58 L0 -84Z', '#706582', '', 0)
  shape(c, 'M2 -84 L3 -57 L14 -61Z', '#484266', '', 0)
  stroke(c, 'M-29 -63 L-3 -89', '#a492aa', 2.8)
  oval(c, 0, -91, 6, 7, '#241f37')
  oval(c, -2, -94, 3, 2, '#9f89a4')
  stroke(c, 'M-27 -13 L-3 -7 L25 -13', '#42364d', 5)
  glow(c, 0, -28, 62, blue ? '#65ffd777' : '#ff9a4399')
  glow(c, -5, -30, 30, blue ? '#bbffecbd' : '#ffde7eb3')
}
function wall(c: C, v: number, R: () => number) {
  block(c, -50, -64, 100, 40, 22, 6)
  block(c, -51, -120, 102, 68, 32, 9)
  for (let j = 0; j < 13; j++) {
    const x = -42 + R() * 83,
      y = -111 + R() * 47,
      s = 1 + R() * 4
    oval(c, x, y, s, s * 0.55, '#44326344')
    oval(c, x, y + 1.5, s * 1.15, s * 0.31, '#fae3d766')
  }
  if (v === 1 || v === 3) {
    c.save()
    if (v === 3) {
      c.translate(11, 0)
      c.scale(-1, 1)
    }
    shape(
      c,
      'M-35 -121 L-27 -115 L-33 -101 L-13 -88 L-22 -79 L-8 -69 L-19 -80 L-11 -89 L-28 -103 L-21 -115 L-16 -121Z',
      '#554869',
      '',
      0,
    )
    stroke(c, 'M-34 -120 L-28 -115 L-34 -100 L-15 -88 L-24 -79', '#e5cedd', 2)
    stroke(c, 'M-30 -103 L-18 -107 L-11 -106', '#625078', 2.4)
    c.restore()
  }
  if (v === 2) {
    shape(c, 'M34 -54 L40 -60 L50 -62 L50 -46 L47 -34 L39 -42Z', '#504462', '', 0)
    stroke(c, 'M36 -53 L40 -60 L48 -61', '#ebd4df', 2.5)
    bramble(c, -16, -2, 0.84, 6)
  }
  if (v === 3) iron(c)
  if (v === 4) {
    block(c, -44, -153, 88, 58, 40, 7)
    block(c, -36, -165, 72, 45, 19, 6)
    c.save()
    c.translate(0, -122)
    c.scale(0.82, 0.82)
    lantern(c, true)
    c.restore()
    block(c, -28, -140, 56, 17, 9, 4)
    bramble(c, 21, -2, 0.68, 58)
  }
  if (v === 0) {
    stroke(c, 'M-47 -49 L-36 -45 L-31 -33 L-35 -21 M-33 -34 L-24 -37', '#393052', 3)
    stroke(c, 'M-46 -50 L-37 -46', '#baaac6', 2)
  }
}
function cliff(c: C, v: number, R: () => number) {
  shape(c, 'M-52 -113 L41 -122 L53 -99 L50 -14 L32 0 L-33 -4 L-53 -11Z', '#292640', '#201832', 4)
  for (let j = 0; j < 5; j++) {
    const x = -50 + j * 20,
      h = R() * 18
    shape(
      c,
      `M${x} -86 l22 -11 l-4 ${87 - h} l-10 7 l-8 -8Z`,
      ['#544c71', '#393756', '#5c5576', '#494267', '#393455'][j],
      '#252342',
      2,
    )
    stroke(c, `M${x + 4} -73 v${50 - h}`, '#ad9cbe40', 2)
  }
  shape(
    c,
    'M-51 -127 L3 -132 L48 -124 L52 -69 L32 -57 L23 -62 L11 -50 L-16 -54 L-27 -48 L-52 -59Z',
    '#746c8d',
    '#342e52',
    4,
  )
  stroke(c, 'M-45 -124 L2 -129 L38 -123 M-48 -62 L-27 -53 L-16 -58 L7 -54', '#a79cb7', 3)
  shape(c, 'M-22 -109 L-8 -100 L-13 -85 L15 -73 L-19 -83 L-12 -99Z', '#504665', '', 0)
  for (let j = 0; j < 9; j++) {
    const x = -42 + R() * 80,
      y = -110 + R() * 36
    oval(c, x, y, 6, 4, '#4c486a')
    oval(c, x - 1, y - 2, 6, 3, '#a39cc1')
  }
  if (v % 2) bramble(c, 8, -51, 0.96, v)
}
function winterTree(c: C) {
  // Sycamore silhouette, with the same light striking the north-west bark.
  const boughs = [
    ['M-2 -19 C5 -50 -10 -63 0 -110 Q15 -140 -4 -178', 30],
    ['M-1 -80 Q-11 -107 -51 -144 L-69 -149 L-83 -168', 11],
    ['M-43 -140 Q-58 -172 -51 -199 L-61 -217 L-56 -238', 8],
    ['M-54 -167 L-73 -180 L-84 -208', 6],
    ['M-71 -178 L-72 -199 L-65 -211', 4],
    ['M-83 -159 L-77 -171 L-84 -184', 4],
    ['M0 -119 Q39 -139 44 -170 L66 -193 L80 -194', 13],
    ['M39 -152 L55 -156 L68 -167 L83 -168', 6],
    ['M64 -190 L67 -218 L78 -239', 6],
    ['M66 -214 L47 -233 L48 -254', 4],
    ['M-3 -156 Q-22 -201 -41 -211 L-45 -228 L-35 -251', 11],
    ['M-15 -189 L-11 -219 L-28 -236 L-24 -258', 7],
    ['M-14 -221 L-7 -244 L-10 -257', 4],
    ['M-2 -160 L15 -202 L12 -229 L29 -251 L33 -277', 13],
    ['M15 -202 L35 -208 L41 -226', 8],
    ['M19 -238 L4 -266 L18 -286', 7],
    ['M15 -263 L-1 -275 L-6 -295', 4],
  ] as const
  for (const [path, w] of boughs) stroke(c, path, '#16142a', w + 5)
  for (const [path, w] of boughs) stroke(c, path, w > 9 ? '#493348' : '#39293d', w)
  c.save()
  c.translate(-3, -3)
  for (const [path, w] of boughs) stroke(c, path, w > 8 ? '#885962' : '#715065', w * 0.2)
  c.restore()
  for (const twig of [
    'M-56 -233 L-77 -251 L-84 -267 L-76 -256 L-72 -270 L-73 -250 L-49 -241Z',
    'M-39 -247 L-46 -278 L-59 -294 L-49 -287 L-53 -307 L-41 -279 L-34 -251Z',
    'M-8 -285 L-23 -301 L-29 -320 L-20 -304 L-11 -310 L-16 -301 L-4 -289Z',
    'M31 -268 L45 -289 L53 -318 L50 -285 L63 -292 L41 -275 L38 -262Z',
    'M50 -233 L63 -254 L80 -264 L86 -278 L81 -260 L64 -247 L54 -223Z',
    'M72 -225 L81 -228 L89 -249 L85 -222 L62 -209Z',
    'M79 -190 L90 -203 L89 -195 L83 -187Z',
    'M68 -160 L86 -177 L80 -167 L91 -166Z',
    'M-80 -161 L-90 -193 L-83 -181 L-76 -157Z',
  ])
    shape(c, twig, '#422c40', '#1b182f', 2)
  shape(
    c,
    'M-42 0 L-19 -16 L-16 -59 L-7 -102 L7 -109 L9 -63 L20 -18 L38 -6 L11 -8 L5 -1 L-8 -4 L-18 5 L-20 -6Z',
    '#493348',
    '#191329',
    3,
  )
  shape(c, 'M-32 -4 Q-11 -13 -13 -40 L-3 -87 L-5 -37 L-12 -14 L-19 -9 L-16 -14Z', '#936364', '', 0)
  shape(c, 'M-15 0 Q8 -25 4 -68 L12 -32 L7 -12 L13 -5 L3 -11Z', '#281f35', '', 0)
  stroke(c, 'M-8 -63 Q-1 -44 3 -66 Q6 -84 -3 -80 Q-11 -74 -4 -63', '#231a2f', 4)
  for (const [x, y] of [
    [-59, -220],
    [-70, -195],
    [-39, -240],
    [28, -268],
    [39, -213],
    [66, -221],
    [72, -167],
  ]) {
    c.save()
    c.translate(x, y)
    for (let j = 0; j < 3; j++) {
      c.rotate(2.1)
      shape(c, 'M-3 0 Q-12 -9 -2 -19 Q8 -9 3 -1Z', j === 0 ? '#865069' : '#603b58', '#241c38', 2)
    }
    c.restore()
  }
  bramble(c, 19, -2, 0.64, 6)
}
function cypress(c: C, v: number, R: () => number) {
  const h = 224 + v * 11,
    spread = 1 - (v % 3) * 0.09
  shape(c, 'M-27 0 L-15 -14 L-10 -129 H15 L11 -19 L23 -1 L4 -4 L-4 1Z', '#36273d', '#15172c', 3)
  shape(c, 'M-15 -5 L-8 -23 L-10 -52 L-3 -52 L-2 -24Z', '#765063', '', 0)
  c.save()
  c.scale(spread, 1)
  shape(
    c,
    `M0 ${-h - 32} Q41 ${-h * 0.67} 53 -91 C64 -17 8 -22 0 -28 C-43 -26 -66 -55 -52 -114 Q-31 ${-h * 0.75} 0 ${-h - 32}`,
    '#112337',
    '#10172d',
    5,
  )
  const lights = ['#3f5e67', '#304f60', '#234354', '#1b3147', '#18283e']
  // Lower boughs lie underneath younger growth. Small groups break the rows.
  for (let j = 0; j < 12; j++) {
    const t = j / 12,
      y = -46 - t * (h - 29),
      w = 17 + 41 * Math.pow(1 - t, 0.6) - Math.max(0, 2 - j) * 10
    for (let i = 4; i >= 0; i--) {
      const x = (i - 2) * w * 0.4 + (R() - 0.5) * 9
      c.save()
      c.translate(x, y + (R() - 0.5) * 25 - Math.abs(i - 2) * 8)
      c.rotate((i - 2) * 0.17 + (R() - 0.5) * 0.3)
      c.scale((0.62 + R() * 0.32) * (1 - t * 0.38), 0.61 + R() * 0.43)
      shape(c, 'M0 -51 Q5 -33 14 -12 Q19 8 6 25 L0 20 L-9 26 Q-26 6 -9 -16Z', lights[i], '#101c32', 3)
      shape(
        c,
        'M-2 -35 Q-14 -15 -9 6 L-2 -5 L-6 8 L1 15 L-3 3 L4 -14Z',
        i > 2 ? '#304a5d99' : '#6580866b',
        '',
        0,
      )
      shape(c, 'M5 -20 L12 -2 L7 18 L3 12 L4 3 L1 -5Z', '#101b375c', '', 0)
      c.restore()
    }
  }
  c.restore()
  if (v === 0 || v === 4) bramble(c, 3, -2, 0.67, v)
}
function headstone(c: C, v: number) {
  c.save()
  c.rotate(v % 2 ? 0.11 : -0.06)
  block(c, -42, -35, 84, 22, 12, 5)
  if (v % 3 === 1) {
    shape(c, 'M-11 -11V-76H-35V-96H-11V-121H12V-96H35V-76H12V-11Z', '#625776', '#211d39', 6)
    shape(c, 'M-12 -15V-80H-35V-96H-12V-121H7V-96H31V-80H7V-15Z', '#a99ebb', '#d9c8d3', 2)
    stroke(c, 'M-7 -76 L-7 -96 L-30 -94 M-6 -96 V-117', '#cfc7d8', 2)
    stroke(c, 'M-7 -43 L3 -38 L-3 -31 L-1 -25', '#6b6083', 2.6)
    shape(c, 'M-3 -97 L8 -87 L-3 -77 L-14 -87Z', '#665c80', '#726480', 2)
    shape(c, 'M-3 -93 L3 -87 L-3 -81 L-9 -87Z', '#aba1be', '', 0)
  } else {
    shape(c, 'M-32 -16V-74Q-34 -92 0 -106Q32 -96 32 -74V-16Z', '#5d5979', '#211f3c', 5)
    shape(c, 'M-32 -16V-74Q-34 -90 -5 -103Q23 -93 23 -74V-16Z', '#8887a9', '#c9c1d2', 3)
    shape(c, 'M-24 -21V-72Q-23 -83 -5 -91Q14 -82 14 -72V-21Z', '#646284', '#504764', 3)
    if (v === 2) {
      shape(c, 'M-5 -81 L6 -64 L-4 -48 L-16 -63Z', '#565071', '#b2acc5', 2)
      oval(c, -5, -64, 4, 5, '#9b8fa9')
    } else shape(c, 'M-8 -39V-64H-17V-70H-8V-79H-2V-70H7V-64H-2V-39Z', '#413c5b', '#b2acc5', 1)
    stroke(c, 'M-13 -34 H5 M-10 -29 H2', '#978ca9', 2.2)
    if (v === 3) stroke(c, 'M8 -97 L2 -86 L6 -82 L2 -72', '#473f61', 3)
  }
  c.restore()
  if (v !== 2) bramble(c, v % 2 ? -23 : 19, -1, 0.5, v)
}
function blossom(c: C, x: number, y: number, r: number, hue: number) {
  const petals = ['#af67b7', '#985cac', '#cb78bd', '#8d4ba8', '#a96cb5']
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  for (let i = 0; i < 5; i++) {
    c.rotate(TAU / 5)
    shape(c, 'M0 -3 Q-13 -9 -6 -16 Q7 -23 10 -12 Q11 -5 0 -3Z', petals[(hue + i) % 5], '#472f65', 2)
    if (i > 2) oval(c, -3, -13, 4, 2, '#edadd9')
  }
  oval(c, 0, 0, 5, 5, '#e495c0')
  oval(c, -1, -2, 3, 2, '#ffd6b1')
  c.restore()
}
function shrub(c: C, k: number, v: number, R: () => number) {
  const tall = k === 5
  oval(c, 0, -28, 54, 31, '#171c33')
  if (tall) oval(c, 0, -56, 56, 42, '#171c33')
  for (let i = 0; i < (tall ? 57 : 37); i++) {
    const a = R() * TAU,
      r = Math.sqrt(R()),
      x = Math.cos(a) * r * 53,
      y = Math.sin(a) * r * (tall ? 37 : 23) - (tall ? 51 : 34)
    c.save()
    c.translate(x, y)
    c.rotate(a + 0.8)
    shape(
      c,
      'M0 -17 Q18 3 0 12 Q-18 6 0 -17',
      ['#344568', '#324b5f', '#464a72', '#345469'][i % 4],
      '#16203a',
      3,
    )
    shape(c, 'M0 -14 L0 9 Q-15 8 0 -14', '#6c78a17d', '', 0)
    c.restore()
  }
  const count = tall ? 12 : 7
  for (let i = 0; i < count; i++) {
    const a = R() * TAU,
      r = Math.sqrt(R())
    const x = Math.cos(a) * r * (tall ? 44 : 37),
      y = Math.sin(a) * r * (tall ? 30 : 16) - (tall ? 77 : 48)
    blossom(c, x, y, 0.5 + R() * 0.5, v + i)
  }
}
export function prop(c: C, k: number, v: number) {
  const R = rand(v * 36129 + 871)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  if (k === 1) wall(c, v, R)
  else if (k === 7) cliff(c, v, R)
  else if (k === 2) {
    if (v === 3) winterTree(c)
    else cypress(c, v, R)
  } else if (k === 3) headstone(c, v)
  else if (k === 5 || k === 8) shrub(c, k, v, R)
  else if (k === 9) {
    block(c, -25, -26, 50, 15, 10, 4)
    plate(c, -9, -121, 18, 109, 3, '#18172f')
    plate(c, -6, -119, 6, 102, 2, '#605373')
    for (const y of [-79, -29]) block(c, -13, y, 26, 8, 7, 3)
    stroke(c, 'M1 -57 Q30 -85 23 -98 M1 -57 Q-26 -77 -22 -102', '#24223d', 6)
    c.save()
    c.translate(0, -95)
    lantern(c, false)
    c.restore()
    block(c, -28, -110, 56, 12, 9, 3)
    bramble(c, -12, -2, 0.55, v)
  } else if (k === 10) {
    const x = R() * 12 - 6
    for (let i = 0; i < 12; i++)
      shape(
        c,
        `M${x} -2 q${R() * 35 - 19} ${-R() * 18 - 6} ${R() * 49 - 25} ${-R() * 26 - 14} L${x + R() * 21 - 10} 0Z`,
        ['#314860', '#68758d', '#4c6582', '#283e53'][i % 4],
        '',
        0,
      )
    if (v === 4)
      for (let j = 0; j < 4; j++)
        oval(c, x - 7 + j * 6, -19 - R() * 11, 3, 6, j === 1 ? '#bc8168' : '#875b60')
  }
}
