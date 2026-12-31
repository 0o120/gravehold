// Hand-drawn art for the Gravehold sprite atlas. Coordinates are pre-projected,
// in hundredths of a tile, relative to the footprint's forward contact point.
type Paint = string | CanvasGradient
const sizes: Record<string, [number, number]> = {
  outpost: [260, 360],
  barracks: [352, 390],
  mender: [300, 262],
  siege: [320, 322],
  sapper: [344, 238],
  acolyte: [306, 252],
  inquisitor: [412, 365],
  colossus: [516, 390],
  fort0: [704, 690],
  fort1: [704, 785],
  fort2: [704, 705],
  fort3: [704, 794],
  camp: [311, 260],
  hamlet: [310, 275],
  relicShrine: [260, 287],
  cache: [190, 168],
  arch: [306, 248],
  pyre: [246, 344],
  organ: [246, 336],
  lens: [250, 329],
  roost: [270, 383],
  gatehouse: [242, 310],
  reaper: [344, 252],
  hexer: [270, 258],
  rider: [390, 302],
  bulwark: [270, 226],
  herald: [304, 308],
  knell: [344, 250],
  frost: [240, 325],
  beacon: [255, 328],
  well: [252, 238],
  ranger: [270, 233],
  warden: [360, 260],
  hound: [268, 190],
  knight: [250, 200],
  archer: [220, 200],
  guard: [288, 208],
  cantor: [240, 216],
  captain: [370, 282],
  priest: [306, 300],
  marshal: [462, 362],
  fence: [126, 174],
  crypt: [468, 644],
  vault: [338, 386],
  ballista: [262, 290],
  mortar: [224, 275],
  wisp: [230, 342],
  gate: [458, 450],
  bell0: [344, 400],
  bell1: [344, 400],
  bell2: [344, 400],
}
export function pieceSize(kind: string): [number, number] {
  return sizes[kind] ?? [200, 200]
}

const ink = '#19132d',
  shade = '#363049',
  mint = '#53ffc2',
  pearl = '#fff8cd'
const gold = ['#814323', '#db8125', '#ffe688', '#ffc043', '#ab511b', '#673029', '#f69227']
const bone = ['#c2aca6', '#fff9e4', '#ffedca', '#cfb3a2', '#927881']
const steel = ['#a39baf', '#fff6dc', '#f0e6d8', '#b9adbb', '#716689', '#4e4669']
const purple = ['#34264e', '#7956a3', '#513678', '#311f56', '#201338']
const stone = ['#645d83', '#887da4', '#6e688f', '#514966', '#403653']
const red = ['#af1633', '#ff4b32', '#eb1c33', '#8b1232']
let c: CanvasRenderingContext2D
function gradient(x: number, y: number, w: number, h: number, colors: string[]) {
  const g = c.createLinearGradient(x, y, x + w, y + h)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}
const across = (x: number, w: number, colors: string[]) => gradient(x, 0, w, 0, colors)
const down = (y: number, h: number, colors: string[]) => gradient(0, y, 0, h, colors)
function paint(path: Path2D, fill?: Paint, outline = 0, border: Paint = ink) {
  if (fill) {
    c.fillStyle = fill
    c.fill(path)
  }
  if (outline) {
    c.lineWidth = outline
    c.strokeStyle = border
    c.stroke(path)
  }
}
const p = (d: string, fill?: Paint, w = 0, border?: Paint) => paint(new Path2D(d), fill, w, border)
const l = (d: string, color: Paint, w = 3) => p(d, undefined, w, color)
function oval(x: number, y: number, rx: number, ry: number, fill?: Paint, w = 0, border?: Paint) {
  const path = new Path2D()
  path.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  paint(path, fill, w, border)
}
function box(x: number, y: number, w: number, h: number, r: number, fill: Paint, line = 0, border?: Paint) {
  const path = new Path2D()
  path.roundRect(x, y, w, h, r)
  paint(path, fill, line, border)
}
function move(x = 0, y = 0, rot = 0, sx = 1, sy = sx) {
  c.save()
  c.translate(x, y)
  if (rot) c.rotate(rot)
  if (sx !== 1 || sy !== 1) c.scale(sx, sy)
}
function end() {
  c.restore()
}
function glow(x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  oval(x, y, r, r, g)
}
function gleam(x: number, y: number, r: number, color = pearl) {
  move(x, y, 0, r)
  p('M-1 0 Q0 -0.1 0 -1.35 Q0.08 0 1 0 Q0.08 0.08 0 1.35 Q-0.08 0.1 -1 0', color)
  end()
}
function gauntlet(x: number, y: number) {
  move(x, y, -0.6)
  box(-11, -12, 22, 25, 8, '#43334e', 4.5)
  for (let i = 0; i < 3; i++)
    box(-7, -10 + i * 6, 14, 5, 3, across(-7, 14, ['#b99e8d', '#826c79', '#534154']))
  end()
}
function key() {
  oval(0, 39, 11, 11, undefined, 14)
  oval(0, 39, 11, 11, undefined, 7, across(-13, 26, gold))
  box(-6, -57, 12, 86, 2, across(-6, 12, ['#a9877e', '#664656', '#342642']), 5)
  for (const y of [-43, 21]) box(-9, y, 18, 9, 3, across(-9, 18, gold), 3)
  move(0, -66, 0, 1.21)
  c.translate(0, 66)
  p(
    'M-13 -68 L-6 -69 V-79 H9 V-70 H30 V-53 H20 V-60 H11 V-51 H-7 V-56 H-14 Z',
    gradient(-8, -78, 34, 20, gold),
    5,
  )
  l('M-9 -64 H-2 V-75 H6 M13 -67 H26', pearl, 3.4)
  l('M-3 -55 H6 M23 -56 H27', '#8e4322', 2)
  gleam(7, -70, 6)
  end()
}
function brassLoop(y: number) {
  oval(0, y, 17, 18, undefined, 19)
  oval(0, y, 17, 18, undefined, 10, gradient(-11, y - 17, 23, 34, gold))
  l('M-16 -200 Q-15 -208 -8 -211', pearl, 3)
}
// Idle and gait are loops on [0,4) and [4,8). An action is sampled
// along four continuous intervals (ready, wind, contact, follow-through,
// ready). 8–11 are the original key poses, also used on the art sheet.
function motion(f: number) {
  const p = f >= 12 ? f - 12 : f >= 8 && f <= 10 ? f - 7 : 0
  const k = Math.min(3, Math.floor(p)),
    t = p - k
  const s = t * t * (3 - 2 * t)
  const blend = (ready: number, wind: number, hit: number, rest = ready) => {
    const poses = [ready, wind, hit, rest, ready]
    return poses[k] + (poses[k + 1] - poses[k]) * s
  }
  return {
    blend,
    p,
    wind: blend(0, 1, 0),
    hit: blend(0, 0, 1, 0.33),
    walk: f >= 4 && f < 8,
    phase: f < 8 ? (f % 4) * Math.PI * 0.5 : p * Math.PI * 0.5,
  }
}
function knell(d: number, f: number) {
  const rear = d >= 5,
    side = d === 0 || d === 4,
    { phase, walk, hit, wind, blend, p: action } = motion(f)
  const lean = (side ? 0.14 : 0) + blend(0, -0.21, 0.27, 0.13)
  move(blend(0, -4, 9, 5), Math.sin(phase) * 3 - (walk ? 3 : 0) + blend(0, -5, 4, 2), 0, mirror(d), 1)
  // Spirit tail and trailing ends of the scarf move out of phase.
  move(-5, -50, 0.18 * Math.sin(phase) + (walk ? 0.6 : 0))
  p(
    'M-22 -13 Q-29 10 -10 15 Q-4 17 -12 30 L0 26 Q6 35 -2 43 Q19 34 15 16 L23 21 Q32 5 22 -12 Z',
    down(0, 44, ['#36caa3', '#8fffd4', '#4ce9a9']),
    2.5,
    '#274355',
  )
  p('M-4 4 Q-9 15 3 22 L7 17 L8 24 Q16 10 10 2', '#deffe1')
  end()
  move(-23, -92, (walk ? 0.15 : 0) + Math.cos(phase) * 0.07 + wind * 0.2 + (rear ? -0.17 : 0))
  p(
    'M6 -6 C-28 19 -69 -19 -105 23 L-85 20 L-89 32 Q-75 15 -43 15 Q-8 21 6 7Z',
    down(-4, 31, ['#ffc938', '#ff9600', '#b64714']),
    4.7,
  )
  l('M-21 5 Q-63 -4 -85 10', '#ffdc64', 3.3)
  end()
  move(-24, -91, (walk ? 0.23 : 0) + Math.sin(phase - 0.5) * 0.09 + (rear ? -0.17 : 0))
  p(
    'M12 1 C-15 19 -71 8 -92 60 L-76 51 L-77 64 C-50 36 -19 39 12 13Z',
    down(10, 49, ['#9e391d', '#ed7313', '#ffba00']),
    4.7,
  )
  l('M-16 15 Q-64 26 -79 46', '#ffcb26', 3.5)
  end()
  move(0, -90, lean * 0.34 + Math.sin(phase - 0.72) * (walk ? 0.105 : 0.045))
  p(
    'M-18 -15 Q-35 -3 -42 25 L-61 49 L-42 45 L-37 54 L-19 42 L-8 56 L5 46 L14 58 L24 42 L38 47 L37 34 L51 36 L40 15 L18 -14Z',
    across(-50, 94, purple),
    5.5,
  )
  p(
    'M-54 45 L-39 40 L-35 47 L-19 37 L-7 49 L5 40 L13 49 L24 37 L34 42 L32 32 L45 33 L35 37 L38 47 L24 42 L14 58 L5 46 L-8 56 L-19 42 L-37 54 L-42 45Z',
    '#68ecc2',
  )
  p('M-20 -2 Q-22 19 -44 37 Q-25 32 -14 16 L-17 31 L-6 20 L-6 0', '#8965b6')
  p('M-2 11 L-5 42 L9 31 L19 36 L13 12', '#251842')
  if (rear) {
    l('M-1 16 L0 35 M-8 25 L0 20 L8 25', '#a690ca', 3)
    p('M-42 1 L-15 3 Q-21 29 -54 29 Q-35 17 -42 1Z', down(5, 22, ['#e57804', '#ffba1a']), 3)
  }
  if (!rear) gauntlet(-29, 27)
  end()
  function hand() {
    const dx = blend(47, 38, 63, 53)
    const dy = blend(-65, -111, d === 2 ? -76 : -62, d === 2 ? -78 : -63)
    const contact = d === 2 ? 1.97 : rear ? 0.88 : side ? 1.35 : 1.6
    const a = blend(
      (side ? 0.88 : rear ? 0.42 : 0.58) + Math.cos(phase) * 0.07,
      -0.36,
      contact,
      Math.min(2.01, contact + 0.16),
    )
    l(`M27 -78 L${dx} ${dy}`, ink, 23)
    l(`M27 -78 L${dx} ${dy}`, '#49306c', 15)
    move(dx, dy, a)
    key()
    end()
    gauntlet(dx, dy)
  }
  const handBehind = rear || (action > 0.28 && action < 1.5)
  if (handBehind) hand()
  move(0, -88, lean * 0.5)
  p(
    'M-39 -12 Q-20 -5 27 -10 Q41 -4 31 9 Q6 20 -34 10 Q-44 5 -39 -12Z',
    down(-12, 29, ['#8f3315', '#ff9300', '#ffbc16', '#b95513']),
    4,
  )
  l('M-26 5 Q0 12 26 3', '#ffd136', 3)
  end()
  move(0, -119, lean * 0.75 + Math.cos(phase) * 0.025)
  c.translate(side ? 6 : 0, 119)
  brassLoop(-196)
  box(-13, -182, 27, 18, 5, across(-13, 27, gold), 4)
  p(
    'M-65 -113 Q-53 -123 -48 -146 Q-44 -178 0 -177 Q43 -175 47 -145 Q49 -129 65 -113 L45 -97 L-48 -101Z',
    across(-59, 119, gold),
    6,
  )
  p('M-46 -134 Q-45 -163 -20 -170 L-8 -171 Q-30 -157 -32 -138Z', '#ffda73')
  l('M-39 -151 Q-30 -166 -19 -166', '#fff4ad', 4)
  p('M30 -166 Q48 -152 45 -140 L54 -121 L32 -127 Q38 -149 30 -166', '#6f3330')
  l('M-48 -138 Q-2 -160 49 -135', '#773019', 4)
  l('M-46 -136 Q0 -157 48 -133', '#ffd765', 2.4)
  p(
    'M-66 -112 Q-50 -137 2 -138 Q49 -136 65 -115 L68 -103 Q57 -94 31 -92 L-52 -98 Q-70 -99 -66 -112Z',
    across(-67, 134, gold),
    5,
  )
  l('M-60 -111 Q-43 -133 3 -133 Q24 -132 40 -125', '#ffe880', 4)
  if (!rear) {
    p('M-62 -104 Q-29 -132 21 -124 Q49 -121 64 -103 Q45 -96 21 -93 Q-14 -89 -55 -98Z', '#31182c', 3.5)
    const e = side ? 31 : d === 2 ? 0 : 14
    oval(e, -107, side ? 25 : 30, 15, '#150e23')
    for (const sign of [-1, 1]) {
      const x = e + sign * (side ? 9 : 13)
      glow(x, -107, 15, '#ffad4e6f')
      oval(x, -107, 5.5, f === 11 ? 1.3 : 8.8, '#fff7cc')
    }
    p('M-51 -115 L-35 -122 L-39 -132 L-45 -125 L-48 -127Z', '#241633')
    l('M-35 -123 L-39 -132', '#ffe79e', 1.9)
  } else {
    p('M-65 -112 Q-16 -102 65 -112 L55 -99 Q2 -89 -54 -99Z', across(-64, 128, gold), 3)
    l('M-42 -103 Q-12 -97 20 -101', '#ffce52', 4)
  }
  if (!rear) {
    const crack = 'M8 -175 L22 -161 L14 -151 L29 -144 L26 -134 L37 -123'
    l(crack, '#492327', 8)
    l(crack, mint, 4)
    if (f === 0 || hit > 0.92) gleam(21, -161, 5, '#ecfff7')
  }
  for (const [x, y] of [
    [-18, -151],
    [-24, -141],
    [33, -139],
    [32, -154],
  ])
    oval(x, y, 1.3, 1.8, '#72392580')
  gleam(-32, -159, 5)
  end()
  if (!handBehind) hand()
  end()
}

