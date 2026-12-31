import { DEFS, TOWERS, isTroop, role, type Kind, type Role } from './units'
import { cardOrder, poolFor, CURRENT_RULES, usesCardEconomy } from './economy'
import type { Match, Unit } from './sim'

type State = Match['state']
export type Council = {
  ranks: number[]
  pinned: Kind[]
  redraws: number
  seed: number
  warp: number
  rescueWave: number
}
export type PathChoice = { name: string; description: string }
const choice = (name: string, description: string): PathChoice => ({ name, description })
export const BELLS = [
  {
    name: 'Moon',
    icon: '☾',
    color: '#a2dfff',
    theme: 'Watchtowers',
    bond: 'Allied attack intervals are 15% shorter.',
    steps: [
      choice('High windows', 'Weapon towers and support buildings gain 1 tile of reach.'),
      choice('Marked road', 'Diverted enemies take 25% more damage.'),
      choice('Night watch', 'Weapon towers reload 20% sooner.'),
    ],
  },
  {
    name: 'Thorn',
    icon: '♠',
    color: '#86edbd',
    theme: 'Garrison',
    bond: 'Allies take 20% less damage.',
    steps: [
      choice('Bone graft', 'Troops and fences gain 25% more base health, including those already built.'),
      choice('Pallbearers', 'Troops deal 25% more damage and grant 25% more shield.'),
      choice(
        'Second burial',
        'Once per wave the first fallen troop returns at the crypt, retaining its stars.',
      ),
    ],
  },
  {
    name: 'Ember',
    icon: '✦',
    color: '#ffb77c',
    theme: 'Expansion',
    bond: 'Attacks, healing and shields gain 20% power.',
    steps: [
      choice(
        'Hearths',
        'Each distinct outpost with a building earns 1 Bone/s, up to 3. Fences do not count.',
      ),
      choice('Ash tithe', 'Each enemy killed pays 1 extra Bone.'),
      choice('Undying flame', 'All bell songs last 20s. Last Chime hits 50% harder.'),
    ],
  },
] as const
export const RITE_COST = [75, 145, 235]
export const RITE_UNLOCKS = [0, 0, 2, 4, 6, 8]
export const ECHO_CONVERSION = 12
export const BOND_RADIUS = 7
export const council = (seed: number): Council => ({
  ranks: [0, 0, 0],
  pinned: [],
  redraws: 0,
  seed: (seed ^ 0x61792e85) >>> 0,
  warp: 0,
  rescueWave: -1,
})
type WithRites = { council?: Council }
export const rank = (s: WithRites | undefined, i: number) => s?.council?.ranks[i] ?? 0
export const capacity = (s: State) => RITE_UNLOCKS.filter((w) => s.stats.cleared >= w).length
export const invested = (s: State) => s.council?.ranks.reduce((a, b) => a + b, 0) ?? 0
export const nextSeat = (s: State) => RITE_UNLOCKS[capacity(s)]
export const bondOwner = (s: State, i: number) =>
  s.units.find((t) => t.team === 1 && t.bond === i && (!s.war || t.owner === (s.viewer ?? 1)))
export function studyBlocked(s: State, i: number) {
  if (!s.council || !Number.isInteger(i) || !BELLS[i]) return 'Choose a bell'
  if (rank(s, i) >= 3) return 'All three rites learned'
  if (invested(s) >= capacity(s))
    return nextSeat(s) ? 'Next rite after wave ' + nextSeat(s) : 'All six rites committed'
  const need = RITE_COST[rank(s, i)] - s.bone
  return need > 0 ? 'Need ' + need + ' more Bone.' : ''
}
export function bondBlocked(s: State, i: number) {
  if (!Number.isInteger(i) || !BELLS[i]) return 'Choose a bell'
  if (s.stats.cleared < 4) return s.war ? 'Finish wave 4 first.' : 'Defeat the wave 4 captain first.'
  if (rank(s, i) < 2) return 'Learn two ' + BELLS[i].name + ' rites.'
  const owner = bondOwner(s, i)
  if (owner) return 'Bound to ' + DEFS[owner.kind].name + '.'
  return ''
}
export const bondRadius = (s: State, u: Unit) =>
  BOND_RADIUS * (u.bond !== undefined && s.songs?.[u.bond] ? 2 : 1)
export const hasAura = (u: Unit, i: number) => ((u.auras ?? 0) & (1 << i)) !== 0
export const towerReach = (s: WithRites | undefined, k: Kind) =>
  rank(s, 0) > 0 && !DEFS[k].speed && DEFS[k].range > 0 ? 1 : 0
export const reinforced = (s: WithRites, k: Kind) =>
  rank(s, 1) >= 1 && (k === 'fence' || isTroop(k)) ? Math.ceil(DEFS[k].hp * 0.25) : 0
