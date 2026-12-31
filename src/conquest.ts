import { type Point, type World } from './map'
import { type Unit, type Job, type Match, type Wave } from './sim'
import { type Kind, DEFS } from './units'
import { type Council, council } from './rites'
import {
  type District,
  HOME_RADIUS,
  POST_RADIUS,
  LINK_RANGE,
  FORTS,
  within,
  squared,
  toward,
  CHART,
} from './frontier'

// Existing 1.4 saves use the wire value "ranks" for a compact cluster.
// Keep those orders reproducible while making real ranks selectable.
export const formations = { ranks: 'Cluster', rows: 'Ranks', line: 'Line', wedge: 'Wedge' } as const
export type Formation = keyof typeof formations
export interface Drill {
  kind: Kind
  left: number
  duration: number
  cost: number
}
export interface Assignment {
  fort: number
  type: 'patrol' | 'garrison' | 'boss'
  home: Point
  route?: Point
  leg?: boolean
}
export type Purse = {
  bone: number
  jobs: Job[]
  relics?: number[]
  chime: number
  choices: Kind[]
  bag: Kind[]
  council: Council
  reform: number
}
export type Seat = {
  planted: boolean
  claim: Point | null
  groups: number[][]
  formation: Formation
}
export interface War {
  seats: Seat[]
  reserves: Purse[]
  phase: 'survey' | 'siege'
  remaining: number
  captured: boolean[]
  victories?: { fort: number; tick: number; owner: number }[]
  bosses: number[]
  camps: boolean[]
  secured: boolean[]
  bonusRelics: number
  seen: number[]
}
export const POST_SPACING = 10
export const SPOT = 3
export const FRONT_SIGHT = 15
export const OUTPOST_SIGHT = 22
export const colors = ['#81ffe2', '#ffb374', '#d1adff', '#93cfff']
export const seatName = (player: number) => ['Ivory', 'Amber', 'Violet', 'Azure'][player - 1]
export const commandPost = (u: Unit) => u.kind === 'outpost' || u.kind === 'barracks'
export const supportKind = (k: Kind) => k === 'cantor' || k === 'mender'
export const supplyRadius = (u: Unit) =>
  u.kind === 'crypt'
    ? HOME_RADIUS
    : u.kind !== 'outpost'
      ? 0
      : u.path === 0
        ? 26
        : POST_RADIUS + (u.level >= 2 ? 3 : 0)
export const links = (u: Unit) => (u.kind === 'outpost' && u.path === 0 ? 40 : LINK_RANGE)
export const guardCapacity = (u: Unit) =>
  (u.level > 1 ? 4 : 3) + (u.temper === 0 ? 2 : 0) + (u.level === 5 ? 1 : 0)
export const guardCycle = (u: Unit) => (u.path === 0 ? 14 : 24) * 20
export const TRAINABLE: Kind[] = [
  'guard',
  'ranger',
  'cantor',
  'warden',
  'reaper',
  'rider',
  'hexer',
  'siege',
  'mender',
]
export const titleOf = (district: District) =>
  ({
    fell: 'Field',
    grove: 'Rangers',
    meadow: 'Meadow',
    quarry: 'Cache',
    ridge: 'Ridge',
    village: 'Village',
    ruins: 'Relic',
  })[district]