// Dawn host. The feet, weapon, cloak and pennant each have independent poses.
function footstep(sign: number, phase: number, walk: boolean, skeletal = false, d = 0) {
  const step = walk ? Math.sin(phase) * sign : 0,
    lift = walk ? Math.max(0, Math.cos(phase) * sign) : 0
  const x = sign * 13 + step * (d === 2 || d === 6 ? 3 : 12)
  const y = (d === 0 || d === 4 ? 0 : step * (d >= 5 ? -4 : 4)) - lift * 10
  const shin = `M${sign * 10} -43 L${x} ${y - 14}`
  l(shin, ink, 16)
  l(shin, skeletal ? '#d9c8bd' : '#645064', 8)
  move(x, y, lift * 0.24)
  p('M-6 -19 L6 -18 L13 -11 Q22 -5 13 -2 L-7 -3Z', across(-7, 24, skeletal ? bone : steel), 4)
  l('M-3 -10 L6 -10', '#fff0d8', 2)
  end()
}
function ironShield(x: number, y: number, large = false) {
  move(x, y, 0.13, large ? 1.35 : 1, large ? 1.3 : 1)
  p('M-24 -33 L0 -38 L26 -32 L24 -4 Q25 19 0 38 Q-26 19 -24 -6Z', across(-24, 49, large ? gold : steel), 5.5)
  p(
    'M-18 -27 L0 -31 L19 -26 L18 -4 Q17 15 0 29 Q-18 17 -18 -6Z',
    across(-18, 38, large ? red : ['#d6c6bd', '#fffde9', '#c5b7b6']),
    2,
    '#8c6770',
  )
  if (large) {
    p(
      'M0 -30 L6 -12 L16 -19 L11 -5 L18 2 L7 3 L0 25 L-7 3 L-18 2 L-11 -5 L-16 -19 L-6 -12Z',
      across(-17, 34, gold),
      2,
    )
    oval(0, -3, 7, 8, '#fff3a1', 2, '#ac5725')
  } else {
    p(
      'M-4 -22 H4 L3 -10 L15 -12 V-3 L4 -5 L1 18 L-3 13 L-4 -5 L-15 -3 V-12 L-4 -10Z',
      '#c31031',
      1.5,
      '#991127',
    )
  }
  l('M-20 -29 L-2 -34 M-21 -26 L-21 -14', '#fff9de', 2)
  end()
}
function longsword(x: number, y: number, rot: number) {
  move(x, y, rot)
  p('M-8 -9 L-6 -63 L0 -80 L7 -65 L8 -8Z', across(-8, 16, steel), 4)
  l('M-1 -22 V-63', '#fffde8', 2.5)
  box(-14, -16, 28, 7, 3, across(-14, 28, gold), 3)
  box(-4, -10, 8, 27, 3, '#7d5057', 3)
  oval(0, 17, 6, 5, '#ffbe47', 2.8)
  end()
}
function pennant(phase: number, walk: boolean) {
  move(0, -126, Math.sin(phase) * 0.14 + (walk ? -0.19 : 0))
  p('M3 8 Q9 -25 -13 -30 C-32 -37 -42 -24 -62 -32 Q-56 -11 -34 -12 Q-7 -19 -6 8Z', down(-34, 39, red), 4)
  l('M-50 -26 Q-31 -24 -21 -27 Q-9 -30 -4 -22', '#ff7761', 3)
  p('M-57 -23 Q-47 -11 -24 -18 L-32 -14 Q-54 -7 -57 -23', '#8d1435')
  end()
}
function helmet(d: number, royal = false) {
  const rear = d >= 5,
    side = d === 0 || d === 4,
    offset = d === 2 || d === 6 ? 0 : side ? 13 : 7
  p(
    'M-32 -101 C-32 -141 31 -142 31 -101 L29 -76 Q12 -63 -23 -72 Q-35 -75 -32 -101Z',
    across(-34, 67, steel),
    5.3,
  )
  p(
    'M-29 -102 Q-29 -125 0 -127 Q24 -125 28 -104 Q6 -119 -29 -102',
    down(-127, 24, ['#fffceb', '#e1d8d1', '#a297ab']),
  )
  l('M-26 -107 Q-24 -119 -10 -122', '#fff6da', 4)
  l('M-29 -96 Q0 -112 30 -96', '#766178', 3)
  if (!rear) {
    move(offset, -93, 0, side ? 0.78 : 1, 1)
    p('M-29 -2 Q0 -12 30 -3 L28 12 L-25 12Z', ink, 2)
    for (const x of [-12, 12]) oval(x, 4, 3.2, 5, '#ffdb84')
    p('M-26 10 L1 7 L29 9 L27 24 L3 30 L-21 24Z', across(-26, 55, steel), 3.4)
    for (let x = -11; x <= 18; x += 7) l(`M${x} 13 v8`, shade, 3)
    l('M-29 -3 Q1 -13 28 -4', royal ? '#ffd236' : '#fffbe6', 4)
    l('M2 -5 V7', royal ? '#ffc332' : '#cbad90', 4)
    end()
  } else {
    l('M-29 -91 Q0 -79 29 -91 M-28 -80 Q0 -68 27 -80', shade, 3)
    for (const x of [-20, 0, 20]) oval(x, -81 - x * x * 0.01, 2.7, 2.7, pearl)
  }
  if (royal) {
    p(
      'M-35 -119 L-17 -112 L-7 -121 L2 -109 L17 -122 L19 -110 L32 -118 L28 -98 Q-2 -111 -31 -98Z',
      across(-32, 64, gold),
      3,
    )
    gleam(-10, -110, 6)
  }
}
function dawn(d: number, f: number, large = false) {
  const rear = d >= 5,
    { phase, walk, wind, blend, p: action } = motion(f)
  move(0, 0, 0, d >= 3 && d <= 5 ? -1 : 1, 1)
  for (const s of [-1, 1]) footstep(s, phase, walk, false, d)
  move(
    blend(0, -4, 6, 2),
    (walk ? Math.cos(phase * 2) * 3 : Math.sin(phase) * 2) + wind * 3,
    blend(0, -0.065, 0.095, 0.04) + (walk ? Math.sin(phase) * 0.035 : 0),
  )
  p('M-19 -86 Q-38 -66 -45 -25 L-31 -29 L-6 -18 L26 -31 L19 -80Z', across(-45, 64, red), 4)
  p('M-20 -73 L21 -73 L26 -32 L-7 -22 L-28 -33Z', across(-25, 50, steel), 4)
  l('M-23 -44 Q-4 -40 22 -46', '#59384b', 7)
  box(-4, -47, 12, 10, 2, '#d48727', 2)
  if (rear)
    p('M-21 -77 Q-16 -41 -33 -23 L-12 -27 L5 -17 L29 -22 L17 -73Z', across(-31, 60, large ? red : steel), 4)
  const weapon = () => {
    const x = blend(35, 20, 28, 32),
      y = blend(-52 + (walk ? Math.sin(phase) * 6 : 0), -74, -55, -52)
    longsword(
      x,
      y,
      blend(0.47 + Math.sin(phase) * 0.11, -0.5, rear ? 0.86 : d === 2 ? 2.05 : 1.48, rear ? 1.14 : 1.85),
    )
    oval(x, y, 10, 10, across(x - 10, 20, steel), 4)
  }
  const out = action >= 1.5 && action < 3.35
  if (!out) weapon()
  for (const s of [-1, 1]) {
    move(s * 26, -62, s * 0.39)
    box(-12, -16, 24, 30, 10, across(-14, 27, steel), 4)
    l('M-11 4 Q0 11 11 4', large ? '#e29625' : '#725264', 4)
    end()
  }
  const shield = () => {
    const x = blend(-12, large ? 12 : 0, large ? 17 : -24, -15) + (rear ? -21 : 0)
    if (rear) {
      move(x, -52, -0.15, 0.68, 1)
      ironShield(0, 0, large)
      p('M-9 -27 Q7 -30 22 -26 L23 6 L3 33 L-5 21Z', across(-9, 32, stone), 3)
      l('M-2 -18 Q-9 0 1 12', '#ab7957', 6)
      end()
    } else
      ironShield(
        x,
        blend((large ? -53 : -44) - (walk ? Math.sin(phase) * 4 : 0), -58, large ? -51 : -46, -49),
        large,
      )
  }
  if (rear) shield()
  pennant(phase, walk)
  helmet(d, large)
  if (!rear) shield()
  if (out) weapon()
  end()
  end()
}
function skull(x: number, y: number, size: number, back = false, blue = false) {
  move(x, y, 0, size)
  const face = blue ? ['#65bbb9', '#fffdf0', '#c8f9e0', '#61c5bd', '#369bae'] : bone
  p('M-24 9 C-49 -37 38 -50 31 -3 Q32 13 19 14 L16 27 Q8 33 -9 29 L-12 21Z', across(-28, 60, face), 5)
  l('M-22 -11 Q-16 -25 0 -25', pearl, 3)
  if (!back) {
    for (const s of [-1, 1]) {
      oval(5 + 13 * s, 1, 9, 11, ink)
      if (blue) oval(5 + 13 * s, 2, 3.8, 5, mint)
    }
    p('M3 9 L9 16 L-1 16Z', shade)
    for (let i = -5; i < 15; i += 6) l(`M${i} 23 v7`, shade, 2.7)
    l('M-12 -27 L-3 -19 L-8 -13', '#9a8c98', 2.8)
  }
  end()
}
function fence(vertical: boolean) {
  if (vertical) {
    box(-9, -125, 18, 115, 8, across(-9, 18, bone), 4)
    for (const y of [-99, -75, -51, -27]) {
      box(-14, y - 46, 26, 43, 11, across(-14, 26, bone), 4)
      box(-16, y - 25, 30, 12, 4, across(-16, 30, stone), 3)
      if (y === -99 || y === -27) skull(0, y - 43, 0.53)
    }
    return
  }
  move(0, -27)
  for (const s of [-1, 1]) {
    move(s * 39, -26, s * 0.08)
    box(-7, -39, 14, 73, 5, across(-7, 14, bone), 4)
    for (const y of [-16, 18]) box(-9, y, 18, 9, 2, across(-9, 18, stone), 3)
    end()
  }
  for (const y of [-28, -8]) box(-54, y, 108, 13, 6, down(y, 13, bone), 4)
  for (const x of [-18, 1, 20]) {
    move(x, -15, Math.sin(x) * 0.12)
    p('M-5 28 L-4 -21 Q-16 -35 -6 -37 L0 -34 C11 -42 16 -30 4 -21 L5 25 L0 31Z', across(-7, 14, bone), 3)
    l('M-1 -19 V11', pearl, 1.8)
    end()
  }
  for (const x of [-39, 39]) skull(x, -61, 0.55)
  end()
}
function base(r: number, y: number, h: number, glint = false) {
  move(0, y, 0, r / 100, 1)
  p(`M-99 ${-h} H99 V-30 L62 -1 H-62 L-99 -30Z`, across(-100, 200, stone), 5)
  for (const s of [-1, 1]) {
    l(`M${61 * s} ${-h} V-4 M${94 * s} ${-h} V-29`, '#362b51', 4)
    l(`M${58 * s} ${-h} V-6`, '#a295ae', 3)
  }
  move(0, -h)
  p(
    'M-99 -30 L-62 -56 H62 L99 -30 V9 L62 34 H-62 L-99 9Z',
    down(-57, 90, ['#807498', '#bcaabc', '#8d80a0']),
    4,
  )
  l('M-94 5 L-61 28 H57 L90 7', glint ? '#ffc74b' : '#dec8cd', 3.5)
  l('M-93 -25 L-60 -51 H55', '#d4c7cf', 3)
  end()
  end()
}
function ballista(d: number, f: number) {
  base(91, 0, 56)
  base(73, -26, 61)
  box(-33, -148, 66, 95, 9, across(-33, 66, ['#4b3041', '#99583d', '#542c32']), 5)
  for (const y of [-84, -123]) box(-37, y, 74, 16, 6, across(-36, 72, steel), 4)
  oval(0, -139, 45, 32, down(-169, 59, stone), 5)
  oval(0, -145, 36, 21, across(-36, 72, gold), 4)
  move(0, -154, 0, 1, 0.82)
  c.rotate(((d - 6) * Math.PI) / 4)
  const { blend, p: action } = motion(f)
  c.translate(0, blend(0, -3, 16, 7))
  box(-14, -67, 28, 136, 6, across(-16, 32, ['#7e4434', '#d89954', '#7f4736', '#4a2941']), 5)
  box(-4, -73, 8, 125, 2, shade, 2)
  box(-23, 49, 46, 20, 7, across(-23, 46, gold), 4)
  const drawn = blend(31, 44, -33, 2)
  l(`M-96 -9 L0 ${drawn} L96 -9`, ink, 6)
  l(`M-96 -9 L0 ${drawn} L96 -9`, '#edcac0', 2.5)
  for (const s of [-1, 1]) {
    move(0, 0, blend(0, 0.18, -0.15, 0.05) * s, s, 1)
    p('M0 -68 Q74 -83 99 0 Q92 -11 77 -12 Q52 -50 2 -40Z', down(-71, 68, bone), 5)
    l('M15 -65 Q62 -68 83 -30', pearl, 4.5)
    for (let i = 0; i < 3; i++) {
      move(19 + 28 * i, -53 + 6 * i * i, 0.25 + i * 0.33)
      box(-6, -14 + i, 12, 28 - i * 3, 4, across(-7, 14, gold), 3)
      end()
    }
    end()
  }
  if (action < 1.65 || action > 3.55) {
    move(0, drawn - 38)
    box(-4, -47, 8, 85, 2, '#ffeeca', 3)
    p('M-3 -68 L-20 -31 L0 -39 L20 -31 L3 -68Z', across(-18, 39, steel), 4)
    end()
  }
  end()
}

// Cut stone, shingles and high lancets, shared across the sanctuary architecture.
function ashlar(x: number, y: number, w: number, h: number, lit = false) {
  box(
    x,
    y,
    w,
    h,
    Math.min(7, w / 5),
    down(y, h, lit ? ['#ffc898', '#c58975', '#856078'] : ['#aaa1bf', '#76698d', '#534864']),
    3.6,
    '#332744',
  )
  l(`M${x + 4} ${y + h - 5} v${7 - h} h${w - 8}`, lit ? '#ffda9a' : '#c0b5cd', 2)
  l(`M${x + w - 4} ${y + 5} v${h - 9} h${8 - w}`, lit ? '#8b5c5f' : '#544160', 2)
}
function stair(x: number, y: number, w: number, lit = false) {
  move(x, y)
  for (let i = 0; i < 3; i++) {
    const top = -19 - i * 27
    const width = w - i * 15
    ashlar(-width / 2, top, width, 20, lit)
    for (let j = 0; j < 4; j++) {
      const left = -width / 2 + (j * width) / 4
      p(
        `M${left} ${top} l9 -19 h${width / 4 - 4} l-5 19Z`,
        down(top - 19, 19, lit ? ['#ffdb95', '#ffe5a5'] : ['#837da2', '#c1b4cb']),
        2,
        '#695471',
      )
    }
  }
  end()
}
function lancet(x: number, y: number, width: number, height: number, lit: boolean) {
  move(x, y, 0, width / 100, height / 180)
  const arch = 'M-47 0 V-98 Q-47 -145 0 -178 Q47 -145 47 -98 V0Z'
  p(arch, '#362941', 18)
  p(
    arch,
    lit
      ? down(-162, 162, ['#c47232', '#ffbb43', '#fff19d', '#ffb440'])
      : down(-160, 160, ['#181930', '#3f334f', '#2b1e3c']),
    7,
    '#a88d9e',
  )
  l('M-42 -7 V-93 Q-42 -141 0 -169 Q42 -141 42 -93 V-7', '#624160', 5)
  l('M0 -4 V-92 Q-11 -114 -39 -121 M0 -92 Q14 -112 39 -122 M-44 -48 H44', '#4c3245', 9)
  l('M3 -4 V-93 M-42 -51 H43', '#b17b65', 3)
  p('M0 -146 L16 -126 L0 -106 L-16 -126Z', '#ffdc68', 7, '#754354')
  ashlar(-59, -8, 118, 19)
  end()
}
function pillar(x: number, y: number, w: number, h: number) {
  move(x, y, 0, w / 60, 1)
  const H = h - 34
  for (let i = 0; i < Math.ceil(H / 42); i++) {
    const a = H / Math.ceil(H / 42)
    ashlar(-22, -19 - (i + 1) * a, 44, a + 1)
  }
  box(-17, -H, 9, H - 27, 4, '#a699b5', 2, '#675578')
  box(8, -H, 10, H - 27, 4, '#453958')
  ashlar(-30, -28, 60, 28)
  ashlar(-26, -41, 52, 17)
  ashlar(-30, -h, 60, 24)
  p(`M-30 ${-h} l8 -20 h44 l8 20Z`, '#bcb3cb', 3.5)
  end()
}
// A clipped quadrilateral roof with alternating rows of rounded slate tiles.
function roof(cx: number, top: number, w0: number, w1: number, h: number, drift = 0, colors = purple) {
  move(cx, top)
  const outline = `M${-w0 / 2} 0 H${w0 / 2} L${w1 / 2 + drift} ${h} H${-w1 / 2 + drift}Z`
  p(outline, '#201b3f', 8)
  c.save()
  c.clip(new Path2D(outline))
  const rows = Math.ceil(h / 24)
  for (let i = rows - 1; i >= 0; i--) {
    const y = (h * i) / rows
    const w = w0 + (w1 - w0) * ((i + 1) / rows)
    const tiles = Math.ceil(w / 27)
    for (let k = 0; k <= tiles; k++) {
      const left = -w / 2 + (drift * (i + 1)) / rows + ((k - (i % 2) / 2) * w) / tiles
      const sw = w / tiles + 1
      const variation = Math.sin(i * 419 + k * 103) > 0.2
      box(
        left,
        y - 11,
        sw,
        h / rows + 13,
        8,
        down(
          y - 4,
          h / rows + 6,
          variation ? [colors[0], colors[2], colors[1]] : [colors[4] ?? colors[0], colors[3], colors[2]],
        ),
        2.7,
        '#231936',
      )
      if (variation) l(`M${left + 4} ${y + 9} v5 q3 5 10 4`, '#aa84c1', 1.6)
    }
  }
  p(outline, across(-w1 / 2, w1, ['#d3a6de30', '#00000000', '#120f3355']))
  c.restore()
  l(outline, ink, 5)
  l(`M${-w0 / 2} 0 L${-w1 / 2 + drift} ${h}`, '#ad91c3', 5.5)
  end()
}
function spire(x: number, y: number, w: number, h: number) {
  move(x, y)
  roof(0, -h, 5, w, h)
  ashlar(-w / 2 - 2, -5, w + 4, 14)
  l(`M0 ${-h} V-5`, '#b89fbe', 3)
  oval(0, -h - 4, 8, 9, across(-8, 16, gold), 3)
  end()
}
function finial(x: number, y: number, s = 1) {
  move(x, y, 0, s)
  p(
    'M-7 0 V-29 L-20 -25 L-29 -36 L-21 -46 L-7 -42 L-12 -54 L0 -70 L12 -54 L7 -42 L21 -46 L29 -36 L20 -25 L7 -29 V0Z',
    across(-29, 58, steel),
    5,
  )
  p('M0 -48 L9 -36 L0 -24 L-9 -36Z', mint, 3)
  end()
}
function crypt(f: number) {
  const flicker = Math.sin((f * Math.PI) / 2)
  box(-207, -321, 414, 278, 20, down(-321, 276, stone), 6)
  // Side chapels.
  for (const s of [-1, 1]) {
    move(s * 151, -71)
    box(-68, -312, 136, 303, 8, across(-68, 136, stone), 5)
    for (let j = 0; j < 9; j++) {
      for (let k = 0; k < 2; k++) ashlar(-65 + k * 65, -45 - j * 31, 65, 32)
    }
    lancet(0, -60, 78, 170, true)
    glow(0, -111, 107, '#ff973329')
    stair(0, -1, 115)
    roof(0, -392, 86, 145, 143)
    ashlar(-76, -265, 152, 21)
    for (const u of [-1, 1]) {
      pillar(u * 50, -28, 38, 245)
      spire(u * 50, -275, 46, 101)
    }
    end()
  }
  roof(0, -510, 170, 309, 252)
  for (let i = -2; i <= 2; i++) ashlar(i * 35 - 17, -522, 35, 25)
  for (const s of [-1, 1]) {
    pillar(s * 127, -69, 55, 356)
    spire(s * 127, -426, 71, 129)
  }
  p('M-122 -46 V-313 L0 -479 L122 -313 V-46Z', across(-121, 242, stone), 7)
  for (let i = 0; i < 10; i++) {
    for (let j = 0; j < 4; j++) ashlar(-114 + j * 57, -87 - i * 29, 57, 30)
  }
  l('M-131 -298 L0 -491 L131 -298', ink, 37)
  l('M-131 -298 L0 -491 L131 -298', '#61577f', 28)
  l('M-131 -303 L0 -496 L131 -303', '#c5b7cc', 13)
  l('M-131 -306 L0 -499 L131 -306', '#efe1da', 4)
  finial(0, -486, 1.6)
  for (const s of [-1, 1]) {
    pillar(s * 104, -39, 48, 295)
    finial(s * 104, -348, 0.8)
  }
  p(
    'M-74 -86 V-207 Q-74 -273 0 -322 Q74 -273 74 -207 V-86Z',
    down(-282, 179, ['#230e2c', '#392344', '#594364']),
    17,
  )
  l('M-78 -86 V-207 Q-78 -273 0 -329 Q78 -273 78 -207 V-86', '#ad9ab8', 12)
  l('M-66 -86 V-207 Q-66 -263 0 -305 Q66 -263 66 -207 V-86', '#8f5a52', 6)
  lancet(0, -93, 101, 184, true)
  stair(0, -3, 188, true)
  for (const s of [-1, 1]) {
    pillar(s * 66, -70, 32, 147)
    glow(s * 54, -138, 75, '#ff8a294a')
  }
  // The soul sealed in the rose window.
  oval(0, -365, 48, 49, across(-46, 92, gold), 6)
  oval(0, -365, 37, 39, '#15203b', 5)
  for (let i = 0; i < 8; i++) {
    move(0, -365, (i * Math.PI) / 4)
    p('M0 -35 L9 -22 L0 -9 L-9 -22Z', '#61dec6', 2)
    end()
  }
  glow(0, -365, 88 + flicker * 8, '#1bffc555')
  p('M0 -340 C-56 -385 -8 -395 0 -374 C14 -396 50 -370 0 -340Z', '#adffdb', 3, '#31bcba')
  gleam(-9, -374, 8, '#fff')
  glow(0, -141, 135 + flicker * 12, '#ffbf383a')
}
export function drawPiece(ctx: CanvasRenderingContext2D, kind: string, dir: number, frame: number): void {
  c = ctx
  c.save()
  c.lineJoin = 'round'
  c.lineCap = 'round'
  switch (kind) {
    case 'pyre':
      cinderPyre(frame)
      break
    case 'organ':
      dirgeOrgan(frame)
      break
    case 'lens':
      soulLens(frame)
      break
    case 'roost':
      ravenRoost(frame)
      break
    case 'gatehouse':
      waystone(frame)
      break
    case 'reaper':
      veilReaper(dir, frame)
      break
    case 'hexer':
      paleHexer(dir, frame)
      break
    case 'rider':
      duskRider(dir, frame)
      break
    case 'bulwark':
      sunBulwark(dir, frame)
      break
    case 'outpost':
      watchLamp(frame)
      break
    case 'barracks':
      boneHall(frame)
      break
    case 'mender':
      healer(dir, frame, false)
      break
    case 'acolyte':
      healer(dir, frame, true)
      break
    case 'siege':
      thrower(dir, frame)
      break
    case 'sapper':
      hammerman(dir, frame, false)
      break
    case 'colossus':
      hammerman(dir, frame, true)
      break
    case 'inquisitor':
      inquisitor(dir, frame)
      break
    case 'fort0':
    case 'fort1':
    case 'fort2':
    case 'fort3':
      stronghold(Number(kind[4]), frame)
      break
    case 'camp':
    case 'hamlet':
    case 'cache':
    case 'arch':
    case 'relicShrine':
      landmark(kind, frame)
      break
    case 'herald':
      dawnHerald(dir, frame)
      break
    case 'frost':
      frostSpire(frame)
      break
    case 'beacon':
      beacon(frame)
      break
    case 'well':
      spiritWell(frame)
      break
    case 'ranger':
      ranger(dir, frame)
      break
    case 'warden':
      warden(dir, frame)
      break
    case 'hound':
      hound(dir, frame)
      break
    case 'knell':
      knell(dir, frame)
      break
    case 'knight':
      dawn(dir, frame)
      break
    case 'archer':
      archer(dir, frame)
      break
    case 'guard':
      guard(dir, frame)
      break
    case 'cantor':
      cantor(dir, frame)
      break
    case 'captain':
      move(0, 0, 0, 1.44)
      dawn(dir, frame, true)
      end()
      break
    case 'priest':
      priest(dir, frame)
      break
    case 'marshal':
      marshal(dir, frame)
      break
    case 'fence':
      if (dir === 1) fence(true)
      fence(dir === 0)
      break
    case 'ballista':
      ballista(dir, frame)
      break
    case 'crypt':
      crypt(frame)
      break
    case 'vault':
      vault(frame)
      break
    case 'mortar':
      mortarTower(frame)
      break
    case 'wisp':
      wispTower(frame)
      break
    case 'gate':
      gate()
      break
    case 'bell0':
    case 'bell1':
    case 'bell2':
      bellArch(Number(kind[4]), frame)
      break
  }
  c.restore()
}

