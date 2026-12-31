import { Texture, Rectangle } from 'pixi.js'
import AtlasWorker from './atlas.worker.ts?worker&inline'
import { pieceSize, drawPiece } from './art'
import { DEFS, type Kind } from './sim'
import { atlasClip, BLINK, STRIKE } from './animation'
import bounds from './clip-bounds.json'
import { paintSurface } from './painting'
import { prop } from './props'

type Sheet = { w: number; h: number; textures: Texture[]; base: number; bytes: number; used: number }
type Plan = {
  key: string
  kind: string
  dir: number
  base: number
  w: number
  h: number
  scale: number
  cols: number
  count: number
}
const sheets = new Map<string, Sheet>()
const pending = new Map<string, Plan>()
// Keep a single neutral pose for each facing. Reentering a busy district
// should not have to synchronously paint every possible clip on one frame.
const previews = new Map<string, Sheet>()
const transparent: Sheet = { w: 1, h: 1, textures: [Texture.EMPTY], base: 0, used: 0, bytes: 0 }
const PREVIEW = 128
const FACINGS = [0, 1, 2, 6, 7]
let warmed = false
const sizes = bounds as Record<string, number[]>
function dimensions(kind: string, base: number) {
  const b = sizes[kind]
  if (!b || base === BLINK) return pieceSize(kind)
  return base === STRIKE ? [b[2], b[3]] : [b[0], b[1]]
}
let currentFrame = 0
let quality = 1
let budgetMiB = 92
let totalBytes = 0,
  peakBytes = 0
function release(s: Sheet) {
  const src = s.textures[0].source
  const bitmap = src.resource as { close?: () => void }
  for (const texture of s.textures) texture.destroy(false)
  src.destroy()
  bitmap?.close?.()
  totalBytes -= s.bytes
}
function register(key: string, s: Sheet) {
  totalBytes += s.bytes
  sheets.set(key, s)
  peakBytes = Math.max(totalBytes, peakBytes)
}
export function beginSheets(compact: boolean, low: boolean) {
  currentFrame++
  quality = low ? 0.67 : compact ? 0.82 : 1
  budgetMiB = low ? 34 : compact ? 54 : 90
}
export function finishSheets() {
  if (totalBytes < budgetMiB * 1048576) return
  // Do not evict a visible facing. Retire the oldest clips first. An active
  // set larger than the soft limit can temporarily exceed it without thrash.
  const stale = [...sheets].filter(([key, s]) => s.used < currentFrame - 4 && !pending.has(key))
  stale.sort((a, b) => a[1].used - b[1].used)
  for (const [key, sheet] of stale) {
    release(sheet)
    sheets.delete(key)
    if (totalBytes <= budgetMiB * 0.93 * 1048576) return
  }
}
let worker: Worker | undefined
let fallback = false
const frames = (source: HTMLCanvasElement | ImageBitmap, p: Plan): Sheet => {
  const src = Texture.from(source, true).source
  const textures = Array.from(
    { length: p.count },
    (_, i) =>
      new Texture({
        source: src,
        frame: new Rectangle((i % p.cols) * p.w, Math.floor(i / p.cols) * p.h, p.w, p.h),
        defaultAnchor: { x: 0.5, y: 1 - (2 + p.scale * 10) / p.h },
      }),
  )
  return {
    w: p.w / p.scale / 100,
    h: p.h / p.scale / 100,
    textures,
    base: p.base,
    used: currentFrame,
    bytes: 4 * source.width * source.height,
  }
}

