import type { Point } from './map'
export const PITCH = (55 * Math.PI) / 180,
  SIN = Math.sin(PITCH),
  COS = Math.cos(PITCH)
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export type Pose = { x: number; y: number; z: number; follow: boolean }
export class Camera {
  x = 0
  y = 0
  z = 1
  follow = false
  w = 1
  h = 1
  top = 0
  bottom = 0
  left = 0
  right = 0
  ox = 0
  oy = 0
  fit = 1
  max = 64
  combat = 40
  build = 24
  district = 12
  n: number
  back?: Pose
  goal?: Pose
  reduced = false
  constructor(size: number) {
    this.n = size
    this.x = this.y = size / 2
  }
  get overview() {
    return this.z < this.fit * 1.08
  }
  resize(w: number, h: number, top: number, bottom: number, left = 0, right = 0) {
    // Rotation and browser chrome changes can arrive in mid-flight. Keep
    // the requested destination, not the halfway point of the animation.
    if (this.goal) Object.assign(this, this.goal)
    const wasFit = this.goal ? this.goal.z === this.fit : this.overview,
      first = this.w === 1,
      oldFit = this.fit
    Object.assign(this, { w, h, top, bottom, left, right })
    const cw = w - left - right,
      ch = h - top - bottom
    this.ox = left + cw / 2
    this.oy = top + ch / 2
    this.fit = Math.min((cw - 20) / (this.n + 6), (ch - 16) / ((this.n + 10) * SIN))
    this.combat = Math.max(13, Math.min(cw, ch) * 0.054)
    this.max = Math.max(this.combat * 1.68, this.fit * 10, 34)
    this.build = Math.max(14, this.combat * 0.62)
    this.district = Math.max(this.fit * 2.1, this.combat * 0.335)
    this.z = first || wasFit ? this.fit : this.follow ? this.combat : clamp(this.z, this.fit, this.max)
    if (this.back) this.back.z = clamp((this.back.z / oldFit) * this.fit, this.fit, this.max)
    this.goal = undefined
    this.bound()
  }
  checkpoint() {
    const current = this.goal ?? this.pose()
    const relative = (p: Pose) => ({ ...p, z: p.z / this.fit })
    return {
      camera: relative(current),
      returnCamera: this.back && current.z < this.fit * 1.08 ? relative(this.back) : undefined,
    }
  }
  restore(camera?: Pose, back?: Pose) {
    const valid = (p?: Pose): p is Pose =>
      !!p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z) && p.z > 0
    if (!valid(camera)) return
    this.fly(camera, camera.z * this.fit, !!camera.follow, false)
    this.back =
      this.overview && valid(back)
        ? { x: back.x, y: back.y, z: clamp(back.z * this.fit, this.fit, this.max), follow: !!back.follow }
        : undefined
  }
  screen(p: Point, height = 0) {
    return {
      x: this.ox + (p.x - this.x) * this.z,
      y: this.oy + ((p.y - this.y) * SIN - height * COS) * this.z,
    }
  }
  ground(p: Point) {
    return { x: this.x + (p.x - this.ox) / this.z, y: this.y + (p.y - this.oy) / this.z / SIN }
  }
  pose() {
    return { x: this.x, y: this.y, z: this.z, follow: this.follow }
  }
  bound() {
    this.z = clamp(this.z, this.fit, this.max)
    // Leave a short skirt of scenery so targets on the border remain reachable.
    const rx = Math.min(this.n / 2, (this.w - this.left - this.right - 16) / 2 / this.z - 3)
    const ry = Math.min(this.n / 2, (this.h - this.top - this.bottom - 16) / 2 / this.z / SIN - 5)
    this.x = clamp(this.x, rx, this.n - rx)
    this.y = clamp(this.y, ry, this.n - ry)
  }
  fly(p: Point, z: number, follow = false, animate = true) {
    this.follow = follow
    const old = this.pose()
    this.x = p.x
    this.y = p.y
    this.z = z
    this.bound()
    this.goal = this.pose()
    Object.assign(this, old)
    if (this.reduced || !animate) {
      Object.assign(this, this.goal)
      this.goal = undefined
      this.bound()
    }
  }
  map() {
    if (this.back && (this.overview || this.goal?.z === this.fit)) {
      const b = this.back
      this.back = undefined
      this.fly(b, b.z, b.follow)
    } else {
      if (!this.overview) this.back = this.goal || this.pose()
      this.fly({ x: this.n / 2, y: this.n / 2 }, this.fit)
    }
  }
  pan(x: number, y: number) {
    this.goal = undefined
    this.follow = false
    this.x -= x / this.z
    this.y -= y / this.z / SIN
    this.bound()
  }
  anchor(p: Point, z: number, mid = p) {
    const q = this.ground(p)
    this.follow = false
    this.goal = undefined
    this.z = clamp(z, this.fit, this.max)
    this.x = q.x - (mid.x - this.ox) / this.z
    this.y = q.y - (mid.y - this.oy) / this.z / SIN
    this.bound()
  }
  zoom(factor: number, p = { x: this.ox, y: this.oy }) {
    // Exponential interpolation toward the same screen anchor on every frame.
    const q = this.ground(p),
      z = clamp((this.goal?.z ?? this.z) * factor, this.fit, this.max)
    this.fly({ x: q.x - (p.x - this.ox) / z, y: q.y - (p.y - this.oy) / z / SIN }, z)
  }
  update(dt: number, hero?: Point) {
    const g = this.goal
    if (g) {
      const f = 1 - Math.exp(-dt / 68)
      const dz = g.z - this.z
      const z = this.z * Math.pow(g.z / this.z, f)
      const t = Math.abs(dz) > 0.00001 ? (1 - this.z / z) / (1 - this.z / g.z) : f
      this.x += (g.x - this.x) * t
      this.y += (g.y - this.y) * t
      this.z = z
      if (
        (Math.abs(dz) < 0.012 && Math.hypot(g.x - this.x, g.y - this.y) < 0.03) ||
        f > 0.99 ||
        this.reduced
      ) {
        Object.assign(this, g)
        this.goal = undefined
      }
    } else if (this.follow && hero) {
      const f = this.reduced ? 1 : 1 - Math.exp(-dt / 120)
      const dx = hero.x - this.x,
        dy = hero.y - this.y
      this.x += f * (dx - clamp(dx, -0.9, 0.9))
      this.y += f * (dy - clamp(dy, -0.72, 0.72))
    }
    this.bound()
  }
}
