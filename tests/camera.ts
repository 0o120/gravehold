import assert from 'node:assert/strict'
import { Camera, SIN, COS } from '../src/camera'
import { generate } from '../src/map'
import { Match } from '../src/sim'
let checks = 0,
  steps = Infinity
const close = (x: number, y: number, eps = 0.0001) => {
  assert(Math.abs(x - y) < eps, `${x} ≠ ${y}`)
  checks++
}
for (const n of [192, 256]) {
  const w = generate(n, 'lily')
  const plain = new Match(w, 0),
    moving = new Match(w, 0)
  const a = new Camera(n)
  for (const [width, height, top, bot] of [
    [1440, 900, 78, 107],
    [360, 800, 108, 98],
    [390, 844, 108, 98],
    [844, 390, 47, 68],
    [390, 844, 148, 112],
  ]) {
    a.resize(width, height, top, bot)
    a.fly(w.sites[0], a.fit, false, false)
    close(a.x, n / 2)
    close(a.y, n / 2)
    assert(a.max >= a.fit * 8 && a.max >= 1.4 * a.combat)
    const corners = [
      { x: 0, y: 0 },
      { x: 0, y: n },
      { x: n, y: 0 },
      { x: n, y: n },
    ]
    const samples = [...corners, ...w.gates, ...w.bells, ...w.outposts, ...w.sites]
    for (const p of samples) {
      const q = a.screen(p)
      assert(q.x > 0 && q.x < width && q.y > top && q.y < height - bot)
    }
    let k = 0
    while (a.z < a.max - 0.00001) {
      k++
      const z = a.z
      a.zoom(1.13)
      for (let i = 0; i < 80; i++) a.update(16)
      assert(a.z / z <= 1.131 && a.z > z)
      for (const p of samples) {
        const q = a.ground(a.screen(p))
        close(q.x, p.x)
        close(q.y, p.y)
        close(a.screen(p).y - a.screen(p, 3).y, 3 * COS * a.z)
      }
      assert(k < 50)
    }
    steps = Math.min(steps, k)
    for (const p of corners) {
      a.fly(p, a.max, false, false)
      const q = a.screen(p)
      assert(q.x >= 0 && q.x <= width && q.y >= top && q.y <= height - bot)
      a.pan(60, -15)
      close(a.ground(a.screen(p)).x, p.x)
    }
    a.fly({ x: n / 2, y: n / 2 }, a.combat, true, false)
    const anchor = { x: width * 0.58, y: top + (height - top - bot) * 0.37 }
    const old = a.ground(anchor)
    a.zoom(1.13, anchor)
    for (let i = 0; i < 50; i++) {
      a.update(16)
      close(a.ground(anchor).x, old.x)
      close(a.ground(anchor).y, old.y)
    }
    const mid = { x: anchor.x + 17, y: anchor.y - 8 }
    a.anchor(anchor, a.z * 1.19, mid)
    close(a.ground(mid).x, old.x)
    close(a.ground(mid).y, old.y)
    const pose = a.pose()
    a.map()
    for (let i = 0; i < 70; i++) a.update(16)
    assert(a.overview)
    a.map()
    for (let i = 0; i < 70; i++) a.update(16)
    close(a.x, pose.x)
    close(a.y, pose.y)
    close(a.z, pose.z)
    close(a.screen({ x: a.x, y: a.y + 1 }).y - a.oy, a.z * SIN)
  }
  for (let t = 0; t < 640; t++) {
    if (t % 100 === 0) a.map()
    if (t % 130 === 0) a.fly(moving.hero, a.combat, true)
    a.update(50, moving.hero)
    for (const m of [moving, plain]) {
      if (t === 0) m.command('build', { kind: 'ballista', x: m.crypt.x + 5, y: m.crypt.y + 2 })
      if (t === 50) m.command('start')
      m.step()
    }
  }
  assert.equal(moving.save(), plain.save())
  // Rotate while the camera is still flying toward an expedition.
  const mobile = new Camera(n)
  mobile.resize(390, 844, 158, 149)
  const outpost = { x: 78, y: 114 }
  mobile.fly(outpost, mobile.build)
  mobile.update(18)
  mobile.resize(844, 390, 47, 68, 52, 52)
  close(mobile.x, outpost.x)
  close(mobile.y, outpost.y)
  const expected = mobile.pose()
  mobile.map()
  mobile.update(26)
  const saved = mobile.checkpoint()
  assert(saved.returnCamera)
  const restored = new Camera(n)
  restored.resize(844, 390, 47, 68, 52, 52)
  restored.restore(saved.camera, saved.returnCamera)
  assert(restored.overview)
  restored.map()
  for (let i = 0; i < 70; i++) restored.update(16)
  close(restored.x, expected.x)
  close(restored.y, expected.y)
  close(restored.z, expected.z)
  assert.equal(restored.follow, expected.follow)
  // Older envelopes can omit the return pose, or have a damaged camera
  // preference. Never introduce non-finite coordinates into rendering.
  const stable = restored.pose()
  restored.restore({ ...saved.camera, z: NaN })
  assert.deepEqual(restored.pose(), stable)
}
assert(steps >= 16)
console.log(
  'Projection, fit, anchor, rotation, camera-independent commands passed.',
  checks,
  'checks. Minimum increments',
  steps,
)
