import { Application, Sprite, Texture } from 'pixi.js'
import { drawPiece, pieceSize } from './art'
import { frameFor, interpolated } from './animation'
import { jobDuration, rideLength } from './progression'
import { BELLS, bondRadius, towerReach } from './rites'
import { warmPreviews, atlasStats, sheet, beginSheets, finishSheets } from './sheets'
import { Camera, SIN, clamp } from './camera'
import { Terrain, canvas, TAU } from './scenery'
import { Match, DEFS, reach, CHIME, type Kind, type Unit, type Preview } from './sim'
import { masks, type Point } from './map'
import { SurveyFog, strategyOverlay } from './front-view'
import { colors } from './conquest'
import { STANDARD_RANGE } from './units'

export const names = ['Moon', 'Thorn', 'Ember']
export const sigils = ['☾', '♠', '✦']
const mint = '#83ffdd',
  gold = '#ffd277',
  red = '#ff766e',
  ice = '#c3ccff'
type C = CanvasRenderingContext2D
export function icon(k: string, portrait = false) {
  const c = canvas(156).getContext('2d', { willReadFrequently: true })!
  const [w, h] = pieceSize(k)
  c.translate(78, portrait ? 212 : 152)
  const s = portrait
    ? 0.95
    : 150 / Math.max(w * (['reaper', 'rider', 'warden', 'ranger'].includes(k) ? 0.75 : 1), h - 10)
  c.scale(s, s)
  drawPiece(c, k, 2, 0)
  return c.canvas.toDataURL()
}
function light(color: string, shadow = false) {
  const c = canvas(128).getContext('2d', { willReadFrequently: true })!
  const g = c.createRadialGradient(64, 64, 4, 64, 64, 64)
  g.addColorStop(0, color + 'ff')
  g.addColorStop(shadow ? 0.65 : 0.32, color + (shadow ? 'cc' : '77'))
  g.addColorStop(1, color + '00')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  return Texture.from(c.canvas)
}
export type View = {
  scouting: boolean
  site: number
  selected: number[]
  building?: Kind
  preview?: Preview
  aim?: Point
  bell: number
  debug: boolean
  low: boolean
  detail: boolean
  drag?: [Point, Point]
  order?: Point
  showRoutes: boolean
  claim?: ReturnType<Match['survey']>
  encounter?: boolean
  fortPins?: { x: number; y: number; width: number; fort: number }[]
  marker?: Point
  plant?: boolean
}
type Item = {
  k: string
  x: number
  y: number
  dir: number
  frame: number
  scale: number
  alpha: number
  flipped: boolean
}
type Group = { x: number; y: number; team: number; ids: number[]; marker?: Point }
export class Renderer {
  get atlasMiB() {
    return atlasStats().mib
  }
  get atlas() {
    return atlasStats()
  }
  app = new Application()
  cam = new Camera(192)
  terrain = new Terrain()
  ctx!: C
  pool: Sprite[] = []
  private items: Item[] = []
  private buckets = new Map<number, Item[]>()
  private depths: number[] = []
  idx = 0
  sh = light('#0e122d', true)
  glow = light('#4cffe0')
  amber = light('#ffb042')
  visible = 0
  drawn = 0
  effects = 0
  fighting = 0
  groups = new Map<number, Group>()
  groupAt(p: Point, touch: boolean) {
    let nearest: Group | undefined
    let radius = touch ? 22 : 15
    for (const g of this.groups.values()) {
      if (!g.marker) continue
      const distance = Math.hypot(g.marker.x - p.x, g.marker.y - p.y)
      if (distance < radius) {
        nearest = g
        radius = distance
      }
    }
    return nearest
  }
  private fog = new SurveyFog()
  private hiddenBehind = new Uint8Array(256 * 256)
  private usable?: Uint8Array
  private debugMap?: Match['nav']
  private debugVersion = ''
  lastMini = 0
  mini!: C
  resolution = 1
  routes: Point[][] = []
  routeKey = ''
  async init() {
    await this.app.init({
      preference: 'webgl',
      backgroundAlpha: 0,
      autoStart: false,
      autoDensity: true,
      resolution: 1,
      antialias: false,
      eventMode: 'none',
      powerPreference: 'high-performance',
    })
    document.querySelector('#field')!.prepend(this.app.canvas)
    // Compile Pixi's sprite batch while the title is visible.
    this.sprite(this.sh, 0, 0, 2, 2)
    this.app.render()
    this.ctx = document.querySelector<HTMLCanvasElement>('#overlay')!.getContext('2d')!
    this.mini = document.querySelector<HTMLCanvasElement>('#mini')!.getContext('2d')!
    warmPreviews(Math.min(innerWidth, innerHeight) < 650, false)
  }
  resize(low: boolean) {
    const { w, h } = this.cam
    const r = (this.resolution = low ? Math.min(1, 1200 / w) : Math.min(devicePixelRatio, 1.75, 2400 / w))
    this.app.renderer.resize(w, h, r)
    this.ctx.canvas.width = w * r
    this.ctx.canvas.height = h * r
    this.ctx.scale(r, r)
  }
  sprite(t: Texture, x: number, y: number, w: number, h: number, a = 1, feet = false) {
    let s = this.pool[this.idx++]
    if (!s) {
      s = new Sprite(t)
      this.app.stage.addChild(s)
      this.pool.push(s)
    }
    s.visible = true
    s.texture = t
    s.anchor.set(0.5, feet ? (t.defaultAnchor?.y ?? 1) : 0.5)
    s.position.set(x, y)
    // Set both axes once. Storing a width/height on a pooled sprite
    // makes every subsequent texture change recalculate its old scale.
    s.scale.set(w / t.orig.width, h / t.orig.height)
    s.alpha = a
    return s
  }
  draw(m: Match, v: View, interp: number) {
    const a = this.cam,
      c = this.ctx,
      s = m.state,
      w = m.world,
      n = w.n,
      z = a.z,
      zy = z * SIN,
      now = s.tick + interp
    beginSheets(Math.min(a.w, a.h) < 650, v.low)
    this.idx = 0
    this.visible = this.drawn = this.fighting = this.effects = 0
    this.groups.clear()
    this.terrain.load(w)
    this.terrain.changed = false
    if (z <= 6) sheet('@1', 0, 0)
    c.clearRect(0, 0, a.w, a.h)
    const base = a.screen({ x: 0, y: 0 }),
      tl = a.ground({ x: 0, y: 0 }),
      br = a.ground({ x: a.w, y: a.h })
    const check = (p: Point, r = 3) =>
      p.x >= tl.x - r && p.x <= br.x + r && p.y >= tl.y - r && p.y <= br.y + r * 2
    // Keep depth order stable inside each row. Pooled records never
    // reference gameplay units or textures from a previous match.
    const rows = this.buckets,
      depths = this.depths
    for (const depth of depths) rows.get(depth)!.length = 0
    depths.length = 0
    let countItems = 0
    const item = (
      k: string,
      x: number,
      y: number,
      dir: number,
      frame: number,
      scale: number,
      alpha = 1,
      u?: Unit,
    ) => {
      const row = Math.floor(y * 8)
      let bucket = rows.get(row)
      if (!bucket) {
        bucket = []
        rows.set(row, bucket)
      }
      if (!bucket.length) depths.push(row)
      const flipped = !!u && !!DEFS[u.kind].speed && dir >= 3 && dir <= 5
      let entry = this.items[countItems++]
      if (!entry) {
        entry = { k, x, y, dir, frame, scale, alpha, flipped }
        this.items.push(entry)
      } else {
        entry.k = k
        entry.x = x
        entry.y = y
        entry.dir = dir
        entry.frame = frame
        entry.scale = scale
        entry.alpha = alpha
        entry.flipped = flipped
      }
      bucket.push(entry)
    }
    const hero = m.hero
    this.sprite(this.terrain.far, base.x + (n * z) / 2, base.y + (n * zy) / 2, n * z, n * zy)
    const xmin = Math.max(0, Math.floor(tl.x / 16)),
      xmax = Math.min(n / 16 - 1, Math.floor(br.x / 16)),
      ymin = Math.max(0, Math.floor(tl.y / 16)),
      ymax = Math.min(n / 16 - 1, Math.floor(br.y / 16))
    const count = (1 + xmax - xmin) * (1 + ymax - ymin),
      survey = Math.max(6, Math.sqrt((a.w * a.h) / (SIN * 256 * 66))),
      detail = clamp((z - survey) / (survey > 6 ? 2.4 : 4), 0, 1)
    const small = count > 32 || z < 17,
      cache = small ? this.terrain.district : this.terrain.cache
    const focus = a.goal ?? a
    if (focus.z > survey)
      this.terrain.prime(
        focus.x,
        focus.y,
        focus.z < 17 || (1 + a.w / (16 * focus.z)) * (1 + a.h / (16 * focus.z * SIN)) > 32,
      )
    let newChunks = 0
    if (detail > 0 && count <= 96) {
      for (let j = ymin; j <= ymax; j++)
        for (let i = xmin; i <= xmax; i++) {
          if (!this.terrain.asynchronous && !cache.has(j * 16 + i) && newChunks++ >= (small ? 5 : 3)) continue
          const tile = this.terrain.tile(i, j, small)
          if (!tile) continue
          this.sprite(
            tile,
            base.x + (i * 16 + 8) * z,
            base.y + (j * 16 + 8) * zy,
            16 * z + 0.35,
            16 * zy + 0.35,
            detail,
          )
        }
    }
    // The survey already contains these silhouettes. Do not draw another
    // 20,000 props and shadows over it on the first frame out of overview.
    const propAlpha = detail
    if (propAlpha > 0 && count <= 96) {
      // Mark the narrow strip of ground in front of a unit or structure.
      // This avoids comparing every visible tree to every member of an army.
      const clear = this.hiddenBehind
      clear.fill(0, 0, n * n)
      const mark = (p: Point, size: number) => {
        if (!check(p, 5)) return
        const r = 0.55 + size * 0.5
        for (let y = Math.max(0, Math.floor(p.y)); y < n && y < p.y + 3.6; y++)
          for (let x = Math.max(0, Math.floor(p.x - r)); x < n && x < p.x + r; x++)
            clear[x + y * n] = Math.max(clear[x + y * n], y - p.y <= 1 ? 2 : 1)
      }
      if (!v.scouting) {
        for (const t of s.units) if (t.hp && (t.team === 1 || m.visible(t))) mark(t, DEFS[t.kind].size)
        for (const t of m.orders) mark(t, DEFS[t.kind].size)
        if (v.preview && v.building) mark(v.preview, DEFS[v.building].size)
        if (v.claim) mark(v.claim, 4)
      }
      for (let j = Math.max(0, ymin - 1); j <= ymax + 1 && j < n / 16; j++)
        for (let i = Math.max(0, xmin - 1); i <= xmax + 1 && i < n / 16; i++) {
          for (const p of this.terrain.chunks[(j * n) / 16 + i]) {
            if (!check(p, 1.9) || (p.k >= 8 && z < 12)) continue
            if (p.k >= 8 && m.nav.blocked[(p.y | 0) * n + (p.x | 0)]) continue
            const fade = clear[(p.y | 0) * n + (p.x | 0)] >= (p.k === 2 ? 1 : 2)
            if (p.k !== 10)
              this.sprite(
                this.sh,
                base.x + (p.x + 0.12) * z,
                base.y + (p.y - 0.18) * zy,
                1.85 * z,
                1.15 * zy,
                0.74 * propAlpha,
              )
            const sway = !a.reduced && p.k === 10 ? Math.sin(now * 0.08 + p.x) * 0.055 : 0
            item('@' + p.k, p.x + sway, p.y, p.v, 0, 1, (fade ? 0.35 : 1) * propAlpha)
          }
        }
    }
    const t = a.reduced ? 0 : now
    const landmark = (k: string, p: Point, size: number) => {
      if (!check(p, 5)) return
      const scale = Math.max(1, (k === 'gate' ? 16 : w.frontier && k.startsWith('bell') ? 17 : 25) / z / size)
      this.sprite(
        this.sh,
        base.x + p.x * z,
        base.y + (p.y + 0.48) * zy,
        size * 1.7 * z * scale,
        size * zy * scale,
      )
      const y = p.y + size * 0.4
      item(
        k,
        p.x,
        y,
        2,
        k === 'gate' ? 0 : Math.floor(t / 5) % 4,
        scale,
        !v.scouting && Math.abs(p.x - hero.x) < 2 && y > hero.y && y - hero.y < 4 ? 0.38 : 1,
      )
    }
    if (w.frontier && s.war) {
      const f = w.frontier,
        war = s.war
      f.keeps.forEach((p, i) => {
        const where = { x: p.x, y: p.y - 4.5 }
        if (!check(p, 10)) return
        const sc = Math.max(1, 5 / z)
        if (!war.captured[i]) {
          this.sprite(this.sh, base.x + where.x * z, base.y + where.y * zy, 10 * z * sc, 6 * zy * sc)
          item('fort' + i, where.x, where.y + 2.7, 2, Math.floor(t / 6) % 4, sc)
        } else landmark('outpost', where, 3)
        if (!war.camps[i] && !war.captured[i] && m.known(f.camps[i]) && z >= 6)
          landmark('camp', f.camps[i], 3)
      })
      w.outposts.forEach((p, i) => {
        if (!m.known(p) || war.secured[i] || z < 5 || m.nav.blocked[Math.floor(p.y) * n + Math.floor(p.x)])
          return
        const kind = f.districts[i]
        if (kind === 'village') landmark('hamlet', p, 3)
        if (kind === 'quarry') landmark('cache', p, 2)
        if (kind === 'ruins') landmark('relicShrine', p, 2)
        if (kind === 'grove') landmark('arch', p, 2.6)
      })
      if (m.exploring && v.claim) item('crypt', v.claim.x, v.claim.y + 1.6, 2, 0, 1, 0.84)
      for (const [i, seat] of war.seats.entries()) {
        if (seat.claim && m.owner !== i + 1) item('crypt', seat.claim.x, seat.claim.y + 1.6, 2, 0, 1, 0.4)
        if (seat.planted && !m.heart(i + 1).hp) landmark('arch', m.heart(i + 1), 3)
      }
    } else w.gates.forEach((p) => landmark('gate', p, 4))
    w.bells.forEach((p, i) => landmark('bell' + i, p, 3))
    if (v.scouting) {
      w.sites.forEach((p) => landmark('crypt', p, 4))
    } else {
      const aggregate = !v.detail && (z < 8 || (s.units.length > 370 && z < 18))
      const fences = new Set(s.units.filter((u) => u.kind === 'fence').map((u) => u.x + n * u.y))
      const fenceDir = (x: number, y: number) => {
        const k = x + n * y
        return fences.has(k - n) || fences.has(k + n) ? (fences.has(k - 1) || fences.has(k + 1) ? 1 : 0) : 2
      }
      for (const u of s.units) {
        if (u.hp <= 0 || (u.team === 2 && !m.visible(u))) continue
        if (u.team === 2 && (u.windup || u.cooldown)) this.fighting++
        if (!check(u, 4)) continue
        const d = DEFS[u.kind],
          mobile = !!d.speed
        const x = u.px + (u.x - u.px) * interp,
          y = u.py + (u.y - u.py) * interp
        const inFrame = x >= tl.x && x <= br.x && y >= tl.y && y <= br.y
        if (inFrame && u.team === 2) this.visible++
        if (aggregate && mobile && u !== hero && !d.elite && !v.selected.includes(u.id)) {
          if (!inFrame) continue
          const key =
            Math.floor(((x - tl.x) * z) / 38) +
            Math.floor(((y - tl.y) * zy) / 36) * 1024 +
            u.team * 1000000 +
            u.owner * 10000000
          const g = this.groups.get(key) ?? { x: 0, y: 0, team: u.team, ids: [] }
          g.x += x
          g.y += y
          g.ids.push(u.id)
          this.groups.set(key, g)
          continue
        }
        if (inFrame && u.team === 2) this.drawn++
        const size = d.size,
          foot = y + (mobile ? 0 : size * 0.39)
        const sc =
          u === hero
            ? Math.max(1, 14 / z)
            : d.elite
              ? Math.max(1, 10 / z)
              : mobile
                ? 1
                : Math.max(1, 7 / size / z)
        const dir =
          mobile || u.kind === 'ballista'
            ? (Math.round((u.facing * 4) / Math.PI) + 8) % 8
            : u.kind === 'fence'
              ? fenceDir(x, y)
              : 2
        const frame = frameFor(
          u,
          now,
          a.reduced,
          u.kind === 'knell' ? m.board(u.owner).jobs[0] : undefined,
          m.board(u.owner),
        )
        this.sprite(
          this.sh,
          base.x + (x + 0.09) * z,
          base.y + (y + 0.13) * zy,
          (mobile ? 2 : size * 1.66) * z * sc,
          (mobile ? 0.96 : size * 1.25) * zy * sc,
          0.9,
        )
        if (u.kind === 'wisp' || u === hero || u.kind === 'crypt')
          this.sprite(
            u.kind === 'crypt' ? this.amber : this.glow,
            base.x + x * z,
            base.y + y * zy,
            size * 3.6 * z,
            size * 2.9 * zy,
            0.26,
          )
        const overlap =
          hero.hp > 0 &&
          u !== hero &&
          foot >= hero.y - 0.1 &&
          Math.abs(x - hero.x) < (mobile ? 0.94 : size * 0.65 + 0.3) &&
          foot - hero.y < (mobile ? 1.65 : size * 2)
        item(u.kind, x, foot, dir, frame, sc, overlap ? (mobile ? 0.58 : 0.43) : 1, u)
      }
      const blueprints = m.orders
      for (const j of blueprints) if (j.kind === 'fence' && !j.repair) fences.add(j.x + n * j.y)
      for (const j of blueprints)
        if (!j.repair) {
          item(
            j.kind,
            j.x,
            j.y + DEFS[j.kind].size * 0.4,
            j.kind === 'fence' ? fenceDir(j.x, j.y) : 2,
            0,
            1,
            0.48,
          )
        }
      if (v.building && v.preview) {
        const cells = v.preview.segments ?? [v.preview]
        if (v.building === 'fence') for (const p of cells) fences.add(p.x + n * p.y)
        for (const p of cells)
          item(
            v.building,
            p.x,
            p.y + DEFS[v.building].size * 0.4,
            v.building === 'fence' ? fenceDir(p.x, p.y) : 2,
            0,
            1,
            0.74,
          )
      }
    }
    // Resolve each visible direction/clip once per frame. References
    // expire with this draw so the atlas remains free to evict sheets.
    const clips: Record<string, ReturnType<typeof sheet>[]> = Object.create(null)
    let scenery: ReturnType<typeof sheet> | undefined
    for (const key of depths.sort((a, b) => a - b))
      for (const o of rows.get(key)!) {
        const direction = o.flipped ? (12 - o.dir) % 8 : o.dir
        let b: ReturnType<typeof sheet>
        if (o.k[0] === '@') {
          b = scenery ??= sheet(o.k, direction, o.frame)
        } else {
          const bank = (clips[o.k] ??= [])
          const slot = (o.frame >> 5) * 8 + direction
          b = bank[slot] ??= sheet(o.k, direction, o.frame)
        }
        const x = base.x + o.x * z,
          y = base.y + o.y * zy
        this.sprite(
          b.textures[o.k[0] === '@' ? (Number(o.k.slice(1)) - 1) * 5 + o.dir : o.frame - b.base] ??
            b.textures[0],
          x,
          y,
          b.w * z * o.scale * (o.flipped ? -1 : 1),
          b.h * z * o.scale,
          o.alpha,
          true,
        )
        if (o.k === '@9' || o.k === 'wisp' || o.k.startsWith('bell')) {
          const r = (o.k === '@9' ? 2.2 : 3.4) * z * o.scale
          this.sprite(
            o.k === 'wisp' ? this.glow : this.amber,
            x,
            y - r * 0.55,
            r,
            r,
            0.28 + 0.06 * Math.sin(t * 0.24 + o.x),
          )
        }
      }
    for (let j = this.idx; j < this.pool.length && this.pool[j].visible; j++) {
      this.pool[j].visible = false
      this.pool[j].texture = Texture.EMPTY
    }
    this.app.render()
    finishSheets()
    this.overlay(m, v, now)
    if (performance.now() - this.lastMini > 90) {
      this.minimap(m)
      this.lastMini = performance.now()
    }
  }
  minimap(m: Match) {
    const c = this.mini,
      w = m.world,
      n = w.n,
      a = this.cam
    c.drawImage(this.terrain.mini, 0, 0, 300, 300)
    c.save()
    c.scale(300 / n, 300 / n)
    if (w.frontier) {
      this.fog.draw(c, m, 0, 0, n, n)
      for (const [i, q] of w.frontier.keeps.entries()) {
        label(
          c,
          q.x,
          q.y,
          m.state.war!.captured[i] ? '✓' : '♜',
          m.state.war!.captured[i] ? mint : '#ffbf7a',
          14,
        )
      }
    }
    for (const u of m.state.units)
      if (u.hp > 0 && (u.team === 1 || m.visible(u))) {
        c.fillStyle = u.team === 2 ? '#ff6558' : (colors[u.owner - 1] ?? mint)
        c.fillRect(u.x - 2, u.y - 2, 4, 4)
      }
    for (const [i, b] of w.bells.entries()) {
      label(c, b.x, b.y, sigils[i], m.state.bells[i] ? '#9996b2' : gold, 14)
    }
    for (const t of m.hearts()) label(c, t.x, t.y, '✚', colors[t.owner - 1] ?? ice, 12)
    label(c, m.hero.x, m.hero.y, '◈', mint, 14)
    const q = a.ground({ x: 0, y: a.top })
    c.strokeStyle = '#fff'
    c.lineWidth = 1.5
    c.strokeRect(q.x, q.y, a.w / a.z, (a.h - a.top - a.bottom) / a.z / SIN)
    c.restore()
  }
  overlay(m: Match, v: View, now: number) {
    const c = this.ctx,
      a = this.cam,
      z = a.z,
      w = m.world,
      s = m.state,
      h = m.hero,
      world = (p: Point) => a.screen('px' in p ? interpolated(p as Unit, now - s.tick) : p)
    const line = (path: Point[], col: string, width = 2, dash = [5, 6]) => {
      if (!path.length) return
      c.setLineDash(dash)
      c.strokeStyle = col
      c.lineWidth = width
      c.beginPath()
      for (const p of path) {
        const b = world(p)
        c.lineTo(b.x, b.y)
      }
      c.stroke()
      c.setLineDash([])
    }
    const ring = (p: Point, r: number, col: string, fill = '', dash: number[] = [], lw = 1.6) => {
      const b = world(p)
      c.beginPath()
      c.ellipse(b.x, b.y, r * z, r * z * SIN, 0, 0, TAU)
      if (fill) {
        c.fillStyle = fill
        c.fill()
      }
      c.strokeStyle = col
      c.lineWidth = lw
      c.setLineDash(dash)
      c.stroke()
      c.setLineDash([])
    }
    const arc = (p: Point, r: number, from: number, to: number, col: string, lw: number, fill = '') => {
      const b = world(p)
      c.beginPath()
      if (fill) c.moveTo(b.x, b.y)
      c.ellipse(b.x, b.y, r * z, r * z * SIN, 0, from, to)
      if (fill) {
        c.closePath()
        c.fillStyle = fill
        c.fill()
      }
      c.strokeStyle = col
      c.lineWidth = lw
      c.stroke()
    }
    const bar = (x: number, y: number, width: number, f: number, color: string) => {
      c.fillStyle = '#101327'
      c.fillRect(x - width / 2 - 1.5, y - 1.5, width + 3, 6)
      c.fillStyle = color
      c.fillRect(x - width / 2, y, width * clamp(f, 0, 1), 3)
    }
    c.lineCap = 'round'
    c.lineJoin = 'round'
    if (w.frontier) {
      const pos = a.screen({ x: 0, y: 0 })
      this.fog.draw(c, m, pos.x, pos.y, w.n * z, w.n * z * SIN)
      strategyOverlay(c, m, a, v)
    }
    const wave = m.upcoming()
    if (!m.exploring && (v.debug || v.showRoutes || v.scouting || s.status === 'prep' || a.overview)) {
      const key = [
        w.code,
        s.site,
        s.wave,
        s.status,
        s.stats.built,
        s.units.length,
        wave.gates.join(','),
        s.war
          ? m
              .hearts()
              .map((t) => t.id)
              .join(',')
          : '',
      ].join('/')
      if (this.routeKey !== key) {
        this.routeKey = key
        this.routes = wave.gates.map((i) => m.nav.path(w.gates[i], m.nav.fields[0]))
      }
      for (const p of this.routes) line(p, '#ff976aba', 2, [6, 7])
    }
    if (!w.frontier)
      for (const [i, p] of w.gates.entries()) {
        const b = world(p)
        if (z < 8 || wave.gates.includes(i))
          label(
            c,
            b.x,
            b.y,
            wave.gates.includes(i) ? '▼' : '◆',
            wave.gates.includes(i) ? red : '#d9bad7',
            wave.gates.includes(i) ? 19 : 11,
          )
      }
    for (const [i, p] of w.bells.entries()) {
      const b = world(p)
      if (v.debug || v.bell === i) ring(p, m.bell(i).range, gold, '#f6af2621', [8, 5])
      if (z > 7) ring(p, 2.2, s.bells[i] ? '#9891ba77' : '#faba54aa')
      label(
        c,
        b.x,
        b.y + Math.max(12, z * 1.54),
        sigils[i] + (z > 2.1 ? ' ' + names[i] : ''),
        s.bells[i] ? '#c8bada' : gold,
        z > 6 ? 14 : 12,
      )
    }
    if (!w.frontier && (v.debug || z < 9 || v.scouting || v.building === 'vault'))
      for (const p of w.outposts) {
        const b = world(p)
        if (z > 8 || v.building === 'vault') ring(p, 8, '#c5b3ff80', '#a592ef18', [4, 5])
        label(c, b.x, b.y, '◇', '#d6cdfb', z < 3 ? 9 : 14)
      }
    if (v.debug) {
      const revision = m.nav.revision + '-' + (s.war?.captured.join('') ?? '')
      if (this.debugMap !== m.nav || this.debugVersion !== revision) {
        this.debugMap = m.nav
        this.debugVersion = revision
        this.usable = masks(w, s.site, m.nav, s.war?.captured).usable
      }
      const q = a.ground({ x: 0, y: 0 }),
        e = a.ground({ x: a.w, y: a.h })
      for (let y = Math.max(0, q.y | 0); y < Math.min(w.n, e.y); y++)
        for (let x = Math.max(0, q.x | 0); x < Math.min(w.n, e.x); x++) {
          const b = world({ x, y }),
            i = y * w.n + x
          c.fillStyle = m.nav.blocked[i]
            ? '#f6545544'
            : w.reserved[i]
              ? '#ffcd5555'
              : this.usable?.[i]
                ? '#43f5ab30'
                : '#957cdc52'
          c.fillRect(b.x, b.y, z - 0.25, z * SIN - 0.25)
        }
    }
    if (a.overview) {
      const f = world({ x: 0, y: 0 })
      c.strokeStyle = '#c2b393cc'
      c.lineWidth = 1.2
      c.strokeRect(f.x - 2, f.y - 2, w.n * z + 4, w.n * z * SIN + 4)
    }
    if (v.scouting) {
      w.sites.forEach((p, i) => {
        const b = world(p)
        ring(p, 5.5, i === v.site ? gold : ice, '#ffee8b1a')
        label(
          c,
          b.x,
          b.y + Math.max(19, 2.35 * z),
          i ? 'B · Hollow' : 'A · Haven',
          v.site === i ? gold : '#fff',
          15,
        )
      })
      return
    }
    const bell = v.bell >= 0 ? m.bell(v.bell) : null
    if (bell) line(bell.path, gold, 3, [8, 5])
    const eligible = new Set(bell?.ids)
    for (const g of this.groups.values()) {
      g.x /= g.ids.length
      g.y /= g.ids.length
      const b = world(g),
        hb = world(h)
      if (Math.abs(b.x - hb.x) < 24 && Math.abs(b.y - hb.y) < 22) b.x += b.x > hb.x ? 24 : -24
      g.marker = b
      const owner = m.unitByID(g.ids[0])?.owner ?? 0
      const color = g.ids.some((id) => eligible.has(id))
        ? gold
        : g.team === 2
          ? red
          : (colors[owner - 1] ?? mint)
      if (w.frontier && z < 4 && g.team === 1 && g.ids.length === 1) {
        c.fillStyle = color
        c.strokeStyle = '#0b1437'
        c.lineWidth = 1.4
        c.beginPath()
        c.arc(b.x, b.y, 3, 0, TAU)
        c.fill()
        c.stroke()
        continue
      }
      c.fillStyle = '#11182dd9'
      c.strokeStyle = color
      c.lineWidth = 1.6
      c.beginPath()
      c.roundRect(b.x - 12, b.y - 9, 24, 18, 6)
      c.fill()
      c.stroke()
      label(c, b.x, b.y, '' + g.ids.length, color, 12)
    }
    for (const u of s.units) {
      if (u.hp <= 0 || (u.team === 2 && !m.visible(u))) continue
      const b = world(u),
        d = DEFS[u.kind]
      if (b.x < -150 || b.x > a.w + 150 || b.y < -150 || b.y > a.h + 180) continue
      if (
        u.team === 1 &&
        m.seats > 1 &&
        (u.kind === 'knell' || u.kind === 'crypt' || (z >= 9 && u.owner !== m.owner))
      ) {
        const accent = colors[u.owner - 1]
        label(c, b.x, b.y + 8, '◆' + u.owner, accent, 12)
        arc(u, d.size * 0.71, 0, Math.PI, accent, 2)
      }
      if (s.eclipse) {
        if (u.kind === 'herald') {
          const active = !u.diverted && !u.marked
          if (active && z > 7) ring(u, STANDARD_RANGE, '#ffad6777', '#ff773508', [5, 10], 1)
          if (!active && z > 10) {
            c.save()
            c.translate(b.x, b.y - z * 2.78)
            c.fillStyle = '#131329'
            c.strokeStyle = mint
            c.lineWidth = 1.5
            c.beginPath()
            c.arc(0, 0, 8, 0, TAU)
            c.fill()
            c.stroke()
            c.beginPath()
            c.moveTo(-3, 5)
            c.lineTo(-3, -4)
            c.lineTo(4, -3)
            c.lineTo(2, 0)
            c.lineTo(-3, 0)
            c.strokeStyle = '#ffb885'
            c.stroke()
            c.beginPath()
            c.moveTo(-6, 6)
            c.lineTo(6, -6)
            c.strokeStyle = mint
            c.lineWidth = 2
            c.stroke()
            c.restore()
          }
          if (z <= 9) label(c, b.x, b.y - 9, '⚑', '#ff9553', 13)
        }
        if (z > 10 && u.banner && !u.marked && !u.diverted) arc(u, 0.56, 0.15, Math.PI - 0.15, '#ffb464', 2)
      }
      if (eligible.has(u.id) && z > 6) ring(u, 0.68, gold, '#ffdd462b')
      if (u === h) {
        if (z >= 8) {
          c.setLineDash([z * 0.65, z * 0.15])
          arc(h, 1, -0.47, Math.PI + 0.47, mint, 2.2)
          c.setLineDash([z * 0.45, z * 0.4])
          arc(h, 1.11, -0.43, Math.PI + 0.43, '#fffac1be', 1.2)
          c.setLineDash([])
        }
        if (z < 10) label(c, b.x, b.y + 9, '◈', mint, 19)
      } else if (v.selected.includes(u.id)) {
        ring(u, d.size * 0.72, u.team === 1 ? mint : red)
        if (d.range && (v.selected.length < 4 || u.id === v.selected[0]))
          ring(u, reach(u, m.board(u.owner)), '#99ffdfbf', '#4cffcb10', [6, 5])
      }
      if (u.bond !== undefined && z >= 7) {
        const tint = BELLS[u.bond].color
        if (v.selected.includes(u.id)) ring(u, bondRadius(s, u), tint, tint + '0d', [3, 4, 10, 4], 2)
        if (!u.refit) arc(u, d.size * 0.65, 0.05, Math.PI - 0.05, tint, 2.4)
      }
      if (z > 10 && u.refit) {
        const y = b.y + z * (d.speed ? 0.42 : d.size * 0.52) + 9
        bar(b.x, y, clamp(z * 1.45, 25, 68), 1 - u.refit / 40, '#ffb96c')
        if (z >= 18) label(c, b.x, y + 11, 'Refit', gold, 12)
      }
      if (z > 9 && u.drill) {
        const top = b.y - z * (d.size + 1)
        bar(b.x, top, 44, 1 - u.drill.left / u.drill.duration, mint)
        if (z > 16) label(c, b.x, top - 9, Math.ceil(u.drill.left / 20) + 's', mint, 13)
      }
      if (u.shield > 0 && z >= 8 && u.kind !== 'fence') {
        c.setLineDash([5, 4])
        arc(u, d.size * 0.76, 0.12, Math.PI - 0.12, '#deb6fdba', 1.7)
        c.setLineDash([])
      }
      const vital = u === h || u.kind === 'crypt' || d.elite
      if (
        (vital && (z > 8 || d.elite)) ||
        (u.team === 1 && u.hp < u.maxHp && (z > 7 || (u.flash > 0 && !d.speed))) ||
        (z > 12 && u.hp < u.maxHp && s.units.length < 500)
      ) {
        const y = b.y - z * (pieceSize(u.kind)[1] / 100 - (d.speed ? 0 : d.size * 0.39)) - 5
        bar(b.x, y, clamp(z * 1.16, 17, 58), u.hp / u.maxHp, u.team === 1 ? '#95ed70' : '#fc685d')
        if (d.elite && !v.encounter) label(c, b.x, y - 10, z < 6 ? '✦' : d.name, gold, 12)
      }
      if (
        z >= 11 &&
        u.team === 1 &&
        (u.level >= 2 || v.selected.includes(u.id)) &&
        (!d.speed || u.level > 1) &&
        (u.kind !== 'fence' || z >= 20)
      ) {
        const yy = b.y + z * (d.speed ? 0.28 : d.size * 0.39) + 3
        const size = Math.min(6.3, Math.max(3.2, z * (u.kind === 'fence' ? 0.11 : 0.19)))
        badge(c, b.x, yy, u.level, size, u.bond === undefined ? undefined : BELLS[u.bond].color)
      }
      if (u.slowed && z > 8) {
        arc(u, 0.68, 0.1, Math.PI - 0.1, '#87daff', 2)
        label(c, b.x + z * 0.5, b.y - z * 0.2, '❄', '#b6edff', 13)
      }
      if (z > 11) {
        if (u.markTicks) label(c, b.x, b.y - z * 1.39, '◈', '#ff8bea', clamp(z * 0.56, 11, 19))
        if (u.fireTicks) arc(u, 0.54, 0.04, Math.PI - 0.04, '#ff974c', 2.4)
        if (u.kind === 'rider' && (u.gallop ?? 0) >= rideLength(u) - 1e-5)
          label(c, b.x + z * 0.56, b.y - z * 0.1, '➤', gold, 14)
      }
      if (u.boost && z > 12) label(c, b.x + z * d.size * 0.39, b.y - z * 0.12, '↑', gold, 13)
      if (u === m.crypt && z < 10) label(c, b.x, b.y, '✚', ice, 17)
      if (!v.low && z > 12) {
        const age = s.tick - u.lastAction
        if (u.kind === 'archer' && age >= 5 && age < 13) {
          const hit = world({ x: u.aimX, y: u.aimY })
          c.save()
          c.translate(hit.x, hit.y)
          c.rotate(u.facing < 0 ? 0.48 : -0.48)
          c.globalAlpha = (13 - age) / 10
          c.strokeStyle = '#f3c37d'
          c.lineWidth = 2
          c.beginPath()
          c.moveTo(0, 0)
          c.lineTo(0, -z * 0.62)
          c.stroke()
          c.fillStyle = '#e64c42'
          c.fillRect(-2, -z * 0.66, 4, 6)
          c.restore()
        }
        if (u.kind === 'ballista' && age >= 0 && age < 5) {
          const x = b.x + Math.cos(u.facing) * z * 0.9,
            y = b.y - z * 0.86 + Math.sin(u.facing) * z * 0.7
          c.fillStyle = '#ffeece'
          for (let j = 0; j < 4; j++)
            c.fillRect(x + Math.sin(j * 4) * age * 3, y + Math.cos(j * 4) * age * 3, 2.5, 2.5)
        }
      }
      if (!u.windup) continue
      const target = { x: u.aimX, y: u.aimY },
        ang = u.facing
      if (u.ability) arc(u, CHIME.range, ang - CHIME.angle / 2, ang + CHIME.angle / 2, gold, 2, '#91fff244')
      if (u.kind === 'captain') {
        const r = reach(u) + 1
        const lane = [
          [-1, 0],
          [1, 0],
          [1, r],
          [-1, r],
          [-1, 0],
        ].map(([s, t]) => ({
          x: u.x + Math.cos(ang) * t - Math.sin(ang) * s * 1.55,
          y: u.y + Math.sin(ang) * t + Math.cos(ang) * s * 1.55,
        }))
        line(lane, red, 3, [])
        c.fillStyle = '#ff603a40'
        c.fill()
      }
      if (u.kind === 'inquisitor') {
        for (const [x, y] of [
          [6, 1.3],
          [1.3, 6],
        ]) {
          const p = world(target)
          c.fillStyle = '#f65d5747'
          c.strokeStyle = '#ffb77f'
          c.lineWidth = 2
          c.fillRect(p.x - x * z, p.y - y * z * SIN, x * z * 2, y * z * SIN * 2)
          c.strokeRect(p.x - x * z, p.y - y * z * SIN, x * z * 2, y * z * SIN * 2)
        }
        ring(target, (1 - u.windup / d.windup) * 6, gold)
      }
      if (u.kind === 'colossus') {
        c.save()
        c.beginPath()
        c.ellipse(b.x, b.y, z * 8, z * SIN * 8, 0, 0, TAU)
        c.ellipse(b.x, b.y, z * 2.35, z * SIN * 2.35, 0, 0, TAU, true)
        c.fillStyle = '#ff543448'
        c.fill('evenodd')
        c.restore()
        ring(u, 2.35, mint)
        ring(u, 8, red)
        ring(u, 2.35 + (1 - u.windup / d.windup) * 5.65, gold)
      }
      if (u.kind === 'priest') {
        ring(target, 3.4, red, '#ff863942')
        ring(target, 3.4 * (1 - u.windup / d.windup), gold)
        // A fine sunburst outlines the exact lethal area. Wide round
        // stroke caps obscured the defenders standing inside the warning.
        const center = world(target)
        c.save()
        c.translate(center.x, center.y)
        c.scale(z, z * SIN)
        c.fillStyle = '#ffda7c'
        c.lineWidth = 1.2 / z
        c.strokeStyle = '#772d35'
        for (let j = 0; j < 12; j++) {
          c.rotate(TAU / 12)
          c.beginPath()
          c.moveTo(3.34, -0.19)
          c.lineTo(j % 3 === 0 ? 2.42 : 2.76, 0)
          c.lineTo(3.34, 0.19)
          c.lineTo(3.23, 0)
          c.closePath()
          c.fill()
          c.stroke()
        }
        c.restore()
      }
      if (u.kind === 'marshal')
        for (const [lo, hi] of [
          [-1.35, -0.83],
          [-0.45, 0.45],
          [0.83, 1.35],
        ])
          arc(u, reach(u) + 1, ang + lo, ang + hi, gold, 2, '#ff6b4666')
      if (u.kind === 'wisp')
        for (let j = 0; j < 3; j++) {
          const t = now * 0.5 + (j * TAU) / 3
          label(c, b.x + Math.cos(t) * z * 0.75, b.y - 1.5 * z + Math.sin(t) * z * 0.5, '•', mint, 17)
        }
    }
    if (!v.preview && !m.exploring) {
      // A single path per selected company keeps the tactical view clear
      // and reuses the same route field as the simulation.
      const leader = m.unitByID(v.selected[0])
      if (v.selected.includes(h.id) && (h.dest || s.jobs.length)) line(m.path(h), mint)
      else if (leader && m.owns(leader)) {
        if (leader.dest) line(m.path(leader), mint)
        if (leader.rallyPoint) line([leader, leader.rallyPoint], gold, 1.7, [6, 5])
        if (leader.patrol) {
          for (const point of leader.patrol) ring(point, 0.7, gold, '#eebc4a30')
          line(leader.patrol, '#ffc87594', 1.5, [3, 6])
        }
        if (leader.anchor && leader.order === 'guard') {
          ring(leader.anchor, 0.45, mint, '#84fbdc28')
          if (leader.pursue) line([leader, leader.anchor], '#84fbdcb0', 1.4, [3, 6])
        }
        const target = m.unitByID(leader.focus || leader.pursue || 0)
        if (target && target.hp && (target.team === 1 || m.visible(target)))
          line([leader, target], target.team === 2 ? '#ffa495af' : '#a1ffdab8', 1.5, [5, 6])
      }
    }
    if (v.order) ring(v.order, 0.5, mint)
    for (let seat = 1; seat <= m.seats; seat++) {
      const board = m.board(seat),
        own = seat === m.owner,
        col = own ? gold : colors[seat - 1]
      for (const [index, j] of board.jobs.entries()) {
        const b = world(j)
        if (j.progress || !j.batch)
          bar(b.x, b.y + 5, j.batch ? Math.min(z, 42) : 42, j.progress / jobDuration(board, j), col)
        if (!j.progress && (!j.batch || !index || z > 19))
          label(c, b.x, b.y - 5, own ? String(1 + index) : 'P' + seat, col, 12)
      }
    }
    if (v.preview && v.building) {
      const p = v.preview,
        d = DEFS[v.building],
        color = p.ok ? mint : red
      if (d.range)
        ring(p, d.range + towerReach(s, v.building!) + (p.high ? 2 : 0), color, color + '16', [6, 4])
      line(p.route, '#ffad79', 2, [3, 7])
      line(p.path, mint)
      for (let i = -7; i <= 7; i++)
        for (let j = -7; j <= 7; j++) {
          const x = Math.floor(p.x) + i,
            y = Math.floor(p.y) + j
          if (x < 0 || y < 0 || x >= w.n || y >= w.n) continue
          const b = world({ x, y })
          c.strokeStyle = '#d2e7ff33'
          c.lineWidth = 1
          c.strokeRect(b.x, b.y, z, z * SIN)
          if (m.nav.blocked[y * w.n + x] || w.reserved[y * w.n + x]) {
            c.fillStyle = '#fc67542b'
            c.fillRect(b.x, b.y, z, z * SIN)
          }
        }
      const cells = p.segments ?? [p]
      for (const [i, cell] of cells.entries()) {
        const f = world({ x: cell.x - d.size / 2, y: cell.y - d.size / 2 })
        const col = p.conflictIndex !== undefined && i !== p.conflictIndex ? gold : color
        c.fillStyle = col + '40'
        c.fillRect(f.x, f.y, z * d.size, z * d.size * SIN)
        c.strokeStyle = col
        c.lineWidth = 2
        c.strokeRect(f.x, f.y, z * d.size, z * d.size * SIN)
        if (p.conflictIndex === i) label(c, f.x + z / 2, f.y + z * 0.4, '×', red, 22)
      }
      if (cells.length > 1) {
        const end = world(cells.at(-1)!)
        label(c, end.x, end.y - z * 0.94 - 9, String(cells.length), color, 16)
      }
    }
    if (v.aim) {
      const ang = Math.atan2(v.aim.y - h.y, v.aim.x - h.x)
      arc(h, CHIME.range, ang - CHIME.angle / 2, ang + CHIME.angle / 2, mint, 2, '#63ffde40')
    }
    if (v.drag) {
      const [q, p] = v.drag
      c.strokeStyle = mint
      c.strokeRect(q.x, q.y, p.x - q.x, p.y - q.y)
    }
    for (const e of s.effects) {
      if (s.war && e.kind !== 'ring' && !m.visible(e) && !m.visible({ x: e.tx, y: e.ty })) continue
      const k = e.kind,
        t = clamp((e.age + now - s.tick) / e.duration, 0, 1),
        f = 1 - t
      const q = { x: e.tx, y: e.ty },
        b = world(q),
        p = world(e)
      if (k === 'ring') {
        if (z >= 8) {
          for (let j = 0; j < 3; j++) ring(e, 1 + ((t + j * 0.24) % 1) * 9, gold, '', [], 2.5 - j * 0.6)
        }
        for (let i = 0; i < 3; i++)
          if (t > i * 0.07) ring(e, e.radius * (t - i * 0.07), gold, '', [], 3 - i * 0.7)
        this.effects++
        continue
      }
      if (
        Math.min(p.x, b.x) > a.w + z * 10 ||
        Math.max(p.x, b.x) < -z * 10 ||
        Math.min(p.y, b.y) > a.h + z * 10 ||
        Math.max(p.y, b.y) < -z * 10
      )
        continue
      if (
        this.effects > (v.low ? 45 : 170) &&
        !['chime', 'echo', 'priest', 'marshal', 'captain', 'mortar'].includes(k)
      )
        continue
      this.effects++
      const mid = { x: p.x * f + b.x * t, y: p.y * f + b.y * t }
      const angle = e.angle
      c.save()
      if (k === 'mastery') {
        c.globalAlpha = Math.min(1, f * 2.3)
        ring(e, (0.63 + 0.22 * t) * e.radius, gold, '#ffb62e20', [7, 4], 2)
        badge(c, b.x, b.y - (e.radius * 1.2 + (a.reduced ? 0 : t)) * z, e.value, 8)
      } else if (k === 'heal') {
        if (z > 10) {
          c.globalAlpha = Math.min(1, f * 2)
          label(c, b.x, b.y - z * (0.6 + (a.reduced ? 0 : t)), '+' + e.value, mint, 14)
        }
      } else if (k === 'well') {
        c.globalAlpha = f
        ring(e, e.radius * t, '#6cffd6', '#59eacc0a')
        for (const dest of e.points) {
          const v = world(dest)
          for (let i = 0; i < 3; i++) {
            const q = Math.min(1, Math.max(0, t * 1.45 - i * 0.1))
            label(
              c,
              p.x * (1 - q) + v.x * q,
              p.y * (1 - q) + v.y * q - z * (0.8 + Math.sin(q * Math.PI)),
              '✧',
              mint,
              12,
            )
          }
        }
      } else if (k === 'pyre' || k === 'blaze') {
        c.globalAlpha = Math.min(1, f * 2)
        if (k === 'pyre') {
          line([{ x: e.x, y: e.y - 1.32 }, q], '#ff824e66', Math.max(3, z * 0.22 * f), [])
          ring(q, e.radius * (1 - f ** 3), '#ffa055', '#ff682428', [], Math.max(2, 3 * f))
        }
        const sparks = k === 'blaze' ? 3 : v.low ? 6 : 15
        for (let i = 0; i < sparks; i++) {
          const heading = 2.4 * i,
            radius = (k === 'blaze' ? 0.34 : e.radius) * (0.35 + (i % 5) * 0.16) * z * (1 - f ** 3)
          const x = b.x + Math.cos(heading) * radius,
            y = b.y + Math.sin(heading) * SIN * radius - z * t * 0.62
          const h = z * (0.42 + 0.16 * (i % 4)) * Math.sin(Math.PI * t)
          c.beginPath()
          c.moveTo(x - h * 0.2, y)
          c.bezierCurveTo(x - h * 0.44, y - h * 0.65, x + h * 0.16, y - h * 0.42, x - h * 0.16, y - h)
          c.quadraticCurveTo(x + h * 0.76, y - h * 0.25, x - h * 0.2, y)
          c.fillStyle = i % 2 ? '#ff8841' : '#ffe599'
          c.fill()
        }
      } else if (k === 'organ' || k === 'warp') {
        const warp = k === 'warp',
          tint = warp ? mint : '#d6aaff'
        c.globalAlpha = Math.sqrt(f)
        for (let i = 0; i < 3; i++) {
          const frac = Math.max(0.02, t - i * 0.12)
          ring(
            { x: e.x, y: e.y - (warp ? frac * 2.3 : 0) },
            (warp ? 1 - 0.7 * frac : 1 - (1 - frac) ** 3) * e.radius,
            tint,
            '',
            [12, 3],
            2.5 - i * 0.5,
          )
        }
        for (let i = 0; i < (v.low ? 3 : 7); i++) {
          const a = i * 2.4,
            r = e.radius * z * (1 - f * f)
          label(
            c,
            p.x + Math.cos(a) * r,
            p.y + Math.sin(a) * r * SIN - z * t,
            warp ? '✦' : i % 2 ? '♪' : '♫',
            tint,
            14,
          )
        }
      } else if (k === 'lens') {
        // The beam grows in width and acquires focusing rings at high charge.
        const sourceY = p.y - z * 1.28,
          targetY = b.y - z * 0.65
        const radius = clamp(z * 0.11, 1.8, 4) * (1 + e.value * 0.28)
        c.globalAlpha = Math.sqrt(f)
        c.beginPath()
        c.moveTo(p.x, sourceY)
        c.lineTo(b.x, targetY)
        for (const [factor, col] of [
          [2, '#ff4d845c'],
          [1, '#ff4d84'],
          [0.34, '#fff9e9'],
        ] as const) {
          c.strokeStyle = col
          c.lineWidth = radius * factor
          c.stroke()
        }
        if (e.value >= 2 && !v.low) {
          const rotation = Math.atan2(targetY - sourceY, b.x - p.x)
          c.strokeStyle = '#ffdda1'
          c.lineWidth = 1.35
          for (let j = 0; j < Math.floor(e.value / 2); j++) {
            const pos = 0.2 + 0.19 * j + (a.reduced ? 0 : t * 0.18)
            c.beginPath()
            c.ellipse(
              p.x + (b.x - p.x) * pos,
              sourceY + (targetY - sourceY) * pos,
              radius * 0.42,
              radius * 1.44,
              rotation,
              0,
              TAU,
            )
            c.stroke()
          }
        }
        label(c, b.x, targetY, '✦', '#ffd0cb', 15 + radius * f)
      } else if (k === 'hexer') {
        // A knot of violet thread closes into the same diamond left on a marked target.
        c.globalAlpha = Math.sqrt(f)
        const y0 = p.y - z,
          y1 = b.y - 0.77 * z
        const swing = a.reduced ? 0 : z * 0.82
        c.strokeStyle = '#dc8bff'
        c.lineWidth = clamp(z * 0.065, 1.5, 3)
        c.setLineDash([6, 4])
        for (const dir of [-1, 1]) {
          c.beginPath()
          c.moveTo(p.x, y0)
          c.bezierCurveTo(
            p.x * 0.65 + b.x * 0.35,
            y0 + dir * swing,
            b.x * 0.65 + p.x * 0.35,
            y1 - dir * swing,
            b.x,
            y1,
          )
          c.stroke()
        }
        c.setLineDash([])
        ring(q, e.radius * (1 - f * f), '#eb82ff', '#db4fde21', [5, 3])
        label(c, b.x, y1, '◈', '#f1a7ff', 17 + 7 * f)
      } else if (k === 'rider') {
        const dx = b.x - p.x,
          dy = b.y - p.y + 0.3 * z
        c.translate(p.x, p.y - z)
        c.rotate(Math.atan2(dy, dx))
        const len = Math.hypot(dx, dy) * (1 - f ** 5),
          w = z * (e.value ? 0.38 : 0.2)
        c.globalAlpha = Math.sqrt(f)
        const trail = c.createLinearGradient(0, 0, Math.max(len, 1), 0)
        trail.addColorStop(0, '#78f7ff00')
        trail.addColorStop(1, e.value ? '#ffcf70' : '#8ffedf')
        c.fillStyle = trail
        c.beginPath()
        c.moveTo(0, -w * 0.5)
        c.lineTo(len - w * 1.5, -w * 0.25)
        c.lineTo(len - w * 2, -w)
        c.lineTo(len, 0)
        c.lineTo(len - w * 2, w)
        c.lineTo(len - w * 1.5, w * 0.25)
        c.lineTo(0, w * 0.5)
        c.fill()
        if (e.value) {
          c.lineWidth = 2
          c.strokeStyle = '#fff2ce'
          for (const side of [-1, 1]) {
            c.beginPath()
            c.moveTo(len * 0.2, side * w * 1.4)
            c.lineTo(len * 0.7, side * w * 1.2)
            c.stroke()
          }
        }
      } else if (k === 'roost') {
        const target = m.unitByID(e.value),
          tip = target ? world(target) : b
        c.translate(p.x * f + tip.x * t, p.y * f + tip.y * t - z * (0.64 + 1.56 * f + Math.sin(Math.PI * t)))
        c.rotate(Math.atan2(tip.y - p.y + z, tip.x - p.x))
        const size = clamp(z * 0.47, 7, 22),
          flap = 0.85 + Math.sin(t * 18) * 0.43
        c.scale(size, size)
        c.fillStyle = '#251a41'
        c.strokeStyle = '#c6abff'
        c.lineWidth = 0.074
        c.beginPath()
        for (const sign of [-1, 1]) {
          c.moveTo(1, 0)
          c.lineTo(0.23, sign * 0.25)
          c.quadraticCurveTo(0.38, sign * flap, -0.84, sign * flap * 1.12)
          c.lineTo(-0.56, sign * 0.7 * flap)
          c.lineTo(-0.86, sign * 0.62 * flap)
          c.lineTo(-0.42, sign * 0.18)
          c.lineTo(-1.06, 0)
          c.closePath()
        }
        c.fill()
        c.stroke()
        c.fillStyle = gold
        c.fillRect(0.25, -0.1, 0.2, 0.2)
      } else if (k === 'herald') {
        c.globalAlpha = Math.sqrt(f)
        const theta = Math.atan2(b.y - p.y, b.x - p.x)
        c.translate(p.x, p.y - z * 0.9)
        c.rotate(theta)
        const r = z * 0.36
        c.strokeStyle = '#ffab54'
        c.lineWidth = Math.max(1.5, z * 0.075)
        for (let i = 0; i < 3; i++) {
          const x = z * (0.46 + i * 0.4 + t * 0.65)
          c.beginPath()
          c.moveTo(x, -r)
          c.lineTo(x + r, 0)
          c.lineTo(x, r)
          c.stroke()
        }
      } else if (k === 'block' || k === 'bulwark') {
        c.globalAlpha = Math.sqrt(f)
        ring(q, 0.36 + 0.51 * t, gold, '#ff9a3444', [], 2.4)
        for (let j = 0; j < 5; j++) {
          const angle = j * 1.256,
            tall = z * (0.2 + 0.72 * t)
          label(c, b.x + Math.cos(angle) * tall, b.y - z * 0.6 + Math.sin(angle) * tall, '✦', gold, 9)
        }
        if (k === 'block' && z > 15) label(c, b.x, b.y - z * (1.4 + t), 'Block', gold, 12)
      } else if (k === 'ranger') {
        const target = m.unitByID(e.value)
        const tip = target ? world(target) : b
        c.translate(p.x * f + tip.x * t, p.y * f + tip.y * t - z * (0.7 + 0.45 * f))
        c.rotate(Math.atan2(tip.y - p.y, tip.x - p.x))
        const trail = c.createLinearGradient(-z * 1.9, 0, 0, 0)
        trail.addColorStop(0, '#80ffb000')
        trail.addColorStop(1, '#84ffc1')
        c.fillStyle = trail
        c.fillRect(-z * 1.9, -z * 0.06, z * 1.9, z * 0.12)
        c.fillStyle = '#d6ffdf'
        c.strokeStyle = '#217d6e'
        c.lineWidth = 1
        c.beginPath()
        c.moveTo(0, 0)
        c.lineTo(-z * 0.51, -z * 0.17)
        c.lineTo(-z * 0.38, 0)
        c.lineTo(-z * 0.51, z * 0.17)
        c.closePath()
        c.fill()
        c.stroke()
      } else if (k === 'frost') {
        c.globalAlpha = Math.sqrt(f)
        ring(q, e.radius * (1 - f ** 4), '#bfeaff', '#40b4ff33')
        line([{ x: e.x, y: e.y - 2.1 }, q], '#83daff', 2, [])
        for (let i = 0; i < (v.low ? 5 : 11); i++) {
          const angle = i * 2.4,
            dist = e.radius * (0.3 + (0.6 * (i % 4)) / 3) * (1 - f ** 5)
          const x = b.x + Math.cos(angle) * dist * z,
            y = b.y + Math.sin(angle) * dist * z * SIN
          const size = Math.sin(Math.PI * t) * z * (0.34 + (i % 4) * 0.18)
          c.beginPath()
          c.moveTo(x - size * 0.23, y)
          c.lineTo(x + size * 0.1, y - size)
          c.lineTo(x + size * 0.16, y)
          c.closePath()
          c.fillStyle = i % 2 ? '#60daff' : '#bfe8ff'
          c.fill()
          c.strokeStyle = '#e0fdff'
          c.lineWidth = 1
          c.stroke()
        }
      } else if (k === 'warden') {
        c.globalAlpha = Math.sqrt(f)
        ring(e, e.radius * (1 - f ** 3), '#debbff', '#a354f51d', [], Math.max(2, z * 0.13 * f))
        for (let i = 0; i < 7; i++) {
          const angle = (i * TAU) / 7,
            r = (1 - f ** 3) * e.radius
          line(
            [0.33, 0.58, 0.87].map((dist, j) => ({
              x: e.x + Math.cos(angle + (j % 2) * 0.22) * dist * r,
              y: e.y + Math.sin(angle + (j % 2) * 0.22) * dist * r,
            })),
            '#dcabff',
            2,
            [],
          )
        }
      } else if (k === 'hound') {
        c.globalAlpha = f
        c.strokeStyle = '#ffd087'
        c.lineWidth = 2
        for (let i = -1; i <= 1; i++) {
          c.beginPath()
          c.moveTo(b.x + i * 5 - z * 0.23, b.y - z * 0.82)
          c.lineTo(b.x + i * 5 + z * 0.21, b.y - z * 0.12)
          c.stroke()
        }
      } else if (k === 'colossus') {
        c.globalAlpha = f
        ring(e, 2.35 + (8 - 2.35) * t, '#ffbb74', '#ff542516', [12, 6], Math.max(2, z * 0.22 * f))
        for (let i = 0; i < 12; i++) {
          const a = (i * TAU) / 12
          line(
            [2.4, 4, 6, 8].map((r, j) => ({
              x: e.x + Math.cos(a + 0.08 * (j % 2)) * r,
              y: e.y + Math.sin(a + 0.08 * (j % 2)) * r,
            })),
            '#ffba75',
            2,
            [],
          )
        }
      } else if (k === 'inquisitor') {
        c.globalAlpha = f
        for (let j = 0; j < 4; j++) {
          const dx = Math.cos((j * Math.PI) / 2),
            dy = Math.sin((j * Math.PI) / 2)
          line([q, { x: q.x + dx * 6, y: q.y + dy * 6 }], '#ffd4ab', clamp(z * 0.44 * f, 2, 14), [])
        }
        label(c, b.x, b.y, '✦', gold, 32)
      } else if (k === 'sapper' || k === 'acolyte') {
        c.globalAlpha = Math.sqrt(f)
        line([e, q], k === 'sapper' ? '#ff9d43' : '#ffe2ae', k === 'sapper' ? 4 : 2, [])
        label(c, b.x, b.y - z * t, k === 'acolyte' && !e.value ? '✚' : '✴', gold, 17)
      } else if (k === 'mortar' || k === 'siege') {
        const y = mid.y - z * (Math.sin(t * Math.PI) * 4 + f * 1.8)
        ring(q, e.radius, '#c4eadd', '#adfff821')
        c.fillStyle = '#19163499'
        c.beginPath()
        c.ellipse(mid.x, mid.y, z * 0.36, z * 0.16, 0, 0, TAU)
        c.fill()
        skull(c, mid.x, y, Math.max(6, z * 0.38))
      } else if (k === 'archer' || k === 'ballista') {
        c.translate(mid.x, mid.y - z * (k === 'ballista' ? 1.15 : 0.62) * f)
        c.rotate(Math.atan2(b.y - p.y, b.x - p.x))
        c.scale(k === 'archer' ? 0.62 : 1, k === 'archer' ? 0.62 : 1)
        c.fillStyle = k === 'archer' ? '#ffbb73' : '#fffad9'
        c.strokeStyle = '#573c4a'
        c.lineWidth = 1
        c.beginPath()
        c.moveTo(0, 0)
        for (const [x, y] of [
          [-0.45, -0.16],
          [-0.36, -0.06],
          [-1.5, -0.06],
          [-1.72, -0.16],
          [-1.65, 0],
          [-1.72, 0.16],
          [-1.5, 0.06],
          [-0.36, 0.06],
          [-0.45, 0.16],
        ])
          c.lineTo(x * z, y * z)
        c.closePath()
        c.fill()
        c.stroke()
      } else if (k === 'wisp') {
        let last: Point = { x: e.x, y: e.y - 2 }
        for (const end of e.points) {
          const path = [
            last,
            ...[0.25, 0.5, 0.75].map((v, i) => ({
              x: last.x + (end.x - last.x) * v + 0.21 * Math.sin(i * 8 + e.age),
              y: last.y + (end.y - last.y) * v + 0.29 * Math.cos(i * 4 + e.age),
            })),
            end,
          ]
          line(path, '#2be9bf77', 6, [])
          line(path, '#c2ffff', 2, [])
          last = end
        }
      } else if (k === 'cantor') {
        for (let i = 0; i < 4; i++)
          label(c, mid.x - 9 * i, mid.y - z * (1 + 0.5 * Math.sin(t * 7 + i)), '♪', '#e6baff', 16)
      } else if (['knell', 'knight', 'chime', 'echo', 'reaper'].includes(k)) {
        const color = k === 'reaper' ? '#ff7898' : k === 'knight' ? '#ffe0ad' : k === 'echo' ? gold : mint
        const span = k === 'reaper' ? 3.5 : k === 'chime' || k === 'echo' ? CHIME.angle : 1.85
        c.globalAlpha = Math.sqrt(f)
        arc(
          e,
          e.radius * (0.66 + 0.34 * t),
          angle - span * 0.5,
          angle + span * (t - 0.5),
          color,
          Math.max(2, z * 0.21 * f),
        )
        if (k === 'chime') arc(e, e.radius, angle - span / 2, angle + span / 2, gold, 1.6)
      } else if (k === 'guard' || k === 'captain') {
        line([e, q], k === 'guard' ? ice : gold, Math.max(2, z * 0.09), [])
        label(c, b.x, b.y, '✦', gold, 18)
      } else if (k === 'marshal') {
        for (const [lo, hi] of [
          [-1.35, -0.83],
          [-0.45, 0.45],
          [0.83, 1.35],
        ])
          arc(e, t * e.radius, angle + lo, angle + hi, gold, 6)
      } else if ((k === 'hit' && e.radius) || k === 'priest') {
        const col = k === 'priest' ? gold : mint
        ring(q, e.radius * t, col, col + '22')
        for (let j = 0; j < 14; j++) {
          const theta = (j * TAU) / 14,
            r = e.radius * t * z
          if (k === 'priest') {
            // Keep the dangerous footprint legible through the impact.
            const vx = Math.cos(theta),
              vy = Math.sin(theta) * SIN
            const len = z * (j % 2 ? 0.54 : 0.88) * f,
              w = Math.max(1.35, z * 0.095) * f
            const x = b.x + vx * r,
              y = b.y + vy * r
            c.beginPath()
            c.moveTo(x - vx * len * 0.4, y - vy * len * 0.4)
            c.lineTo(x - vy * w, y + vx * w)
            c.lineTo(x + vx * len, y + vy * len)
            c.lineTo(x + vy * w, y - vx * w)
            c.closePath()
            c.fillStyle = col
            c.fill()
          } else {
            const x = b.x + Math.cos(theta) * r,
              y = b.y + Math.sin(theta) * r * SIN
            c.strokeStyle = col
            c.lineWidth = clamp(z * 0.12, 1, 5)
            c.beginPath()
            c.moveTo(x, y)
            c.quadraticCurveTo(
              x + Math.cos(theta) * z * 0.3,
              y - f * z,
              x - Math.cos(theta) * z * 0.26,
              y - f * z * 1.18,
            )
            c.stroke()
          }
        }
      } else if (k === 'income') {
        if (z >= 8) label(c, b.x, b.y - z * (t + 1), '+' + e.value, gold, 12)
      } else if (k === 'build' || k === 'reform') ring(e, t * 2, mint, '#77ffdc22')
      else if (z > 8) {
        c.globalAlpha = f
        if (k === 'death') skull(c, b.x, b.y - z * (t + 1), z * 0.22)
        else label(c, b.x, b.y - z * 0.8, '✦', '#fff1bb', Math.max(8, z * f))
      }
      c.restore()
    }
    if (!v.low && !a.reduced && z > 14)
      for (let i = 0; i < 16; i++) {
        c.globalAlpha = 0.4 + 0.35 * Math.sin(i * 4 + now * 0.06)
        c.fillStyle = mint
        c.beginPath()
        c.arc(
          (i * 371 + Math.sin(i + now * 0.03) * 18 + a.w) % a.w,
          a.h - ((i * 97 + now * 0.64) % a.h),
          1.5,
          0,
          TAU,
        )
        c.fill()
      }
    c.globalAlpha = 1
  }
}
function label(c: C, x: number, y: number, text: string, color: string, size: number) {
  c.font = 'bold ' + size + 'px Georgia,serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineWidth = 3
  c.strokeStyle = '#16152a'
  c.strokeText(text, x, y)
  c.fillStyle = color
  c.fillText(text, x, y)
}
function skull(c: C, x: number, y: number, r: number) {
  c.fillStyle = '#faf2de'
  c.strokeStyle = '#241c34'
  c.lineWidth = 2
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fill()
  c.stroke()
  c.fillRect(x - r * 0.55, y + r * 0.55, r * 1.1, r * 0.65)
  c.fillStyle = '#1b1931'
  for (const i of [-1, 1]) {
    c.beginPath()
    c.arc(x + r * i * 0.4, y, r * 0.27, 0, TAU)
    c.fill()
  }
}

function badge(c: C, x: number, y: number, rank: number, r: number, tint?: string) {
  const gap = r * 2.15,
    w = gap * rank + 5
  c.fillStyle = '#181425d9'
  c.beginPath()
  c.roundRect(x - w / 2, y - r - 1.8, w, r * 2 + 3.6, r)
  c.fill()
  c.fillStyle = tint ?? (rank >= 4 ? '#fff0bd' : rank === 3 ? '#ffe79b' : rank === 2 ? '#ffcc66' : '#d5cdbd')
  for (let j = 0; j < rank; j++) {
    const xx = x + gap * (j - (rank - 1) * 0.5)
    c.beginPath()
    for (let i = 0; i < 10; i++) {
      const angle = (i * Math.PI) / 5 - Math.PI / 2,
        rad = i % 2 ? 0.49 * r : r
      c.lineTo(xx + Math.cos(angle) * rad, y + Math.sin(angle) * rad)
    }
    c.closePath()
    c.fill()
  }
}