function workerFailed() {
  worker?.terminate()
  worker = undefined
  fallback = true
  for (const key of pending.keys()) {
    const s = sheets.get(key)
    if (s) release(s)
    sheets.delete(key)
  }
  pending.clear()
}
function ensureWorker() {
  if (worker || fallback) return
  if (typeof OffscreenCanvas === 'undefined' || typeof Worker === 'undefined') {
    fallback = true
    return
  }
  try {
    worker = new AtlasWorker()
    worker.onerror = (e) => {
      e.preventDefault()
      workerFailed()
    }
    worker.onmessage = (e) => {
      const { key, bitmap } = e.data
      const plan = pending.get(key)
      if (!plan) {
        bitmap.close()
        return
      }
      pending.delete(key)
      if (plan.base === PREVIEW) {
        const built = frames(bitmap, plan)
        for (let i = 0; i < plan.count; i++) {
          const dir = plan.count === 1 ? 2 : FACINGS[i]
          previews.set(plan.kind + ':' + dir, { ...built, textures: [built.textures[i]] })
        }
        totalBytes += built.bytes
        peakBytes = Math.max(totalBytes, peakBytes)
        return
      }
      const prev = sheets.get(key)
      register(key, frames(bitmap, plan))
      // A new source replaces the one-pose preview between animation frames.
      if (prev) release(prev)
    }
  } catch {
    workerFailed()
  }
}
export function warmPreviews(compact: boolean, low: boolean) {
  if (warmed) return
  warmed = true
  ensureWorker()
  if (!worker) return
  beginSheets(compact, low)
  sheet('@1', 0, 0)
  for (const kind of Object.keys(sizes)) {
    const d = DEFS[kind as Kind]
    if (!d || kind === 'ballista') continue
    const [aw, ah] = dimensions(kind, PREVIEW),
      scale = d.speed ? 0.31 : 0.35
    const count = d.speed ? FACINGS.length : 1
    const key = 'preview:' + kind
    const plan = {
      key,
      kind,
      dir: 2,
      w: Math.ceil(aw * scale) + 4,
      h: Math.ceil(ah * scale) + 4,
      base: PREVIEW,
      scale,
      cols: count,
      count,
    }
    pending.set(key, plan)
    worker.postMessage(plan)
  }
}
export function paintMiniature(ctx: CanvasRenderingContext2D, k: number, v: number) {
  const sprites = sheets.get('scenery:' + quality)
  if (!sprites) return false
  const t = sprites.textures[(k - 1) * 5 + v],
    r = t.frame
  ctx.drawImage(t.source.resource as CanvasImageSource, r.x, r.y, r.width, r.height, 0, 0, 8, 15)
  return true
}
export function atlasStats() {
  return {
    mib: totalBytes / 1048576,
    peak: peakBytes / 1048576,
    budgetMiB,
    pending: pending.size,
    worker: !!worker,
  }
}
export function sheet(kind: string, dir = 2, frame = 0): Sheet {
  const base = frame - (frame % 32)
  const decor = kind[0] === '@'
  const key = decor ? 'scenery:' + quality : kind + ':' + dir + ':' + base + ':' + quality
  const old = sheets.get(key)
  if (old) {
    old.used = currentFrame
    return old
  }
  if (decor && pending.has(key)) return transparent
  const preview = previews.get(kind + ':' + dir)
  if (preview && pending.has(key)) return preview
  const d = DEFS[kind as Kind]
  const clip = atlasClip(kind, frame)
  const [artW, artH] = decor ? [190, 350] : dimensions(kind, base)
  const scale =
    quality *
    (decor ? 0.48 : kind === 'knell' ? 0.6 : d?.elite ? 0.36 : d?.speed ? 0.45 : d?.damage ? 0.48 : 0.62)
  const w = Math.ceil(artW * scale) + 4,
    h = Math.ceil(artH * scale) + 4,
    cols = decor ? 10 : clip.count === 1 ? 1 : 4
  const plan: Plan = { key, kind, dir, base, w, h, scale, cols, count: decor ? 50 : clip.count }
  const animated = clip.count > 1
  if (animated) ensureWorker()
  const asyncBake = (animated || decor) && !!worker
  if (asyncBake) {
    pending.set(key, plan)
    worker!.postMessage(plan)
    if (decor) return transparent
    if (preview) return preview
  }
  const drawing = asyncBake ? { ...plan, cols: 1, count: 1 } : plan
  const surface = paintSurface(drawing.cols * w, Math.ceil(drawing.count / drawing.cols) * h),
    c = surface.ctx
  for (let i = 0; i < drawing.count; i++) {
    c.save()
    c.translate(((i % drawing.cols) + 0.5) * w, (1 + Math.floor(i / drawing.cols)) * h - 2 - scale * 10)
    c.scale(scale, scale)
    if (decor) {
      const k = 1 + Math.floor(i / 5)
      if (k !== 4 && k !== 6) prop(c, k, i % 5)
    } else drawPiece(c, kind, dir, clip.pose(asyncBake ? frame - base : i))
    c.restore()
  }
  const built = frames(surface.take(), drawing)
  register(key, built)
  return built
}
