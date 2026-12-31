import assert from 'node:assert/strict'
import { Match, DEFS, type Kind, type Payload, type Unit } from '../src/sim'
import { generate, type Point } from '../src/map'
import { isTroop } from '../src/units'
import { commander } from './strategy'

export const secondOutpost: Point = { x: 176.5, y: 113.5 }
export const outpost = secondOutpost

// A seeded Grand campaign from a blank field. Every job, card replacement,
// promotion, warp and bell is an ordinary command, even in the capture fixtures.
export function expedition(verbose = false) {
  const m = new Match(generate(256, 'lily'), 0)
  const s = m.state,
    c = m.crypt,
    h = m.hero
  const at = (x: number, y: number) => ({ x: c.x + x, y: c.y + y })
  const detail = () => [s.wave, s.status, s.tick, s.bone, s.choices.join(','), c.hp, h.hp, s.notice].join(' ')
  function act(action: string, p: Payload = {}) {
    const error = m.command(action, p)
    if (error) throw Error(detail() + ' ' + action + ' ' + JSON.stringify(p) + ' ' + error)
    if (verbose) console.log(action, p.kind ?? p.index ?? p.id ?? '', detail())
  }
  function wait(predicate: () => boolean, limit = 4000) {
    const first = s.tick
    while (!predicate()) {
      if (s.tick - first > limit || s.status === 'lost' || s.status === 'won')
        throw Error('No progress ' + detail())
      m.step()
    }
  }
  function build(kind: Kind, x: number, y: number) {
    wait(() => !s.jobs.length && !s.reform && s.bone >= DEFS[kind].cost)
    const id = s.nextId
    act('build', { kind, ...at(x, y) })
    wait(() => !s.jobs.length)
    const made = s.units.find((u) => u.id >= id && u.kind === kind)
    if (!made) throw Error('Job failed ' + kind + ' ' + detail())
    return made
  }
  function promote(u: Unit, index?: number) {
    wait(() => !u.refit && !u.ability && s.bone >= m.price(u).upgrade)
    act('upgrade', { id: u.id, index })
  }
  function rite(index: number) {
    wait(() => s.bone >= (s.council!.ranks[index] ? 145 : 75))
    act('rite', { index })
  }
  const clear = (wave: number) => wait(() => s.stats.cleared >= wave)
  act('pin', { kind: 'gatehouse' })
  const gun = build('ballista', -5, -2)
  build('roost', 5, -3)
  act('priority', { id: gun.id, index: 2 })
  promote(c)
  const stone = build('gatehouse', 34, 16)
  build('vault', 37.5, 18.5)
  build('ballista', 40, 16)
  build('wisp', 34, 21)
  act('warp', { id: c.id })
  clear(1)
  rite(2)
  build('ballista', -5, 4)
  build('organ', 0, 4)
  const lens = build('lens', 6, 3)
  build('mortar', -5, 2)
  clear(2)
  rite(0)
  build('hexer', -3.5, 4.5)
  build('rider', 1.5, 5.5)
  build('frost', -3, -4)
  build('beacon', 3, 2)
  clear(3)
  build('guard', 5.5, 6.5)
  build('reaper', -1.5, 6.5)
  build('well', 0, -6)
  build('pyre', 3, -5)
  const main = lens.hp ? lens : s.units.find((u) => u.kind === 'mortar')!
  promote(main)
  promote(main, 0)
  clear(4)
  rite(0)
  promote(main, 0)
  promote(main, 0)
  promote(stone)
  build('ballista', -6, 6)
  wait(() => s.bone >= 32)
  act('wall', { ...at(4.5, 4.5), endX: c.x + 7.5, endY: c.y + 4.5 })
  wait(() => !s.jobs.length)
  wait(() => s.bone >= 40)
  act('wall', { ...at(-7.5, 7.5), endX: c.x - 3.5, endY: c.y + 7.5 })
  wait(() => !s.jobs.length)
  clear(6)
  build('warden', 2.5, 6.5)
  build('ranger', -2.5, 3.5)
  act('move', { ids: [h.id], ...at(3.5, 6.5) })
  return m
}
export function showcase(verbose = false, preferChime = false) {
  const m = expedition(verbose),
    s = m.state,
    h = m.hero
  let best = '',
    score = 0
  while (s.wave < 10 && s.status !== 'lost' && s.tick < 24000) {
    if (s.tick % 20 === 0) {
      if (!s.reform && !s.chime && !h.ability) {
        const target = s.units.find((u) => u.team === 2 && Math.hypot(u.x - h.x, u.y - h.y) <= 5.5)
        if (target) m.command('chime', { x: target.x, y: target.y })
      }
      if (s.stats.cleared >= 6 && s.council!.ranks[1] < 2) m.command('rite', { index: 1 })
    }
    m.step()
    if (s.wave !== 8 || s.status !== 'wave' || s.reform || h.hp < 75) continue
    const near = s.units.filter((u) => Math.hypot(u.x - h.x, u.y - h.y) < 12)
    const foes = near.filter((u) => u.team === 2)
    const troops = near.filter((u) => isTroop(u.kind))
    if (!foes.length || troops.length < 4) continue
    const kinds = new Set(s.effects.map((e) => e.kind))
    const swing = s.effects.some((e) => e.kind === 'chime' && e.age >= 4 && e.age <= 9)
    const value =
      Math.min(foes.length, 13) +
      troops.length * 3 +
      Math.min(7, kinds.size) * 2 +
      (swing ? (preferChime ? 100 : 8) : 0) +
      (kinds.has('lens') ? 5 : 0) +
      (kinds.has('roost') ? 4 : 0) +
      (kinds.has('wisp') ? 4 : 0)
    if (value > score) {
      score = value
      best = m.save()
    }
  }
  if (!best) throw Error('No battle found')
  const save = Match.load(best)
  if (verbose)
    console.log(
      'Battle score',
      score,
      save.state.tick,
      save.state.wave,
      save.state.effects.map((e) => e.kind),
    )
  assert.equal(save.crypt.level, 2)
  return save
}
export function campaign() {
  const m = expedition(),
    s = m.state
  while (s.tick < 30000 && s.status !== 'lost' && s.status !== 'won') {
    if (s.tick % 20 === 0) commander(m, 'forge')
    m.step()
  }
  return m
}
