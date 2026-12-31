import type { Game } from './main'
import type { Point } from './map'
import { DEFS } from './sim'
import { clamp } from './camera'
import { globalActions, contextKeys } from './shortcuts'

export function input(g: Game) {
  const field = document.querySelector<HTMLElement>('#field')!,
    mini = document.querySelector<HTMLElement>('#mini')!
  const pointers = new Map<number, Point>()
  const touches = new Set<number>()
  // Changing the hint size before a button's click has been hit-tested can
  // move its edge out from under a finger on a touchscreen computer.
  let buttonMouse: boolean | undefined
  // Input follows the actual pointer, including on touchscreen laptops.
  // The current device only changes the hints. The released pointer decides
  // whether a placement is committed or awaits confirmation.
  const device = (mouse: boolean) => {
    if (g.mouseControls === mouse && document.documentElement.hasAttribute('data-controls')) return
    g.mouseControls = mouse
    if (!mouse) g.hover = undefined
    document.documentElement.dataset.controls = mouse ? 'mouse' : 'touch'
    g.lastUI = 0
  }
  device(matchMedia('(pointer:fine)').matches)
  document.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'mouse' && !g.mouseControls && !e.buttons && !touches.size) device(true)
    },
    { passive: true },
  )
  // The first incoming hit may add a Repair action to the very row the
  // player is touching. Keep that row anchored until release or cancel.
  const heldButtons = new Set<number>()
  // One finger can land on the board and the next on a HUD control.
  // Track both at document level so neither side treats a pinch as a tap.
  let multiple = false
  const release = (e: PointerEvent) => {
    touches.delete(e.pointerId)
    heldButtons.delete(e.pointerId)
    if (!heldButtons.size) document.getElementById('context')?.removeAttribute('data-pressed')
  }
  document.addEventListener(
    'pointerdown',
    (e) => {
      const button = (e.target as Element).closest('button')
      buttonMouse = button ? e.pointerType === 'mouse' : undefined
      if (!button) device(e.pointerType === 'mouse')
      if (!touches.size) multiple = false
      if (e.pointerType !== 'mouse') {
        touches.add(e.pointerId)
        if (touches.size > 1) {
          multiple = true
          canceled = true
          g.v.drag = undefined
        }
      }
      if (!button?.closest('#context')) return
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
      if (!e.detail) return
      if (multiple) {
        e.preventDefault()
        e.stopImmediatePropagation()
      } else if (buttonMouse !== undefined) device(buttonMouse)
      buttonMouse = undefined
    },
    true,
  )
  let origin: Point,
    startTile: Point,
    initial: Point,
    drag = false,
    canceled = false,
    button = 0
  let tool: Game['v']['building'],
    startView: Game['v'],
    canPlace = false,
    previewOnly = false
  const modified = (e: PointerEvent) => e.shiftKey || e.ctrlKey || e.altKey || e.metaKey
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
  field.onpointerleave = () => {
    g.hover = undefined
  }
  field.onwheel = (e) => {
    if (!enabled()) return
    if (pointers.size) canceled = true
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
    startView = g.v
    tool = g.v.building
    canPlace = g.canPlaceHere
    previewOnly = modified(e)
    g.hover = undefined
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
      // A number key may arm a card without the mouse moving again.
      if (e.pointerType === 'mouse' && !pointers.size && !e.buttons) g.hover = p
      return
    }
    if (startView !== v || tool !== v.building) canceled = true
    if (e.pointerType === 'mouse' && (e.buttons & (e.buttons - 1)) !== 0) canceled = true
    if (pointers.size === 2) {
      const other = [...pointers.entries()].find(([i]) => i !== e.pointerId)![1]
      a.anchor(mid(other, old), (a.z * dist(p, other)) / Math.max(1, dist(old, other)), mid(other, p))
    } else if (!canceled && pointers.size === 1) {
      const touch = e.pointerType !== 'mouse'
      if (dist(p, origin) > (touch ? 8 : 4)) drag = true
      if (drag) {
        if (button === 0 && (v.building || v.aim) && a.z >= 8 && (!tool || touch || canPlace)) {
          g.pinned = touch || previewOnly || modified(e) || !!v.aim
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
        } else if (
          !touch &&
          button === 0 &&
          !tool &&
          !g.review &&
          !v.scouting &&
          !g.m.exploring &&
          !a.overview
        ) {
          v.drag = [origin, p]
        } else a.pan(p.x - initial.x, p.y - initial.y)
      }
      initial = p
    }
    pointers.set(e.pointerId, p)
  }
  const finish = (e: PointerEvent) => {
    if (!pointers.delete(e.pointerId)) return
    if (e.type === 'pointercancel' || !enabled() || startView !== g.v || tool !== g.v.building)
      canceled = true
    const v = g.v
    if (!pointers.size) {
      // Capture delivers the release to the field even above a button or
      // outside the browser. Never spend resources in those cases.
      const onField = field.contains(document.elementFromPoint(e.clientX, e.clientY))
      if (tool && !onField) canceled = true
      const mouse = e.pointerType === 'mouse'
      if (mouse && e.button !== button) canceled = true
      if (canceled) {
        if (tool && mouse && drag && button === 0 && startView === v && tool === v.building) g.cancelStroke()
      } else if (tool && mouse && button === 2 && !drag) {
        g.action('cancel')
      } else if (tool && mouse && button === 0) {
        if (!canPlace || !g.canPlaceHere) {
          if (!drag) g.zoomToBuild(point(e))
          else g.cancelStroke()
        } else if (previewOnly || modified(e)) {
          g.tap(point(e), false, false, true)
        } else g.drop(point(e))
      } else if (drag && v.building) g.hud()
      else if (v.drag) {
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
      } else if (!drag && (button === 0 || button === 2))
        g.tap(point(e), button === 2, e.pointerType !== 'mouse', e.shiftKey)
      if (mouse && onField && !canceled && !v.building) g.hover = point(e)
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
    ...globalActions,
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
    const k = e.key.toLowerCase()
    if (e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return
    const editing =
      e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]')
    if (editing && k !== 'escape' && !(k === 'p' && editing.matches('input[type=range]'))) return
    // Mute remains available from the title screen and while paused.
    if (globalActions[k] === 'quiet') {
      e.preventDefault()
      if (!e.repeat) g.action('quiet')
      return
    }
    if (!g.active || g.over || document.querySelector('#desk[open]') || g.sounds.open) return
    if ((pointers.size || heldButtons.size) && !['escape', 'c', 'p', 'w', 'a', 's', 'd'].includes(k)) {
      if (k === 'enter' || k === ' ') e.preventDefault()
      return
    }
    // Leave Enter on a focused inspector button to the browser. In particular,
    // a player tabbing to Keep must never trigger the default Salvage action.
    if (k === 'enter' && e.target instanceof HTMLButtonElement && e.target.closest('#context')) {
      if (e.repeat) e.preventDefault()
      return
    }
    const key = contextKeys.get(k)
    if (key && !g.paused && !g.review && !g.m.exploring && !g.v.scouting) {
      const active = g.info && !g.a.overview && g.v.selected.length === 1 && g.unit && g.m.owns(g.unit)
      const control = document.querySelector<HTMLButtonElement>('#context [aria-keyshortcuts="' + key + '"]')
      const action = control?.dataset.act
      if (action && (active || g.v.building || g.v.aim || g.v.bell >= 0)) {
        e.preventDefault()
        if (!e.repeat) g.action(action, true)
        return
      }
    }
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
      if (!e.repeat) g.action(g.paused && k === 'escape' ? 'pause' : keys[k], true)
    } else if ('wasd'.includes(k)) g.keys.add(k)
  }
  window.onkeyup = (e) => g.keys.delete(e.key.toLowerCase())
  window.addEventListener('blur', () => {
    heldButtons.clear()
    touches.clear()
    buttonMouse = undefined
    multiple = false
    document.getElementById('context')?.removeAttribute('data-pressed')
    g.keys.clear()
    if (pointers.size && drag && button === 0 && tool && startView === g.v && tool === g.v.building)
      g.cancelStroke()
    pointers.clear()
    g.hover = undefined
    g.v.drag = undefined
  })
}