function fire(x: number, y: number, frame: number, s: number, warm = false) {
  move(x, y, 0, s)
  const a = warm ? '#e93319' : '#0a956b',
    b = warm ? '#ffb526' : '#2fedac',
    n = frame % 4
  glow(0, -22, 64, b + '80')
  move(0, 0, Math.sin((n * Math.PI) / 2) * 0.145)
  p(
    'M-4 0 C-35 -5 -9 -35 -18 -42 C-11 -41 -9 -37 -9 -28 C4 -43 -4 -57 14 -70 C-4 -43 29 -40 15 -22 Q19 -26 23 -35 Q28 5 -4 0Z',
    down(-55, 54, [b, b, a]),
    2,
    a,
  )
  p('M0 0 Q-15 -8 -7 -22 Q-5 -18 -1 -19 Q6 -26 2 -40 Q23 -4 0 0Z', warm ? '#fff694' : '#d8fff4')
  glow(1, -11, 16, warm ? '#ffe99490' : '#cffffba6')
  end()
  oval(16 + n, -49 - n * 7, 3.5 - n / 2, 5.4 - n / 2, b)
  end()
}
function sunEmblem(x: number, y: number, s: number) {
  move(x, y, 0, s)
  p(
    'M0 -39 L7 -14 L24 -26 L14 -8 L34 0 L14 6 L24 22 L6 15 L0 37 L-7 15 L-23 23 L-14 6 L-34 0 L-15 -7 L-24 -25 L-7 -14Z',
    across(-29, 58, gold),
    3.5,
    '#77273b',
  )
  oval(0, 0, 13, 13, '#ffdb60', 3, '#a9482b')
  oval(-3, -4, 6, 5, pearl)
  end()
}
function bellArch(style: number, f: number) {
  const accent = ['#bca8f2', '#97da93', '#ff9d66'][style]
  const curve = [
    'M-105 -190 A105 113 0 0 1 105 -190',
    'M-105 -190 Q-91 -276 0 -316 Q91 -276 105 -190',
    'M-105 -190 L-90 -267 L0 -300 L90 -267 L105 -190',
  ][style]
  const motion = Math.sin((f * Math.PI) / 2)
  base(134, -13, 60)
  stair(0, -3, 198, true)
  for (const s of [-1, 1]) {
    pillar(105 * s, -36, 85, 168)
    if (style === 1) {
      move(105 * s, -70, 0, s, 1)
      l('M-13 10 Q65 -27 28 -126 Q16 -142 45 -178', '#1c1830', 12)
      l('M-13 10 Q65 -27 28 -126 Q16 -142 45 -178', '#7c6a69', 5)
      p('M20 -75 L50 -102 L37 -65 L20 -54 M23 -120 L4 -146 L25 -136 M16 -27 L45 -54 L46 -38Z', '#7e996b', 3)
      end()
    }
  }
  l(curve, ink, 58)
  l(curve, gradient(-110, -265, 220, 67, stone), 48)
  l(curve, '#a795b4', 29)
  l(curve, down(-303, 113, ['#877498', '#554c74']), 18)
  for (const s of [-1, 1]) {
    ashlar(s * 105 - 39, -227, 78, 32)
    if (style === 2) {
      pillar(s * 115, -197, 52, 106)
      fire(s * 115, -317, f, 0.81, true)
    } else {
      finial(s * 106, -223, 0.79)
      move(80 * s, -263, 0.68 * s)
      ashlar(-8, -26, 16, 52)
      end()
    }
  }
  box(-85, -235, 170, 20, 7, down(-235, 20, ['#b1784e', '#743d38', '#361d35']), 5)
  box(-8, -261, 16, 76, 3, across(-8, 16, gold), 4)
  // Contrasting crowns stay distinct at district zoom.
  if (style === 0) {
    p('M23 -374 C-55 -389 -51 -290 29 -321 C-3 -325 -16 -356 23 -374Z', across(-35, 55, steel), 5)
    gleam(20, -349, 13, accent)
  } else if (style === 1) {
    p('M0 -373 L15 -345 L45 -359 L32 -328 L0 -305 L-32 -328 L-45 -359 L-15 -345Z', across(-39, 80, stone), 5)
    p('M0 -358 L13 -336 L0 -315 L-13 -336Z', accent, 3)
  } else {
    sunEmblem(0, -321, 1.38)
    fire(0, -323, f, 0.76, true)
  }
  oval(0, -291, 22, 23, across(-22, 44, steel), 5)
  oval(0, -291, 13, 13, accent, 4)
  glow(0, -174, 128 + motion * 10, '#ffbc3366')
  move(0, -228, motion * 0.04)
  oval(0, 21, 14, 16, undefined, 15)
  oval(0, 21, 14, 16, undefined, 8, across(-14, 28, gold))
  oval(0, 109, 12, 20, across(-12, 24, gold), 4)
  p(
    'M-60 93 Q-39 80 -39 45 Q-36 23 0 23 Q38 23 39 45 Q40 78 59 93 L60 103 Q0 127 -60 103Z',
    across(-60, 120, gold),
    6,
  )
  l('M-38 46 Q-3 59 39 46 M-47 80 Q-2 95 48 80 M-57 94 Q0 116 56 94', '#803b21', 5)
  l('M-38 43 Q-3 56 39 43 M-47 77 Q-2 92 48 77 M-57 91 Q0 113 56 91', '#ffda69', 3.8)
  l('M-19 35 Q-27 46 -28 71', pearl, 6)
  gleam(-25, 49, 13)
  end()
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      move(s * (118 + (i % 2) * 17), -18 - i * 17, s * (i - 1) * 0.65)
      p('M0 -26 L20 -4 L3 17 L-21 -5Z', down(-31, 48, ['#7760a4', '#272345']), 3)
      p('M0 -18 L8 -5 L1 7 L-10 -5Z', accent)
      end()
    }
  }
}
function gate() {
  for (const s of [-1, 1]) {
    pillar(s * 146, -16, 138, 232)
    pillar(s * 146, -62, 113, 289)
    spire(s * 146, -332, 138, 81)
    move(s * 148, -249)
    p('M-44 -24 H44 V106 L2 152 L-44 106Z', across(-44, 88, red), 6)
    l('M-37 -13 V102 L1 139 L37 102 V-13', '#ffc34d', 4)
    sunEmblem(0, 48, 1.12)
    end()
  }
  l('M-132 -218 Q0 -422 132 -218', ink, 68)
  l('M-132 -218 Q0 -422 132 -218', '#695776', 57)
  l('M-132 -225 Q0 -429 132 -225', '#b8a2bc', 27)
  l('M-132 -225 Q0 -429 132 -225', '#655571', 9)
  oval(0, -325, 53, 52, across(-53, 106, gold), 6)
  oval(0, -325, 42, 43, '#9b1434', 4)
  sunEmblem(0, -325, 1.11)
  glow(0, -324, 94, '#ff8f3640')
}

function wispTower(f: number) {
  const { wind, hit, phase } = motion(f)
  const n = Math.sin(phase)
  base(92, -1, 70)
  pillar(0, -34, 112, 121)
  box(-34, -134, 68, 91, 10, '#213443', 5)
  p('M0 -123 L23 -85 L0 -55 L-22 -85Z', down(-120, 61, ['#1a6c7d', mint]), 3)
  p('M0 -104 L9 -86 L0 -70 L-9 -86Z', '#d1ffde')
  base(81, -120, 55, true)
  for (const s of [-1, 1]) {
    move(s * 65, -148, s * 0.06)
    box(-8, -76, 16, 79, 7, across(-8, 16, steel), 4)
    oval(0, -70, 12, 14, across(-11, 22, gold), 4)
    end()
  }
  fire(0, -198, f, 1.45)
  fire(37, -200, f, 0.8)
  fire(-33, -200, f, 0.9)
  glow(0, -211, 93, '#5dffb75a')
  skull(0, -203 + n * 4, 1.73, false, true)
  glow(0, -189, 77, hit > 0.65 ? '#4bffd9e0' : '#4bffd93f')
  for (let i = 0; i < 3; i++) {
    const a = i * 2.0944 + phase
    const x = Math.cos(a) * (88 - 45 * wind),
      y = -211 + Math.sin(a) * 47
    glow(x, y, 24, '#37ffabac')
    oval(x, y, 4.5, 5.5, '#eaffed')
  }
}
function mortarTower(f: number) {
  const { wind, hit, p: action } = motion(f)
  base(96, -1, 66)
  base(85, -29, 58, true)
  move(0, -70, -hit * 0.08)
  box(-81, -84, 162, 76, 21, across(-81, 162, stone), 6)
  for (const s of [-1, 1]) {
    oval(s * 65, -37, 24, 29, across(-89, 178, steel), 5)
    oval(s * 65, -37, 13, 16, across(-89, 178, gold), 4)
  }
  end()
  move(0, -119 + hit * 21, 0.18)
  p(
    'M-73 -63 H73 L52 33 Q0 68 -52 33Z',
    across(-74, 148, ['#322740', '#8f7194', '#53496b', '#272139', '#15182e']),
    6,
  )
  l('M-56 24 Q0 59 56 24', ink, 19)
  l('M-56 24 Q0 59 56 24', across(-56, 112, gold), 12)
  oval(0, -52, 77, 48, across(-75, 150, bone), 5)
  oval(0, -63, 76, 46, across(-74, 148, bone), 5)
  oval(0, -62, 54, 33, down(-94, 60, ['#14122a', '#432753', '#126467']), 5)
  for (const s of [-1, 1]) {
    move(s * 41, -1, s * 0.4)
    box(-6, -21, 12, 47, 6, across(-6, 12, bone), 4)
    end()
  }
  skull(0, 3, 0.89)
  if (action < 1.75 || action > 3.5) {
    skull(0, -62 - 13 * wind, 0.8, false, true)
    glow(0, -70, 55, wind > 0.5 ? '#61fdbca8' : '#61fdbc47')
  } else {
    fire(-7, -50, f, 1.25)
  }
  end()
}
function vault(f: number) {
  box(-144, -256, 288, 225, 12, across(-142, 284, stone), 6)
  for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) ashlar(i * 70 - 141, -66 - j * 30, 71, 30)
  for (const s of [-1, 1]) {
    lancet(s * 97, -57, 43, 97, true)
    glow(s * 97, -105, 48, '#ff9a324f')
    pillar(s * 136, -24, 41, 142)
  }
  roof(0, -305, 215, 309, 131)
  for (let i = -2; i < 3; i++) ashlar(44 * i - 22, -311, 44, 19)
  p('M-73 -66 V-188 L0 -278 L73 -188 V-66Z', across(-71, 142, stone), 5)
  l('M-84 -174 L0 -284 L84 -174', ink, 27)
  l('M-84 -174 L0 -284 L84 -174', '#957b9b', 20)
  l('M-83 -179 L0 -289 L83 -179', '#e5caca', 6)
  lancet(0, -78, 84, 120, true)
  stair(0, -3, 140, true)
  for (const s of [-1, 1]) pillar(s * 60, -44, 33, 116)
  skull(0, -221, 0.8)
  glow(0, -112, 78, '#ffb32e55')
  for (let i = 0; i < 3; i++) {
    const x = 95 + (i - 1) * 21
    for (let j = 0; j < 3 + (i % 2) * 2; j++) {
      oval(x, -29 - j * 9, 14, 8, across(x - 14, 28, gold), 2.5, '#5b3136')
    }
  }
  gleam(88, -69 + Math.sin((f * Math.PI) / 2) * 4, 10)
}

