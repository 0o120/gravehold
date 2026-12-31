import type { World } from './map'
import { Texture } from 'pixi.js'
import { canvas, rand, compass, pigments, type TileWorld, type TileOrder } from './painting'
import { prop } from './props'
import { paintMiniature } from './sheets'
import TerrainWorker from './terrain.worker.ts?worker&inline'
export { canvas, paintSurface, TAU } from './painting'
export { prop } from './props'
function disposeTile(t: Texture) {
  const resource = t.source.resource as { close?: () => void }
  t.destroy(true)
  resource?.close?.()
}
export type Decor = { k: number; v: number; x: number; y: number }
export class Terrain {
  private paint?: ReturnType<typeof pigments>
  private worker?: Worker
  private fallback = false
  private epoch = 0
  private pending = new Set<number>()
  changed = false
  get asynchronous() {
    return !!this.worker
  }
  get waiting() {
    return this.pending.size
  }
  private stopWorker() {
    this.worker?.terminate()
    this.worker = undefined
    this.pending.clear()
    this.fallback = true
    this.changed = true
  }
  private startWorker(w: World) {
    this.epoch++
    this.pending.clear()
    if (
      this.fallback ||
      typeof Worker === 'undefined' ||
      typeof OffscreenCanvas === 'undefined' ||
      typeof OffscreenCanvas.prototype.transferToImageBitmap !== 'function'
    )
      return
    try {
      if (!this.worker) {
        this.worker = new TerrainWorker()
        this.worker.onerror = (e) => {
          e.preventDefault()
          this.stopWorker()
        }
        this.worker.onmessage = (e: MessageEvent<TileOrder & { bitmap: ImageBitmap }>) => {
          const { id, cx, cy, small, epoch, bitmap } = e.data
          if (epoch !== this.epoch) {
            bitmap.close()
            return
          }
          this.pending.delete(id)
          this.store(cx, cy, small, bitmap)
          this.changed = true
        }
      }
      // Copy only the static layers once per map. Simulation and placement
      // state stay on the main thread and never depend on painting order.
      const { n, sites, bells, outposts, road, terrain, zone, horizontalDecks } = w
      const world: TileWorld = { n, sites, bells, outposts, road, terrain, zone, horizontalDecks }
      this.worker.postMessage({ world })
    } catch {
      this.stopWorker()
    }
  }
  private request(cx: number, cy: number, small: boolean) {
    const key = cy * 16 + cx,
      id = key + (small ? 256 : 0)
    if (!this.worker || this.pending.size >= 10 || this.pending.has(id)) return
    const order: TileOrder = { id, cx, cy, small, epoch: this.epoch }
    this.pending.add(id)
    this.worker.postMessage(order)
  }
  prime(x: number, y: number, small: boolean) {
    if (!this.worker || this.pending.size >= 6) return
    const cx = Math.floor(x / 16),
      cy = Math.floor(y / 16)
    const cache = small ? this.district : this.cache,
      count = this.world.n / 16
    for (let radius = 0; radius <= 1; radius++) {
      for (let i = -radius; i <= radius; i++)
        for (let j = -radius; j <= radius; j++) {
          if (this.pending.size >= 6) return
          if (cx + i < 0 || cy + j < 0 || cx + i >= count || cy + j >= count) continue
          if (!cache.has((cy + j) * 16 + cx + i)) this.request(cx + i, cy + j, small)
        }
    }
  }
  cache = new Map<number, Texture>()
  district = new Map<number, Texture>()
  private icons = new Map<number, HTMLCanvasElement>()
  chunks: Decor[][] = []
  far!: Texture
  mini!: HTMLCanvasElement
  world!: World
  peak = 0
  load(w: World) {
    if (w === this.world || this.world?.code === w.code) return
    for (const cache of [this.cache, this.district]) {
      cache.forEach(disposeTile)
      cache.clear()
    }
    this.far?.destroy(true)
    this.world = w
    this.startWorker(w)
    this.chunks = []
    const n = w.n,
      c = canvas(n * 4).getContext('2d', { willReadFrequently: true })!,
      R = rand(w.code.length * 831)
    // Fill a one-pixel-per-cell overview in one upload instead of scheduling
    // 65k tiny GL draws and stalling when the surface becomes a texture.
    const raster = canvas(n).getContext('2d', { willReadFrequently: true })!
    const pixels = raster.createImageData(n, n)
    const palette = [0, 0x9086a8, 0x182c44, 0x807b9b, 0x151e3e, 0x493e68, 0xce995c, 0x383a59]
    for (let j = 0; j < (n * n) / 256; j++) this.chunks.push([])
    for (let y = 0, i = 0; y < n; y++)
      for (let x = 0; x < n; x++, i++) {
        const t = w.terrain[i],
          r = w.road[i]
        let rgb = t ? palette[t] : r ? 0x747ca0 : R() > 0.5 ? 0x3b4e69 : 0x3d506b
        if (w.zone && t === 4) rgb = 0x175977
        if (w.zone?.[i] && !t)
          rgb =
            w.zone[i] === 4
              ? 0xb08465
              : r
                ? 0x787e9d
                : [0, 0x877492, 0x9a7951, 0x235455, 0, 0x755866, 0x735887][w.zone[i]]
        pixels.data[4 * i] = rgb >> 16
        pixels.data[4 * i + 1] = (rgb >> 8) & 255
        pixels.data[4 * i + 2] = rgb & 255
        pixels.data[4 * i + 3] = 255
        const k = t !== 6 && t !== 4 ? t : 0
        const next = !r && !t && (w.road[i + 1] || w.road[i + n] || w.road[i - 1] || w.road[i - n])
        const kind =
          k ||
          (!t && !r && (next ? R() < 0.12 : R() < 0.035) ? (next && R() < 0.12 ? 9 : R() < 0.27 ? 8 : 10) : 0)
        if (kind)
          this.chunks[((y >> 4) * n) / 16 + (x >> 4)].push({
            k: kind,
            v: Math.floor(R() * 5),
            x: x + 0.5,
            y: y + 0.9,
          })
      }
    raster.putImageData(pixels, 0, 0)
    c.imageSmoothingEnabled = false
    c.drawImage(raster.canvas, 0, 0, n * 4, n * 4)
    c.imageSmoothingEnabled = true
    // Paint the same silhouettes into the low-resolution survey. The live
    // landmarks, warnings and troops are always drawn separately.
    const icons = this.icons
    for (const list of this.chunks)
      for (const d of list) {
        if (d.k > 8) continue
        const id = d.k * 10 + d.v
        if (!icons.has(id)) {
          const small = canvas(8, 16).getContext('2d', { willReadFrequently: true })!
          small.fillStyle = '#141a3070'
          small.fillRect(2, 13, 6, 3)
          if (!paintMiniature(small, d.k, d.v)) {
            const ic = canvas(24, 44).getContext('2d', { willReadFrequently: true })!
            ic.translate(12, 43)
            ic.scale(0.12, 0.12)
            prop(ic, d.k, d.v)
            small.drawImage(ic.canvas, 0, 0, 8, 15)
          }
          icons.set(id, small.canvas)
        }
        c.drawImage(icons.get(id)!, d.x * 4 - 4, Math.round(d.y * 4) - 14)
      }
    for (const p of [...w.bells, ...w.sites, ...w.outposts]) {
      compass(c, p.x * 4, p.y * 4, w.outposts.includes(p) ? 9 : 19)
    }
    this.mini = c.canvas
    this.far = Texture.from(c.canvas)
  }
  tile(cx: number, cy: number, small = false) {
    const cache = small ? this.district : this.cache
    const key = cy * 16 + cx
    const prev = cache.get(key)
    if (prev) {
      cache.delete(key)
      cache.set(key, prev)
      return prev
    }

    if (this.worker) {
      this.request(cx, cy, small)
      return (small ? this.cache : this.district).get(key)
    }
    this.paint ??= pigments()
    return this.store(cx, cy, small, this.paint(this.world, cx, cy, small))
  }
  private store(cx: number, cy: number, small: boolean, source: ImageBitmap | HTMLCanvasElement) {
    const key = cy * 16 + cx,
      cache = small ? this.district : this.cache
    const texture = Texture.from(source, true)
    cache.set(key, texture)
    if (cache.size > (small ? 96 : 32)) {
      const oldest = cache.keys().next().value!
      disposeTile(cache.get(oldest)!)
      cache.delete(oldest)
    }
    this.peak = Math.max(this.peak, this.cache.size + this.district.size / 4)
    return texture
  }
}
