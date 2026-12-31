import { Match, HZ } from '../src/sim'
import { generate } from '../src/map'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { showcase, secondOutpost } from './showcase'
import { bot } from './commander'
import { isTroop } from '../src/units'

mkdirSync('reports', { recursive: true })
function save(key: string, m: Match) {
  const data = m.save()
  assert.equal(Match.load(data).save(), data)
  assert.equal(Match.replay(m.history()).save(), data)
  writeFileSync('reports/' + key + '.json', data)
  console.log(key, m.world.code, 'wave', m.state.wave, 'tick', m.state.tick, 'units', m.state.units.length)
}

function ending(win: boolean) {
  const m = new Match(generate(256, 'lily'), 0)
  const s = m.state
  const checkpoints: string[] = []
  if (!win) assert.equal(m.command('start'), '')
  while (!(s.status === 'won' || s.status === 'lost') && s.tick < 30000) {
    if (win && s.tick % HZ === 0) bot(m)
    if ((!win || s.wave === 12) && s.tick % 8 === 0) {
      checkpoints.push(m.save())
      if (checkpoints.length > 6) checkpoints.shift()
    }
    m.step()
  }
  assert.equal(s.status, win ? 'won' : 'lost')
  for (const point of checkpoints) {
    const candidate = Match.load(point)
    if (s.tick - candidate.state.tick > 2 * HZ) continue
    const t = candidate.state.tick
    for (let i = 0; i < 2 * HZ; i++) candidate.step()
    const remaining = candidate.state.tick - t
    if (candidate.state.status === s.status && remaining >= HZ) {
      console.log(s.status, 'after', remaining, 'unattended ticks')
      return Match.load(point)
    }
  }
  throw new Error('Could not reproduce ending')
}

const active = showcase()
assert.ok(
  active.state.units.filter(
    (u) => u.team === 1 && Math.hypot(u.x - secondOutpost.x, u.y - secondOutpost.y) < 8,
  ).length >= 4,
)
assert.ok(active.state.units.filter((u) => isTroop(u.kind)).length >= 4)
assert.ok(active.state.units.some((u) => u.bond !== undefined))
save('showcase', active)
// The Reaper in the combat screenshot has only 20 HP and can die
// while the upgrade flow is running. Test issuing orders to the four
// living soldiers at the start of the same wave.
const replay = active.history()
const tick = active.state.waveStart
const company = Match.replay({ ...replay, tick, log: replay.log.filter((c) => c.tick <= tick) })
assert(company.state.units.filter((u) => u.hp > 0 && isTroop(u.kind)).length >= 4)
save('wave-eight-opening', company)
save('chime', showcase(false, true))
save('preloss', ending(false))
save('prewin', ending(true))