export const pinLimit = (s: State) => (s.relics?.includes(4) ? 2 : 1)
export const redrawCost = (s: State) =>
  Math.min(60, Math.max(0, ((s.council?.redraws ?? 0) - (s.relics?.includes(4) ? 1 : 0)) * 12))
export const isWeapon = (k: Kind) => TOWERS.includes(k)
export const travelTime = (u: Unit) =>
  (u.kind === 'crypt' ? 35 : u.path === 0 ? 15 : u.level >= 2 ? 27 : 35) *
  (u.temper === 0 && u.kind === 'gatehouse' ? 0.5 : 1)

// Calls use a stream independent of marching, spawn ordering, and AI.
// Retain a queue of unseen cards. In Conquest a spent card draws wild.
// A full roll restores the mix and prioritizes an unreserved troop when
// pins or incomplete orders leave only one slot to replace.
export function deal(s: State, slot = -1, keepExisting = false) {
  const c = s.council!
  const old = s.choices.slice()
  const single = slot >= 0
  if (!single && !keepExisting) {
    for (let i = 0; i < 4; i++)
      if (!c.pinned.includes(s.choices[i]) && !cardOrder(s, s.choices[i])) delete s.choices[i]
  }
  function random() {
    c.seed = (Math.imul(c.seed, 1664525) + 1013904223) >>> 0
    return c.seed / 4294967296
  }
  function reshuffle() {
    const missing = poolFor(s).filter((k) => !s.bag.includes(k))
    for (let i = missing.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      ;[missing[i], missing[j]] = [missing[j], missing[i]]
    }
    s.bag.push(...missing)
  }
  function next(required: Role | undefined, previous?: Kind) {
    const valid = (k: Kind) => !s.choices.includes(k) && k !== previous && (!required || role(k) === required)
    const fresh = (k: Kind) => valid(k) && !old.includes(k)
    if (!s.bag.some(fresh)) reshuffle()
    let idx = s.bag.findIndex(fresh)
    if (idx < 0) idx = s.bag.findIndex(valid)
    if (idx < 0) throw Error('No valid offer in the build pool')
    return s.bag.splice(idx, 1)[0]
  }
  if (single) delete s.choices[slot]
  // Holes are transient and are filled before returning an authoritative state.
  const draft = s.war && usesCardEconomy(s)
  const roles: Role[] =
    draft && single ? [] : draft && old.length ? ['Troop', 'Tower', 'Support'] : ['Tower', 'Troop', 'Support']
  for (let i = 0; i < 4; i++) {
    if (s.choices[i]) continue
    const missing = roles.find(
      (r) => !s.choices.some((k) => role(k) === r && (!draft || r !== 'Troop' || !cardOrder(s, k))),
    )
    s.choices[i] = next(missing, old[i])
  }
}
export function forgePaths(k: Kind): [PathChoice, PathChoice] {
  if (k === 'fence')
    return [
      choice('Death burst', 'On destruction, deal 160 damage within 3.5 tiles.'),
      choice('Buttress', 'Double maximum health.'),
    ]
  if (k === 'knell')
    return [
      choice('Great key', '+45% hammer and Last Chime damage.'),
      choice('Swift hands', 'Travel 40% faster. Build and repair 30% sooner.'),
    ]
  if (k === 'barracks')
    return [
      choice('Legion', 'Keep two additional recruits in the field.'),
      choice('Bastion', '+60% base health and 25% less incoming damage.'),
    ]
  if (k === 'crypt' || k === 'vault' || k === 'outpost')
    return [
      choice('Tribute', 'Earn 2 extra Bone per second.'),
      choice('Citadel', '+60% more base health and 25% less incoming damage.'),
    ]
  if (k === 'gatehouse')
    return [
      choice('Short path', 'Warps to this stone recover in half the time.'),
      choice('Bastion', '+60% more base health and 25% less incoming damage.'),
    ]
  if (k === 'beacon')
    return [
      choice('Chorus', 'Add 10 percentage points to the aura.'),
      choice('Far light', 'Extend reach by 3 tiles.'),
    ]
  return [
    choice(
      'Might',
      '+45% ' +
        (k === 'cantor' ? 'shield strength.' : k === 'well' || k === 'mender' ? 'healing.' : 'damage.'),
    ),
    choice('Reach', '+25% range and +35% more base health.'),
  ]
}
export function promotionCost(k: Kind, level: number, version = CURRENT_RULES) {
  const base = DEFS[k].cost || (k === 'knell' ? 90 : 160)
  if (level >= 5) return 0
  const scale = version >= 6 ? [0, 75, 125, 225, 300] : [0, 75, 125, 180, 240]
  return Math.max(level === 4 ? 120 : 1, Math.ceil((base * scale[level]) / 100))
}
export const refitSeconds = (u: Unit) => (DEFS[u.kind].damage ? 2 : 0)
export const nextLabel = (level: number) => ['', 'Upgrade', 'Mastery', 'Temper', 'Bind', 'Crowned'][level]
