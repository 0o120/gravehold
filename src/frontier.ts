import { type World, type Point, Nav, cell, hash, stream, LAND, masks } from './map'
import type { Kind } from './units'

export type District = 'fell' | 'ridge' | 'village' | 'quarry' | 'ruins' | 'grove' | 'meadow'
export const POIS = {
  fell: { name: 'Bone fields', effect: 'Raise a post here for 2 extra Bone/s.' },
  ridge: { name: 'High ground', effect: 'Weapon towers on this ridge gain 2 range.' },
  village: { name: 'Lost village', effect: 'Rescue a Guard and a Cantor.' },
  quarry: { name: 'Bone cache', effect: 'Uncover a stockpile of 85 Bone.' },
  ruins: { name: 'Ancient ruins', effect: 'Recover a relic choice for each keeper.' },
  grove: { name: 'Veiled grove', effect: 'Wake two Shade Rangers.' },
  meadow: { name: 'Open meadow', effect: 'Open building land. Vault yield doubles near the diamond.' },
} as const
export const FORTS = [
  {
    name: 'Sun Fortress',
    tag: 'Fortress',
    boss: 'captain',
    raider: 'bulwark',
    hp: 1960,
    tint: '#ffbf6b',
    threat: 'Shields stop bolts. Split their line with magic.',
    reward: 'Allied weapon towers deal 15% more damage.',
    signal: 'Tower power',
  },
  {
    name: 'The Cathedral',
    tag: 'Cathedral',
    boss: 'inquisitor',
    raider: 'acolyte',
    hp: 1850,
    tint: '#ffcbd1',
    threat: 'Acolytes heal the column. Focus the healers.',
    reward: 'Living keepers and troops recover 5 HP/s.',
    signal: 'Renewal',
  },
  {
    name: 'The Foundry',
    tag: 'Foundry',
    boss: 'colossus',
    raider: 'sapper',
    hp: 2450,
    tint: '#ff8e71',
    threat: 'Sappers hunt buildings. Intercept them outside your walls.',
    reward: 'All construction and repairs finish 25% sooner.',
    signal: 'Swift build',
  },
  {
    name: 'Royal Keep',
    tag: 'Keep',
    boss: 'marshal',
    raider: 'hound',
    hp: 2950,
    tint: '#dea6ff',
    threat: 'Hounds outrun guards. Slow them or protect the rear.',
    reward: 'Allied troops and keepers move 20% faster.',
    signal: 'Quick march',
  },
] as const satisfies ReadonlyArray<{
  name: string
  tag: string
  boss: Kind
  raider: Kind
  hp: number
  tint: string
  threat: string
  reward: string
  signal: string
}>
export const HOME_RADIUS = 23
export const POST_RADIUS = 18
export const LINK_RANGE = 31
export const SIEGE_RADIUS = 12
export { CITADEL_BUFFER } from './map'
export const CHART = { hill: 1, field: 2, forest: 3, bridge: 4, village: 5, ruins: 6 } as const
export interface FrontierMap {
  spawn: Point
  keeps: Point[]
  watches: Point[]
  camps: Point[]
  districts: District[]
  crossings: Point[]
}
export const squared = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2
export const within = (a: Point, b: Point, r: number) => squared(a, b) <= r * r
export const toward = (a: Point, b: Point, r: number) => {
  const t = r / Math.max(1, Math.sqrt(squared(a, b)))
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}
export const compassName = (p: Point, n: number) =>
  (p.y < n / 2 ? 'North' : 'South') + (p.x < n / 2 ? 'west' : 'east')
const rounded = (p: Point) => ({ x: Math.floor(p.x) + 0.5, y: Math.floor(p.y) + 0.5 })
const spread = (a: Point, b: Point) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))

/** A separate generator keeps published survival seeds and replays stable.
 * Roads, forts, settlements and bridge decks are carved before scenery.
 * The checks at the end use the same field as the live simulation. */
