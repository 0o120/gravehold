import type { World } from './map'
type C = CanvasRenderingContext2D
export function canvas(w: number, h = w) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
export function rand(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
export const TAU = Math.PI * 2
export function oval(c: C, x: number, y: number, a: number, b: number, color: string) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, a, b, 0, 0, TAU)
  c.fill()
}
export function shape(c: C, path: string, fill: string, stroke = '#191933', w = 2) {
  const p = new Path2D(path)
  c.fillStyle = fill
  c.fill(p)
  if (w) {
    c.strokeStyle = stroke
    c.lineWidth = w
    c.stroke(p)
  }
}

// Give WebGL an immutable bitmap so the first upload does not need
// to synchronise a mutable DOM canvas with the browser compositor.
export function paintSurface(w: number, h = w) {
  if (
    typeof OffscreenCanvas !== 'undefined' &&
    typeof OffscreenCanvas.prototype.transferToImageBitmap === 'function'
  ) {
    const buffer = new OffscreenCanvas(w, h)
    const ctx = buffer.getContext('2d', { willReadFrequently: true })
    if (ctx) return { ctx: ctx as unknown as C, take: () => buffer.transferToImageBitmap() }
  }
  const buffer = canvas(w, h)
  return { ctx: buffer.getContext('2d', { willReadFrequently: true })!, take: () => buffer }
}

// Pigment and dressing are shared across chunks. Fine paving is staggered per row.
function pattern(road: boolean) {
  const c = paintSurface(768).ctx,
    R = rand(73821)
  c.fillStyle = road ? '#454e70' : '#354763'
  c.fillRect(0, 0, 768, 768)
  if (road) {
    for (let j = 0; j < 64; j++)
      for (let i = -1; i < 40; i++) {
        const x = i * 19.2 + (j % 2) * 9.6,
          y = j * 12,
          L = R() * 6
        c.fillStyle = 'hsl(230 20% ' + (41 + L) + '%)'
        c.beginPath()
        c.roundRect(x, y, 18.4, 11.2, 2 + R())
        c.fill()
        c.fillStyle = '#e1e0ff23'
        c.fillRect(x + 2, y + 1, 13, 1.1)
      }
  } else {
    for (let j = 0; j < 4200; j++) {
      const x = R() * 768,
        y = R() * 768
      oval(c, x, y, 2 + R() * 14, 1 + R() * 7, j % 2 ? '#2334522b' : '#63659220')
    }
    for (let j = 0; j < 12700; j++) {
      const x = R() * 768,
        y = R() * 768
      c.strokeStyle = ['#26365380', '#7694a343', '#7c76a12a', '#2342586a'][j % 4]
      c.lineWidth = 1.35
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + R() * 5 - 3, y - R() * 5)
      c.stroke()
    }
  }
  for (let i = 0; i < 285; i++) {
    const x = R() * 768,
      y = R() * 768
    for (let j = 0; j < R() * 7; j++) {
      const a = x + R() * 25,
        b = y + R() * 25,
        t = R() * 3 + 0.7
      oval(c, a, b, t, t * 0.8, '#131a3555')
      oval(c, a - 0.5, b - 1, t, t * 0.6, ['#9895b277', '#7a729777', '#e3854d88', '#eab36577'][i % 4])
    }
  }
  return c.canvas
}
export function compass(c: C, x: number, y: number, r: number) {
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  for (const t of [1, 0.94, 0.83, 0.54, 0.5, 0.23]) {
    c.strokeStyle = '#253358aa'
    c.lineWidth = 0.026
    c.beginPath()
    c.arc(0, 0, t, 0, TAU)
    c.stroke()
    c.strokeStyle = '#acacc688'
    c.lineWidth = 0.012
    c.beginPath()
    c.arc(0, 0, t - 0.017, 0, TAU)
    c.stroke()
  }
  for (let j = 0; j < 16; j++) {
    c.rotate(TAU / 16)
    c.save()
    c.scale(1, j % 2 ? 0.88 : j % 4 ? 0.49 : 0.63)
    shape(c, 'M0 0L0 -1 .096 -.24Z', '#a8a8cb8a', '#354669', 0.01)
    shape(c, 'M0 0L0 -1 -.096 -.24Z', '#303859a8', '#354669', 0.01)
    c.restore()
  }
  c.restore()
}

export type TileWorld = Pick<World, 'n' | 'sites' | 'bells' | 'outposts' | 'road' | 'terrain'>
export type TileOrder = { id: number; cx: number; cy: number; small: boolean; epoch: number }
export function pigments() {
  const ground = pattern(false),
    paving = pattern(true)
  return (w: TileWorld, cx: number, cy: number, small: boolean) => {
    const n = w.n,
      key = cy * 16 + cx
    const surface = paintSurface(small ? 256 : 512),
      c = surface.ctx
    if (small) c.scale(0.5, 0.5)
    const s = 32
    c.translate(-cx * 512, -cy * 512)
    const bg = c.createPattern(ground, 'repeat')!,
      road = c.createPattern(paving, 'repeat')!
    c.fillStyle = bg
    c.fillRect(cx * 512, cy * 512, 512, 512)
    const paths = new Path2D(),
      wet = new Path2D(),
      R = rand(812 + key)
    for (let y = cy * 16 - 1; y <= cy * 16 + 16; y++)
      for (let x = cx * 16 - 1; x <= cx * 16 + 16; x++) {
        if (x < 0 || y < 0 || x >= n || y >= n) continue
        const i = y * n + x,
          t = w.terrain[i]
        if (w.road[i]) {
          const r = s * (0.83 + 0.11 * Math.sin(i * 17))
          paths.moveTo((x + 0.5) * s + r, (y + 0.5) * s)
          paths.arc((x + 0.5) * s, (y + 0.5) * s, r, 0, TAU)
        }
        if (t === 4) wet.roundRect(x * s - 2, y * s - 2, s + 4, s + 4, 6)
      }
    c.strokeStyle = '#20243975'
    c.lineWidth = 6
    c.stroke(paths)
    c.fillStyle = road
    c.fill(paths)
    for (const p of [...w.sites, ...w.bells, ...w.outposts]) {
      const r = w.sites.includes(p) ? 5 : w.bells.includes(p) ? 4 : 2.2
      if (Math.abs(cx * 16 + 8 - p.x) > 9 + r || Math.abs(cy * 16 + 8 - p.y) > 9 + r) continue
      c.beginPath()
      c.arc(p.x * s, p.y * s, r * s, 0, TAU)
      c.fill()
      compass(c, p.x * s, p.y * s, r * s)
    }
    c.lineWidth = 11
    c.strokeStyle = '#786687'
    c.stroke(wet)
    c.lineWidth = 6
    c.strokeStyle = '#2d304e'
    c.stroke(wet)
    c.fillStyle = '#161f3d'
    c.fill(wet)
    for (let y = cy * 16; y < cy * 16 + 16; y++)
      for (let x = cx * 16; x < cx * 16 + 16; x++) {
        const i = y * n + x,
          t = w.terrain[i]
        if (t === 4) {
          for (let k = 0; k < 3; k++) oval(c, x * s + R() * s, y * s + R() * s, 2 + R() * 7, 1, '#4f758455')
        }
        if (!w.road[i] && (w.road[i + 1] || w.road[i - 1] || w.road[i + n] || w.road[i - n])) {
          for (let k = 0; k < 9; k++)
            oval(c, x * s + R() * s, y * s + R() * s, 1 + R() * 2, 1 + R(), k % 3 ? '#1d234144' : '#d4825199')
        }
      }

    return surface.take()
  }
}