function mirror(d: number) {
  return d >= 3 && d <= 5 ? -1 : 1
}
function attackAngle(d: number) {
  return [1.57, 2.04, 2.85, 2.04, 1.57, 0.85, 0.17, 0.85][d]
}
function guard(d: number, f: number) {
  const back = d >= 5,
    { phase: theta, walk, wind, hit, blend } = motion(f)
  move(0, 0, 0, mirror(d), 1)
  for (const s of [-1, 1]) footstep(s, theta, walk, true, d)
  move(blend(0, -5, 7, 2), (walk ? 3 * Math.cos(theta * 2) : 2 * Math.cos(theta)) + wind * 6, hit * 0.05)
  l('M-21 -36 H19 M0 -42 V-94', ink, 17)
  l('M-21 -36 H19 M0 -42 V-94', '#cbb8a9', 8)
  p('M-18 -98 L20 -97 L24 -46 L2 -26 L-19 -37Z', across(-20, 46, purple), 4)
  for (const s of [-1, 1]) {
    move(0, -86, 0, s, 1)
    for (let j = 0; j < 3; j++) {
      const rib = `M0 ${j * 11} Q22 ${j * 11 - 12} 19 ${j * 11 + 3} Q10 ${j * 11 + 10} 3 ${j * 11 + 7}`
      l(rib, ink, 10)
      l(rib, '#e2c8af', 4.8)
    }
    end()
  }
  box(-24, -47, 49, 10, 4, '#6c4563', 3)
  box(2, -49, 11, 14, 3, '#e4a253', 3)
  const shield = () => {
    move(
      back ? -26 : blend(-14, -2, -27, -20),
      blend(-52, -79, -58, -52),
      0.05 + wind * 0.21,
      back ? 0.65 : 1,
      1,
    )
    oval(0, 0, 27, 33, across(-27, 54, bone), 5)
    oval(0, 0, 21, 28, across(-23, 49, ['#432664', '#9961bf', '#4b3284']), 2.5)
    p('M0 -18 L4 -6 L14 0 L4 4 L0 17 L-4 5 L-14 0 L-4 -5Z', '#e7d6e8')
    oval(0, 0, 4.8, 4.8, mint, 2)
    end()
  }
  const spear = () => {
    move(
      blend(30, 11, 32, 28),
      blend(-62, -59, -62, -62),
      blend(0.56 + Math.sin(theta) * 0.08, 1.21, attackAngle(d), 0.99),
      1,
      d === 2 ? 1 - 0.32 * hit : 1,
    )
    box(-4, -73, 8, 130, 4, '#a56949', 3.7)
    box(-7, -68, 14, 10, 3, across(-7, 14, gold), 2)
    p('M-12 -72 L0 -98 L12 -72 L1 -63Z', across(-11, 22, bone), 3.2)
    l('M-1 -88 L0 -70', '#fefaff', 2)
    for (const y of [-6, 0, 6]) box(-9, y - 2, 18, 7, 4, across(-9, 18, bone), 2.6)
    end()
  }
  if (hit < 0.46 || back) spear()
  if (back) shield()
  skull(d === 2 || d === 6 ? 0 : 6, -117, 1.14, back)
  if (!back) shield()
  if (hit >= 0.46 && !back) spear()
  end()
  end()
}
function cantor(d: number, f: number) {
  const rear = d >= 5,
    { phase: t, walk, wind, hit, blend } = motion(f)
  move(0, 0, 0, mirror(d), 1)
  for (const s of [-1, 1]) footstep(s, t, walk, true, d)
  move(0, Math.sin(t) * 3 - hit * 4, 0.08 * hit - wind * 0.055 + Math.sin(t) * 0.03)
  p(
    'M-23 -103 L18 -103 Q24 -59 44 -14 L17 -21 L9 -12 L-4 -19 L-23 -12 L-28 -22 L-48 -19Z',
    across(-42, 86, purple),
    5,
  )
  l('M-41 -25 L-24 -28 L-20 -19 L-3 -27 L9 -20 L20 -28 L33 -24', '#ce98ed', 4)
  p('M-9 -86 L0 -41 L-17 -28 L-16 -53 M23 -35 L9 -40 L10 -71', '#ac74d1')
  p(
    'M-47 -83 Q-38 -116 -34 -130 Q-34 -162 2 -179 Q43 -165 41 -129 L48 -85 L18 -97 L0 -86 L-14 -98 Z',
    gradient(-30, -173, 35, 78, ['#976ad9', '#703c98', '#562178', '#2c1549']),
    4.8,
  )
  l('M-28 -131 Q-26 -156 2 -174 L19 -164', '#dab0f9', 3.5)
  if (!rear) {
    oval(8, -127, 29, 27, '#160f28', 4, '#ad8acc')
    skull(9, -123, 0.74)
    l('M-28 -99 Q-5 -82 25 -95', '#dc9ccc', 6)
  }
  p('M-10 -96 L0 -103 L12 -94 L2 -79Z', mint, 4)
  move(rear ? 50 : blend(28, 18, 31, 26), -55 - hit * 14, blend(0.22, -0.2, 0.32, 0.28))
  // Brass lyre, angled towards its target during the refrain.
  for (let i = -2; i <= 2; i++) l(`M${i * 8} -23 L${i * 6} 26`, i === 0 ? mint : '#f9ceb0', 2.7)
  for (const s of [-1, 1]) {
    move(0, 0, 0, s, 1)
    const a = 'M0 27 Q36 27 22 -17 Q15 -34 28 -40 Q46 -42 36 -26'
    l(a, ink, 14)
    l(a, down(-40, 66, gold), 8)
    oval(36, -26, 5, 6, mint, 2)
    end()
  }
  box(-24, -24, 48, 7, 3, across(-24, 48, gold), 2)
  box(-21, 18, 42, 16, 6, across(-21, 42, gold), 3)
  glow(1, 4, 21 + 29 * hit, '#ca6ffb8a')
  for (const s of [-1, 1]) {
    const x = s === 1 ? 22 : blend(-8, -22, 0, -6)
    for (let i = 0; i < 3; i++) box(x - 7, i * 5 - 3, 14, 5, 3, across(x - 7, 14, bone), 2)
  }
  end()
  if (rear) {
    p('M-31 -110 L13 -119 Q38 -98 38 -51 L6 -29 L-23 -38 L-16 -72Z', across(-25, 58, purple), 3)
    l('M-19 -95 Q-1 -87 21 -95', '#c782ce', 4)
    p('M0 -80 L9 -61 L0 -47 L-10 -62Z', mint, 3)
  }
  end()
  end()
}
function archer(d: number, f: number) {
  const rear = d >= 5,
    { phase: t, walk, hit, blend, p: action } = motion(f)
  move(0, 0, 0, mirror(d), 1)
  for (const s of [-1, 1]) footstep(s, t, walk, false, d)
  move(blend(0, 2, -4, -2), Math.cos(t) * 2, -hit * 0.1 + (walk ? Math.sin(t) * 0.04 : 0))
  for (let i = 0; i < 3; i++) {
    move(-20, -57, -0.48 + i * 0.21)
    l('M0 0 V-66', ink, 8)
    l('M0 0 V-66', '#bc7340', 4)
    p('M0 -76 L-7 -69 L-6 -52 L0 -55 L6 -52 L6 -68Z', across(-7, 14, red), 2.6)
    end()
  }
  p(
    'M-22 -85 L24 -79 L29 -34 L0 -22 L-32 -32Z',
    across(-30, 59, ['#883745', '#f3b676', '#8d4a3a', '#442c3f']),
    4,
  )
  l('M-22 -61 L20 -46', '#43293b', 10)
  box(-4, -61, 12, 14, 3, '#eab352', 3)
  p(
    'M-40 -66 Q-28 -87 -35 -127 Q-38 -146 -56 -156 Q19 -167 30 -126 Q39 -108 29 -80 L17 -68 L-20 -75Z',
    gradient(-29, -145, 46, 66, red),
    5,
  )
  l('M-39 -152 Q-17 -156 2 -149', '#ff9974', 4)
  if (!rear) {
    p('M-17 -93 Q-17 -134 20 -131 Q40 -124 36 -90 L12 -76Z', ink, 4)
    for (const x of [5, 23]) oval(x, -108, 3.5, 6, '#ffc561')
    p('M-11 -103 L31 -98 L24 -79 L11 -75 L-10 -88Z', across(-10, 43, steel), 3)
  }
  const X = blend(29, 41, 35, 33),
    Y = blend(-62, -70, -70, -63)
  move(X, Y, blend(0.48 + Math.sin(t) * 0.06, attackAngle(d) - 1.57, attackAngle(d) - 1.57, 0.41))
  const draw = blend(-29, -53, 3, -17)
  l(`M-15 -49 L${draw} 0 L-15 49`, ink, 5)
  l(`M-15 -49 L${draw} 0 L-15 49`, '#f8dbaa', 2)
  const bow = 'M-14 -50 Q11 -34 6 0 Q11 34 -14 50'
  l(bow, ink, 12)
  l(bow, down(-48, 96, gold), 6)
  if (action < 1.82 || action > 3.5) {
    l(`M${draw} 0 h67`, ink, 7)
    l(`M${draw} 0 h67`, '#dbb97f', 3)
    p(`M${draw + 59} -6 l16 6 l-16 6Z`, '#fff4db', 2.5)
  }
  for (const x of [6, draw]) oval(x, 0, 9, 10, across(x - 9, 18, steel), 3)
  end()
  if (rear) {
    p('M-27 -93 L17 -95 L33 -31 L-17 -30Z', across(-27, 60, red), 3)
    move(-9, -77, -0.31)
    box(-11, -16, 22, 68, 6, across(-12, 24, ['#a06545', '#c68d5e', '#60354a']), 4)
    box(-15, -16, 30, 9, 3, across(-15, 30, gold), 3.5)
    for (const a of [-0.19, 0.16]) {
      move(a * 31, -15, a)
      p('M-4 -29 L0 -33 L7 -26 L5 -6 L2 -1 L-4 -5Z', across(-5, 11, bone), 3)
      end()
    }
    end()
  }
  end()
  end()
}

function priest(d: number, f: number) {
  const rear = d >= 5,
    { phase: t, walk, wind, hit, blend } = motion(f)
  move(0, 0, 0, mirror(d), 1)
  for (const s of [-1, 1]) {
    move(0, 0, 0, 1.6)
    footstep(s, t, walk, false, d)
    end()
  }
  move(0, Math.sin(t) * 4 - hit * 6)
  glow(0, -196, 83, '#ff9c2e75')
  oval(0, -189, 72, 69, undefined, 13, '#773249')
  oval(0, -189, 72, 69, undefined, 7, '#ffca5b')
  for (let i = 0; i < 14; i++) {
    move(0, -189, (i * Math.PI) / 7)
    p('M-5 -69 L0 -83 L5 -69Z', '#ffd470', 2, '#983536')
    end()
  }
  p('M-41 -145 L46 -145 Q52 -73 78 -37 Q10 0 -80 -31Z', across(-80, 160, steel), 6)
  p('M-27 -140 L26 -140 L37 -22 L0 -6 L-33 -21Z', across(-37, 74, red), 5)
  l('M-25 -118 L-28 -24 L0 -14 L27 -25 L22 -118', '#ffcc5c', 6)
  sunEmblem(0, -60, 0.68)
  if (!rear) {
    oval(0, -170, 42, 45, ink, 7, '#823745')
    for (const x of [-6, 20]) oval(x, -169, 4.6, 7.2, '#fff19b')
    p('M-23 -160 L31 -159 L18 -135 L6 -116 L-16 -134Z', across(-26, 55, steel), 4)
  } else {
    p('M-42 -195 L39 -193 L43 -125 L13 -106 L-34 -126Z', across(-41, 82, bone), 5)
    p('M-33 -188 L0 -173 L29 -188 L20 -104 L-3 -90 L-25 -103Z', across(-32, 62, red), 4)
    l('M-4 -172 V-104', '#ffbc42', 6)
  }
  p('M-40 -178 L-45 -217 L0 -269 L46 -217 L39 -178 Q3 -197 -40 -178Z', across(-44, 88, bone), 6)
  p('M-12 -188 L-10 -246 L0 -264 L12 -246 L14 -187Z', across(-17, 31, red))
  l('M-41 -185 Q2 -201 41 -185', ink, 16)
  l('M-41 -185 Q2 -201 41 -185', across(-41, 82, gold), 10)
  sunEmblem(0, -217, 0.75)
  for (const s of [-1, 1]) {
    move(42 * s, -131, -s * blend(0.49, 1.52, 1.35, 0.9))
    p('M-20 0 Q-6 -24 16 -8 L29 67 L-32 65Z', across(-30, 60, bone), 5)
    box(-31, 45, 61, 18, 5, across(-31, 62, gold), 4)
    oval(0, 66, 15, 17, across(-15, 30, steel), 4)
    end()
  }
  move(blend(77, 105, 104, 87), -104 - wind * 34, hit * 0.14)
  box(-7, -94, 14, 164, 3, across(-7, 14, gold), 4)
  oval(0, -80, 31, 32, across(-31, 62, gold), 5)
  oval(0, -80, 24, 24, '#982343', 4)
  sunEmblem(0, -80, 0.86)
  glow(0, -80, 54, wind > 0.48 ? '#fff97aa4' : '#ffb63752')
  if (hit > 0.23) gleam(0, -80, 36 * hit)
  end()
  end()
  end()
}
function marshal(d: number, f: number) {
  const rear = d >= 5,
    { phase: t, walk, wind, blend } = motion(f)
  move(0, 0, 0, mirror(d), 1)
  for (const s of [-1, 1]) {
    move(0, 0, 0, 1.72)
    footstep(s, t, walk, false, d)
    end()
  }
  move(0, blend(0, 7, -6, -3) + Math.cos(t) * 4)
  // A hanging pennon unfolds into a broad standard before a shock front.
  move(-75, -158, -0.09 * wind)
  box(-7, -119, 14, 256, 5, across(-7, 14, gold), 5)
  p('M-15 -118 L0 -152 L15 -118 L0 -96Z', across(-15, 30, gold), 4)
  move(0, -111, Math.cos(t) * 0.09, blend(0.69, 1.15, 1.39, 0.95), 1)
  p(
    'M0 0 C-40 -23 -58 24 -97 -6 L-84 76 L-99 112 L-60 103 L-53 137 L-32 109 L0 130Z',
    across(-95, 96, red),
    5,
  )
  l('M-6 7 Q-33 -3 -54 5 Q-72 10 -91 1 L-78 79 L-87 101 L-56 95 L-50 120 L-35 100 L-7 116Z', '#ffd469', 4)
  sunEmblem(-42, 49, 0.99)
  end()
  end()
  p('M-51 -161 L47 -160 L84 -57 L63 -34 L44 -39 L14 -16 L0 -29 L-38 -17 L-79 -39Z', across(-76, 150, red), 6)
  p('M-46 -157 L49 -157 L55 -85 L27 -52 L0 -28 L-53 -61Z', across(-53, 106, gold), 6)
  for (const y of [-116, -97, -78]) {
    move(0, y)
    p('M-48 -18 L0 -4 L48 -18 L49 0 L0 15 L-49 0Z', across(-50, 100, steel), 4)
    end()
  }
  for (const s of [-1, 1]) {
    move(53 * s, -132, 0.52 * s)
    box(-28, -27, 56, 64, 17, across(-28, 56, gold), 6)
    for (const y of [18, 33]) box(-24, y, 48, 15, 4, across(-24, 48, steel), 4)
    oval(0, 55, 22, 23, across(-22, 44, steel), 5)
    end()
  }
  sunEmblem(0, -94, 0.81)
  for (const s of [-1, 1]) {
    move(0, -196, 0, s, 1)
    p('M23 -20 Q64 -24 95 -87 Q100 -36 71 -11 L94 -21 L67 12 L41 26 L28 14Z', across(25, 67, steel), 5)
    l('M34 -4 Q77 -31 84 -57 M32 9 L63 -11', '#d08d45', 5)
    end()
  }
  move(0, 1, 0, 1.55)
  helmet(d, true)
  end()
  // Sun crown
  p(
    'M-51 -166 L-60 -218 L-30 -201 L-25 -241 L-8 -221 L0 -254 L15 -218 L36 -235 L38 -203 L58 -218 L47 -164 Q12 -185 -51 -166Z',
    across(-55, 108, gold),
    6,
  )
  sunEmblem(0, -198, 1.06)
  if (!rear) {
    move(89, -111, blend(0.27, -0.31, 1.31, 0.94), 1.4)
    longsword(0, 0, 0)
    end()
    oval(83, -110, 17, 19, across(66, 34, gold), 5)
  } else {
    p('M-44 -118 Q0 -131 44 -118 L52 -48 L0 -24 L-63 -51Z', across(-58, 114, red), 5)
    sunEmblem(0, -75, 0.96)
  }
  oval(-73, -105, 18, 17, across(-91, 36, steel), 5)
  end()
  end()
}

