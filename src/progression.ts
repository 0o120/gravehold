import { DEFS, isTroop, type Kind } from './units'
import type { Unit, Match, Job } from './sim'
import { CURRENT_RULES } from './economy'
export { incomeFrom } from './economy'
import { rank, hasAura, isWeapon, towerReach } from './rites'

type Mastery = { name: string; description: string }
const option = (name: string, description: string): Mastery => ({ name, description })
export const MASTERY: Partial<Record<Kind, [Mastery, Mastery]>> = {
  outpost: [
    option('Long reach', 'Supply radius grows to 26 tiles and links reach 40.'),
    option('Deep stores', 'Earn another 2 Bone/s while linked.'),
  ],
  barracks: [
    option('Vanguard', 'Train Guards 40% sooner.'),
    option('Iron company', 'Automatically raise Wardens instead of Guards.'),
  ],
  siege: [
    option('Breach', 'Triple damage to commanders.'),
    option('Scattershot', 'Blast radius grows to 5 tiles.'),
  ],
  mender: [option('Restoration', 'Heal up to 7 allies at once.'), option('Lifesong', 'Pulse every second.')],
  crypt: [
    option('Royal Mint', 'Produce 5 Bone per second.'),
    option('Undying Heart', 'Extra fortification. Restore 10 health per second.'),
  ],
  knell: [
    option('Quick Chime', 'Last Chime recharges in 9s.'),
    option('Soul Reaper', 'Heal 15 on every key swing that hits.'),
  ],
  fence: [
    option('Iron Roots', 'Double maximum health again.'),
    option('Barbed Ribs', 'Return 26 damage to melee attackers.'),
  ],
  ballista: [option('Greatbow', '+3 range. Pierce up to 7 enemies.'), option('Repeater', 'Fire 33% faster.')],
  wisp: [option('Thunderhead', 'Chain to 8 enemies.'), option('Static Bind', 'Slow targets by 35% for 2s.')],
  mortar: [
    option('Caldera', 'Blast radius grows to 6.4 tiles.'),
    option('Graveshot', 'Deal 50% more damage.'),
  ],
  guard: [
    option('Tower Shield', 'Take 35% less damage.'),
    option('Pike Wall', '+1 range and 50% more damage.'),
  ],
  cantor: [
    option('Duet', 'Also shield a second ally.'),
    option('Requiem', 'Each note also restores 45 health.'),
  ],
  vault: [
    option('Full Tithe', 'Gain another 1 Bone/s, doubled at outposts.'),
    option('Toll Collector', 'Earn 2 Bone per diverted enemy, up to 24 per Vault per ring.'),
  ],
  frost: [
    option('Permafrost', 'Slow targets by 65% for 3s.'),
    option('Whiteout', 'Burst radius grows to 4.5 tiles.'),
  ],
  beacon: [
    option('Guiding Star', 'Aura reaches 10 tiles.'),
    option('War Anthem', 'Damage bonus rises to 35%.'),
  ],
  well: [option('Overflow', 'Heal up to 7 allies at once.'), option('Spring Tide', 'Pulse every 1.25s.')],
  ranger: [
    option('Kingslayer', 'Double damage against elites.'),
    option('Split Arrow', 'Also shoot a second enemy for 65% damage.'),
  ],
  pyre: [
    option('Wildfire', 'Expand the fire burst to 3.8 tiles.'),
    option('Embers', 'Burn twice as long. No stacking.'),
  ],
  organ: [
    option('Refrain', 'Peal 40% sooner during any bell song.'),
    option('Dissonance', 'Deal triple damage to diverted foes.'),
  ],
  lens: [
    option('Convergence', 'The beam builds to seven extra charges.'),
    option('Execution ray', 'Deal 60% more damage to elites.'),
  ],
  roost: [
    option('Murder', 'Send three ravens instead of two.'),
    option('Carrion', 'Deal double damage to targets below half health.'),
  ],
  reaper: [
    option('Mercy', 'Finish ordinary enemies below 35% health.'),
    option('Soul feast', 'Restore 35 HP on each kill.'),
  ],
  hexer: [
    option('Malice', 'Marked enemies take 45% more damage.'),
    option('Contagion', 'Spread the mark to enemies within 2.6 tiles.'),
  ],
  rider: [
    option('Lance drill', 'Charge after 3 tiles and hit four times as hard.'),
    option('Thunderhoof', 'A charge stuns ordinary targets for 1.2s.'),
  ],
  gatehouse: [
    option('Short journey', 'Warp here every 15 seconds.'),
    option('Resting place', 'Warping here restores 150 HP to Knell.'),
  ],
  warden: [
    option('Fault Line', '+1 reach, stun ordinary foes for 0.4s.'),
    option('Stone Skin', 'Each successful slam grants 42 shield.'),
  ],
}
export const SONGS = [
  { name: 'Moon', title: 'Haste', effect: 'Allies attack 25% sooner', color: '#a1dbff' },
  { name: 'Thorn', title: 'Renewal', effect: 'All allies recover 10 HP/s', color: '#8bffcf' },
  { name: 'Ember', title: 'Fury', effect: 'Allies deal 30% more damage', color: '#ffad70' },
]
export const SONG_TICKS = 240
export function masteries(kind: Kind, version = CURRENT_RULES) {
  if (kind === 'crypt' && version < 6)
    return [option('Royal Mint', 'Earn 7 Bone per second.'), MASTERY.crypt![1]]
  if (kind === 'vault' && version < 6)
    return [MASTERY.vault![0], option('Toll Collector', 'Earn 24 Bone whenever a bell diverts enemies.')]
  return MASTERY[kind]
}
export const specialization = (u: Unit, version = CURRENT_RULES) =>
  u.path === undefined ? undefined : masteries(u.kind, version)?.[u.path]
