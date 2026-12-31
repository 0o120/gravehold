import type { Match } from './sim'
import type { Camera } from './camera'
import { SIN, clamp } from './camera'
import type { Point } from './map'
import { interceptRange } from './intent'
import { FORTS, HOME_RADIUS, SIEGE_RADIUS, within } from './frontier'
import {
  SPOT,
  POST_SPACING,
  colors,
  links,
  supplyRadius,
  type Sight,
  titleOf,
  settlementSites,
} from './conquest'
import type { View } from './renderer'

type C = CanvasRenderingContext2D
const tau = Math.PI * 2
const gold = '#ffd48a',
  mint = '#84fbdc'
export class SurveyFog {
  private map = document.createElement('canvas')
  private revision = -1
  private last?: Sight
  draw(c: C, m: Match, x: number, y: number, w: number, h: number) {
    const sight = m.sight
    if (!sight) return
    const n = sight.n
    if (this.last !== sight || this.revision !== sight.revision) {
      if (this.map.width !== n) {
        this.map.width = n
        this.map.height = n
      }
      const ctx = this.map.getContext('2d')!
      const buffer = ctx.createImageData(n, n)
      for (let i = 0; i < n * n; i++) {
        const known = sight.war.seen[i >> 5] & (1 << (i & 31))
        const strength = sight.now[i] ? 0 : known ? 53 : m.exploring ? 104 : 135
        buffer.data[4 * i] = 9
        buffer.data[4 * i + 1] = 14
        buffer.data[4 * i + 2] = 35
        buffer.data[4 * i + 3] = strength
      }
      ctx.putImageData(buffer, 0, 0)
      this.last = sight
      this.revision = sight.revision
    }
    c.save()
    c.imageSmoothingEnabled = true
    const size = m.world.n / SPOT
    c.drawImage(this.map, 0, 0, size, size, x, y, w, h)
    c.restore()
  }
}
function pin(c: C, p: Point, caption: string, color: string, font = 14, arrow = 0) {
  c.save()
  c.font = '700 ' + font + 'px "Alegreya Sans",sans-serif'
  const w = Math.ceil(c.measureText(caption).width + 15)
  const h = font + 8
  c.fillStyle = '#121429ef'
  c.strokeStyle = color
  c.lineWidth = 1.15
  c.beginPath()
  c.roundRect(p.x - w / 2, p.y - h, w, h, 6)
  c.fill()
  c.stroke()
  c.fillStyle = color
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(caption, p.x, p.y - h / 2 + 0.6)
  c.beginPath()
  if (arrow) {
    const edge = p.x + (arrow * w) / 2
    c.moveTo(edge, p.y - h / 2 - 4)
    c.lineTo(edge + arrow * 6, p.y - h / 2)
    c.lineTo(edge, p.y - h / 2 + 4)
  } else {
    c.moveTo(p.x - 4, p.y)
    c.lineTo(p.x, p.y + 5)
    c.lineTo(p.x + 4, p.y)
  }
  c.fill()
  c.restore()
  return w
}
export function strategyOverlay(c: C, m: Match, a: Camera, v: View) {
  const w = m.world,
    f = w.frontier!,
    s = m.state,
    war = s.war!
  const z = a.z,
    far = z < 9
  const spot = (p: Point) => a.screen(p)
  const pins = (v.fortPins ??= [])
  pins.length = 0
  // Major landmarks stay legible through the survey veil. Only terrain and
  // landmarks are brightened, hidden enemies are culled before drawing.
  c.save()
  c.globalCompositeOperation = 'destination-out'
  for (const p of [
    ...w.bells,
    ...f.keeps,
    ...(m.exploring ? [...w.sites, ...(v.claim ? [v.claim] : [])] : []),
  ]) {
    const location = spot(p)
    const r = clamp(z * (f.keeps.includes(p) ? 11 : 8), 14, 410)
    if (location.x < -r || location.y < -r || location.x > a.w + r || location.y > a.h + r) continue
    const y = location.y - (f.keeps.includes(p) ? 5 : 1.7) * z
    const g = c.createRadialGradient(location.x, y, r * 0.32, location.x, y, r)
    g.addColorStop(0, '#000000de')
    g.addColorStop(1, '#00000000')
    c.fillStyle = g
    c.fillRect(location.x - r, y - r, r * 2, r * 2)
  }
  c.restore()
  const ring = (q: Point, r: number, color: string, fill = '', dash = [6, 4], width = 1.5) => {
    const p = spot(q)
    c.beginPath()
    c.ellipse(p.x, p.y, z * r, z * r * SIN, 0, 0, tau)
    if (fill) {
      c.fillStyle = fill
      c.fill()
    }
    c.strokeStyle = color
    c.setLineDash(dash)
    c.lineWidth = width
    c.stroke()
    c.setLineDash([])
  }
  const caption = (p: Point, name: string, color: string, offset = 0, size = 14) => {
    const b = spot(p)
    if (b.x < -90 || b.y < -70 || b.x > a.w + 90 || b.y > a.h + 70) return
    pin(
      c,
      { x: clamp(b.x, Math.min(57, 24 * z), a.w - Math.min(57, 24 * z)), y: b.y - offset },
      name,
      color,
      size,
    )
  }
  c.save()
  // Territory boundaries appear when relevant to an order. No per-tile
  // painting or compositing is needed during normal play.
  for (const u of s.units) {
    if (u.team !== 1 || !u.hp) continue
    const color = colors[u.owner - 1]
    if (u.kind === 'outpost' || u.kind === 'crypt') {
      const online = u.kind === 'crypt' || u.linked
      if (online && (far || v.building || v.selected.includes(u.id) || v.showRoutes)) {
        const extent = v.building === 'outpost' ? links(u) : supplyRadius(u)
        ring(u, extent, color + '98', far && !v.building ? '' : color + '0a', v.building ? [9, 4] : [4, 6])
        if (v.building === 'outpost' && u.kind === 'outpost')
          ring(u, POST_SPACING, '#ffaf9269', '#ff937409', [3, 6])
      }
      if (!online) caption(u, 'Cut off', '#ffab94', 2.6 * z, 13)
      if (far && online) {
        const b = spot(u)
        c.beginPath()
        c.arc(b.x, b.y, u.kind === 'crypt' ? 7 : 4, 0, tau)
        c.fillStyle = color
        c.fill()
        c.strokeStyle = '#1e1933'
        c.lineWidth = 2
        c.stroke()
      }
    }
    if (!far && u.rallyPoint && v.selected.includes(u.id)) caption(u.rallyPoint, 'Rally', mint, 10)
    if (
      !far &&
      u.anchor &&
      v.selected.length === 1 &&
      v.selected.includes(u.id) &&
      (u.order === 'guard' || (u.order === 'auto' && u !== m.hero))
    )
      ring(u.anchor, interceptRange(u), '#c6dfff6d', '', [3, 5], 1)
    if (u.high && z > 13) caption(u, '+2', gold, Math.min(150, z * 2.85), 12)
  }
  if (m.exploring) {
    for (const [i, t] of settlementSites(w).entries()) {
      const q = t.p,
        b = spot(q)
      if (!far && v.claim && within(v.claim, q, 6)) continue
      ring(q, 3.2, i === v.site ? gold : '#b0bfdc', i === v.site ? '#ffde6628' : '#bacfff0d')
      if (z < 3.35) {
        if (i === v.site || !v.claim)
          pin(
            c,
            { x: b.x + (i === 0 || i === 3 ? -9 : 9), y: b.y - 4 },
            String(i + 1),
            i === v.site ? gold : '#d6e7ff',
            13,
          )
      } else caption(q, i + 1 + ' · ' + t.name, i === v.site ? gold : '#e2dfff', z * 3.2, 14)
    }
    if (v.claim) {
      const color = v.claim.ok ? mint : '#ff907d'
      const p = spot(v.claim)
      ring(v.claim, HOME_RADIUS, color + 'd8', color + '12')
      c.strokeStyle = color
      c.lineWidth = 2.5
      c.fillStyle = color + '36'
      c.fillRect(p.x - 2 * z, p.y - 2 * z * SIN, z * 4, z * 4 * SIN)
      c.strokeRect(p.x - 2 * z, p.y - 2 * z * SIN, z * 4, z * 4 * SIN)
      c.beginPath()
      for (const node of v.claim.path) {
        const b = spot(node)
        c.lineTo(b.x, b.y)
      }
      c.lineTo(p.x, p.y)
      c.setLineDash([7, 6])
      c.stroke()
      c.setLineDash([])
    }
  }
  for (const [i, keep] of f.keeps.entries()) {
    const held = war.captured[i],
      t = FORTS[i],
      tint = held ? mint : t.tint
    const unlocked = !m.exploring && m.assaulting(i)
    if (z > 4 && !held)
      ring(
        keep,
        SIEGE_RADIUS,
        unlocked ? mint + 'ae' : '#ff996e97',
        unlocked ? '#8cfdd30c' : '#ff49300c',
        [9, 7],
        1.8,
      )
    if (far || m.exploring || !m.visible(keep)) {
      const mark = held ? '✓ ' : ''
      const p = spot(keep)
      const margin = (a.w - z * w.n) / 2
      if (a.overview && margin > (a.h <= 540 ? 190 : 145)) {
        // Move labels out of a contested courtyard. Both the pin and
        // the castle itself can be tapped for a close view.
        const east = keep.x > w.n * 0.5,
          sign = east ? 1 : -1
        const edge = spot({ x: east ? w.n : 0, y: keep.y })
        const full = margin > 230 && a.h > 540
        const x = edge.x + sign * (full ? 79 : 53),
          y = p.y - (held ? 0.5 : 2) * z
        c.strokeStyle = tint + 'aa'
        c.lineWidth = 1.2
        c.beginPath()
        c.moveTo(edge.x + sign * 11, y)
        c.lineTo(p.x + sign * 11, y)
        c.stroke()
        const width = pin(c, { x, y: y + 11 }, mark + (full ? t.name : t.tag), tint, full ? 16 : 14, -sign)
        pins.push({ x, y, width, fort: i })
      } else if (z * w.n < 265 && a.overview && a.w - z * w.n > 170) {
        const right = keep.x > w.n / 2
        const side = right ? p.x + 53 : Math.max(a.h <= 540 && !m.exploring ? 157 : 52, p.x - 53)
        const x = clamp(side, 48, a.w - 48)
        const width = pin(c, { x, y: p.y + 12 }, mark + t.tag, tint, 13, right ? -1 : 1)
        pins.push({ x, y: p.y, width, fort: i })
      } else if (z < 3.5 || a.overview) {
        const upper = keep.y < w.n / 2
        const pad = a.overview && a.h > 540 && a.h - w.n * z * SIN > 460
        const y = pad
          ? upper
            ? spot({ x: 0, y: 0 }).y - 14
            : spot({ x: 0, y: w.n }).y + 31
          : p.y + (upper ? 30 : -15)
        const x = clamp(p.x, 46, a.w - 46)
        const width = pin(c, { x, y }, mark + t.tag, tint, 13)
        pins.push({ x, y: y - 10, width, fort: i })
      } else caption(keep, mark + t.name, tint, clamp(z * 4.2, 24, 100), 15)
    } else if (!held && !unlocked) caption(keep, 'Ward · enter the circle', gold, 5.6 * z, 14)
    if (!held && !war.camps[i] && m.known(f.camps[i]) && z > 5)
      caption(f.camps[i], 'Patrol camp', '#ffba8e', z * 2.15, 13)
  }
  for (const [i, p] of w.outposts.entries()) {
    if (!m.known(p)) {
      // The chart hints at destinations without revealing their reward
      // or any of the enemies guarding the way.
      const pt = spot(p)
      if (pt.x < 0 || pt.y < 0 || pt.x > a.w || pt.y > a.h) continue
      const r = clamp(z * 1.3, 2.5, 6)
      c.save()
      c.translate(pt.x, pt.y)
      c.rotate(Math.PI / 4)
      c.fillStyle = '#141c36e0'
      c.strokeStyle = far ? '#d9bd86bd' : '#ffdc92'
      c.lineWidth = 1.25
      c.fillRect(-r / 2, -r / 2, r, r)
      c.strokeRect(-r / 2, -r / 2, r, r)
      c.restore()
      continue
    }
    const kind = f.districts[i],
      rare = kind === 'ruins' || kind === 'quarry'
    if (!war.secured[i] && kind !== 'meadow' && z >= 5.5)
      caption(p, titleOf(kind), rare ? '#e5b0ff' : gold, z * (rare ? 2.1 : 1.7), 13)
    else if (z < 9 || v.building === 'vault' || v.building === 'outpost') {
      const b = spot(p)
      c.font = '700 13px sans-serif'
      c.textAlign = 'center'
      c.fillStyle = war.secured[i] ? mint : rare ? '#efadff' : gold
      c.fillText(rare && !war.secured[i] ? '✦' : '◇', b.x, b.y + 3)
    }
    if (v.building === 'vault') ring(p, 8, '#d3bbff77', '#ae7ae71c', [5, 4])
  }
  if (v.building && v.preview) {
    const q = v.preview
    if (q.high || q.deposit) caption(q, q.high ? 'Ridge · +2 range' : 'Rich ground', gold, z * 2.7)
    if (v.building === 'outpost') {
      ring(q, 18, q.ok ? mint : '#ff9879', q.ok ? '#75f9b61c' : '#ff8c7214')
      const base = m.state.units
        .filter((t) => t.hp && (t.kind === 'crypt' || (t.kind === 'outpost' && t.linked)))
        .sort(
          (a, b) =>
            Number(within(q, b, links(b))) - Number(within(q, a, links(a))) ||
            Math.hypot(a.x - q.x, a.y - q.y) - Math.hypot(b.x - q.x, b.y - q.y),
        )[0]
      if (base) {
        const a = spot(base),
          b = spot(q)
        c.strokeStyle = within(q, base, links(base)) ? '#ffe09b' : '#ff876c'
        c.lineWidth = 2
        c.setLineDash([8, 6])
        c.beginPath()
        c.moveTo(a.x, a.y)
        c.lineTo(b.x, b.y)
        c.stroke()
        c.setLineDash([])
      }
    }
  }
  if (v.marker) caption(v.marker, 'Rally point', mint, z)
  c.restore()
}
