import { Match, DEFS, type Kind, type Unit } from '../src/sim'
import { generate } from '../src/map'
import { isTroop, TOWERS } from '../src/units'
import { relicCount } from '../src/progression'
import { studyBlocked, bondBlocked } from '../src/rites'
import { buildPrice } from '../src/economy'
import { writeFileSync } from 'node:fs'
export type Strategy = 'basic' | 'line' | 'company' | 'forge' | 'draft' | 'battery'
export function commander(m: Match, style: Strategy, rush = false) {
  const s = m.state,
    c = m.crypt,
    h = m.hero
  if (s.status === 'won' || s.status === 'lost') return
  if (s.tutorial) m.command('learned')
  if (rush && s.status === 'prep') m.command('start')
  const own = s.units.filter((u) => u.team === 1)
  const towers = own.filter((u) => TOWERS.includes(u.kind))
  const troops = own.filter((u) => isTroop(u.kind))
  const basic = style === 'basic'
  if (s.eclipse && (style === 'draft' || style === 'forge')) {
    const focus = towers.find((t) => t.kind !== 'organ' && !t.priority)
    if (focus) m.command('priority', { id: focus.id, index: 3 })
  }
  const army = style === 'company',
    draft = style === 'draft',
    battery = style === 'battery'
  const place = (kind: Kind) => {
    if (s.bone < buildPrice(s, kind) || s.jobs.length >= 2 || s.reform) return false
    for (const r of isTroop(kind) ? [4, 6, 8, 10] : [5, 8, 11]) {
      const count = r === 5 ? 8 : r === 8 ? 12 : 16
      for (let i = 0; i < count; i++) {
        const a = (i * 2 * Math.PI) / count
        const x = c.x + Math.round(r * Math.cos(a)),
          y = c.y + Math.round(r * Math.sin(a))
        if (!m.command('build', { kind, x, y })) return true
      }
    }
    return false
  }
  if (basic) {
    if (towers.length < 24) place('ballista')
    return
  }
  if (!s.chime && !s.reform) {
    const t = s.units.find((u) => u.team === 2 && Math.hypot(u.x - h.x, u.y - h.y) < 6)
    if (t) m.command('chime', { x: t.x, y: t.y })
  }
  if (relicCount(s)) m.command('relic', { index: s.relics?.length ? 3 : army ? 2 : draft ? 4 : 0 })
  if (s.status === 'wave' && !s.lockout && s.tick - s.waveStart > 255) {
    for (let j = 0; j < 3; j++) {
      const i = (s.wave + j) % 3
      if (!s.bells[i] && m.bell(i).ids.length >= Math.min(18, 4 + s.wave * 2)) {
        m.command('bell', { index: i })
        break
      }
    }
  }
  if (s.bone < 20 || s.jobs.length > 1) return
  if (!s.jobs.length) {
    const target = own.find((t) => !DEFS[t.kind].speed && t.hp < t.maxHp * 0.4)
    if (target && !m.command('repair', { id: target.id })) return
  }
  const promote = (u: Unit) => {
    const trade = draft && m.price(u).saving > 0
    if (u.hp <= 0 || u.refit || u.level === 5 || m.price(u, trade).upgrade > s.bone) return false
    let index: number | undefined
    if (u.level === 2)
      index = u.kind === 'crypt' ? 1 : u.kind === 'ballista' ? 0 : u.kind === 'mortar' ? 0 : 1
    if (u.level === 3) index = u.kind === 'crypt' ? 1 : 0
    if (u.level === 4) {
      index = [0, 1, 2].find((i) => !bondBlocked(s, i))
      if (index === undefined) return false
    }
    return !m.command('upgrade', { id: u.id, index, ...(trade ? { kind: u.kind } : {}) })
  }
  const thresholds = army ? 2 : 4
  if (towers.length >= thresholds && c.level === 1 && promote(c)) return
  const route = army
    ? [1, 1, 1, 2, 2, 2]
    : draft
      ? [0, 0, 2, 2, 1, 1]
      : style === 'forge'
        ? [0, 2, 0, 2, 1, 1]
        : [0, 0, 0, 1, 1, 1]
  const used = s.council!.ranks.reduce((a, b) => a + b)
  if (towers.length >= thresholds && used < 6 && !studyBlocked(s, route[used])) {
    m.command('rite', { index: route[used] })
    return
  }
  const available = (k: Kind) => s.choices.includes(k) && s.bone >= DEFS[k].cost
  if (draft) {
    const targets = towers
      .filter((u) => u.level < 5 && s.choices.includes(u.kind))
      .sort((a, b) => b.level - a.level)
    if (targets.length) {
      for (const u of targets) {
        if ((s.status === 'prep' || s.tick - s.waveStart < 180) && promote(u)) return
        if (!s.council!.pinned.includes(u.kind) && s.council!.pinned.length < (s.relics?.includes(4) ? 2 : 1))
          m.command('pin', { kind: u.kind })
      }
    }
    if (towers.length >= 5 && s.status === 'prep' && s.council!.redraws < (s.relics?.includes(4) ? 3 : 2)) {
      m.command('refresh')
      return
    }
  }
  if (army && towers.length >= 2 && troops.length < Math.min(16, 3 + s.wave * 2)) {
    const fighter = s.choices.find(
      (k) => isTroop(k) && available(k) && !(k === 'cantor' && troops.some((t) => t.kind === 'cantor')),
    )
    if (fighter && place(fighter)) return
  }
  if (s.status === 'prep' && s.wave > 1 && towers.length + troops.length >= 6) {
    const candidates = [...towers, ...troops].sort((a, b) => a.level - b.level)
    for (const u of candidates) if (u.level === 1 && promote(u)) return
    if (c.level === 2 && promote(c)) return
    const priorities =
      style === 'forge' ? [...towers, ...troops] : army ? [...troops, ...towers] : [...towers, ...troops]
    if (priorities.filter((u) => u.level === 5).length < 3) {
      for (const u of priorities)
        if (u.level < 4 || !bondBlocked(s, 0) || !bondBlocked(s, 1) || !bondBlocked(s, 2)) {
          if (promote(u)) return
        }
    }
  }
  if (!battery && towers.length >= 4 && s.status === 'prep')
    for (const k of ['beacon', 'well'] as Kind[]) {
      if (!own.some((t) => t.kind === k) && available(k) && place(k)) return
    }
  if (towers.length < (style === 'forge' || draft ? 8 : army ? 6 : 17)) {
    if (battery) {
      place('ballista')
      return
    }
    const next = s.choices.find(
      (k) => TOWERS.includes(k) && available(k) && !towers.some((t) => t.kind === k),
    )
    if (next && place(next)) return
    if (towers.length < 3 || s.council!.redraws > 0) {
      place('ballista')
      return
    }
    m.command('refresh')
    return
  }
  if (s.status === 'prep' && s.bone > 100) {
    for (const u of [c, h, ...towers, ...troops]) if (promote(u)) return
  }
}
if (process.argv.includes('--sweep')) {
  const results: {
    style: Strategy
    result: string
    wave: number
    kindCount: number
    stars: number
    discounts: number
  }[] = []
  const hard = process.argv.includes('--eclipse')
  const report = hard ? 'reports/eclipse' : 'reports/strategy'
  const styles: Strategy[] = hard
    ? ['battery', 'line', 'company', 'forge', 'draft']
    : ['basic', 'battery', 'line', 'company', 'forge', 'draft']
  for (const n of [192, 256])
    for (const seed of ['lily', 'thorn', 'ash', 'violet'])
      for (const site of [0, 1])
        for (const style of styles) {
          const m = new Match(generate(n, seed), site)
          if (hard) m.command('eclipse')
          const s = m.state
          for (let i = 0; i < 31000 && s.status !== 'won' && s.status !== 'lost'; i++) {
            if (s.tick % 20 === 0) commander(m, style)
            m.step()
          }
          const row = {
            seed: s.code,
            site,
            style,
            discounts: s.log.filter((c) => c.action === 'upgrade' && c.payload.kind).length,
            result: s.status,
            wave: s.wave,
            health: m.crypt.hp,
            sec: s.tick / 20,
            kills: s.stats.kills,
            spent: s.stats.spent,
            balance: s.bone,
            built: s.stats.built,
            stars: s.units.filter((u) => u.level === 5).length,
            ranks: s.council!.ranks,
            kindCount: new Set(s.log.filter((c) => c.action === 'build').map((c) => c.payload.kind)).size,
          }
          console.log(
            row.seed,
            row.site,
            row.style,
            row.result,
            row.wave,
            row.sec,
            row.health,
            row.spent,
            row.stars,
            row.kindCount,
          )
          results.push(row)
          writeFileSync(report + '.json', JSON.stringify(results, null, 2))
        }
  const mean = (values: number[]) =>
    Number((values.reduce((sum, v) => sum + v, 0) / values.length).toFixed(1))
  const table = styles.map((style) => {
    const games = results.filter((x) => x.style === style)
    return (
      '| ' +
      [
        style,
        games.length,
        games.filter((x) => x.result === 'won').length,
        mean(games.map((x) => x.wave)),
        mean(games.map((x) => x.kindCount)),
        mean(games.map((x) => x.stars)),
        mean(games.map((x) => x.discounts)),
      ].join(' | ') +
      ' |'
    )
  })
  const lines = [
    hard ? '# Eclipse strategy trials' : '# Strategy trials',
    '',
    'Each approach plays both sites on Standard and Grand for each of four seeds (lily, thorn, ash and violet). The bots issue ordinary player commands once per second. The results compare these specific policies on the same maps. Human win rates will differ.',
    '',
    '| Opening | Runs | Wins | Mean last wave | Mean build types | Mean 5★ survivors | Mean card discounts |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...table,
    '',
    '- **Basic** builds up to 24 unupgraded Ballistas without using bells or abilities.',
    '- **Battery** uses Ballistas, upgrades and powers without access to other construction.',
    '- **Line** adds varied towers and support, up to 17 towers.',
    '- **Company** emphasizes troops, Thorn rites, Ember rites and up to six towers.',
    '- **Forge** limits towers to eight and goes for all three bonds.',
    '- **Draft** pins matching cards, invests in Night Scribe and takes discounted promotions.',
    '',
    hard
      ? 'Forge and Draft prioritize active Heralds. [Run data](eclipse.json) · Run `npm.cmd run test:eclipse` to repeat.'
      : '[Run data](strategy.json) · Run `npm.cmd run test:strategy` to repeat.',
  ]
  writeFileSync(
    report + '.md',
    lines.filter((line) => !hard || !line.startsWith('- **Basic**')).join('\n') + '\n',
  )
}