export const hpGain = (u: Unit, path?: number) => {
  const base = DEFS[u.kind].hp
  if (u.level === 3) {
    if (u.kind === 'fence' && path === 1) return u.maxHp
    const bonus =
      path !== 1 || u.kind === 'beacon' || u.kind === 'knell'
        ? 0
        : ['vault', 'crypt', 'gatehouse'].includes(u.kind)
          ? 60
          : 35
    return Math.ceil((base * (25 + bonus)) / 100)
  }
  if (u.level === 4) return Math.ceil(base * 0.5)
  if (u.kind === 'fence' && (u.level === 1 || path === 0)) return u.maxHp
  return (
    Math.ceil((u.maxHp * (u.level === 1 ? 55 : 25)) / 100) + (u.kind === 'crypt' && path === 1 ? 1200 : 0)
  )
}
export const nextTier = (u: Unit, choice?: number): Unit => {
  const gain = hpGain(u, choice)
  const result = { ...u, level: u.level + 1, maxHp: u.maxHp + gain, hp: u.hp + gain }
  if (u.level === 2) result.path = choice as 0 | 1
  if (u.level === 3) result.temper = choice as 0 | 1
  if (u.level === 4) {
    result.bond = choice
    result.auras = (result.auras ?? 0) | (1 << choice!)
  }
  return result
}
export function reach(u: Unit, s?: Active) {
  const d = DEFS[u.kind]
  if (!d.range || u.team !== 1) return d.range
  const ext =
    (u.high ? 2 : 0) +
    (u.path === 0 && u.kind === 'ballista'
      ? 3
      : (u.path === 1 && u.kind === 'guard') || (u.path === 0 && u.kind === 'warden')
        ? 1
        : 0) +
    towerReach(s, u.kind)
  const multiplier = s?.council ? [1, 1, 1.08, 1.15, 1.15, 1.2][u.level] : u.level >= 2 ? 1.2 : 1
  const radius = u.kind === 'beacon' && u.path === 0 ? 10 : d.range * multiplier
  return (
    (radius + ext) * (u.temper === 1 && u.kind !== 'knell' && u.kind !== 'beacon' ? 1.25 : 1) +
    (u.kind === 'beacon' && u.temper === 1 ? 3 : 0)
  )
}
export const moveSpeed = (u: Unit) =>
  DEFS[u.kind].speed * (u.haste ? 1.2 : 1) * (u.kind === 'knell' && u.temper === 1 ? 1.4 : 1)
export const chimePower = (s: Active, u: Unit, echo = false) =>
  Math.round((echo ? 55 : 95) * (u.temper === 0 ? 1.45 : 1) * (rank(s, 2) >= 3 ? 1.5 : 1))
export const armor = (u: Unit) =>
  u.team === 1 && u.level >= 3 ? (u.kind === 'fence' ? 4 : 2) + (u.level === 5 ? 2 : 0) : 0
export const beamMax = (u: Unit) => (u.path === 0 ? 7 : 4)
export const ravenCount = (u: Unit) => (u.path === 0 ? 3 : 2)
export const rideLength = (u: Unit) => (u.path === 0 ? 3 : 5)
export const hexPower = (u: Unit) => (u.path === 0 ? 45 : 25)
export const burnPower = (s: Active, u: Unit) => Math.round(power(s, u) * 0.41)
export const pulses = (u: Unit) => (u.path === 0 ? 7 : u.level > 1 ? 4 : 3)
export const jumps = (u: Unit) => (u.path === 0 ? 8 : u.level > 1 ? 5 : 3)
export const pierces = (u: Unit) => (u.path === 0 ? 7 : 4)
export const blastRadius = (u: Unit) =>
  u.kind === 'siege'
    ? u.path === 1
      ? 5
      : 2.45
    : u.kind === 'frost'
      ? u.path === 1
        ? 4.5
        : u.level > 1
          ? 3.2
          : 2.6
      : u.path === 0
        ? 6.4
        : u.level > 1
          ? 4.8
          : 3.7