export function createWar(w: World, count: number, seed: number): War {
  if (!Number.isInteger(count) || count < 1 || count > 4) throw Error('Choose 1–4 keepers.')
  const seats = Array.from({ length: count }, () => ({
    planted: false,
    claim: null,
    groups: [[], [], []],
    formation: 'ranks' as const,
  }))
  const reserves = Array.from({ length: count - 1 }, (_, i) => ({
    bone: 300,
    choices: [],
    bag: [],
    council: council(seed ^ (0x6d143c2 * (i + 1))),
    jobs: [],
    chime: 0,
    reform: 0,
  }))
  const width = Math.ceil(w.n / SPOT)
  return {
    seats,
    reserves,
    phase: 'survey',
    remaining: count === 1 ? 0 : 75 * 20,
    captured: [false, false, false, false],
    victories: [],
    bosses: [],
    camps: [false, false, false, false],
    secured: w.outposts.map(() => false),
    bonusRelics: 0,
    seen: Array(Math.ceil((width * width) / 32)).fill(0),
  }
}
// Shared sight is refreshed on a fixed simulation cadence. The historical
// chart is serialized. Current visibility is derived from living units.
export class Sight {
  readonly n: number
  now: Uint8Array
  private prior: Uint8Array
  revision = 0
  constructor(
    readonly world: World,
    readonly war: War,
  ) {
    this.n = Math.ceil(world.n / SPOT)
    this.now = new Uint8Array(this.n * this.n)
    this.prior = new Uint8Array(this.now.length)
  }
  index(p: Point) {
    return Math.floor(p.x / SPOT) + this.n * Math.floor(p.y / SPOT)
  }
  known(p: Point) {
    const i = this.index(p)
    return !!(this.war.seen[i >> 5] & (1 << (i & 31)))
  }
  sees(p: Point) {
    return !!this.now[this.index(p)]
  }
  light(p: Point, radius: number, remember = true) {
    const lo = Math.max(0, Math.floor((p.x - radius) / SPOT)),
      hi = Math.min(this.n - 1, Math.floor((p.x + radius) / SPOT))
    for (
      let y = Math.max(0, Math.floor((p.y - radius) / SPOT));
      y <= Math.min(this.n - 1, Math.floor((p.y + radius) / SPOT));
      y++
    ) {
      const dy = ((y + 0.5) * SPOT - p.y) ** 2
      for (let x = lo; x <= hi; x++) {
        if (((x + 0.5) * SPOT - p.x) ** 2 + dy > radius ** 2) continue
        const i = y * this.n + x
        this.now[i] = 1
        if (remember) this.war.seen[i >> 5] |= 1 << (i & 31)
      }
    }
  }
  refresh(units: Unit[], remember = true) {
    const old = this.now
    this.now = this.prior
    this.prior = old
    this.now.fill(0)
    for (const u of units)
      if (u.hp > 0 && u.team === 1) {
        const r =
          u.kind === 'knell'
            ? FRONT_SIGHT + 3
            : u.kind === 'crypt'
              ? HOME_RADIUS + 3
              : u.kind === 'outpost' && u.linked
                ? OUTPOST_SIGHT
                : u.kind === 'fence'
                  ? 6
                  : DEFS[u.kind].speed
                    ? FRONT_SIGHT
                    : Math.max(12, DEFS[u.kind].range * 1.6 + 5)
        this.light(u, r, remember)
      }
    this.world.frontier!.keeps.forEach((p, i) => {
      if (this.war.captured[i]) this.light(p, 18, remember)
    })
    // A renderer needs a new veil only when its coverage changed.
    for (let i = 0; i < old.length; i++)
      if (old[i] !== this.now[i]) {
        this.revision++
        break
      }
  }
}

export function supply(s: Match['state'], p: Point, post = false) {
  return s.units.some(
    (u) =>
      u.hp > 0 &&
      u.team === 1 &&
      (u.kind === 'crypt' || (u.kind === 'outpost' && u.linked)) &&
      within(u, p, post ? links(u) : supplyRadius(u)),
  )
}
/** Pick a possible next relay toward one courtyard. This is a local
 * planning aid. It consumes no RNG, resources or command sequence and
 * goes through the ordinary placement rules when the user confirms. */
