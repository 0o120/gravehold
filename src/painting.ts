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

export type TileWorld = Pick<
  World,
  'n' | 'sites' | 'bells' | 'outposts' | 'road' | 'terrain' | 'zone' | 'horizontalDecks'
>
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
    if (w.zone) {
      // Use overlapping dabs in a single path per district. The one-tile
      // apron is drawn identically in adjacent terrain chunks, so a ridge
      // never forms a seam when the camera crosses a chunk boundary.
      const wash = ['', '#a989ce54', '#dba04645', '#20644857', '', '#aa644946', '#9a60c342']
      const bands = wash.map(() => new Path2D())
      const ore: number[] = [],
        ridge = new Path2D()
      for (let y = cy * 16 - 1; y <= cy * 16 + 16; y++)
        for (let x = cx * 16 - 1; x <= cx * 16 + 16; x++) {
          if (x < 0 || x >= n || y < 0 || y >= n) continue
          const index = y * n + x,
            k = w.zone[index]
          if (!k || k === 4) continue
          const band = bands[k],
            px = x * s + 16,
            py = y * s + 16,
            r = 25.2 + Math.sin(index * 9.1) * 1.8
          band.moveTo(px + r, py)
          band.arc(px, py, r, 0, TAU)
          if (k === 1) {
            ridge.moveTo(px + r - 3, py)
            ridge.arc(px, py, r - 3, 0, TAU)
          }
          if (k === 2) ore.push(index)
        }
      for (const k of [3, 5, 6, 2, 1]) {
        const band = bands[k]
        c.fillStyle = wash[k]
        c.fill(band)
        if (k === 1) {
          // An inner rim distinguishes tower ground from a cosmetic tint.
          c.fillStyle = '#39364d89'
          c.fill(ridge)
        }
      }
      for (const index of ore) {
        const x = index % n,
          y = Math.floor(index / n)
        for (let i = 0; i < 3; i++) {
          const u = 2 + Math.abs(Math.sin(index * 6.23 + i * 21)) * 25
          const v = 3 + Math.abs(Math.cos(index * 1.77 + i * 21)) * 25
          oval(c, x * s + u, y * s + v, 2.9, 1.15, '#ffc479b0')
        }
      }
    }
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
        if (t === 4) {
          if (w.zone) {
            wet.moveTo(x * s + 41, y * s + 16)
            wet.arc(x * s + 16, y * s + 16, 25, 0, TAU)
          } else wet.roundRect(x * s - 2, y * s - 2, s + 4, s + 4, 6)
        }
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
    c.fillStyle = w.zone ? '#164665' : '#161f3d'
    c.fill(wet)
    for (let y = cy * 16; y < cy * 16 + 16; y++)
      for (let x = cx * 16; x < cx * 16 + 16; x++) {
        const i = y * n + x,
          t = w.terrain[i]
        if (w.zone?.[i] === 4) {
          c.save()
          c.translate((x + 0.5) * s, (y + 0.5) * s)
          const horizontal = w.horizontalDecks
          if (!horizontal) c.rotate(Math.PI / 2)
          c.fillStyle = '#241d32'
          c.fillRect(-16, -16, 32, 32)
          for (let j = 0; j < 3; j++) {
            c.fillStyle = ['#916350', '#be8860', '#a27557'][(i + j) % 3]
            c.fillRect(-16 + j * 10.6, -16, 9.3, 32)
            c.fillStyle = '#efc09788'
            c.fillRect(-14 + j * 10.6, -16, 1.6, 32)
          }
          for (const sign of [-1, 1]) {
            const test = horizontal ? i + n * sign : i + sign
            if (w.zone[test] !== 4) {
              c.fillStyle = '#281f31'
              c.fillRect(-16, sign * 13 - 3, 32, 6)
              c.fillStyle = '#d5b184'
              c.fillRect(-16, sign * 13 - 2, 32, 3)
              oval(c, -8, sign * 13, 4, 4, '#774c39')
              oval(c, -8, sign * 13 - 1, 3, 2.5, '#f2cb98')
            }
          }
          c.restore()
        }
        if (t === 4) {
          if (w.zone) {
            c.strokeStyle = i % 3 ? '#43849599' : '#82b9beaa'
            c.lineWidth = 1.7
            c.beginPath()
            c.moveTo(x * s + 2, y * s + 17)
            c.quadraticCurveTo(x * s + 10, y * s + 13 + (i % 5), x * s + 18 + (i % 8), y * s + 16)
            c.stroke()
          }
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
