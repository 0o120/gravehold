import { pigments, type TileOrder, type TileWorld } from './painting'
let world: TileWorld
const paint = pigments()
self.onmessage = (e: MessageEvent<TileOrder | { world: TileWorld }>) => {
  const order = e.data
  if ('world' in order) {
    world = order.world
    return
  }
  const bitmap = paint(world, order.cx, order.cy, order.small) as ImageBitmap
  ;(self as unknown as { postMessage: (data: unknown, transfers: Transferable[]) => void }).postMessage(
    { ...order, bitmap },
    [bitmap],
  )
}