// Ice, fire and water read differently at district scale, even
// when there is no attack effect on screen.
const frostBlue = ['#274674', '#5085b4', '#ddfffc', '#91efff', '#4673bf', '#2c306f']
const teal = ['#142b42', '#176060', '#48ad8a', '#267876', '#193447']
function crystal(x: number, y: number, a: number, r: number) {
  move(x, y, a, r)
  p(
    'M0 -133 L29 -75 L18 -22 L0 0 L-20 -23 L-30 -76Z',
    down(-140, 140, ['#efffff', '#4cdafd', '#4078d3', '#202550']),
    4,
  )
  p('M0 -129L-5 -69L-18 -27L-27 -74Z', '#c9fff9')
  p('M0 -124L18 -76L-4 -66Z', '#75e4ff')
  p('M4 -117L27 -74L17 -26L4 -48L16 -74Z', '#2867b1')
  p('M-4 -62L14 -72L2 -38L-15 -27Z', '#74ccff')
  l('M-26 -73L-6 -65L17 -74L24 -72M-6 -65L0 -124', '#e0fcff', 2)
  gleam(-6, -66, 6, '#efffff')
  end()
}
function frostSpire(f: number) {
  const { phase, wind, hit } = motion(f)
  base(91, 0, 61)
  base(78, -24, 60)
  pillar(0, -39, 114, 98)
  box(-38, -127, 76, 69, 10, across(-40, 76, ['#202b50', '#494382', '#221e48']), 5)
  for (const s of [-1, 1]) {
    move(0, 0, 0, s, 1)
    p('M44 -116L76 -97L80 -65L49 -77L31 -58L26 -80Z', across(26, 48, frostBlue), 4)
    l('M38 -80L51 -99L73 -80', '#cbffff', 3)
    end()
  }
  base(86, -110, 62, true)
  oval(0, -151, 69, 29, '#24314f', 6)
  oval(0, -151, 57, 24, down(-170, 40, ['#3f68b4', '#8afff3']), 3)
  glow(0, -159, 85, '#53c9ff97')
  for (const side of [-1, 1]) crystal(46 * side, -147 + Math.cos(phase) * 4, side * (0.4 - 0.14 * wind), 0.73)
  crystal(0, -150 - 8 * Math.sin(phase) + wind * 13 - hit * 8, Math.sin(phase * 0.5) * 0.014, 1)
  for (let i = 0; i < 5; i++) {
    const angle = phase + i * Math.PI * 0.4
    gleam(Math.cos(angle) * 74, -181 + Math.sin(angle) * 29, 5 + 3 * Math.sin(angle), '#cfffff')
  }
  glow(0, -228, 73 + 25 * hit, hit > 0.42 ? '#ebffffcf' : '#7edfff48')
  p('M-21 -107L0 -130L21 -107L0 -74Z', across(-21, 42, gold), 4)
  p('M-12 -105L0 -121L12 -105L0 -86Z', across(-12, 24, frostBlue), 2)
}
function beacon(f: number) {
  const t = f * Math.PI * 0.5
  base(89, 0, 60)
  base(77, -23, 50)
  pillar(0, -38, 101, 96)
  p('M-28 -128L28 -128L24 -58L0 -40L-24 -58Z', across(-27, 55, ['#541e35', '#ce5543', '#812f38']), 4)
  l('M-15 -80L0 -61L15 -80', '#ffca69', 5)
  for (const s of [-1, 1]) {
    move(0, -122, 0, s, 1)
    // Rising bronze wings with three etched feathers per side.
    for (let j = 0; j < 3; j++) {
      move(3, j * 18, j * 0.08, 1 - j * 0.13, 1)
      p('M21 -11 Q81 -26 110 -115 Q111 -18 37 13 L10 8Z', across(28, 80, gold), 5)
      l('M37 -5Q85 -33 102 -82', '#ffeca4', 3)
      end()
    }
    end()
  }
  oval(0, -169, 73, 77, '#382735', 6)
  oval(0, -172, 64, 68, down(-240, 130, ['#582239', '#ff9139', '#ffde7b']), 9, '#c57d38')
  oval(0, -172, 57, 59, '#502032', 3, '#ffc65c')
  for (let j = 0; j < 8; j++) {
    move(0, -172, t / 8 + j * Math.PI * 0.25)
    p('M-6 -67L0 -79L6 -67L0 -55Z', down(-78, 27, gold), 3)
    end()
  }
  fire(0, -156, f, 1.88, true)
  glow(0, -211, 89 + 13 * Math.cos(t), '#ff8b2ba0')
  fire(-14, -147, f + 1, 0.92, true)
  fire(19, -150, f + 2, 0.8, true)
  p('M-68 -165L-53 -123L-24 -101L23 -101L56 -125L67 -165Z', across(-69, 138, gold), 5)
  oval(0, -158, 69, 18, down(-174, 32, ['#ffe281', '#be6036']), 4)
  oval(0, -161, 54, 12, '#fff4aa', 2)
  for (const x of [-45, -23, 23, 45]) l(`M${x} -140 L${x * 0.71} -118`, '#773e35', 4)
  sunEmblem(0, -125, 0.54)
}
function spiritWell(f: number) {
  const { phase, hit } = motion(f)
  base(102, 0, 71)
  oval(0, -75, 100, 65, across(-103, 205, stone), 5)
  for (let j = 0; j < 11; j++) {
    const a = j * Math.PI * 0.1
    const x = 98 * Math.cos(a),
      y = -85 + 56 * Math.sin(a)
    l(`M${x} ${y}v16`, '#322942', 4)
  }
  oval(0, -95, 104, 61, across(-105, 210, stone), 6)
  oval(0, -97, 89, 49, across(-88, 176, bone), 4)
  oval(0, -97, 79, 42, down(-140, 85, ['#154058', '#1ba797', '#66ffcf']), 4)
  for (let j = 0; j < 2; j++) {
    const r = (f / 4 + j * 0.5) % 1
    oval(0, -96, 36 + r * 31, 17 + r * 21, undefined, 2.8, '#baffdfae')
  }
  for (const s of [-1, 1]) {
    move(0, 0, 0, s, 1)
    l('M53 -102Q53 -152 18 -147', '#215969', 9)
    l('M53 -102Q53 -152 18 -147', '#65fbd4', 5)
    l('M47 -100Q53 -157 20 -145', '#eaffed', 1.5)
    pillar(87, -67, 38, 46)
    oval(86, -118, 20, 14, across(67, 38, bone), 3)
    oval(85, -125, 11, 10, across(74, 21, teal), 3)
    gleam(80, -129, 5)
    end()
  }
  pillar(0, -86, 48, 45)
  oval(0, -137, 47, 23, across(-46, 92, stone), 5)
  oval(0, -143, 40, 14, '#98ffe2', 4)
  const lift = Math.sin(phase) * 5 + hit * 9
  glow(0, -156 - lift, 75, '#34ffe579')
  move(0, -162 - lift, 0, 1 + hit * 0.09)
  p(
    'M0 4Q-49 -26 -24 -39Q-12 -46 0 -32Q22 -55 32 -35Q43 -13 0 4Z',
    across(-34, 68, ['#218875', '#b7ffe3', '#49efc5', '#1c8787']),
    4,
  )
  gleam(-16, -30, 8)
  end()
  p('M-6 -55H6V-44H18V-33H6V-21H-6V-33H-18V-44H-6Z', across(-16, 32, gold), 3)
}

function ranger(d: number, f: number) {
  const { phase: t, walk, blend, p: action, hit, wind } = motion(f)
  const rear = d >= 5
  move(0, 0, 0, mirror(d), 1)
  for (const s of [-1, 1]) footstep(s, t, walk, true, d)
  move(blend(0, 1, -4, -2), walk ? Math.cos(t * 2) * 2 : Math.sin(t) * 2, wind * 0.034 - hit * 0.055)
  move(-13, -102, Math.sin(t - 0.6) * 0.09 + (walk ? 0.26 : 0))
  p('M0 0Q-28 16 -41 83L-22 73L-13 87L-1 65L13 78L32 53L23 -1Z', across(-41, 77, teal), 4)
  l('M-36 73L-20 63L-11 75L0 58L12 68', '#61cdaf', 3)
  end()
  box(-26, -90, 48, 58, 12, across(-28, 54, ['#392736', '#9b6541', '#392736']), 4)
  for (let j = 0; j < 3; j++) l(`M-20 ${-76 + 13 * j}L22 ${-58 + 13 * j}`, '#f6c384', 4)
  // Split emerald cowl and the long, swept feather.
  move(-17, -145, 0.1 * Math.sin(t - 0.3))
  p(
    'M-23 19Q-65 8 -75 -46Q-53 -44 -43 -37L-43 -43Q-10 -33 -18 6Z',
    across(-78, 62, ['#715022', '#e3ad4b', '#ffdf84']),
    4,
  )
  l('M-62 -37L-17 9', '#b2642f', 3)
  end()
  p(
    'M-50 -80Q-43 -138 -48 -151L-69 -175Q5 -181 24 -151Q52 -120 36 -82L12 -68L-16 -77Z',
    gradient(-35, -174, 74, 105, teal),
    5,
  )
  l('M-53 -167Q-13 -168 13 -151Q34 -129 31 -104', '#99ead2', 4)
  if (!rear) {
    oval(8, -112, 29, 32, '#111825', 5, '#63ab91')
    skull(10, -109, 0.85, false, false)
    p('M-18 -93Q8 -83 37 -99L34 -79L4 -72L-22 -83Z', across(-18, 56, teal), 3)
    for (const x of [1, 19]) oval(x, -107, 3.5, 5, mint)
    p('M-9 -140L7 -163L21 -137L6 -129Z', across(-9, 30, gold), 3)
    gleam(6, -142, 6)
  } else {
    p('M-14 -120L12 -104L4 -84L-2 -96L-25 -103Z', '#47a987')
    l('M-25 -116L-3 -106L2 -110', '#82ead4', 3)
  }
  move(-29, -70, -0.39)
  for (let i = -1; i <= 1; i++) {
    l(`M${i * 8} -7L${i * 9} -64`, ink, 6)
    l(`M${i * 8} -7L${i * 9} -64`, pearl, 3)
    box(i * 9 - 4, -73 + i * 5, 8, 19, 3, mint, 1.8)
  }
  box(-16, -34, 32, 57, 6, across(-16, 32, ['#452f3b', '#91583f', '#37243a']), 4)
  box(-18, -34, 36, 9, 3, across(-18, 36, gold), 3)
  end()
  move(
    blend(32, 47, 44, 35),
    blend(-66, -77, -78, -69),
    blend(0.46 + 0.06 * Math.cos(t), attackAngle(d) - 1.57, attackAngle(d) - 1.57, 0.32),
  )
  const pull = blend(-24, -65, 0, -20)
  l(`M-17 -57L${pull} 0L-17 57`, ink, 4)
  l(`M-17 -57L${pull} 0L-17 57`, mint, 2)
  for (const s of [-1, 1]) {
    move(0, 0, 0, 1, s)
    p('M1 7 Q25 -31 -27 -71 L-20 -50L-33 -55 Q4 -23 -6 -2Z', across(-33, 44, bone), 4)
    l('M6 -10Q5 -34 -20 -58', '#2d907c', 4)
    p('M-22 -59L-21 -75L-9 -61L-14 -50Z', across(-21, 13, teal), 2)
    end()
  }
  if (action < 1.86 || action > 3.65) {
    l(`M${pull} 0 h67`, ink, 6)
    l(`M${pull} 0 h67`, mint, 3)
    p(`M${pull + 57} -7l16 7 -16 7 3 -7Z`, '#b4ffde', 2)
  }
  for (const x of [1, pull]) oval(x, 0, 9, 10, across(x - 8, 16, bone), 3)
  glow(5, 0, 20 + wind * 11, '#5dffde77')
  end()
  end()
  end()
}
function warden(d: number, f: number) {
  const { phase: t, walk, blend, p: action, hit, wind } = motion(f)
  const rear = d >= 5
  move(0, 0, 0, mirror(d), 1)
  for (const s of [-1, 1]) {
    move(s * 7, -1, 0, 1.32)
    footstep(s, t, walk, false, d)
    end()
  }
  move(
    blend(0, -3, 7, 3),
    wind * 5 + hit * 1 + (walk ? 3 * Math.cos(2 * t) : Math.sin(t) * 2),
    hit * 0.06 - wind * 0.04,
  )
  p('M-55 -112L-72 -29L-39 -39L-18 -16L19 -35L51 -24L43 -110Z', across(-64, 106, purple), 5)
  for (let i = 0; i < 4; i++) {
    move(0, -55 - 13 * i, 0, 0.8 + i * 0.1, 1)
    p('M-49 -14L49 -14L37 8L0 26L-37 8Z', across(-49, 98, stone), 5)
    l('M-39 4L0 20L37 5', '#ada7cd', 3)
    end()
  }
  for (const s of [-1, 1]) {
    move(41 * s, -104, 0, s, 1)
    p('M-10 -10L17 -45L25 -25L42 -38L39 -8L31 16L16 31L-14 18Z', across(-20, 65, steel), 5)
    p('M-6 2L16 -13L38 -8L32 12L15 19L-9 13Z', across(-10, 43, stone), 4)
    box(0, 13, 31, 17, 5, across(0, 31, gold), 4)
    oval(13, 32, 17, 16, across(-4, 34, stone), 5)
    end()
  }
  if (!rear) skull(0, -78, 0.77, false, true)
  const hammer = () => {
    move(
      blend(55, 46, 58, 55),
      blend(-69, -103, -82, -75),
      blend(0.68 + 0.07 * Math.sin(t), -0.18, rear ? 0.96 : d === 2 ? 1.76 : 1.54, 1.31),
      0.89,
    )
    box(-8, -86, 16, 132, 6, across(-9, 18, ['#302239', '#a76b46', '#472d35']), 4)
    for (const y of [-44, -28, 20, 30]) box(-11, y, 22, 10, 2, across(-10, 21, gold), 3)
    box(-42, -103, 84, 53, 10, across(-43, 86, stone), 6)
    for (const x of [-46, 26]) {
      box(x, -109, 20, 63, 5, across(x, 20, steel), 4)
      l(`M${x + 3} -52h14`, '#ffc45a', 5)
    }
    p('M-21 -80L0 -101L21 -80L0 -54Z', across(-22, 44, purple), 4)
    p('M-9 -80L0 -94L9 -80L0 -64Z', '#d3b3ff', 2)
    glow(0, -80, 32 + wind * 14, '#cc7dff88')
    gauntlet(0, -5)
    end()
  }
  if (rear || action < 1.4) hammer()
  for (const s of [-1, 1]) {
    move(0, -140, 0, s, 1)
    p('M27 9Q81 -11 71 -69L56 -47L31 -62L39 -36L16 -21Z', across(21, 60, bone), 6)
    l('M39 -12Q65 -31 67 -52', '#ac8c7d', 4)
    end()
  }
  p('M-46 -126Q-47 -186 0 -197Q45 -189 46 -135L33 -94L0 -84L-35 -97Z', across(-47, 94, stone), 6)
  p('M-51 -137L-32 -172L-22 -156L0 -209L24 -151L37 -169L50 -132L0 -141Z', across(-47, 94, purple), 5)
  l('M-43 -137L0 -145L43 -135', ink, 13)
  l('M-43 -139L0 -147L43 -137', '#c6b9eb', 6)
  if (!rear) {
    p('M-33 -130L0 -137L34 -129L26 -106L0 -94L-29 -107Z', ink, 3)
    l('M-26 -121L-9 -117M9 -117L26 -121', '#89ffe2', 6)
    p('M-9 -142H10L17 -87L0 -78L-15 -89Z', across(-17, 34, steel), 4)
  } else l('M-37 -118L0 -109L36 -118', '#4e4468', 6)
  p('M-10 -153L0 -173L12 -152L0 -142Z', '#c98fff', 3)
  if (!rear && action >= 1.4) hammer()
  end()
  end()
}

function hound(d: number, f: number) {
  const { phase: t, walk, blend, hit, wind } = motion(f)
  const north = d >= 5,
    vertical = d === 2 || d === 6
  const stride = walk ? Math.sin(t) : 0
  move(0, 0, 0, mirror(d), 1)
  const leg = (fore: boolean, near: boolean) => {
    const sign = fore ? 1 : -1,
      s = near ? 1 : -1
    const phase = t + sign * 0.91 + s * 0.7
    const y = walk ? -Math.max(0, Math.sin(phase)) * 17 : 0
    const x = sign * (vertical ? 14 : 36) + s * 10 + Math.cos(phase) * (walk ? 19 : 0)
    const footY = y - (near ? 2 : 10) - (north && fore ? 11 : 0)
    l(`M${sign * 30} -58L${x - 10} ${footY - 15}L${x + 5} ${footY - 7}`, ink, 20)
    l(`M${sign * 30} -58L${x - 10} ${footY - 15}L${x + 5} ${footY - 7}`, near ? '#e0c9a9' : '#937e75', 13)
    oval(x + 4, footY - 8, 15, 6, near ? '#eee6c8' : '#bd9d86', 3)
  }
  leg(true, false)
  leg(false, false)
  const y = -56 - 5 * stride - wind * 7 + hit * 5
  move(-45, y - 5, Math.cos(t) * 0.16 - wind * 0.31)
  p('M12 -10Q-19 -8 -51 -65Q-71 -48 -60 -20L-74 -29Q-56 12 -1 13Z', across(-72, 85, bone), 5)
  l('M-48 -52Q-45 -19 -16 -10', '#ffefce', 5)
  end()
  const head = () => {
    move(
      blend(vertical ? 10 : 44, vertical ? 5 : 35, vertical ? 26 : 65, vertical ? 18 : 51),
      y + blend(-23, -35, -13, -17),
      blend(0, -0.22, 0.19, 0.08),
    )
    p('M-33 -7L-33 -62L-9 -42L22 -44L39 -72L41 -15L29 8L15 24L-13 17Z', across(-37, 74, bone), 5)
    p('M-26 -48L-19 -26L-9 -35ZM32 -55L16 -33L31 -38Z', '#983d41')
    if (!north) {
      p('M-6 0L43 10L19 26L-4 26Z', '#63253b', 4)
      move(13, 1, hit * 0.37)
      p('M-16 -12L37 -6L49 4L43 16L-11 8Z', across(-17, 64, bone), 4)
      oval(41, 3, 10, 7, ink, 3)
      p('M-6 7L0 18L7 8ZM15 10L20 20L24 9Z', pearl, 2)
      end()
      p('M-20 -23L8 -17L1 -4L-15 -7Z', ink, 3)
      oval(-4, -13, 5, 4, '#ffac46')
    }
    p(
      'M-39 -9L-33 -37L-18 -45L-29 -73L-3 -51L27 -45L43 -27L16 -29L12 -11L-9 -27L-21 -19L-24 3Z',
      across(-39, 82, steel),
      4,
    )
    p('M-9 -43L4 -58L21 -37L12 -23Z', across(-10, 31, gold), 3)
    end()
  }
  if (north) head()
  move(0, y, 0, vertical ? 0.83 : 1, 1)
  oval(-6, 0, 62, 36, across(-68, 110, bone), 5)
  p('M-52 -21L-25 -43L32 -40L50 -13L25 21L-9 7L-31 16Z', across(-52, 105, red), 5)
  l('M-38 -11L-15 -2L13 -5L28 7', '#ffb658', 4)
  sunEmblem(-8, -18, 0.48)
  end()
  leg(false, true)
  leg(true, true)
  p(`M17 ${y - 35}L49 ${y - 21}L44 ${y + 14}L27 ${y + 28}L7 ${y + 7}Z`, across(10, 45, steel), 4)
  if (!north) head()
  end()
}