export function frontierWorld(n: number, seed: string): World {
  if (n !== 192 && n !== 256) throw Error('Invalid frontier dimensions')
  const code = 'GC1-' + (n === 192 ? 'S' : 'G') + '-' + encodeURIComponent(seed)
  return tryWorld(n, seed, code) ?? frontierFallback(n, seed)
}
/** A vetted layout for each size keeps the same code and reproducible
 * command stream if generation exhausts all ten attempts. */
export function frontierFallback(n: number, seed: string): World {
  if (n !== 192 && n !== 256) throw Error('Invalid frontier dimensions')
  const prefix = 'GC1-' + (n === 192 ? 'S-' : 'G-')
  const safe = tryWorld(n, 'ivy', prefix + 'ivy')
  if (!safe) throw Error('Could not validate the reserve frontier')
  return { ...safe, seed, code: prefix + encodeURIComponent(seed), attempts: 10, fallback: true }
}
function tryWorld(n: number, seed: string, code: string): World | undefined {
  for (let attempt = 0; attempt < 10; attempt++) {
    const map = layOut(n, seed, code, attempt)
    if (!map) continue
    const f = map.frontier!
    const nav = new Nav(map, 0, [])
    if (!nav.connected([f.spawn, ...map.outposts, ...f.keeps, ...map.sites, ...f.camps])) continue
    const team = new Nav(map, 0, map.sites)
    if (!team.connected([f.spawn, ...f.keeps, ...f.camps, ...map.outposts])) continue
    map.share = masks(map).share
    if (map.share >= 0.35) return map
  }
}
function layOut(n: number, seed: string, code: string, attempt: number): World | undefined {
  const random = stream(hash(code + '-conquest-' + attempt))
  const int = (lo: number, hi: number) => lo + Math.floor(random() * (hi - lo + 1))
  const shuffle = <T>(arr: T[]) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = int(0, i)
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
    return arr
  }
  const terrain = new Uint8Array(n * n),
    reserved = new Uint8Array(n * n),
    road = new Uint8Array(n * n)
  const zone = new Uint8Array(n * n),
    cleared = new Uint8Array(n * n)
  const spawn = { x: n / 2 + 0.5, y: n / 2 + 0.5 }
  const sites: Point[] = [],
    bells: Point[] = [],
    gates: Point[] = [],
    outposts: Point[] = []
  const keeps: Point[] = [],
    watches: Point[] = [],
    camps: Point[] = [],
    crossings: Point[] = [],
    districts: District[] = []
  const area = (p: Point, r: number, visit: (i: number, x: number, y: number) => void, square = false) => {
    for (let y = Math.max(0, Math.floor(p.y - r)); y < Math.min(n, p.y + r); y++)
      for (let x = Math.max(0, Math.floor(p.x - r)); x < Math.min(n, p.x + r); x++)
        if (square || squared(p, { x: x + 0.5, y: y + 0.5 }) <= r * r) visit(x + y * n, x, y)
  }
  const clear = (p: Point, r: number, square = false) =>
    area(
      p,
      r,
      (i) => {
        cleared[i] = 1
      },
      square,
    )
  const route = (a: Point, b: Point, width: number) => {
    const length = Math.ceil(Math.sqrt(squared(a, b)) * 1.45) || 1
    for (let j = 0; j <= length; j++) {
      const t = j / length
      area({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, width, (i) => {
        road[i] = cleared[i] = 1
      })
    }
  }
  const tile = (p: Point, r: number, kind: number) =>
    area(p, r, (i) => {
      terrain[i] = kind
    })
  const family = hash(code) % 3,
    transpose = random() < 0.5,
    mirror = random() < 0.5
  const rotate = (x: number, y: number) => {
    if (mirror) x = n - 1 - x
    return transpose ? { x: y, y: x } : { x, y }
  }
  // Two meandering rivers bound the central plain. The bridge mouths
  // are the only breaks, with short stone bluffs guarding their flanks.
  const banks: Point[][] = []
  const wet: Point[] = []
  const riverMask = new Uint8Array(n * n)
  for (let side = 0; side < 2; side++) {
    const phase = random() * 6,
      bend = random() * 4 + 4,
      river: Point[] = []
    const x = side ? n * 0.735 : n * 0.265
    for (let y = 0; y < n; y++) {
      const dx = Math.sin(phase + y / 17) * bend + Math.cos(y / 8 + phase) * 2.1
      const p = rotate(Math.floor(x + dx), y)
      const q = { x: p.x + 0.5, y: p.y + 0.5 }
      river.push(q)
      wet.push(q)
      area(q, 2.7 + (family === 0 ? 1.25 : 0) + 0.5 * Math.sin(y * 0.13), (i) => {
        terrain[i] = LAND.Water
        riverMask[i] = 1
      })
      if (y % 14 === 2) tile(toward(q, spawn, -5), 2.1, LAND.Cliff)
    }
    const decks: Point[] = []
    const count = n === 192 ? 4 : 5
    for (let k = 0; k < count; k++) {
      const p = river[Math.round(((k + 0.5) * n) / count) + int(-4, 4)]
      crossings.push(p)
      decks.push(p)
      const horizontal = transpose ? 0 : 1,
        vertical = 1 - horizontal
      const a = { x: p.x - horizontal * 10, y: p.y - vertical * 10 },
        b = { x: p.x + horizontal * 10, y: p.y + vertical * 10 }
      route(a, b, 2.1)
      for (let y = -8; y <= 8; y++)
        for (let j = -2; j <= 2; j++) {
          const q = { x: p.x + y * horizontal + j * vertical, y: p.y + y * vertical + j * horizontal }
          const i = cell(n, q)
          zone[i] = CHART.bridge
          reserved[i] = 1
          road[i] = 1
          cleared[i] = 1
        }
    }
    banks[mirror ? 1 - side : side] = decks
  }
  clear(spawn, 8)
  area(spawn, 3, (i) => {
    road[i] = 1
  })
  const wetNear = (p: Point, r: number) => wet.some((q) => within(q, p, r))
  for (const [sx, sy] of shuffle([
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ])) {
    const px = int(14, 19),
      py = int(14, 19)
    const keep = { x: (sx < 0 ? px : n - px - 1) + 0.5, y: (sy < 0 ? py : n - py - 1) + 0.5 }
    keeps.push(keep)
    const gate = rounded(toward(keep, spawn, 7))
    gates.push(gate)
    const watch = rounded(toward(keep, spawn, 11))
    watches.push(watch)
    const p = rounded(toward(keep, spawn, n === 192 ? 24 : 27))
    camps.push(p)
    clear(keep, 12)
    clear(p, 6)
    route(keep, p, 2.6)
    area(keep, 11.6, (i) => {
      reserved[i] = 1
    })
    area(gate, 2, (i) => {
      reserved[i] = 1
    })
    area(p, 1.5, (i) => {
      reserved[i] = 1
    })
  }
  // The four recommended sites are nonexclusive. A team may settle
  // together, split up or claim entirely different legal ground.
  for (const [a, b] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    const q = { x: n / 2 + a * int(12, 19), y: n / 2 + b * int(12, 21) }
    sites.push(q)
    clear(q, 9, true)
    route(spawn, q, 2.2)
  }
  const choices: Point[] = []
  for (let j = 0; j < 20; j++) {
    const t = (j * Math.PI) / 10 + random() * 0.15
    choices.push(rounded({ x: spawn.x + Math.cos(t) * n * 0.3, y: spawn.y + Math.sin(t) * n * 0.3 }))
  }
  for (const b of shuffle(choices)) {
    if (wetNear(b, 11) || bells.some((q) => within(q, b, n * 0.3)) || sites.some((q) => within(q, b, 20)))
      continue
    bells.push(b)
    if (bells.length === 3) break
  }
  if (bells.length !== 3) return
  const approaches = bells.map((b) => ({ x: b.x, y: b.y + 2 }))
  for (const p of bells) clear(p, 7.3)
  const required = n === 192 ? 26 : 44
  const deck: District[] = [
    'meadow',
    'fell',
    'village',
    'ridge',
    'grove',
    'quarry',
    'ruins',
    'ridge',
    'meadow',
    'grove',
    'fell',
    'village',
    'quarry',
  ]
  function lot(p: Point, kind?: District) {
    if (
      wetNear(p, 13) ||
      within(spawn, p, 11) ||
      p.x < 8 ||
      p.x > n - 8 ||
      p.y < 8 ||
      p.y > n - 8 ||
      [...sites, ...outposts].some((q) => spread(p, q) < 16) ||
      [...bells, ...camps].some((q) => spread(p, q) < 12) ||
      keeps.some((q) => within(p, q, 19))
    )
      return false
    const land = kind ?? deck[outposts.length % deck.length]
    outposts.push(p)
    districts.push(land)
    clear(p, 6.5, true)
    return true
  }
  // Protect room for an expedition on both banks of the river.
  for (const p of camps) {
    const q = rounded(toward(p, spawn, 16))
    for (let i = 0; i < 90; i++)
      if (lot({ x: q.x + int(-14, 14), y: q.y + int(-14, 14) }, i % 2 ? 'ridge' : 'village')) break
  }
  const plots: Point[] = []
  for (let y = 12; y < n - 7; y += 22)
    for (let x = 12; x < n - 7; x += 22) plots.push({ x: x + int(-4, 4) + 0.5, y: y + int(-4, 4) + 0.5 })
  for (const q of shuffle(plots)) {
    if (outposts.length >= required) break
    lot(q)
  }
  for (let i = 0; outposts.length < required && i < 1500; i++)
    lot({ x: int(8, n - 9) + 0.5, y: int(8, n - 9) + 0.5 })
  if (outposts.length !== required) return
  // Each region has its own internal network. Only the roads to the
  // ends of the bridges can cross a river. No chance shortcuts over water.
  const region = (p: Point) => {
    const x = transpose ? p.y : p.x
    return x < n * 0.265 ? 0 : x > n * 0.735 ? 2 : 1
  }
  const hubs: Point[][] = [[], [spawn, ...sites], []]
  for (const p of [...approaches, ...outposts, ...camps]) hubs[region(p)].push(p)
  for (const [side, list] of banks.entries()) {
    for (const p of list) {
      hubs[side].push({ x: p.x - (transpose ? 0 : 11), y: p.y - (transpose ? 11 : 0) })
      hubs[side + 1].push({ x: p.x + (transpose ? 0 : 11), y: p.y + (transpose ? 11 : 0) })
    }
  }
  for (const group of hubs) {
    const joined = [group[0]]
    const rest = group.slice(1)
    while (rest.length) {
      let a = joined[0],
        b = rest[0],
        d = Infinity
      for (const j of joined)
        for (const k of rest) {
          const v = squared(j, k)
          if (v < d) {
            d = v
            a = j
            b = k
          }
        }
      route(a, b, 1.85)
      joined.push(b)
      rest.splice(rest.indexOf(b), 1)
    }
    for (const p of group) {
      const list = group.filter((q) => q !== p).sort((a, b) => squared(a, p) - squared(b, p))
      route(p, list[1] ?? list[0], 1.45)
    }
  }
  // Fill bands of forest, cliff and village. Free edges of each region
  // leave horses, squads and normal patrols more than one approach.
  for (let i = 0; i < (n * n) / 460; i++) {
    const p = { x: int(3, n - 4) + 0.5, y: int(3, n - 4) + 0.5 }
    for (let j = 0; j < int(2, 5); j++) {
      const r = int(2, 6)
      const c = { x: p.x + int(-7, 7), y: p.y + int(-7, 7) }
      area(c, r, (k) => {
        if (riverMask[k] || zone[k] === CHART.bridge) return
        zone[k] = CHART.forest
        if (random() < (family === 1 ? 0.72 : 0.49) && !terrain[k])
          terrain[k] = random() < 0.7 ? LAND.Cypress : LAND.Hedge
      })
    }
  }
  for (let j = 0; j < (n * n) / 214; j++) {
    const x = int(1, n - 3),
      y = int(1, n - 3),
      a = random() * 6.28
    const kind = random() < 0.41 ? LAND.Cliff : random() < 0.5 ? LAND.Headstone : LAND.Wall
    for (let k = 0; k < int(4, 17); k++) {
      const q = { x: x + Math.cos(a) * k, y: y + Math.sin(a) * k }
      if (q.x < 0 || q.y < 0 || q.x >= n || q.y >= n) break
      const id = cell(n, q)
      if (!terrain[id]) terrain[id] = kind
    }
  }
  function patch(p: Point, type: number, r: number) {
    area(p, r + 2, (i, x, y) => {
      if (zone[i] === CHART.bridge || riverMask[i]) return
      const d = Math.hypot(p.x - x - 0.5, p.y - y - 0.5)
      if (d < r + Math.sin(x / 2) * 0.66 + Math.sin(y / 2) * 0.68) zone[i] = type
      else if (type === CHART.hill && !cleared[i] && random() < 0.7) terrain[i] = LAND.Cliff
    })
  }
  for (const [i, p] of outposts.entries()) {
    const t = districts[i]
    if (t === 'ridge') patch(p, CHART.hill, 8.3)
    if (t === 'fell') patch(p, CHART.field, 7)
    if (t === 'grove') patch(p, CHART.forest, 10)
    if (t === 'village' || t === 'ruins') {
      patch(p, t === 'village' ? CHART.village : CHART.ruins, 8)
      for (let j = -7; j <= 7; j++)
        for (const side of [-1, 1]) {
          const x = Math.floor(p.x) + j,
            y = Math.floor(p.y) + side * 8
          if (
            x >= 1 &&
            y >= 1 &&
            x < n - 1 &&
            y < n - 1 &&
            Math.abs(j) > 1 &&
            random() < 0.75 &&
            !terrain[y * n + x]
          )
            terrain[y * n + x] = LAND.Wall
        }
    }
  }
  patch(sites[0], CHART.hill, 9.8)
  patch(sites[1], CHART.field, 8)
  patch(sites[2], CHART.village, 10)
  patch(sites[3], CHART.forest, 12)
  for (let i = 0; i < n * n; i++) {
    const x = i % n,
      y = Math.floor(i / n)
    if (!x || !y || x === n - 1 || y === n - 1) terrain[i] = LAND.Wall
    else if (riverMask[i] && zone[i] !== CHART.bridge) {
      terrain[i] = LAND.Water
      road[i] = 0
    } else if (cleared[i]) {
      terrain[i] = 0
    }
  }
  for (const b of bells) {
    area(
      b,
      1.4,
      (i) => {
        terrain[i] = LAND.Bell
        road[i] = 1
        reserved[i] = 1
      },
      true,
    )
  }
  for (const q of approaches)
    area(q, 1.3, (i) => {
      reserved[i] = 1
    })
  for (const p of [...camps, ...watches])
    area(p, 1.7, (i) => {
      reserved[i] = 1
    })
  const frontier = { spawn, keeps, watches, camps, crossings, districts }
  return {
    n,
    seed,
    code,
    family: ['The Drowned March', 'Blackpine Vale', 'Ashen Weald'][family],
    version: 1,
    terrain,
    reserved,
    road,
    zone,
    horizontalDecks: !transpose,
    sites,
    bells,
    approaches,
    gates,
    outposts,
    frontier,
    attempts: attempt + 1,
    fallback: false,
    share: 0,
  }
}
