import type { Game } from './main'
import type { Point } from './map'
import { DEFS } from './sim'
import { clamp } from './camera'

export function input(g: Game) {
  const field = document.querySelector<HTMLElement>('#field')!,
    mini = document.querySelector<HTMLElement>('#mini')!
  const pointers = new Map<number, Point>()
  // The first incoming hit may add a Repair action to the very row the
  // player is touching. Keep that row anchored until release or cancel.
  const heldButtons = new Set<number>()
  // One finger can land on the board and the next on a HUD control.
  // Track both at document level so neither side treats a pinch as a tap.
  const touches = new Set<number>()
  let multiple = false
  const release = (e: PointerEvent) => {
    touches.delete(e.pointerId)
    heldButtons.delete(e.pointerId)
    if (!heldButtons.size) document.getElementById('context')?.removeAttribute('data-pressed')
  }
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!touches.size) multiple = false
      if (e.pointerType !== 'mouse') {
        touches.add(e.pointerId)
        if (touches.size > 1) {
          multiple = true
          canceled = true
          g.v.drag = undefined
        }
      }
      const button = (e.target as Element).closest('#context button')
      if (!button) return
      heldButtons.add(e.pointerId)
      document.getElementById('context')?.setAttribute('data-pressed', '')
    },
    true,
  )
  document.addEventListener('pointerup', release, true)
  document.addEventListener('pointercancel', release, true)
  document.addEventListener(
    'click',
    (e) => {
      if (!multiple || !e.detail) return
      e.preventDefault()
      e.stopImmediatePropagation()
    },
    true,
  )
  let origin: Point,
    startTile: Point,
    initial: Point,
    drag = false,
    canceled = false,
    button = 0
  const point = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY })
  const dist = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y)
  const mid = (p: Point, q: Point) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 })
  const enabled = () => g.active && (!g.paused || !!g.review) && !g.over && !g.sounds.open
  // Ground input uses pointer events. A synthetic mouse click from the
  // same touch can land on an inspector that just slid under the finger.
  field.addEventListener(
    'touchstart',
    (e) => {
      if (enabled() && e.cancelable) e.preventDefault()
    },
    { passive: false },
  )
  field.oncontextmenu = (e) => e.preventDefault()
  field.onwheel = (e) => {
    if (!enabled()) return
    e.preventDefault()
    g.a.zoom(Math.pow(1.13, clamp(-e.deltaY / (e.deltaMode ? 3 : 90), -1, 1)), { x: e.clientX, y: e.clientY })
  }
  field.onpointerdown = (e) => {
    if (!enabled()) return
    field.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, point(e))
    if (pointers.size > 1) {
      canceled = true
      g.v.drag = undefined
      return
    }
    initial = origin = point(e)
    startTile = g.a.ground(origin)
    drag = false
    canceled = multiple
    button = e.button
  }
  field.onpointermove = (e) => {
    if (!enabled()) return
    const p = point(e),
      old = pointers.get(e.pointerId),
      a = g.a,
      v = g.v
    if (!old) {
      if (v.building && !g.pinned && e.pointerType === 'mouse' && !pointers.size && !a.overview)
        g.hover = a.ground(p)
      return
    }
    if (pointers.size === 2) {
      const other = [...pointers.entries()].find(([i]) => i !== e.pointerId)![1]
      a.anchor(mid(other, old), (a.z * dist(p, other)) / Math.max(1, dist(old, other)), mid(other, p))
    } else if (!canceled && pointers.size === 1) {
      const touch = e.pointerType !== 'mouse'
      if (dist(p, origin) > (touch ? 8 : 4)) drag = true
      if (drag) {
        if (button !== 1 && (v.building || v.aim) && a.z >= 8) {
          g.pinned = true
          if (v.building === 'fence') {
            const end = a.ground(p)
            if (
              g.wallFrom !== startTile ||
              !g.wallEnd ||
              Math.floor(g.wallEnd.x) !== Math.floor(end.x) ||
              Math.floor(g.wallEnd.y) !== Math.floor(end.y)
            ) {
              g.wallFrom = startTile
              g.preview(end)
            }
          } else g.preview(a.ground({ x: p.x, y: p.y - (touch && v.building ? 40 : 0) }))
        } else if (!touch && button === 0 && !g.review && !v.scouting && !g.m.exploring && !a.overview) {
          v.drag = [origin, p]
        } else a.pan(p.x - initial.x, p.y - initial.y)
      }
      initial = p
    }
    pointers.set(e.pointerId, p)
  }
  const finish = (e: PointerEvent) => {
    if (!pointers.delete(e.pointerId)) return
    if (e.type === 'pointercancel' || !enabled()) canceled = true
    const v = g.v
    if (!pointers.size) {
      if (!canceled && drag && v.building) g.hud()
      if (!canceled && v.drag) {
        const [p, q] = v.drag
        const ids = g.m.state.units
          .filter((u) => {
            const b = g.a.screen(u)
            return (
              g.m.owns(u) &&
              DEFS[u.kind].speed &&
              u !== g.m.hero &&
              (b.x - p.x) * (b.x - q.x) <= 0 &&
              (b.y - p.y) * (b.y - q.y) <= 0
            )
          })
          .map((u) => u.id)
        if (ids.length) g.select(ids)
      } else if (!drag && !canceled && button !== 1)
        g.tap(point(e), button === 2, e.pointerType !== 'mouse', e.shiftKey)
      v.drag = undefined
    }
  }
  field.onpointerup = field.onpointercancel = finish
  field.onlostpointercapture = (e) => {
    if (pointers.has(e.pointerId)) {
      canceled = true
      finish(e)
    }
  }
  const jump = (e: PointerEvent) => {
    if (!enabled() || multiple) return
    const b = mini.getBoundingClientRect(),
      a = g.a
    const p = { x: ((e.clientX - b.x) / b.width) * a.n, y: ((e.clientY - b.y) / b.height) * a.n }
    a.fly(p, Math.max(a.build, a.z), false, false)
  }
  mini.onpointerdown = (e) => {
    mini.setPointerCapture(e.pointerId)
    jump(e)
  }
  mini.onpointermove = (e) => {
    if (mini.hasPointerCapture(e.pointerId)) jump(e)
  }
  const keys: Record<string, string> = {
    m: 'map',
    q: 'campaign',
    e: 'posts',
    g: 'tactics',
    c: 'turnWall',
    b: 'rites',
    i: 'plan',
    f: 'refresh',
    u: 'promote',
    r: 'repeat',
    j: 'queue',
    ' ': 'hero',
    p: 'pause',
    escape: 'cancel',
    '+': 'z+',
    '=': 'z+',
    '-': 'z−',
    '1': 'card0',
    '2': 'card1',
    '3': 'card2',
    '4': 'card3',
    '5': 'card4',
    '6': 'card5',
  }
  window.onkeydown = (e) => {
    if (
      !g.active ||
      g.over ||
      document.querySelector('#desk[open]') ||
      g.sounds.open ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey
    )
      return
    const k = e.key.toLowerCase()
    if (['7', '8', '9'].includes(k) && !g.paused && !e.repeat && g.m.state.version >= 5) {
      e.preventDefault()
      g.action((e.shiftKey ? 'remember' : 'recall') + (Number(k) - 7))
      return
    }
    if (
      ['Digit7', 'Digit8', 'Digit9'].includes(e.code) &&
      e.shiftKey &&
      !g.paused &&
      !e.repeat &&
      g.m.state.version >= 5
    ) {
      e.preventDefault()
      g.action('remember' + (Number(e.code.at(-1)) - 7))
      return
    }
    if ((k === 'q' || k === 'e') && !g.m.state.war) return
    if (k === 'enter' && (g.v.building || g.m.exploring) && !g.paused) {
      e.preventDefault()
      if (!e.repeat) g.action('confirm', true)
      return
    }
    if (keys[k]) {
      e.preventDefault()
      if (!e.repeat) g.action(g.paused && k === 'escape' ? 'pause' : keys[k])
    } else if ('wasd'.includes(k)) g.keys.add(k)
  }
  window.onkeyup = (e) => g.keys.delete(e.key.toLowerCase())
  window.addEventListener('blur', () => {
    heldButtons.clear()
    touches.clear()
    multiple = false
    document.getElementById('context')?.removeAttribute('data-pressed')
    g.keys.clear()
    pointers.clear()
    g.v.drag = undefined
  })
}