// The five bell workshops share a masonry footing. Each has a distinct
// outline and its moving parts respond to the attack timeline.
function cinderPyre(f: number) {
  const { phase, hit, wind } = motion(f)
  base(92, 0, 49)
  base(75, -24, 58, true)
  p(
    'M-66 -148H66L40 -108L54 -62L26 -43H-26L-54 -62L-40 -108Z',
    across(-61, 122, ['#55324a', '#b64c38', '#593446', '#32253d']),
    5,
  )
  for (const s of [-1, 1]) {
    move(0, 0, 0, s, 1)
    p('M40 -127L59 -153L77 -132L49 -88L69 -67L60 -56L34 -77Z', across(33, 52, gold), 4)
    l('M51 -84L64 -69', '#ffd572', 3)
    end()
  }
  p(
    'M-85 -171Q0 -132 85 -171L63 -115L24 -97H-24L-63 -115Z',
    down(-168, 70, ['#ffab40', '#b4471e', '#632635', '#3a263f']),
    6,
  )
  oval(0, -166, 87, 34, across(-87, 174, gold), 5)
  oval(0, -167, 74, 25, '#7d241d', 3)
  oval(0, -168, 66, 21, '#ff9e26')
  for (const s of [-1, 1]) {
    move(s * 50, -171, -s * (0.26 + 0.18 * wind))
    fire(0, 1, f + s + 4, 1 + 0.21 * hit, true)
    end()
  }
  fire(1, -160, f, 1.63 + 0.17 * Math.sin(phase) + 0.55 * wind - 0.37 * hit, true)
  glow(0, -187, 97, '#ff621940')
  for (let i = 0; i < 7; i++) {
    const a = i * 2.39 + phase
    gleam(Math.sin(a) * 59, -197 - ((i * 23) % 64) + Math.sin(phase + i) * 15, 3 + wind * 3, '#ffdb73')
  }
  for (const s of [-1, 1]) {
    move(0, 0, 0, s, 1)
    p('M37 -129L67 -151L89 -204L94 -167L85 -131L51 -112Z', across(48, 44, steel), 5)
    p('M48 -127L83 -162L78 -137L57 -122Z', '#763e54')
    end()
  }
  skull(-1, -109, 1.18)
  for (const s of [-1, 1]) {
    oval(5 + s * 15, -108, 5 + wind, 7, '#ff7114')
    gleam(4 + s * 15, -110, 5)
  }
  glow(0, -122, 44, '#ff5c2748')
}

function dirgeOrgan(f: number) {
  const { phase, hit, wind } = motion(f)
  base(98, 0, 47)
  p('M-87 -80V-158L0 -259L87 -158V-80L67 -47H-67Z', across(-80, 160, ['#48334c', '#713347', '#230f2e']), 6)
  for (let j = 0; j < 9; j++) {
    const i = [-4, 4, -3, 3, -2, 2, -1, 1, 0][j]
    const y =
      -282 +
      Math.abs(i) * 24 +
      17 * (Math.abs(i) % 2) -
      Math.sin(phase + i) * 4 -
      hit * (9 + Math.cos(i) * 10) +
      wind * 8
    move(i * 20, y)
    const h = -y - 105
    box(-10, 0, 20, h, 6, across(-10, 20, i % 2 ? steel : gold), 3)
    box(-13, -5, 26, 10, 4, across(-13, 26, gold), 3)
    oval(0, -4, 10, 4, '#4e2450', 2)
    box(-6, 17, 12, 17, 3, '#291c40', 2)
    box(-5, 20, 10, 8, 2, wind > 0.2 || hit > 0.4 ? '#fffcd4' : '#ce74df')
    if (hit > 0.15 || wind > 0.4) {
      glow(0, 0, 27, '#edaaff75')
      gleam(0, -5, hit * 12, '#ffffae')
    }
    end()
  }
  for (const s of [-1, 1]) {
    move(0, 0, 0, s, 1)
    p('M0 -170Q45 -120 94 -172L85 -106L31 -81L0 -106Z', across(0, 93, purple), 4)
    l('M0 -164Q49 -115 90 -164', across(0, 93, gold), 6)
    l('M5 -140Q54 -97 81 -144', '#d9a756', 3)
    box(76, -163, 17, 109, 5, across(76, 17, gold), 4)
    oval(84, -168, 12, 16, across(72, 24, gold), 4)
    oval(84, -169, 5, 10, '#ce89ff')
    end()
  }
  skull(0, -135, 0.94)
  p('M-73 -102H73L81 -56L59 -29H-59L-81 -56Z', across(-72, 144, purple), 5)
  for (let i = 0; i < 11; i++) {
    move((i - 5) * 12, -96 + (wind + hit) * Math.cos(i + phase) * 4)
    p('M-5 0H5L6 32H-6Z', down(0, 30, bone), 2)
    if (i % 4 !== 2) box(1, 0, 7, 21, 1, '#2a1b39', 1)
    end()
  }
  box(-78, -66, 156, 13, 4, across(-78, 156, gold), 3)
  p('M-20 -61L0 -76L20 -61L0 -34Z', across(-20, 40, gold), 3)
  p('M-8 -58L0 -68L8 -58L0 -42Z', '#ee9aff', 2)
  glow(0, -55, 22 + hit * 18, '#d970ff7f')
}

function soulLens(f: number) {
  const { phase, hit, wind } = motion(f)
  base(88, 0, 51, true)
  base(59, -27, 61)
  p('M-39 -68L-24 -135L0 -165L24 -135L39 -68L0 -46Z', across(-40, 80, purple), 5)
  for (const s of [-1, 1]) {
    move(0, 0, 0, s, 1)
    p('M8 -89Q77 -129 73 -201L96 -241Q117 -119 45 -75L8 -66Z', across(10, 97, gold), 6)
    p('M39 -91Q101 -137 93 -214L86 -177Q76 -119 39 -91Z', '#722a53')
    p('M61 -104L92 -114L74 -89L30 -71Z', across(33, 58, steel), 4)
    end()
  }
  move(0, -199 + Math.sin(phase) * 6 - 9 * wind + 8 * hit, 0.14 * Math.sin(phase))
  const bright = wind + hit * 0.7
  glow(0, 0, 100, '#df39805a')
  oval(0, 0, 57, 62, across(-57, 114, steel), 5)
  oval(0, 0, 48, 53, down(-53, 106, ['#67396c', '#2c1643', '#150e31']), 3)
  move(0, 0, 0, 1, 1 - 0.17 * wind + 0.1 * hit)
  p('M-57 1Q-2 -68 57 1Q2 69 -57 1Z', down(-31, 62, ['#ef6d8d', '#ffe9a0', '#ff7847']), 6)
  oval(0, 1, 26, 31, across(-26, 52, ['#b70056', '#ff4290', '#9e1450']), 3)
  oval(0, 1, 7 + hit * 8, 23, ink)
  oval(-10, -10, 8, 8, '#fffeda')
  glow(0, 0, 34 + bright * 26, '#ff257653')
  if (hit) gleam(0, 0, hit * 32, pearl)
  end()
  move(0, 0, phase)
  for (const s of [-1, 1]) {
    move(0, 0, s === 1 ? Math.PI : 0)
    p('M-38 -53L-17 -68L0 -83L17 -68L38 -53L0 -65Z', across(-38, 76, gold), 3)
    oval(0, -70, 6, 6, '#ffdca0', 2)
    end()
  }
  end()
  end()
  p('M-13 -81L0 -104L13 -81L0 -57Z', across(-13, 26, gold), 4)
  gleam(-1, -82, 10, '#ffd5e5')
}

function ravenRoost(f: number) {
  const { phase, wind, hit } = motion(f)
  base(91, 0, 52)
  box(-63, -198, 126, 145, 10, across(-63, 126, stone), 6)
  for (const s of [-1, 1]) {
    pillar(s * 59, -50, 33, 147)
    lancet(s * 27, -99, 33, 74, true)
  }
  box(-76, -105, 152, 16, 5, across(-76, 152, ['#362844', '#794047', '#36203b']), 4)
  for (let i = -2; i <= 2; i++) {
    move(i * 30, -95)
    p('M-10 0V31L0 43L10 31V0Z', down(0, 41, purple), 3)
    l('M-6 27L0 36L6 27', '#f1ad55', 2)
    end()
  }
  roof(0, -262, 30, 173, 76)
  box(-94, -192, 188, 12, 4, across(-89, 178, gold), 4)
  p('M-30 -188V-219L0 -241L30 -219V-188Z', across(-30, 60, ['#37263c', '#754668', '#37263c']), 5)
  oval(0, -207, 14, 17, ink, 3, '#f3b973')
  for (const s of [-1, 1]) oval(s * 5, -208, 3, 4, '#ffa246')
  box(-83, -266, 166, 12, 3, across(-75, 150, bone), 4)
  for (const s of [-1, 1]) {
    move(s * (46 + hit * 9), -263 - 21 * hit + Math.cos(phase + s) * 3, 0, s, 1)
    move(-5, -26, 0.22 * Math.sin(phase) + 1.14 * wind - 1.32 * hit)
    p(
      'M0 0Q-17 -27 -52 -21L-47 -10L-55 -9L-44 3L-50 3Q-28 26 3 12Z',
      across(-52, 54, ['#211e45', '#4f4b87', '#25223f']),
      4,
    )
    l('M-45 -14L-23 -6M-40 -5L-21 1', '#8482bc', 3)
    end()
    p(
      'M-11 1Q-26 -17 -15 -35Q-11 -58 9 -53Q24 -51 24 -36L37 -26L17 -24Q20 -3 6 1Z',
      down(-53, 55, ['#877fc9', '#323264', '#201735']),
      4,
    )
    p('M15 -36L38 -26L16 -26Z', '#f3ae43', 2)
    oval(7, -38, 5, 5, '#fa8750', 2)
    gleam(6, -40, 5, '#ffd695')
    l('M-6 -6L-8 0M4 -5L8 0', '#ffbb6e', 4)
    end()
  }
}
function waystone(f: number) {
  const phase = motion(f).phase
  base(100, 0, 51)
  p('M-82 -63V-162Q-77 -207 0 -266Q77 -207 82 -162V-63Z', across(-82, 164, stone), 5)
  p(
    'M-59 -56V-157Q-56 -196 0 -232Q56 -196 59 -157V-56Z',
    down(-232, 170, ['#14465c', '#171537', '#219c89']),
    5,
  )
  l('M-52 -66V-155Q-49 -190 0 -222Q52 -185 52 -155V-66', mint, 4)
  for (const s of [-1, 1]) {
    pillar(s * 77, -57, 40, 134)
    for (let i = 0; i < 3; i++) {
      move(s * (73 - i * 22), -190 - 24 * i, s * (0.32 + i * 0.19))
      ashlar(-16, -26, 32, 39)
      end()
    }
    fire(s * 78, -207, f + 2 * s + 4, 0.66)
  }
  p('M-24 -246L0 -281L24 -246L0 -209Z', across(-24, 48, gold), 5)
  p('M-11 -246L0 -266L11 -246L0 -224Z', mint, 3)
  for (let j = 0; j < 12; j++) {
    const a = phase + (j * Math.PI) / 6
    oval(Math.cos(a) * 36, -134 + Math.sin(a) * 50, 2 + (j % 2), 4, '#9affa9')
  }
  move(0, -137 + Math.sin(phase) * 11)
  glow(0, 0, 56, '#5affde88')
  p('M0 -41L25 -6L0 36L-25 -6Z', across(-25, 50, ['#41b499', '#d8fff7', '#27bdac']), 4)
  p('M0 -25L13 -6L0 17L-13 -6Z', '#115e63')
  gleam(1, -5, 12)
  end()
  move(0, 1, 0, 0.87, 0.66)
  stair(0, 0, 116)
  end()
}

// Sun Bulwarks brace behind a tall pavise, then bash with its face.
function sunBulwark(d: number, f: number) {
  const rear = d >= 5,
    side = d === 0 || d === 4,
    { walk, phase, hit, wind, blend } = motion(f)
  move(0, 0, 0, mirror(d), 1)
  for (const s of [-1, 1]) footstep(s, phase, walk, false, d)
  move(blend(0, -6, 10, 6), walk ? 3 * Math.cos(phase * 2) : 2 * Math.cos(phase), blend(0, -0.09, 0.12, 0.03))
  function pavise() {
    move(
      (side ? 34 : rear ? -22 : 5) + blend(0, -7, 24, 13),
      -58 + 3 * wind - 6 * hit,
      blend(0.02, -0.18, 0.17, 0.08),
      side ? 0.68 : 1,
      1,
    )
    p('M-55 -40L0 -63L55 -40L50 36L19 50H-19L-50 36Z', across(-55, 110, gold), 6)
    p(
      'M-46 -34L0 -53L46 -34L42 30L14 41H-14L-42 30Z',
      across(-47, 94, ['#a3332c', '#e96c28', '#bf3a20', '#75182f']),
      4,
    )
    l('M0 -53L0 41M-44 -19L43 -19M-43 18L43 18', '#ed9831', 4)
    for (const s of [-1, 1]) {
      for (const h of [-28, 27]) oval(s * 36, h, 4, 4, pearl, 2, '#7e3a21')
      move(0, 0, 0, s, 1)
      p('M23 42L42 21L52 17L50 36Z', across(16, 36, steel), 2)
      end()
    }
    sunEmblem(0, -7, 0.98)
    if (hit) gleam(0, -9, hit * 42)
    end()
  }
  if (rear) pavise()
  p('M-34 -94L22 -91L32 -33L5 -17L-27 -26L-57 -18Z', across(-60, 92, red), 5)
  for (const s of [-1, 1]) {
    oval(s * 29, -81, 21, 24, across(s * 29 - 19, 38, steel), 4)
    oval(s * 29, -81, 9, 9, across(s * 29 - 10, 22, gold), 2)
  }
  move(0, -24 + wind * 6)
  move(0, -116, 0.1 * Math.cos(phase))
  p('M-14 -2L-34 -33L-11 -24L0 -53L11 -24L34 -33L14 -2Z', across(-33, 66, gold), 4)
  end()
  helmet(d)
  l('M-30 -96Q-6 -112 30 -97', across(-30, 60, gold), 7)
  end()
  if (!rear) pavise()
  else sunEmblem(0, -60, 0.68)
  end()
  end()
}

function veilReaper(d: number, f: number) {
  const rear = d >= 5,
    { phase, walk, wind, hit, blend } = motion(f)
  move(0, 0, 0, mirror(d), 1)
  for (const s of [-1, 1]) footstep(s, phase, walk, true, d)
  move(
    blend(0, -9, 13, 6),
    -2 + (walk ? Math.cos(phase * 2) * 3 : Math.sin(phase) * 2) + wind * 5,
    blend(0, -0.09, 0.16, 0.09),
  )
  move(-18, -77, 0.12 * Math.cos(phase) + wind * 0.32)
  p(
    'M12 -13Q-53 0 -71 -9L-58 9L-103 24L-72 31L-90 44Q-33 43 4 17Z',
    down(-9, 59, ['#a64c80', '#d64475', '#7e1c50', '#461d47']),
    4,
  )
  l('M-15 9Q-47 17 -69 26', '#ff9790', 3)
  end()
  function scythe() {
    const angle = blend(0.12, -0.84, d === 2 ? 1.37 : rear ? 0.78 : 1.12, 1.42)
    move(blend(27, 7, 34, 32), blend(-49, -72, -84, -84), angle, 0.94 - 0.08 * hit, 0.94 - 0.08 * hit)
    box(-5, -120, 10, 160, 4, across(-6, 13, ['#edb96f', '#b97145', '#542a4b']), 4)
    box(-8, 27, 16, 14, 3, across(-8, 16, gold), 3)
    p(
      'M-23 -97Q43 -131 91 -35Q41 -92 -23 -79L-14 -88Z',
      down(-106, 68, ['#fcffe6', '#8dfbdb', '#4087a2', '#282148']),
      5,
    )
    p('M0 -97Q44 -112 83 -47Q41 -94 0 -88Z', '#275274')
    l('M10 -101Q39 -105 68 -72', '#fbfff1', 3)
    skull(-1, -93, 0.46, false, true)
    gauntlet(0, 0)
    end()
  }
  if (rear) scythe()
  p(
    'M-24 -97Q-27 -54 -55 -13L-29 -25L-25 -13L-9 -21L5 -10L16 -27L39 -13L25 -48L24 -94Z',
    across(-49, 90, ['#3e3459', '#644b89', '#302349', '#181832', '#49356a']),
    5,
  )
  l('M-36 -32Q-11 -49 -19 -77M15 -38L8 -75', '#9475aa', 3)
  l('M-25 -46Q-6 -39 27 -48', '#8d4f38', 7)
  box(-4, -49, 14, 11, 2, across(-4, 14, gold), 2)
  move(0, -107, -0.08 + wind * 0.14)
  p(
    'M-40 32Q-51 -16 -25 -44Q-4 -63 22 -55L50 -57L36 -45Q50 -23 42 29L18 45H-17Z',
    across(-44, 88, ['#4f4173', '#9170ad', '#583870', '#30224c']),
    5,
  )
  if (!rear) {
    oval(5, 1, 32, 35, '#141328', 4)
    skull(5, 3, 0.91)
    for (const s of [-1, 1]) {
      oval(10 + 12 * s, 5, 4, 5, '#ff4a79')
      glow(10 + 12 * s, 5, 13, '#ff347659')
    }
    p(
      'M-36 5Q-23 -21 -7 -22L7 -13L19 -24Q38 -21 42 -5L42 -24Q13 -63 -23 -37Z',
      across(-34, 78, ['#785795', '#4c2d68', '#301c45']),
      3,
    )
    l('M-35 -4L-8 -24L7 -16L19 -26L37 -18', '#bea1ce', 3)
  } else l('M-15 -34Q-23 -5 -12 14L4 5L16 18', '#bea1ce', 3)
  end()
  p('M-37 -82Q-7 -65 35 -82L28 -60L10 -52L-28 -61Z', across(-37, 72, ['#702341', '#fb7180', '#aa1f4e']), 4)
  skull(0, -66, 0.32)
  gauntlet(-24 + hit * 21, -53)
  if (!rear) scythe()
  end()
  end()
}