export function planPost(m: Match, index: number) {
  const { world, state: s } = m,
    goal = world.frontier?.keeps[index]
  if (!goal || !s.war || s.war.captured[index] || m.exploring || s.reform || s.jobs.length >= 24) return
  const sources = s.units
    .filter((t) => t.hp > 0 && (t.kind === 'crypt' || (t.kind === 'outpost' && t.linked)))
    .sort((a, b) => squared(a, goal) - squared(b, goal))
  const reserved: Point[] = [
    ...s.units.filter((t) => t.hp > 0 && t.kind === 'outpost'),
    ...m.orders.filter((j) => j.kind === 'outpost' && !j.repair),
  ]
  for (const origin of sources.slice(0, 3)) {
    const limit = links(origin)
    const distance = Math.sqrt(squared(origin, goal))
    const mid = toward(origin, goal, Math.max(0, Math.min(limit - 4, distance - 23)))
    const choices: (Point & { score: number })[] = []
    const d = distance > 30 ? 15 : 19
    for (let y = Math.round(mid.y) - d; y <= Math.round(mid.y) + d; y++) {
      for (let x = Math.round(mid.x) - d; x <= Math.round(mid.x) + d; x++) {
        const p = { x, y }
        if (
          x < 2 ||
          x >= s.n - 2 ||
          y < 2 ||
          y >= s.n - 2 ||
          !within(origin, p, limit) ||
          within(p, goal, 17)
        )
          continue
        if (distance > 31 && squared(p, goal) >= squared(origin, goal)) continue
        if (reserved.some((t) => squared(p, t) < POST_SPACING ** 2)) continue
        const i = y * s.n + x
        if (m.nav.blocked[i] || world.reserved[i]) continue
        const rich = world.zone?.[i] === CHART.field
        const approach = Math.abs(Math.sqrt(squared(p, goal)) - 23)
        choices.push({
          x,
          y,
          score: squared(mid, p) + approach * 0.5 + (world.road[i] ? 3 : 0) - (rich ? 16 : 0),
        })
      }
    }
    choices.sort((a, b) => a.score - b.score)
    for (const { x, y } of choices) {
      if (m.nav.check({ x, y }, DEFS.outpost.size)) continue
      const preview = m.preview('outpost', x, y)
      if (preview.ok || preview.reason.startsWith('Need ')) return preview
    }
  }
}
export function reconnect(s: Match['state']) {
  const roots = s.units.filter((u) => u.kind === 'crypt' && u.hp > 0)
  const posts = s.units.filter((u) => u.kind === 'outpost' && u.hp > 0)
  for (const p of posts) p.linked = false
  for (let j = 0; j < roots.length; j++) {
    const source = roots[j]
    for (const p of posts)
      if (!p.linked && within(p, source, links(source))) {
        p.linked = true
        roots.push(p)
      }
  }
  for (const b of s.units)
    if (b.kind === 'barracks') b.linked = roots.some((u) => within(b, u, supplyRadius(u)))
}
export function siegeWave(s: Match['state'], number: number): Wave {
  const w = s.war!
  const angle = (s.seed.split('').reduce((n, c) => n + c.charCodeAt(0), 0) + number - 1) % 4
  const surviving = [0, 1, 2, 3].map((i) => (angle + i) % 4).filter((i) => !w.captured[i])
  const gates = surviving.slice(0, Math.max(1, Math.min(surviving.length, Math.ceil(number / 3), 3)))
  const scale = 1 + 0.62 * (w.seats.length - 1)
  const forces = Math.round((6 + number * 3 + Math.max(0, number - 6) * 3) * scale)
  const count = Math.min(160 * scale, forces)
  const archers = number >= 2 ? Math.floor(count * 0.24) : 0
  const mix: Wave['mix'] = { knight: Math.floor(count) - archers }
  if (archers) mix.archer = archers
  for (const i of surviving) {
    if (number < 2 + (i % 3)) continue
    const k = FORTS[i].raider
    const extra = gates.includes(i) ? 1 : 0
    mix[k] = Math.ceil(scale * (1 + Math.floor(number / 4) + extra) * (w.camps[i] ? 0.5 : 1))
  }
  if (s.eclipse && number >= 3) mix.herald = Math.ceil((number * scale) / 2)
  if (number >= 5) mix.archer = (mix.archer ?? 0) + Math.min(16, number - 4)
  return { gates: gates.length ? gates : [0], mix }
}
export function formationSlots(
  p: Point,
  start: Point,
  count: number,
  style: Formation,
  valid: (p: Point) => boolean,
) {
  const n = Math.hypot(p.x - start.x, p.y - start.y)
  const dx = n ? (p.x - start.x) / n : 0,
    dy = n ? (p.y - start.y) / n : -1
  const slots: Point[] = []
  for (let i = 0; i < count * 3 + 6 && slots.length < count; i++) {
    const lane = style === 'line' ? i % 9 : i % 5
    let offset = lane === 0 ? 0 : Math.ceil(lane / 2) * (lane % 2 ? -1 : 1)
    let depth = Math.floor(i / (style === 'line' ? 9 : 5))
    if (style === 'wedge') {
      // Cap the wings so a large company can pass a bridge without
      // leaving the last rank half a screen behind.
      const k = i % 9
      offset = k === 0 ? 0 : Math.ceil(k / 2) * (k % 2 ? -1 : 1)
      depth = Math.abs(offset) * 0.82 + Math.floor(i / 9) * 1.12
    }
    const q = { x: p.x + (-dy * offset - dx * depth) * 1.46, y: p.y + (dx * offset - dy * depth) * 1.46 }
    if (valid(q) && slots.every((t) => squared(t, q) > 0.85)) slots.push(q)
  }
  return slots
}
export function settlementSites(w: World) {
  return w.sites.map((p, i) => ({
    p,
    name: ['Ridge', 'Boneyard', 'Village', 'Grove'][i],
    description: [
      'High ground · +2 tower range',
      'Rich ground · bonus Vault income',
      'Open roads for large armies',
      'Sheltered woodland clearing',
    ][i],
  }))
}