export const chill = (u: Unit) => (u.kind === 'frost' ? (u.path === 0 ? 65 : u.level > 1 ? 45 : 35) : 35)
export const RELICS = [
  { name: 'Bellmetal Dial', icon: 'dial', text: 'Bell cooldowns and the shared lockout are 25% shorter.' },
  {
    name: 'Mason’s Key',
    icon: 'key',
    text: 'Knell completes all construction and repairs in half the time.',
  },
  {
    name: 'Violet Standard',
    icon: 'flag',
    text: 'Troops deal 25% more damage. Cantors grant 25% more shield.',
  },
  {
    name: 'Hallowed Stone',
    icon: 'stone',
    text: 'All buildings, including the Heart Crypt, take 25% less damage.',
  },
  { name: 'Night Scribe', icon: 'book', text: 'Pin a second blueprint. Get two free redraws each wave.' },
  { name: 'Bell bounty', icon: 'bone', text: 'Each diverted enemy slain pays 1 more Bone.' },
] as const
export const PRIORITIES = ['Nearest', 'Lead', 'Strongest', 'Banner'] as const
export const aimable = (kind: Kind) => isWeapon(kind) && kind !== 'organ'
type Active = Pick<Match['state'], 'songs' | 'relics' | 'council' | 'war'> & {
  units?: Unit[]
  viewer?: number
}
export const relicCount = (s: Pick<Match['state'], 'stats' | 'relics' | 'war'>) =>
  Math.max(
    0,
    Math.min(6, Math.min(2, Math.floor(s.stats.cleared / 4)) + (s.war?.bonusRelics ?? 0)) -
      (s.relics?.length ?? 0),
  )
export const duration = (s: Active, k: Kind, repair = false) =>
  Math.ceil(
    ((repair ? 20 : DEFS[k].build) *
      (s.units?.[((s.viewer ?? 1) - 1) * 2]?.temper === 1 ? 0.7 : 1) *
      (s.war?.captured[2] ? 0.75 : 1)) /
      (s.relics?.includes(1) ? 2 : 1),
  )
export const jobDuration = (s: Active, job: Job) => (job.rebuild ? 100 : duration(s, job.kind, !!job.repair))
export function power(s: Active, u: Unit) {
  const d = DEFS[u.kind]
  if (d.attack === 'aura')
    return (u.path === 1 ? 35 : u.level > 1 ? 25 : 18) + (u.temper === 0 ? 10 : 0) + (u.level === 5 ? 5 : 0)
  if (u.team === 2 || !d.damage) return d.damage
  const multiplier = s.council ? [1, 1, 1.32, 1.58, 1.65, 2][u.level] : u.level > 1 ? 1.65 : 1
  let dmg = Math.round(d.damage * multiplier * (u.temper === 0 ? 1.45 : 1))
  if (isWeapon(u.kind) && s.war?.captured[0]) dmg = Math.round(dmg * 1.15)
  if (isTroop(u.kind) && s.relics?.includes(2)) dmg = Math.round(dmg * 1.25)
  if (isTroop(u.kind) && rank(s, 1) >= 2) dmg = Math.round(dmg * 1.25)
  if (hasAura(u, 2)) dmg = Math.round(dmg * 1.2)
  if (d.attack === 'shield' || d.attack === 'mend') return dmg
  if ((u.kind === 'mortar' || u.kind === 'guard') && u.path === 1) dmg *= 1.5
  return Math.round(dmg * (1 + ((u.boost ?? 0) + (s.songs?.[2] ? 30 : 0)) / 100))
}
export function interval(s: Active, u: Unit) {
  const d = DEFS[u.kind]
  let time =
    u.kind === 'mender' ? (u.path === 1 ? 20 : 33) : u.kind === 'well' ? (u.path === 1 ? 25 : 40) : d.cooldown
  if (u.kind === 'organ' && u.path === 0 && s.songs?.some((t) => t)) time *= 0.6
  if (rank(s, 0) >= 3 && isWeapon(u.kind)) time *= 0.8
  if (hasAura(u, 0)) time *= 0.85
  if (u.kind === 'ballista' && u.path === 1) time *= 0.75
  if (u.team === 1 && s.songs?.[0] && d.attack !== 'aura' && (s.council || u.kind !== 'well')) time *= 0.75
  return Math.max(Math.round(time), d.windup + 1)
}