function paleHexer(d: number, f: number) {
  const rear = d >= 5,
    { phase, walk, wind, hit, blend } = motion(f)
  move(0, -13 + 4 * Math.sin(phase) - (walk ? 3 : 0) - wind * 7, 0, mirror(d), 1)
  move(-8, -45, 0.2 * Math.sin(phase) + (walk ? 0.65 : 0))
  p(
    'M-15 -12Q-36 13 -8 31L-19 46Q-1 48 13 36L17 42Q33 29 19 -9Z',
    down(-10, 65, ['#8b4cef', '#d66de2', '#fffbc3']),
    3,
    '#6d498c',
  )
  end()
  move(blend(0, -6, 9, 5), 0, 0.045 * Math.cos(phase) + hit * 0.09)
  p(
    'M-22 -96Q-23 -47 -55 -13L-29 -18L-23 -9L-3 -22L12 -7L23 -22L45 -12L34 -52L28 -100Z',
    across(-50, 99, ['#72586e', '#fff8e7', '#bca1c6', '#685283', '#46405c']),
    5,
  )
  p('M-4 -79L-17 -28L1 -35L13 -20L10 -62Z', '#6b4296', 3)
  l('M-21 -27L-1 -43L19 -28', '#f8c16d', 4)
  for (const s of [-1, 1]) {
    move(s * 23, -81, s * (0.45 + wind * 0.34))
    p('M-13 4L-21 -57L-8 -42L1 -91L11 -66L3 -29L18 0Z', across(-19, 33, bone), 4)
    end()
  }
  move(1, -105, -0.12 + hit * 0.14)
  p('M-37 -16Q-35 -51 8 -46L35 -23L37 4L22 30L5 40L-24 29L-37 8Z', across(-35, 74, bone), 5)
  if (!rear) {
    p('M-31 -13L-1 -5L32 -17L19 5L1 16L-22 9Z', '#251735', 2)
    oval(2, -1, 10, 13, '#bc4eed', 3)
    oval(2, -1, 3, 9, '#ffffbc')
    for (const s of [-1, 1]) {
      move(0, 0, 0, s, 1)
      l('M9 27L13 13L24 9M13 -23L8 -32', '#a4798e', 3)
      end()
    }
  }
  p('M-31 -33L-2 -22L27 -36L7 -11H-6Z', across(-30, 58, gold), 3)
  end()
  gauntlet(-29, -49 + wind * 4)
  move(blend(41, 29, 74, 56), blend(-63, -91, -70, -58))
  gauntlet(0, 8)
  glow(1, -23, 52, '#b45aff99')
  oval(0, -23, 19 + wind * 5, 19 + wind * 5, down(-45, 40, ['#ffbbf2', '#da66f3', '#52329e']), 4)
  move(0, -23, 0.32 * Math.sin(phase))
  oval(0, 0, 26, 10, undefined, 3, '#ffdf98')
  gleam(0, 0, 12 + hit * 17)
  end()
  end()
  end()
  end()
}

// A four-beat gait. Fore and hind hooves swing in diagonal pairs. Compress
// the body, exchange depth order and offset the hooves for a north/south view.
function duskRider(d: number, f: number) {
  const { phase, walk, blend, wind, hit } = motion(f),
    rear = d >= 5,
    front = d === 2 || d === 6
  const side = front ? 0.18 : d === 0 || d === 4 ? 1 : 0.76
  const bob = walk ? Math.cos(phase * 2) * 4 : Math.sin(phase) * 1.8
  move(0, 0, 0, mirror(d), 1)
  for (const left of [-1, 1]) {
    for (const fore of [-1, 1]) {
      const a = phase + (left === fore ? 0 : Math.PI) + 0.38 * fore,
        step = walk ? Math.sin(a) : 0
      const x = fore * 43 * side + left * (front ? 17 : 9),
        depth = -12 + left * 6 + (rear ? -fore : fore) * (1 - side) * 5
      const foot = step * 20 * (front ? 0.27 : 1),
        lift = walk ? Math.max(0, Math.cos(a)) * 16 : 0
      move(x, depth - lift)
      const leg = 'M0 ' + (-66 + lift + bob) + 'L' + (foot * 0.54 + fore * 7) + ' -30L' + foot + ' -3'
      l(leg, ink, 16)
      l(leg, left === 1 ? '#f0dec8' : '#b7a4ad', 8)
      oval(foot * 0.54 + fore * 7, -30, 8, 8, across(foot * 0.54 - 8 + fore * 7, 16, gold), 3)
      move(foot, 0, 0.22 * step)
      p('M-6 -11H6L14 0H-10Z', across(-8, 21, steel), 4)
      end()
      end()
    }
  }
  move(0, bob)
  function tail() {
    move(-49 * side, -78, 0.21 * Math.sin(phase) - 0.22 * Number(walk))
    p(
      'M5 -7Q-27 -28 -61 7L-43 3L-50 14L-39 11Q-58 37 -81 33Q-22 51 -10 15L13 15Z',
      down(-15, 61, ['#173e56', '#54dbbd', '#caffd4']),
      4,
    )
    l('M-8 -4Q-33 -6 -39 3', '#dcffd1', 3)
    end()
  }
  if (!rear) tail()
  move(0, -73, 0, 0.58 + 0.42 * side, 1)
  oval(0, 0, 70, 37, across(-67, 134, ['#342d50', '#7b638a', '#392e57', '#5e5976']), 5)
  for (let j = -2; j <= 2; j++) l('M' + j * 18 + ' -13q-7 21 5 35', '#c6b6b9', 7)
  p('M-53 -29L37 -26L23 22L0 34L-30 14Z', across(-53, 98, purple), 5)
  l('M-30 7L0 26L20 13', '#ffce68', 4)
  end()
  function mountHead() {
    move(
      50 * side,
      -103 + (rear ? -20 : front ? 14 : 3) + wind * 6 - hit * 3,
      0.04 * Math.sin(phase) + blend(0, -0.18, 0.12, 0.07),
    )
    p('M-34 36L-17 -42L13 -49L28 30L11 53L-14 55Z', across(-35, 67, stone), 5)
    for (let j = 0; j < 3; j++) l('M-12 ' + (16 + j * 10) + 'q12 4 31 -3', '#e8d8c7', 5)
    p(
      'M-31 15L-49 9L-34 -9L-58 -12L-26 -25L-43 -37L-6 -50L7 -34L-11 11Z',
      down(-50, 60, ['#cbffcc', '#57dbbd', '#285972']),
      4,
    )
    move(front ? 0 : 18, -18, 0.16 * side)
    p(
      'M-26 -20L-29 -47L-11 -30L8 -30L19 -55L26 -15L36 2L42 29L30 38L4 27L-6 8L-22 1Z',
      across(-25, 66, bone),
      5,
    )
    oval(5, -5, 12, 11, ink)
    oval(9, -5, 5, 5, mint)
    oval(30, 22, 4, 7, shade)
    l('M-14 10L30 -10M15 28L39 13', '#573345', 7)
    oval(16, -2, 6, 6, across(10, 12, gold), 2)
    end()
    end()
  }
  if (rear) mountHead()
  move(blend(0, -4, 6, 3), -95 + wind * 5, blend(0, -0.11, 0.16, 0.07))
  move(-12, -53, 0.1 * Math.cos(phase) + 0.12 * Number(walk))
  p(
    'M6 -13Q-44 10 -75 -17L-62 5L-102 1L-77 18L-89 30Q-38 12 -11 33L7 14Z',
    across(-98, 110, ['#241b46', '#6b488e', '#ae75c8', '#422654']),
    5,
  )
  l('M-72 20Q-42 6 -29 18', '#f5b253', 4)
  end()
  p('M-24 -60L24 -60L22 -2L0 8L-22 -5Z', across(-26, 51, steel), 5)
  for (const y of [-37, -24, -11]) l('M-20 ' + y + 'q21 10 38 0', '#65516c', 4)
  p('M-27 -55L-27 -27L-45 -34L-43 -53L-37 -62Z', across(-43, 18, gold), 4)
  move(-16, 3, -0.23)
  box(-11, -6, 21, 48, 8, across(-10, 21, steel), 4)
  box(-14, 29, 33, 16, 6, across(-14, 33, stone), 4)
  end()
  skull(0, -76, 1.04, rear, true)
  p('M-37 -72Q-35 -115 -9 -115L0 -133L8 -115Q34 -109 36 -79L12 -84L4 -70L-6 -83Z', across(-37, 74, purple), 5)
  l('M-27 -83L-7 -89L4 -81L12 -90L28 -87', across(-31, 62, gold), 4)
  gleam(-15, -101, 9, mint)
  end()
  if (!rear) mountHead()
  else tail()
  const angle = blend(0.49 + 0.055 * Math.cos(phase), 0.02, rear ? 1.14 : front ? 1.86 : 1.57, 1.33)
  move(blend(25, 13, 34, 30), -121 + wind * 12, angle, 1, front ? 0.82 : 1)
  box(-5, -104, 10, 166, 4, across(-5, 10, bone), 4)
  p('M0 -150L19 -85L0 -100L-19 -85Z', across(-18, 36, steel), 5)
  l('M0 -136V-105', '#65f6cc', 4)
  box(-10, -96, 20, 11, 3, across(-10, 20, gold), 3)
  p('M-5 -86L-22 -85L-47 -66L-31 -65L-44 -56L-13 -67L-5 -77Z', '#b56ad1', 3)
  gauntlet(0, 0)
  end()
  end()
  end()
}

// The banner foreshortens as the Herald lunges. Its lower fork trails
// the pennant by a quarter cycle so the two edges billow independently.
function dawnHerald(d: number, f: number) {
  const rear = d >= 5,
    { walk, phase, wind, hit, blend } = motion(f)
  move(0, 0, 0, mirror(d), 1)
  for (const dir of [-1, 1]) footstep(dir, phase, walk, false, d)
  move(
    blend(-1, -7, 10, 3),
    walk ? 3 * Math.cos(phase * 2) : 2 * Math.sin(phase),
    blend(0, -0.08, 0.12, 0.02),
  )
  const banner = () => {
    move(32 + 14 * hit, -56 + wind * 6, blend(0.05, -0.14, 0.33, 0.22), 1, 1 - 0.18 * hit)
    box(-5, -197, 10, 237, 3, across(-5, 10, ['#ffd797', '#b0632e', '#472132']), 4)
    const ripple = Math.sin(phase) * 7,
      flutter = Math.cos(phase) * 9
    move(0, -178)
    p(
      `M-6 1C-58 ${6 + ripple} -71 ${-31 + flutter} -128 ${-2 + ripple}L-104 ${21 + flutter}L-126 ${58 + flutter}C-72 ${39 + ripple} -39 ${83 + flutter} -6 55Z`,
      down(-11, 85, ['#ec6139', '#aa182c', '#7b0829', '#3b1e3a']),
      5,
    )
    l(
      `M-9 7C-55 ${10 + ripple} -79 ${-22 + flutter} -117 ${1 + ripple}M-8 48C-42 ${73 + flutter} -83 ${32 + ripple} -113 ${50 + flutter}`,
      gold[2],
      3.5,
    )
    move(-60, 20 + 3 * Math.sin(phase), -0.15 * Math.cos(phase), 0.74)
    sunEmblem(0, 0, 1)
    oval(0, 0, 12, 12, ink, 2, '#ffdf88')
    gleam(-3, -5, 5)
    end()
    p('M-15 -4L0 -33L15 -4L0 8Z', across(-15, 30, gold), 4)
    gleam(-3, -9, 8)
    end()
    box(-9, -132, 18, 10, 2, across(-9, 18, gold), 3)
    gauntlet(1, 0)
    end()
  }
  if (rear) banner()
  p(
    'M-23 -87Q-30 -52 -55 -21L-21 -27L-12 -13L3 -27L27 -13L23 -80Z',
    across(-54, 86, ['#892540', '#fa6d35', '#c91b34', '#702043']),
    4,
  )
  l('M-39 -27L-19 -35L-11 -24L3 -35L20 -26', '#ffda89', 3)
  p('M-23 -85H19L25 -39L-3 -30L-28 -41Z', across(-29, 56, steel), 5)
  for (const dir of [-1, 1]) {
    oval(dir * 27, -66, 16, 18, across(dir * 27 - 15, 30, gold), 4)
  }
  move(-1, -6 + wind * 4)
  helmet(d)
  p('M-28 -105L-47 -127L-23 -121L-14 -148L-4 -121L21 -138L28 -105L7 -92Z', across(-40, 72, gold), 4)
  oval(-1, -111, 10, 10, ink, 3, '#e39938')
  gleam(-5, -115, 6, '#ffdf9b')
  end()
  if (!rear) banner()
  gauntlet(-27, -46)
  if (hit) gleam(51, -66, hit * 16, '#ffcb83')
  end()
  end()
}

// Lantern light marks a field base. Its swinging cage is readable even
// after the surrounding masonry has been reduced to a few pixels.
function watchLamp(f: number) {
  const wobble = Math.sin(motion(f).phase)
  base(99, 0, 58)
  base(76, -29, 60, true)
  for (const s of [-1, 1]) {
    move(s * 41, -66, s * 0.12)
    pillar(0, 0, 41, 122)
    end()
  }
  p('M-20 -77L-31 -169H31L20 -77L0 -49Z', across(-30, 60, purple), 4)
  l('M-15 -89L0 -71L15 -89', '#e8ac52', 5)
  skull(-1, -119, 0.58, false, true)
  box(-79, -198, 158, 27, 8, across(-79, 158, stone), 5)
  box(-72, -186, 144, 10, 4, across(-72, 144, gold), 3)
  move(0, -242, 0.04 * wobble)
  oval(0, 0, 53, 57, '#143e51', 8)
  oval(0, 0, 46, 51, across(-44, 88, ['#136966', '#53fdca', '#299f99']), 3)
  for (const x of [-31, 30]) l('M' + x + ' -42v85', ink, 6)
  fire(0, 38, f, 1.15)
  gleam(1, 1, 15 + wobble * 4, '#f2ffdb')
  glow(0, 0, 85, '#72ffcc66')
  end()
  p('M-75 -268L-30 -310L0 -331L32 -310L75 -268L28 -279L0 -269L-25 -279Z', across(-72, 144, purple), 6)
  l('M-62 -274L-24 -284L0 -276L28 -284L62 -274', across(-61, 122, gold), 6)
  oval(0, -327, 13, 13, across(-13, 26, gold), 3)
  for (const s of [-1, 1]) {
    move(74 * s, -168, 0.1 * wobble, s, 1)
    p('M0 -17L24 -6V59L8 45L0 51Z', down(-20, 74, ['#248077', '#13394c']), 4)
    l('M9 0V34', mint, 3)
    end()
  }
}
function boneHall(f: number) {
  base(149, 0, 62, true)
  box(-131, -231, 262, 172, 9, across(-140, 280, stone), 7)
  for (const side of [-1, 1]) {
    pillar(side * 122, -47, 48, 192)
    lancet(side * 85, -107, 40, 92, true)
    fire(side * 119, -225, f + side + 2, 0.8)
  }
  roof(0, -294, 143, 294, 89)
  l('M-143 -202H142', across(-142, 284, gold), 8)
  box(-62, -194, 124, 142, 5, across(-62, 124, stone), 6)
  p(
    'M-54 -59V-113Q-55 -187 0 -191Q54 -182 54 -110V-59Z',
    down(-186, 130, ['#331f39', '#504365', '#283146']),
    6,
  )
  for (const x of [-31, -10, 10, 31]) l('M' + x + ' -159V-93', across(-35, 70, steel), 5)
  for (const s of [-1, 1]) {
    move(0, -207, s * 0.67, 1.28)
    box(-5, -111, 10, 171, 3, across(-5, 10, bone), 4)
    p('M-14 -90L0 -139L14 -90L0 -99Z', across(-14, 28, steel), 4)
    box(-9, -83, 18, 14, 2, across(-9, 18, gold), 3)
    end()
  }
  skull(0, -210, 1.26, false, true)
  stair(0, 0, 129)
}

