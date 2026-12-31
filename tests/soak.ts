import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Match, HZ } from '../src/sim'
import { generate } from '../src/map'
import { bot } from './commander'

function play(n: number, site: number, mode: 'normal' | 'rush' | 'idle') {
  const m = new Match(generate(n, 'lily'), site)
  const s = m.state
  let start = -1,
    contact = 0,
    peak = 0,
    idle = 0,
    lastCombat = -Infinity
  const waves = []
  while (s.tick < 36000 && s.status !== 'won' && s.status !== 'lost') {
    if (mode !== 'idle' && s.tick % HZ === 0) bot(m, mode === 'rush')
    if (mode === 'idle' && s.status === 'prep') m.command('start')
    m.step()
    if (s.wave <= waves.length) continue
    if (s.waveStart !== start) {
      start = s.waveStart
      contact = 0
      idle = 0
      lastCombat = -Infinity
    }
    const active = s.units.reduce((sum, u) => sum + (u.team === 2 ? 1 : 0), 0)
    peak = Math.max(peak, active)
    if (s.units.some((u) => u.windup || u.lastAction === s.tick) || s.shots.length) {
      lastCombat = s.tick
      if (!contact) contact = s.tick - start
    }
    if (s.tick - lastCombat > HZ) idle++
    if (s.status === 'wave') continue
    const wave = s.wave
    waves.push({
      wave,
      firstEngagementSeconds: contact / HZ,
      idleSeconds: idle / HZ,
      battleSeconds: (s.tick - start) / HZ,
      cryptHealth: m.crypt.hp,
      bone: s.bone,
      rites: s.council!.ranks.slice(),
      peakEnemies: peak,
    })
    peak = 0
  }
  const result = {
    code: m.world.code,
    site: site ? 'B' : 'A',
    mode,
    status: s.status,
    seconds: s.tick / HZ,
    firstDamageSeconds: s.stats.firstContact / HZ,
    stats: s.stats,
    waves,
  }
  console.log(result.code, result.site, result.mode, result.status, result.seconds + 's')
  if (mode === 'normal') assert.equal(s.status, 'won')
  assert.ok(s.status === 'won' || s.status === 'lost')
  return result
}
const runs = []
for (const n of [192, 256]) {
  for (const site of [0, 1]) runs.push(play(n, site, 'normal'))
  runs.push(play(n, 0, 'rush'), play(n, 0, 'idle'))
}
mkdirSync('reports', { recursive: true })
writeFileSync('reports/balance.json', JSON.stringify(runs, null, 2) + '\n')
const lines = [
  '# Solo playthroughs',
  '',
  'Run `npx tsx tests/soak.ts` to reproduce. The bot uses only player commands. Once per second it considers repairs, Last Chime, diversions, rites, upgrades and a troop contingent supported by six towers. Normal waits through preparation. Rush calls every wave early. Idle calls the first wave immediately and takes no defensive actions.',
  '',
  '| Code | Site | Strategy | Result | Game time (s) | First hit (s) | Kills | Rings | Diverted | Reforms |',
  '|---|---|---|---|---:|---:|---:|---:|---:|---:|',
  ...runs.map(({ code, site, mode, status, seconds, firstDamageSeconds, stats }) =>
    [
      '',
      code,
      site,
      mode,
      status,
      seconds,
      firstDamageSeconds,
      stats.kills,
      stats.rings,
      stats.diverted,
      stats.deaths,
      '',
    ]
      .join(' | ')
      .trim(),
  ),
  '',
  'The [per-wave log](balance.json) gives time from wave launch to first attack wind-up, battle duration, active peak, ending resources and combat idle seconds. An idle tick has no wind-up, release or projectile in the last second. Travel and bell detours count as idle. Preparation is excluded from wave intervals and included in the total. Times are simulated at normal speed.',
]
writeFileSync('reports/balance.md', lines.join('\n') + '\n')
