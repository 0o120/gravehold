import { drawPiece } from './art'
import { prop } from './props'
import { atlasClip } from './animation'

// Prepare whole clips off the UI thread. Only pixels cross this boundary,
// never the simulation, a command, or an authoritative actor reference.
type Request = {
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
self.onmessage = (event: MessageEvent<Request>) => {
  const { key, kind, dir, base, w, h, scale, cols } = event.data
  const preview = base === 128,
    decor = kind[0] === '@'
  const clip = preview || decor ? { count: event.data.count, pose: () => 0 } : atlasClip(kind, base)
  const sheet = new OffscreenCanvas(w * cols, h * Math.ceil(clip.count / cols))
  const g = sheet.getContext('2d', { willReadFrequently: true })!
  for (let i = 0; i < clip.count; i++) {
    g.save()
    g.translate(((i % cols) + 0.5) * w, (1 + Math.floor(i / cols)) * h - 2 - scale * 10)
    g.scale(scale, scale)
    const facing = preview && clip.count > 1 ? [0, 1, 2, 6, 7][i] : dir
    if (decor) {
      const k = 1 + Math.floor(i / 5)
      if (k !== 4 && k !== 6) prop(g as unknown as CanvasRenderingContext2D, k, i % 5)
    } else drawPiece(g as unknown as CanvasRenderingContext2D, kind, facing, clip.pose(i))
    g.restore()
  }
  const bitmap = sheet.transferToImageBitmap()
  ;(self as unknown as { postMessage: (message: unknown, transfer: Transferable[]) => void }).postMessage(
    { key, bitmap },
    [bitmap],
  )
}