function healer(d: number, f: number, enemy: boolean) {
  const { phase, hit, wind, walk, blend } = motion(f)
  const cloak = enemy
    ? ['#862331', '#f7c759', '#d8562e', '#74253f']
    : ['#192843', '#75e9bb', '#347578', '#263452']
  const light = enemy ? '#ffcb65' : mint
  const rear = d >= 5
  move(0, -7, 0, mirror(d), 1)
  for (const side of [-1, 1]) footstep(side, phase, walk, !enemy, d)
  move(blend(0, -3, 6, 4), 3 * Math.sin(phase) - 5 * wind, blend(0.02, -0.13, 0.1, 0.03))
  p('M-24 -86L-43 -15L-10 -5L0 -13L14 -4L43 -18L23 -89Z', across(-45, 90, cloak), 5)
  l('M-33 -22L-10 -15L0 -24L14 -14L34 -22', across(-39, 78, gold), 4)
  p('M-11 -88H10L9 -49L0 -28L-10 -50Z', across(-10, 20, bone), 3)
  move(-3, -106, 0.05 * Math.cos(phase))
  p('M-36 26Q-62 -13 -8 -57L9 -66L12 -53Q50 -24 36 20L21 39Z', across(-39, 78, cloak), 5)
  if (!rear) {
    oval(3, 2, 32, 32, ink, 4, '#efd0a0')
    if (enemy) {
      p('M-19 -9L25 -9L21 19L2 27L-15 18Z', across(-17, 40, bone), 3)
      l('M-12 0L-4 3M11 3L19 0', '#69223a', 4)
      sunEmblem(4, -18, 0.36)
    } else {
      skull(3, 3, 0.72, false, true)
      p('M-18 -16L-8 -33L1 -23L13 -40L19 -16Z', across(-17, 35, gold), 3)
    }
  } else l('M-15 -24L-1 -4L8 -18', light, 3)
  end()
  gauntlet(-24, -54 + Math.cos(phase) * 4)
  move(blend(39, 21, 56, 50), blend(-57, -77, -67, -55), blend(0.1, -0.39, 0.43, 0.23))
  box(-5, -79, 10, 115, 2, across(-5, 10, enemy ? gold : bone), 4)
  if (enemy) sunEmblem(0, -88, 0.83)
  else {
    p('M-23 -94L-8 -91L0 -108L8 -91L24 -93L12 -79L14 -63L0 -71L-13 -63L-11 -79Z', across(-24, 48, gold), 4)
    oval(0, -85, 13, 15, '#68eebe', 3)
    l('M-7 -85H7M0 -93V-77', pearl, 4)
  }
  glow(0, -86, 27 + wind * 14, light + '8f')
  gleam(3, -86, 5 + hit * 18)
  gauntlet(0, 0)
  end()
  end()
  end()
}
function thrower(d: number, f: number) {
  const { walk, phase, blend, hit } = motion(f)
  move(0, -4, 0, mirror(d), 1)
  const axle = (x: number, y: number, near: boolean) => {
    move(x, y, 0, near ? 0.9 : 0.68, 1)
    oval(0, 0, 34, 36, across(-32, 66, stone), 5)
    oval(0, 0, 26, 27, '#32283d', 3, '#ce9754')
    move(0, 0, walk ? phase : 0)
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 4)
      l('M0 -24V24', '#b7a1ad', 6)
    }
    end()
    oval(0, 0, 11, 11, across(-11, 22, gold), 4)
    end()
  }
  axle(-55, -78, false)
  axle(63, -77, false)
  move(0, Math.cos(phase * 2) * (walk ? 3 : 1))
  box(-90, -99, 179, 38, 6, down(-99, 38, ['#be8660', '#6c4754', '#402c41']), 5)
  l('M-79 -89H80', '#ffe6a6', 3)
  for (const i of [-1, 1]) {
    move(i * 38, -74, i * 0.53)
    box(-10, -105, 20, 107, 3, across(-10, 20, bone), 5)
    end()
  }
  move(-2, -148, blend(-0.32, -0.64, 1.02, 0.56))
  box(-118, -10, 207, 20, 7, across(-115, 208, ['#6d3857', '#b5a5b0', '#5c4571']), 5)
  box(-132, -20, 42, 39, 9, across(-128, 40, gold), 4)
  box(64, -17, 31, 58, 7, across(60, 35, purple), 4)
  if (hit < 0.73) skull(78, -25, 0.72, false, true)
  l('M-64 0H56', mint, 3)
  end()
  oval(0, -146, 16, 17, across(-15, 30, gold), 4)
  skull(-8, -81, 0.7)
  end()
  axle(-61, -38, true)
  axle(61, -38, true)
  end()
}
function hammerman(d: number, f: number, big: boolean) {
  const { phase, walk, hit, wind, blend } = motion(f)
  const rear = d >= 5,
    scale = big ? 1.53 : 1
  move(0, -6, 0, mirror(d) * scale, scale)
  for (const side of [-1, 1]) footstep(side, phase, walk, false, d)
  move(blend(0, -7, 9, 4), wind * 4 + Math.cos(phase) * (walk ? 3 : 1.9), blend(0.03, -0.08, 0.14, 0.05))
  const hot = ['#dd6a29', '#fff388', '#f17218', '#95162d']
  const edge = ['#4a4053', '#ab9b99', '#756177', '#3e344d']
  if (big)
    for (const i of [-1, 1]) {
      box(27 * i - 11, -147, 22, 107, 5, across(27 * i - 11, 22, edge), 5)
      fire(27 * i, -142, f + i + 1, 0.58, true)
    }
  p('M-34 -104H30L41 -37L-1 -16L-35 -34Z', across(-36, 75, big ? edge : red), 5)
  for (const i of [-1, 1]) {
    move(i * 36, -75, i * 0.27)
    box(-18, -19, 36, 40, 10, across(-18, 36, edge), 4)
    l('M-16 -1H16', '#ff9d45', 5)
    end()
  }
  if (big) {
    box(-21, -65, 42, 35, 7, down(-61, 33, hot), 4)
    l('M-12 -60V-36M0 -60V-35M12 -60V-36', ink, 5)
    box(-32, -142, 64, 65, 12, across(-33, 65, edge), 5)
    l('M-22 -111H22', ink, 14)
    if (!rear) {
      l('M-20 -111L-8 -108M6 -108L19 -111', '#ffdf59', 5)
      glow(0, -107, 46, '#ff7e2878')
      p('M-16 -99H19L10 -78H-6Z', across(-12, 32, steel), 3)
    }
    p('M-41 -157L-17 -135L0 -161L15 -133L40 -155L28 -121H-26Z', across(-41, 82, gold), 4)
  } else {
    helmet(d)
    p(
      'M-36 -103Q-30 -146 4 -139Q37 -138 35 -104Z',
      across(-35, 70, ['#aa3817', '#ffcb4d', '#e07418', '#813222']),
      4,
    )
    box(-42, -106, 84, 11, 4, across(-42, 85, gold), 3)
    oval(1, -114, 12, 12, '#ff9731', 3)
    if (!rear) gleam(1, -114, 9)
  }
  gauntlet(-37, -51)
  move(blend(39, 9, 37, 35), blend(-55, -76, -60, -55), blend(0.38, -0.87, 1.46, 1.03))
  box(-6, -89, 12, 123, 3, across(-6, 12, bone), 4)
  box(-36, -106, 72, 38, 6, across(-36, 72, edge), 5)
  for (const i of [-1, 1]) box(i * 35 - 6, -109, 13, 43, 4, across(i * 35 - 6, 12, gold), 3)
  box(-14, -100, 28, 26, 5, across(-14, 28, hot), 3)
  l('M-9 -87H8', pearl, 4)
  if (hit) gleam(3, -87, hit * 20)
  gauntlet(0, 0)
  end()
  end()
  end()
}
function inquisitor(d: number, f: number) {
  const rear = d >= 5,
    { phase, wind, hit, blend } = motion(f)
  move(blend(0, -7, 8, 5), -14 + Math.sin(phase) * 6, 0, mirror(d), 1)
  for (const s of [-1, 1]) {
    move(s * 26, -133, s * (wind * 0.48 - hit * 0.3 + Math.cos(phase) * 0.09), s, 1)
    for (let i = 0; i < 4; i++) {
      move(0, 14 * i, i * 0.17, 1 - i * 0.08, 1)
      p('M0 23Q43 -45 121 -91L99 -32L54 13L20 45Z', across(0, 125, bone), 5)
      l('M24 21Q49 -19 98 -64', '#d79750', 4)
      end()
    }
    end()
  }
  p(
    'M-34 -157L38 -156Q42 -50 77 -11L23 -24L0 0L-34 -18L-67 -9Q-40 -64 -34 -157Z',
    across(-62, 130, ['#901e42', '#ff4b52', '#ca2e4b', '#681337']),
    6,
  )
  p('M-26 -162L28 -165L27 -65L0 -12L-28 -71Z', across(-30, 60, bone), 5)
  l('M-8 -95L0 -52L8 -95', gold[1], 5)
  move(0, -171, blend(0, -0.12, 0.15, 0.07))
  p('M-45 14L-51 -32L-35 -68L0 -89L39 -65L50 -31L42 15L0 49Z', across(-47, 95, bone), 6)
  if (!rear) {
    p('M-42 -18L-2 -9L44 -18L23 12L0 35L-19 12Z', '#34203a', 4)
    for (const i of [-1, 1]) oval(i * 16, 1, 5, 9, '#fc6663')
    p('M-14 9L1 -21L14 8L1 22Z', across(-14, 28, gold), 3)
  }
  p('M-46 -73L-34 -46L-14 -60L0 -117L14 -60L36 -46L46 -73L39 -26L0 -11L-39 -23Z', across(-47, 95, gold), 4)
  sunEmblem(0, -49, 0.88)
  end()
  for (const s of [-1, 1]) gauntlet(s * (40 + hit * 25), -114 - wind * 21)
  move(0, -103 - wind * 21)
  glow(0, 0, 70, '#ffa73277')
  sunEmblem(0, 0, 1.25)
  gleam(0, 0, 10 + hit * 45)
  end()
  end()
}

// The four citadels occupy the rear wall of their courtyards. An exposed
// commander stands on the forecourt, in front of the animated standard.
function stronghold(i: number, f: number) {
  const palette = [
    ['#661b31', '#ec7143', '#9c3324', '#672240'],
    ['#49203e', '#b44a71', '#81204f', '#4d2546'],
    ['#27203b', '#70516b', '#523956', '#211629'],
    ['#302750', '#9a82cb', '#674682', '#302750'],
  ][i]
  const ember = i === 2
  const trim = across(-250, 500, ['#684251', '#cda795', '#996e68', '#67444e'])
  base(304, -7, 99, true)
  box(-248, -363, 496, 268, 22, trim, 10)
  for (let j = 0; j < 6; j++) {
    for (let k = 0; k < 8; k++) ashlar(k * 58 - 233, -331 + j * 40, 58, 40, i === 0)
  }
  const flanks = (x: number, high: number) => {
    const size = i === 1 ? 88 : 108
    move(x, -78)
    box(-size / 2, -high, size, high, 10, across(-size / 2, size, stone), 8)
    for (let j = 1; j <= 3; j++)
      box(-size / 2 - 7, (-high * j) / 4, size + 14, 16, 4, across(-size / 2, size, steel), 5)
    if (i === 1 || i === 3) {
      roof(0, -high - 155, 7, size + 35, 160, 0, palette)
      finial(0, -high - 148, 0.78)
    } else {
      box(-size / 2 - 10, -high - 9, size + 20, 41, 9, across(-size / 2, size, stone), 7)
      for (const dx of [-1, 0, 1]) ashlar(dx * size * 0.39 - 14, -high - 28, 27, 38, i === 0)
    }
    lancet(0, -high * 0.56, 42, high * 0.32, true)
    p('M-25 -114H25V-42L0 -19L-25 -42Z', across(-25, 50, red), 5)
    sunEmblem(0, -75, 0.55)
    end()
  }
  if (ember) {
    for (const [j, x] of [-131, -47, 47, 131].entries()) {
      const top = j % 3 === 0 ? -472 : -514
      box(x - 29, top, 58, 278, 9, across(x - 32, 64, stone), 6)
      for (const y of [top + 12, top + 71, top + 135]) box(x - 35, y, 70, 16, 3, across(x - 33, 66, gold), 5)
      fire(x, top + 11, f + j, 1.42, true)
    }
    roof(0, -409, 225, 406, 121, 0, palette)
  } else {
    roof(0, -507, 210, 500, 191, 0, palette)
    if (i === 0) {
      box(-102, -512, 204, 44, 6, trim, 6)
      for (let k = -2; k <= 2; k++) ashlar(k * 44 - 16, -535, 30, 41, true)
    }
    if (i === 1 || i === 3) {
      roof(0, -625, 13, 229, 147, 0, palette)
      finial(0, -625, 1.32)
    }
  }
  for (const side of [-1, 1]) {
    flanks(side * 236, i === 1 ? 422 : i === 3 ? 376 : 315)
    lancet(side * 137, -151, 61, 150, true)
    fire(side * 143, -93, f + 1, 0.96, true)
  }
  if (i !== 1) {
    const flag = i === 3 ? 149 : 0
    move(flag, i === 0 ? -477 : i === 3 ? -427 : -300)
    box(-6, -131, 12, 165, 4, across(-6, 12, gold), 4)
    const t = Math.sin(motion(f).phase) * 11
    p(
      `M1 -124C55 -153 95 ${-97 + t} 153 ${-129 + t}L126 ${-87 + t}L146 ${-50 + t}Q76 -35 2 -59Z`,
      across(0, 150, red),
      5,
    )
    sunEmblem(56, -92, 0.88)
    end()
  }
  p('M-108 -85V-282L0 -368L108 -282V-85Z', across(-100, 200, stone), 8)
  p(
    'M-73 -80V-186Q-70 -232 0 -265Q69 -235 73 -186V-80Z',
    down(-260, 192, ember ? ['#60213f', '#f75523', '#ffcd3d'] : ['#211726', '#4c334c', '#ad5739']),
    8,
  )
  l('M-88 -102V-186Q-90 -239 0 -282Q90 -239 88 -186V-102', across(-88, 176, gold), 11)
  for (let k = -2; k <= 2; k++) box(k * 26 - 5, -195, 10, 95, 3, across(k * 26 - 5, 10, steel), 3)
  if (i === 1) {
    oval(0, -355, 83, 86, across(-82, 165, gold), 8)
    oval(0, -355, 68, 71, '#63274c', 4)
    move(0, -355)
    for (let j = 0; j < 10; j++) {
      c.rotate(Math.PI / 5)
      oval(0, -41, 13, 24, down(-65, 48, ['#fff4db', '#ff9968', '#cf4177']), 3)
    }
    sunEmblem(0, 0, 0.85)
    end()
  } else if (i === 2) {
    oval(0, -317, 74, 74, across(-75, 150, gold), 8)
    oval(0, -317, 58, 58, '#582d4b', 6)
    fire(0, -270, f, 1.4, true)
  } else {
    p('M-79 -396L0 -370L79 -396L67 -304L0 -258L-67 -304Z', across(-74, 148, palette), 7)
    if (i === 3) p('M-53 -367L-27 -334L0 -371L26 -335L56 -368L42 -303H-41Z', across(-55, 110, gold), 5)
    else sunEmblem(0, -335, 1.6)
  }
  stair(0, -2, 202)
  for (let d = -3; d <= 3; d++) l('M' + d * 25 + ' -68v9', '#534462', 3)
}
function landmark(k: string, f: number) {
  if (k === 'arch' || k === 'relicShrine') {
    base(90, 0, 44)
    for (const s of [-1, 1]) {
      pillar(s * 62, -38, 42, s === 1 ? 101 : 128)
      ashlar(s * 55 - 25, s === 1 ? -148 : -185, 51, 25)
    }
    if (k === 'relicShrine') {
      move(0, -144 + 5 * Math.sin(motion(f).phase))
      glow(0, 0, 75, '#dfb1ff9b')
      p('M-34 0L0 -61L34 0L0 54Z', across(-35, 70, ['#9033ae', '#ffb7ed', '#9c3dc2']), 4)
      gleam(-5, -11, 22)
      end()
    } else {
      finial(0, -41, 1.7)
      fire(0, -103, f, 1.3)
    }
    return
  }
  if (k === 'cache') {
    base(71, 0, 41)
    for (let i = -1; i < 2; i++) {
      skull(i * 35, -55 - i * 8, 0.54)
    }
    skull(-1, -91, 0.8)
    glow(4, -86, 55, '#ffdb8752')
    gleam(25, -106, 13)
    return
  }
  if (k === 'camp') {
    move(0, -5)
    p(
      'M-129 -51L-43 -184L78 -162L136 -34L35 0Z',
      across(-125, 258, ['#6a263d', '#dd5531', '#fdb36b', '#992439']),
      6,
    )
    p('M-43 -184L40 -15L-127 -51Z', across(-129, 165, red), 5)
    p('M-82 -53L-44 -146L-14 -37Z', '#291a38', 5)
    l('M42 -20L-50 -191M-31 -194L-134 -41', across(-134, 175, bone), 6)
    sunEmblem(46, -102, 1.03)
    fire(-95, -14, f, 0.73, true)
    end()
    return
  }
  for (const side of [-1, 1]) {
    move(side * 52, side === 1 ? -12 : -42, 0, 1)
    box(-61, -124, 126, 114, 5, across(-62, 128, stone), 6)
    roof(0, -187, 57, 143, 71, 0, ['#61415c', '#d56955', '#9e594c', '#5d3653'])
    lancet(28, -46, 34, 55, true)
    box(-42, -76, 36, 64, 8, '#241c35', 4)
    box(-45, -130, 14, 22, 3, down(-130, 35, bone), 2)
    end()
  }
}
