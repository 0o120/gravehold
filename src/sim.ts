import { type Point, type World, Nav, cell, generate, BASE_BELL_RANGE, GRAND_ENEMY_SPEED } from './map'

import { interceptLimit, interceptRange, SkirmishRoutes } from './intent'
import {
  CHART,
  FORTS,
  within,
  toward,
  frontierWorld,
  CITADEL_BUFFER,
  SIEGE_RADIUS,
  compassName,
  POIS,
} from './frontier'
import {
  createWar,
  POST_SPACING,
  SPOT,
  type Assignment,
  type War,
  type Drill,
  type Formation,
  Sight,
  commandPost,
  supportKind,
  guardCycle,
  guardCapacity,
  TRAINABLE,
  supply,
  reconnect,
  formationSlots,
  formations,
  siegeWave,
} from './conquest'
import { type Ledger, beginLedger, record } from './ledger'
import {
  CURRENT_RULES,
  usesCardEconomy,
  RESERVE,
  committed,
  incomeLimit,
  permanent,
  cardOrder,
  availableCard,
  canRedraw,
  poolFor,
  buildPrice,
  campArmor,
  incomeFrom,
} from './economy'
export const HZ = 20
export const CHIME = { range: 6.5, angle: 2.32, cooldown: 280, windup: 8 }
export const BELL = { range: BASE_BELL_RANGE, cooldown: 950, lockout: 140 }
import {
  aimable,
  PRIORITIES,
  RELICS,
  relicCount,
  duration,
  jobDuration,
  reach,
  MASTERY,
  SONG_TICKS,
  hpGain,
  power,
  interval,
  jumps,
  pierces,
  pulses,
  blastRadius,
  chill,
  moveSpeed,
  chimePower,
  armor,
  beamMax,
  ravenCount,
  rideLength,
  hexPower,
  burnPower,
} from './progression'
export { reach } from './progression'
import {
  DEFS,
  LEGACY_EXPANSION,
  TOWERS,
  TROOPS,
  BASIC,
  STANDARD_RANGE,
  role,
  LEGACY_ARMORY,
  isTroop,
  type Kind,
  type Definition,
} from './units'
import {
  type Council,
  council,
  deal,
  rank,
  studyBlocked,
  RITE_COST,
  bondBlocked,
  hasAura,
  bondRadius,
  promotionCost,
  redrawCost,
  pinLimit,
  ECHO_CONVERSION,
  travelTime,
  refitSeconds,
  reinforced,
} from './rites'
export { DEFS, LEGACY_ARMORY, isTroop, type Kind, type Definition } from './units'
export type Unit = Point & {
  id: number
  px: number
  py: number
  kind: Kind
  hp: number
  maxHp: number
  facing: number
  owner: number
  high?: boolean
  deposit?: boolean
  linked?: boolean
  haste?: boolean
  anchor?: Point
  pursue?: number
  fallbackAt?: number
  patrol?: [Point, Point]
  post?: number
  assignment?: Assignment
  invading?: boolean
  drill?: Drill
  rallyPoint?: Point
  guardTicks?: number
  disabled?: boolean
  chaseOrigin?: Point
  lastHitBy?: number
  lastHitAt?: number
  free?: boolean
  lineSlot?: Point
  team: number
  level: number
  pressure?: number
  priority?: number
  path?: 0 | 1
  temper?: 0 | 1
  bond?: number
  auras?: number
  refit?: number
  focusTicks?: number
  focusId?: number
  fire?: number
  fireTicks?: number
  fireOwner?: number
  marked?: number
  markTicks?: number
  banner?: number
  gallop?: number
  invested?: number
  bondPaid?: number
  builtFor?: number
  boost?: number
  slowed?: number
  slowUntil?: number
  shield: number
  moving: boolean
  windup: number
  cooldown: number
  target: number
  diverted: boolean
  goal: number
  flash: number
  aimX: number
  aimY: number
  stun: number
  focus: number
  order: 'auto' | 'move' | 'hold' | 'attack' | 'rally' | 'march' | 'patrol' | 'guard'
  dest: Point | null
  formation?: Point
  ability: boolean
  bonus: boolean
  lastAction: number
}
export type Effect = Point & {
  kind:
    | Kind
    | 'chime'
    | 'echo'
    | 'ring'
    | 'hit'
    | 'death'
    | 'reform'
    | 'income'
    | 'build'
    | 'heal'
    | 'mastery'
    | 'ward'
    | 'blaze'
    | 'warp'
    | 'block'
  tx: number
  ty: number
  duration: number
  age: number
  source: number
  radius: number
  angle: number
  value: number
  points: Point[]
}
export type Job = Point & {
  id: number
  kind: Kind
  progress: number
  repair: number
  rebuild?: boolean
  cost: number
  echo: number
  slot?: number
  replacement?: Kind
  // A rotating job can be undone after other cards have been consumed.
  stock?: { sequence: number; seed: number; bag: Kind[] }
  pinned?: boolean
  batch?: number
}
export type Payload = {
  x?: number
  y?: number
  endX?: number
  endY?: number
  turn?: number
  kind?: Kind
  ids?: number[]
  id?: number
  index?: number
  formation?: Formation
  clear?: boolean
}
export type Command = { tick: number; playerId: number; sequence: number; action: string; payload: Payload }
export type Preview = Point & {
  ok: boolean
  reason: string
  path: Point[]
  route: Point[]
  eta: number
  danger: boolean
  bonus: boolean
  high?: boolean
  deposit?: boolean
  scout?: boolean
  segments?: Point[]
  conflictIndex?: number
}
export type Wave = { gates: number[]; mix: Partial<Record<Kind, number>> }
export const WAVES: { entries: number; mix: Wave['mix'] }[] = [
  { entries: 1, mix: { knight: 12 } },
  { entries: 1, mix: { knight: 12, archer: 6 } },
  { entries: 2, mix: { knight: 19, archer: 6 } },
  { entries: 2, mix: { knight: 27, archer: 7, captain: 1 } },
  { entries: 2, mix: { knight: 29, archer: 17 } },
  { entries: 2, mix: { knight: 47, archer: 13 } },
  { entries: 3, mix: { knight: 56, archer: 16 } },
  { entries: 3, mix: { knight: 54, archer: 30, priest: 1 } },
  { entries: 3, mix: { knight: 81, archer: 23, captain: 1 } },
  { entries: 3, mix: { knight: 97, archer: 27, priest: 1 } },
  { entries: 4, mix: { knight: 91, archer: 51, captain: 1, priest: 1 } },
  { entries: 4, mix: { knight: 129, archer: 37, captain: 3, priest: 2, marshal: 1 } },
]
// In-flight identities describe the weapon. A new launcher can inherit
// any projectile's collision and presentation rules simply by choosing it.
const PROJECTILE: Partial<Record<Definition['attack'], Kind>> = {
  bolt: 'ballista',
  lob: 'mortar',
  shield: 'cantor',
  arrow: 'archer',
  charge: 'captain',
  banner: 'marshal',
}
type Spawn = { at: number; gate: number; kind: Kind }
type Shot = Point & {
  kind: Kind | 'echo'
  tx: number
  ty: number
  source: number
  target: number
  damage: number
  due: number
  radius: number
  angle: number
  duration: number
  hits: number[]
  maxHits?: number
  siege?: number
  healing?: number
}
type Stats = {
  kills: number
  spawned: number
  built: number
  rings: number
  deaths: number
  earned: number
  spent: number
  firstContact: number
  cleared: number
  diverted: number
}
type State = {
  version: number
  war?: War
  viewer?: number
  company?: { formation: Formation; groups: number[][] }
  gen: number
  n: number
  seed: string
  site: number
  code: string
  rng: number
  nextId: number
  sequence: number
  tick: number
  wave: number
  status: 'prep' | 'wave' | 'won' | 'lost'
  countdown: number
  tutorial: boolean
  bone: number
  echo: number
  units: Unit[]
  bells: number[]
  songs?: number[]
  council?: Council
  ledger?: Ledger
  eclipse?: boolean
  relics?: number[]
  updated?: boolean
  lockout: number
  chime: number
  choices: Kind[]
  bag: Kind[]
  reform: number
  jobs: Job[]
  stats: Stats
  effects: Effect[]
  spawns: Spawn[]
  shots: Shot[]
  waveStart: number
  notice: string
  noticeUntil: number
  stress: null | { count: number; clustered: boolean }
  lesson: boolean
  log: Command[]
  wavePlan?: Wave
}
export type Replay = Pick<
  State,
  'version' | 'gen' | 'n' | 'seed' | 'site' | 'code' | 'lesson' | 'tick' | 'log'
> & { players?: number }
const pool: Kind[] = ['guard', 'wisp', 'mortar', 'cantor', 'vault']
const sq = (x: number) => x * x
const d2 = (a: Point, b: Point) => sq(a.x - b.x) + sq(a.y - b.y)
const dist = (a: Point, b: Point) => Math.sqrt(d2(a, b))
// JS engines may disagree on the last bits of transcendental functions.
// Keep authoritative directions and their XY components on the same lattice.
const quantize = (v: number) => Math.round(v * 1e9) / 1e9
const angle = (a: Point, b: Point) => quantize(Math.atan2(b.y - a.y, b.x - a.x))
const cos = (a: number) => quantize(Math.cos(a))
const sin = (a: number) => quantize(Math.sin(a))
const point = (a: Point) => ({ x: a.x, y: a.y })
const lengthOf = (route: Point[]) =>
  route.reduce((sum, q, i, path) => (i ? sum + dist(path[i - 1]!, q) : 0), 0)
function edgeDistance2(a: Point, b: Unit) {
  const d = DEFS[b.kind]
  if (d.speed) return d2(a, b)
  const r = d.size / 2
  return sq(Math.max(0, Math.abs(a.x - b.x) - r)) + sq(Math.max(0, Math.abs(a.y - b.y) - r))
}
const inside = (a: Point, b: Point, size: number) =>
  a.x >= b.x - size / 2 && a.x < b.x + size / 2 && a.y >= b.y - size / 2 && a.y < b.y + size / 2
function hash(seed: string) {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  return h >>> 0
}
export function spawnHealth(kind: Kind, wave: number, eclipse = false) {
  const d = DEFS[kind]
  const standard = Math.round(d.hp * (d.elite ? 1 : 1 + Math.max(0, wave - 2) * 0.09))
  return eclipse ? Math.round(standard * (1.16 + 0.04 * wave)) : standard
}
function spawnUnit(
  s: Pick<State, 'nextId' | 'wave' | 'units' | 'eclipse'>,
  kind: Kind,
  p: Point,
  team: number,
): Unit {
  const d = DEFS[kind]
  const hp = team === 2 ? spawnHealth(kind, s.wave, s.eclipse) : d.hp
  const u: Unit = {
    id: s.nextId++,
    ...point(p),
    px: p.x,
    py: p.y,
    kind,
    hp,
    maxHp: hp,
    facing: Math.PI * 0.5,
    owner: team === 1 ? 1 : 0,
    team,
    level: 1,
    shield: 0,
    moving: false,
    windup: 0,
    cooldown: 0,
    target: 0,
    diverted: false,
    goal: -1,
    flash: 0,
    aimX: p.x,
    aimY: p.y,
    stun: 0,
    focus: 0,
    order: 'auto',
    dest: null,
    ability: false,
    bonus: false,
    lastAction: -100,
  }
  s.units.push(u)
  return u
}
export function bannerHit(relativeAngle: number) {
  return Math.abs(relativeAngle) <= 1.35 && Math.abs(Math.abs(relativeAngle) - 0.64) > 0.19
}
export function defenderPreview(s: State, kind: Kind) {
  const u = spawnUnit({ nextId: 0, wave: 0, units: [] }, kind, { x: 0, y: 0 }, 1)
  const hp = reinforced(s, kind)
  u.maxHp += hp
  u.hp += hp
  return u
}
export class Match {
  world: World
  state: State
  private views: State[] = []
  private player = 1
  sight?: Sight
  nav: Nav
  private ids = new Map<number, Unit>()
  private paths = new Map<string, Int32Array>()
  private grid: Grid
  private skirmish: SkirmishRoutes
  unitByID(id: number) {
    return this.ids.get(id)
  }
  get hero() {
    return this.keeper(this.player)
  }
  get crypt() {
    return this.heart(this.player)
  }
  get owner() {
    return this.player
  }
  get exploring() {
    return this.state.war?.phase === 'survey'
  }
  get seats() {
    return this.state.war?.seats.length ?? 1
  }
  get company() {
    return (
      this.state.war?.seats[this.player - 1] ??
      this.state.company ?? { formation: 'ranks' as Formation, groups: [[], [], []] }
    )
  }
  get orders() {
    return this.seats === 1 ? this.state.jobs : this.views.flatMap((v) => v.jobs)
  }
  heart(id: number) {
    return this.state.units[2 * id - 1]!
  }
  keeper(id: number) {
    return this.state.units[2 * id - 2]!
  }
  hearts() {
    return this.state.units.slice(0, this.seats * 2).filter((u) => u.hp > 0 && u.kind === 'crypt')
  }
  owns(u: Unit) {
    return u.team === 1 && u.owner === this.player
  }
  visible(p: Point) {
    return !this.sight || this.sight.sees(p)
  }
  known(p: Point) {
    return !this.sight || this.sight.known(p)
  }
  board(id: number) {
    return this.views[id - 1] ?? this.state
  }
  selectSeat(id: number) {
    if (!Number.isInteger(id) || id < 1 || id > this.seats) return false
    this.player = id
    this.state = this.views[id - 1]
    return true
  }
  // The authoritative list of units, clocks, objectives and event log are
  // shared. These views redirect only the fields owned by each keeper.
  // The controlled seat is never serialized into simulation state.
  private configurePlayers() {
    const root = this.state
    this.player = 1
    this.views = [root]
    if (!root.war) return
    const fields = new Set<PropertyKey>([
      'bone',
      'choices',
      'bag',
      'council',
      'jobs',
      'relics',
      'reform',
      'chime',
    ])
    root.war.reserves.forEach((wallet, i) => {
      this.views.push(
        new Proxy(root, {
          get: (target, k) => (k === 'viewer' ? i + 2 : Reflect.get(fields.has(k) ? wallet : target, k)),
          set: (target, k, value) => Reflect.set(fields.has(k) ? wallet : target, k, value),
        }),
      )
    })
    this.sight = new Sight(this.world, root.war)
  }
  private onBoard<T>(id: number, fn: () => T) {
    if (id === this.player || !id) return fn()
    const previous = this.player
    if (!this.selectSeat(id)) throw Error('Invalid owner')
    try {
      return fn()
    } finally {
      this.selectSeat(previous)
    }
  }
  private forPlayers(fn: () => void) {
    for (let id = 1; id <= this.seats; id++) this.onBoard(id, fn)
  }
  private rebuildNav() {
    const nav = new Nav(this.world, this.state.site, this.hearts())
    for (const t of this.state.units)
      if (
        !DEFS[t.kind].speed &&
        ((t.hp > 0 && t.kind !== 'crypt') ||
          (t.kind === 'crypt' && !t.hp && this.state.war?.seats[t.owner - 1].planted))
      )
        nav.set(t, DEFS[t.kind].size, true)
    this.nav = nav
    this.paths.clear()
    reconnect(this.state)
  }
  constructor(world: World, site: number, tutorial = false, rules = CURRENT_RULES, players = 1) {
    this.world = world
    this.nav = new Nav(world, site, world.frontier ? [] : undefined)
    this.grid = new Grid(world.n)
    this.skirmish = new SkirmishRoutes(world.n)
    const s = (this.state = {
      version: rules,
      gen: world.version,
      n: world.n,
      seed: world.seed,
      site,
      code: world.code,
      rng: hash(world.code),
      nextId: 1,
      sequence: 0,
      tick: 0,
      wave: 0,
      status: 'prep',
      countdown: 700,
      tutorial,
      bone: 250,
      echo: rules >= 3 ? 0 : 3,
      units: [],
      bells: [0, 0, 0],
      lockout: 0,
      chime: 0,
      choices: [],
      bag: [],
      reform: 0,
      jobs: [],
      stats: {
        kills: 0,
        spawned: 0,
        built: 0,
        rings: 0,
        deaths: 0,
        earned: 0,
        spent: 0,
        firstContact: -1,
        cleared: 0,
        diverted: 0,
      },
      effects: [],
      spawns: [],
      shots: [],
      waveStart: 0,
      notice: '',
      noticeUntil: 0,
      stress: null,
      lesson: tutorial,
      log: [],
    } as State)
    if (world.frontier) {
      const f = world.frontier
      s.war = createWar(world, players, s.rng)
      s.countdown = 50 * HZ
      s.bone = 300
      s.tutorial = false
      for (let i = 1; i <= players; i++) {
        const loc = { x: f.spawn.x + (i % 2 ? 1 : -1) * 1.5, y: f.spawn.y + (i <= 2 ? 1 : -1) * 1.5 }
        const hero = this.add('knell', loc)
        hero.owner = i
        const crypt = this.add('crypt', f.spawn)
        crypt.owner = i
        crypt.hp = 0
      }
      s.council = council(s.rng)
      this.configurePlayers()
      this.forPlayers(() => deal(this.state))
      beginLedger(s)
      this.sight!.refresh(s.units)
      return
    }
    this.configurePlayers()
    const home = world.sites[site]!
    this.add('knell', { x: home.x + 3.5, y: home.y + 2.5 })
    this.add('crypt', home)
    if (rules >= 3) {
      s.council = council(s.rng)
      deal(s)
      if (rules >= 4) beginLedger(s)
    } else {
      this.deal()
      if (!s.choices.includes('guard')) s.choices[0] = 'guard'
    }
  }
  private add(kind: Kind, p: Point, team = 1) {
    const u = spawnUnit(this.state, kind, p, team)
    if (team === 1) u.owner = this.player
    if (team === 1 && this.state.war) {
      const zone = this.world.zone![cell(this.world.n, p)]
      if (TOWERS.includes(kind) && zone === CHART.hill) u.high = true
      if ((kind === 'vault' || kind === 'outpost') && zone === CHART.field) u.deposit = true
      if (DEFS[kind].speed && this.state.war.captured[3]) u.haste = true
    }
    if (team === 1 && this.state.council) {
      const bonus = reinforced(this.state, kind)
      u.hp += bonus
      u.maxHp += bonus
      if (kind === 'rider') u.gallop = 0
    }
    this.ids.set(u.id, u)
    if (team === 1) record(this.state, u)
    return u
  }
  private random() {
    const s = this.state
    s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0
    return s.rng / 4294967296
  }
  private shuffle<T>(array: T[]) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1))
      const tmp = array[i]!
      array[i] = array[j]!
      array[j] = tmp
    }
    return array
  }
  private deal(slot = -1) {
    const s = this.state
    if (s.council) return deal(s, slot)
    const previous = s.choices.slice()
    if (slot < 0) s.choices = []
    for (let i = Math.max(0, slot); i < (slot < 0 ? 3 : slot + 1); i++) {
      if (!s.bag.some((k) => !s.choices.includes(k) && k !== previous[i])) s.bag = this.shuffle([...pool])
      let j = s.bag.findIndex((k) => !s.choices.includes(k) && k !== previous[i])
      if (j === -1) j = s.bag.findIndex((k) => !s.choices.includes(k))
      s.choices[i] = s.bag.splice(j, 1)[0]!
    }
  }
  save() {
    const root = this.views[0]
    if (root.version < 5) return JSON.stringify(root)
    // Pursuits, flags and abilities can disappear for a few ticks. JSON
    // omits absent fields. Canonical unit keys ensure byte-identical saves
    // when a resumed unit acquires the same optional fields again.
    const units = root.units.map((unit) => {
      const row: Record<string, unknown> = {}
      for (const k of (Object.keys(unit) as (keyof Unit)[]).sort()) row[k] = unit[k]
      return row
    })
    return JSON.stringify({ ...root, units })
  }
  history(): Replay {
    const { version, gen, n, seed, site, code, lesson, tick, log } = this.state
    return {
      version,
      gen,
      n,
      seed,
      site,
      code,
      lesson,
      tick,
      log: JSON.parse(JSON.stringify(log)),
      ...(this.state.war ? { players: this.seats } : {}),
    }
  }
  static replay(record: Replay) {
    const { version, gen, n, seed, site, code, lesson, tick, log } = record
    if (
      !Number.isInteger(version) ||
      version < 1 ||
      version > CURRENT_RULES ||
      ![192, 256].includes(n) ||
      !Number.isSafeInteger(tick) ||
      tick < 0
    )
      throw new Error('Unsupported replay')
    const world = record.players ? frontierWorld(n, seed) : generate(n, seed)
    if (world.version !== gen || world.code !== code) throw new Error('Different map version')
    const m = new Match(world, site, lesson, version, record.players)
    let index = 0
    for (let time = 0; time <= tick; time++) {
      if (m.state.tick !== time) throw new Error('Commands after match end')
      while (index < log.length && log[index]!.tick === time) {
        const error = m.apply(log[index++]!)
        if (error) throw new Error('Replay rejected at tick ' + time + ' · ' + error)
      }
      if (time < tick) m.step()
    }
    if (index !== log.length) throw new Error('Invalid command log')
    return m
  }
  static load(json: string) {
    const state = JSON.parse(json) as State
    if (
      !state ||
      !Number.isInteger(state.version) ||
      state.version < 1 ||
      state.version > CURRENT_RULES ||
      ![192, 256].includes(state.n)
    )
      throw new Error('Unsupported checkpoint')
    // Verify the actor slots and the complete keeper roster before
    // attaching any loaded state to the renderer or the autosave loop.
    const { war, units, n } = state
    const seats = war?.seats?.length ?? 1
    if (
      typeof state.seed !== 'string' ||
      !Number.isSafeInteger(state.tick) ||
      state.tick < 0 ||
      !Number.isSafeInteger(state.nextId) ||
      !['prep', 'wave', 'won', 'lost'].includes(state.status) ||
      !Number.isInteger(state.site) ||
      state.site < 0 ||
      state.site >= (war ? 4 : 2) ||
      !Array.isArray(state.log) ||
      state.log.length !== state.sequence ||
      ![units, state.bells, state.shots, state.effects, state.spawns].every(Array.isArray) ||
      !state.stats ||
      state.bells.length !== 3 ||
      !Number.isInteger(state.wave) ||
      state.wave < 0 ||
      (!war && state.wave > WAVES.length)
    )
      throw Error('Incomplete checkpoint')
    if (
      war &&
      (state.version < 5 ||
        !Array.isArray(war.seats) ||
        seats < 1 ||
        seats > 4 ||
        !Array.isArray(war.reserves) ||
        war.reserves.length !== seats - 1 ||
        !['survey', 'siege'].includes(war.phase) ||
        war.captured?.length !== 4 ||
        war.camps?.length !== 4 ||
        war.seen?.length !== Math.ceil(Math.ceil(n / SPOT) ** 2 / 32) ||
        war.bosses?.length !== (war.phase === 'survey' ? 0 : 4) ||
        war.seats.some(
          (t) => !Object.hasOwn(formations, t.formation) || !Array.isArray(t.groups) || t.groups.length !== 3,
        ))
    )
      throw Error('Incomplete Conquest checkpoint')
    for (const [i, wallet] of [state, ...(war?.reserves ?? [])].entries()) {
      const h = units[2 * i],
        c = units[2 * i + 1]
      if (
        h?.kind !== 'knell' ||
        c?.kind !== 'crypt' ||
        h.id !== 2 * i + 1 ||
        c.id !== h.id + 1 ||
        h.owner !== i + 1 ||
        c.owner !== i + 1 ||
        h.team !== 1 ||
        c.team !== 1
      )
        throw Error('Missing keeper or Heart')
      if (
        !Number.isFinite(wallet.bone) ||
        !Array.isArray(wallet.jobs) ||
        !Array.isArray(wallet.bag) ||
        !Array.isArray(wallet.choices) ||
        wallet.choices.some((k) => !Object.hasOwn(DEFS, k)) ||
        wallet.jobs.some((j) => !Object.hasOwn(DEFS, j.kind)) ||
        ((wallet.council || state.version >= 3) &&
          (!wallet.council || wallet.council.ranks?.length !== 3 || wallet.choices.length !== 4))
      )
        throw Error('Incomplete keeper inventory')
      if (usesCardEconomy(state)) {
        const pool = poolFor(state)
        const pins = wallet.council!.pinned
        const reserved = wallet.jobs.filter((j) => !j.repair && !permanent(state, j.kind)).map((j) => j.kind)
        for (const post of units) {
          if (post.owner !== i + 1 || !post.drill) continue
          const order = post.drill
          if (
            !war ||
            post.kind !== 'outpost' ||
            !isTroop(order.kind) ||
            order.cost !== DEFS[order.kind].cost ||
            !Number.isInteger(order.left) ||
            !Number.isInteger(order.duration) ||
            order.left < 1 ||
            order.left > order.duration
          )
            throw Error('Invalid recruitment order')
          reserved.push(order.kind)
        }
        if (
          !Array.isArray(pins) ||
          new Set(wallet.choices).size !== 4 ||
          [...wallet.choices, ...wallet.bag].some((k) => !pool.includes(k)) ||
          new Set(reserved).size !== reserved.length ||
          [...pins, ...reserved].some((k) => !wallet.choices.includes(k)) ||
          wallet.jobs.some((j) => j.kind === 'barracks')
        )
          throw Error('Invalid blueprint inventory')
      }
    }
    if (usesCardEconomy(state) && units.some((t) => t.kind === 'barracks')) throw Error('Retired building')
    const world = state.war ? frontierWorld(state.n, state.seed) : generate(state.n, state.seed)
    if (world.version !== state.gen || world.code !== state.code) throw new Error('Different map version')
    if (war && war.secured?.length !== world.outposts.length) throw Error('Incomplete map progress')
    const m = new Match(world, state.site, false, state.version, state.war?.seats.length)
    m.state = state
    m.configurePlayers()
    m.ids.clear()
    for (const u of state.units) {
      if (
        !Number.isSafeInteger(u.id) ||
        u.id < 1 ||
        u.id >= state.nextId ||
        m.ids.has(u.id) ||
        !Object.hasOwn(DEFS, u.kind) ||
        !Number.isFinite(u.hp) ||
        !Number.isFinite(u.x + u.y) ||
        u.x < 0 ||
        u.x >= n ||
        u.y < 0 ||
        u.y >= n ||
        ![1, 2].includes(u.team) ||
        (u.team === 1 && (!Number.isInteger(u.owner) || u.owner < 1 || u.owner > seats))
      )
        throw Error('Invalid unit in checkpoint')
      m.ids.set(u.id, u)
      if (u.kind !== 'crypt' && !DEFS[u.kind].speed && u.hp > 0) m.nav.set(u, DEFS[u.kind].size, true)
    }
    if (state.war) {
      m.rebuildNav()
      m.sight!.refresh(state.units, false)
    }
    return m
  }
  private note(message: string) {
    this.state.notice = message
    this.state.noticeUntil = this.state.tick + 65
  }
  private field(p: Point, radius = 0) {
    const key = radius === 0 ? String(cell(this.world.n, p)) : p.x + ',' + p.y + ',' + radius
    let result = this.paths.get(key)
    if (!result) {
      if (this.paths.size > 20) this.paths.clear()
      this.paths.set(key, (result = this.nav.field(p, radius)))
    }
    return result
  }
  path(u: Unit) {
    const work = u === this.hero ? this.state.jobs[0] : null
    if (work) return this.nav.path(u, this.field(work, DEFS[work.kind].size * 0.5 + 1.6))
    if (u.team === 2) return this.nav.path(u, this.nav.fields[u.goal + 1]!)
    return u.dest ? this.nav.path(u, this.field(u.dest)) : []
  }
  price(u: Unit, trade = false) {
    const base = DEFS[u.kind].cost || (u.kind === 'knell' ? 90 : 160)
    const full = this.state.council
      ? promotionCost(u.kind, u.level, this.state.version)
      : Math.ceil(base * (u.level === 1 ? 0.75 : 1.45))
    const slot =
      this.state.council && this.owns(u) && u.level < 5 && availableCard(this.state, u.kind)
        ? this.state.choices.indexOf(u.kind)
        : -1
    const saving = slot >= 0 ? Math.floor(full * 0.35) : 0
    return {
      slot,
      saving,
      full,
      upgrade: full - (trade ? saving : 0),
      echo: this.state.council ? 0 : u.level === 1 ? 1 : u.kind === 'fence' ? 1 : 2,
      repair: Math.ceil(((u.maxHp - u.hp) * base * 0.45) / u.maxHp),
      salvage: this.state.council
        ? Math.floor(((u.free ? 0 : (u.builtFor ?? base)) + (u.invested ?? 0)) * 0.55)
        : Math.floor(base * (u.level === 3 ? 1.3 : u.level === 2 ? 0.8 : 0.55)),
    }
  }
  /** Any reachable 4×4 lot with an escape apron is a potential home.
   * The final check includes predicted foundations of every other seat. */
  survey(p: Point) {
    const s = this.state,
      w = this.world,
      war = s.war
    const center = { x: Math.round(p.x), y: Math.round(p.y) }
    const result = {
      ...center,
      ok: false,
      reason: '',
      path: [] as Point[],
      eta: 0,
      high: false,
      deposit: false,
    }
    const fail = (why: string) => {
      result.reason = why
      return result
    }
    if (!war || !this.exploring || war.seats[this.player - 1].planted) return fail('Already settled')
    if (!Number.isFinite(p.x + p.y) || Math.min(center.x, center.y, w.n - center.x, w.n - center.y) < 6)
      return fail('Leave space at the edge')
    const f = w.frontier!
    if (f.keeps.some((q) => within(q, center, 34)) || f.camps.some((q) => within(q, center, 14)))
      return fail('Too close to a Dawn stronghold')
    const homes = this.hearts().map(point)
    for (const [i, seat] of war.seats.entries())
      if (i !== this.player - 1 && seat.claim) homes.push(seat.claim)
    if (homes.some((q) => within(q, center, 8))) return fail('Another Heart needs space')
    const reason = this.nav.check(center, 4)
    if (reason) return fail(reason)
    const people = s.units.filter((u) => u.kind === 'knell' && u !== this.hero)
    if (people.some((u) => inside(u, center, 4))) return fail('Another keeper is here')
    if (people.some((u) => u.dest && inside(u.dest, center, 4))) return fail('Another keeper is heading here')
    const nav = new Nav(w, 0, [...homes, center])
    // An ally can be walking through another pending footprint on the
    // way to a valid site. Validate their endpoint in the projected map.
    const witnesses = people
      .map((u) => (homes.some((q) => inside(u, q, 4)) ? (u.dest ?? u) : u))
      .filter((u) => !homes.some((q) => inside(u, q, 4)))
    if (!nav.connected([...witnesses, ...f.camps, ...f.keeps])) return fail('Would seal a route')
    const field = this.field(center, 4.1)
    if (this.nav.dist(this.hero, field) < 0) return fail('No path from Knell')
    result.path = this.nav.path(this.hero, field)
    result.eta = Math.ceil((lengthOf(result.path) / 12) * HZ)
    const land = w.zone![cell(w.n, center)]
    result.high = land === CHART.hill
    result.deposit = land === CHART.field
    result.ok = true
    return result
  }
  private settle(place: Point) {
    const s = this.state,
      war = s.war!,
      h = this.hero,
      heart = this.crypt,
      seat = war.seats[this.player - 1]
    const proposal = this.survey(place)
    if (!proposal.ok) {
      seat.claim = null
      this.note(proposal.reason)
      return false
    }
    heart.x = heart.px = place.x
    heart.y = heart.py = place.y
    heart.hp = heart.maxHp
    seat.planted = true
    seat.claim = null
    h.dest = null
    h.order = 'auto'
    h.moving = false
    this.rebuildNav()
    if (inside(h, heart, 4) || this.nav.dist(h, this.nav.fields[0]) < 0 || !within(h, heart, 6)) {
      const land = this.landing(heart) ?? this.homePoint()
      h.x = h.px = land.x
      h.y = h.py = land.y
    }
    this.fx('build', heart, heart, 16, 3)
    this.sight!.refresh(s.units)
    if (war.seats.every((seat) => seat.planted)) this.launch()
    return true
  }
  private launch() {
    const s = this.state,
      war = s.war!,
      f = this.world.frontier!
    war.phase = 'siege'
    war.remaining = 0
    const guard = (kind: Kind, p: Point, assignment: Assignment) => {
      const v = this.add(kind, p, 2)
      v.assignment = assignment
      v.facing = angle(v, f.spawn)
      s.stats.spawned++
      return v
    }
    f.keeps.forEach((keep, i) => {
      const a = FORTS[i]
      const boss = guard(a.boss, keep, { type: 'boss', fort: i, home: point(keep) })
      boss.hp = boss.maxHp = Math.round(a.hp * (1 + (this.seats - 1) * 0.37) * (s.eclipse ? 1.42 : 1))
      war.bosses.push(boss.id)
      const watch = f.watches[i],
        camp = f.camps[i]
      for (let j = 0; j < 4 + this.seats; j++) {
        const q = toward(keep, watch, 3 + (j % 3) * 2)
        const t = { x: q.x + (j % 2 ? -1 : 1) * (1.4 + (j % 3)), y: q.y }
        const k = j % 3 === 0 ? a.raider : j % 3 === 1 ? 'archer' : 'knight'
        guard(k, t, { fort: i, type: 'garrison', home: point(keep) })
      }
      for (let j = 0; j < 2 + this.seats; j++) {
        const t = { x: camp.x + ((j % 3) - 1) * 1.5, y: camp.y + Math.floor(j / 3) }
        const b = toward(camp, watch, 6)
        // Patrol endpoints are always on the carved approach.
        guard(j === 0 ? a.raider : j % 2 ? 'knight' : 'archer', t, {
          type: 'patrol',
          fort: i,
          home: point(camp),
          route: point(b),
        })
      }
    })
    s.noticeUntil = 0
    s.notice = ''
  }
  private surveyTick() {
    const s = this.state,
      war = s.war!
    const timeout = war.remaining > 0 && --war.remaining === 0
    this.forPlayers(() => {
      if (!this.exploring) return
      const h = this.hero,
        seat = war.seats[this.player - 1]
      h.px = h.x
      h.py = h.y
      h.moving = false
      if (timeout && !seat.planted) {
        const fallback = [
          ...(seat.claim ? [seat.claim] : []),
          ...this.world.sites,
          ...this.world.outposts.map((p) => ({ x: Math.floor(p.x), y: Math.floor(p.y) })),
        ]
        for (const p of fallback) if (this.survey(p).ok && this.settle(p)) return
        war.remaining = 10 * HZ
      }
      if (seat.claim) {
        const path = this.field(seat.claim, 4.1),
          d = this.nav.dist(h, path)
        if (d === 0) {
          // Wait for a passing keeper to clear the reserved lot. The
          // walker is free to cross it but cannot end a move inside it.
          const lot = seat.claim
          if (
            !s.units.some(
              (u) =>
                u !== h &&
                u.kind === 'knell' &&
                inside(u, lot, 4) &&
                (u.dest || war.seats[u.owner - 1].claim),
            )
          )
            this.settle(lot)
        } else if (d > 0) this.walk(h, this.nav.next(h, path), 12)
        else {
          seat.claim = null
          this.note('That route was closed. Choose a new site.')
        }
      } else if (h.dest) {
        const field = this.field(h.dest)
        if (this.nav.dist(h, field) > 0) this.walk(h, this.nav.next(h, field), 12)
        else h.dest = null
      }
    })
    this.sight!.refresh(s.units)
  }
  private fulfillCard(kind: Kind) {
    const s = this.state
    const slot = s.choices.indexOf(kind)
    if (slot < 0) return
    s.council!.pinned = s.council!.pinned.filter((k) => k !== kind)
    this.deal(slot)
  }
  private train(u: Unit, kind: Kind) {
    const s = this.state
    if (!commandPost(u) || !this.owns(u) || !u.hp || !u.linked) return 'Select a connected post or barracks'
    if (!TRAINABLE.includes(kind)) return 'Choose a recruit'
    if (usesCardEconomy(s)) {
      if (u.kind !== 'outpost') return 'Select a connected Lantern Post'
      if (!s.choices.includes(kind)) return 'Roll this troop into your hand first'
      if (cardOrder(s, kind)) return 'Card already in use'
    }
    if (u.drill) return 'Already training'
    const cost = DEFS[kind].cost
    if (s.bone < cost) return 'Need ' + (cost - s.bone) + ' more Bone'
    const d = duration(s, kind) + 20
    u.drill = { kind, cost, left: d, duration: d }
    s.bone -= cost
    s.stats.spent += cost
    return ''
  }
  private recruiting(u: Unit) {
    if (!u.linked || u.refit) return
    const s = this.state
    const free = !usesCardEconomy(s) && u.kind === 'barracks' && !u.disabled
    if (!free && !u.drill) return
    if (free && !u.guardTicks) u.guardTicks = guardCycle(u)
    if (free && u.guardTicks! > 1) u.guardTicks!--
    const paid = u.drill && --u.drill.left <= 0
    if (!paid) {
      if (
        !free ||
        u.guardTicks !== 1 ||
        s.units.filter((t) => t.post === u.id && t.hp > 0).length >= guardCapacity(u)
      )
        return
    }
    const spot = this.landing(u, false)
    if (!spot) {
      if (u.drill && u.drill.left <= 0) u.drill.left = 1
      return
    }
    const recruit = this.add(paid ? u.drill!.kind : u.path === 1 ? 'warden' : 'guard', spot)
    if (paid) {
      if (usesCardEconomy(s)) this.fulfillCard(u.drill!.kind)
      u.drill = undefined
    } else {
      u.guardTicks = guardCycle(u)
      recruit.post = u.id
      recruit.free = true
    }
    if (u.rallyPoint) {
      recruit.order = 'march'
      recruit.dest = point(u.rallyPoint)
    }
    this.fx('build', recruit, recruit, 14)
    s.stats.built++
  }
  private exploreSites() {
    const s = this.state,
      war = s.war!
    for (const [i, p] of this.world.outposts.entries()) {
      if (war.secured[i]) continue
      const discoverer = s.units.find(
        (u) => u.team === 1 && u.hp > 0 && DEFS[u.kind].speed && within(u, p, 4.8),
      )
      if (!discoverer) continue
      war.secured[i] = true
      const kind = this.world.frontier!.districts[i]
      this.onBoard(discoverer.owner, () => {
        const spots = this.state
        if (kind === 'quarry') {
          spots.bone += 85
          s.stats.earned += 85
        }
        if (kind === 'ruins') war.bonusRelics++
        if (kind === 'village' || kind === 'grove') {
          const pair: Kind[] = kind === 'village' ? ['guard', 'cantor'] : ['ranger', 'ranger']
          for (const k of pair) {
            const place = this.landing({ ...discoverer, ...p, kind: 'outpost' }, false)
            if (place) {
              const ally = this.add(k, place)
              ally.free = true
              this.fx('build', ally, p, 14)
            }
          }
        }
        this.fx('mastery', p, p, 16, 2, 1)
        if (!['meadow', 'ridge', 'fell'].includes(kind))
          this.note(
            POIS[kind].name +
              ' · ' +
              (kind === 'quarry' ? '+85 Bone' : kind === 'ruins' ? 'Relic found' : 'Allies joined'),
          )
      })
    }
  }
  private resolveTerritory(u: Unit) {
    const s = this.state,
      war = s.war!,
      g = u.assignment!,
      i = g.fort
    if (
      g.type === 'patrol' &&
      !war.camps[i] &&
      !s.units.some((t) => t.hp > 0 && t.assignment?.fort === i && t.assignment.type === 'patrol')
    ) {
      war.camps[i] = true
      this.grant(55)
      this.note(compassName(u, s.n) + ' camp cleared · +55 Bone · fewer reinforcements')
    }
    if (g.type !== 'boss' || war.captured[i]) return
    war.captured[i] = true
    ;(war.victories ??= []).push({ fort: i, tick: s.tick, owner: this.player })
    this.grant(125)
    for (const t of s.units) {
      if (i === 3 && t.team === 1 && DEFS[t.kind].speed) t.haste = true
      if (t.assignment?.fort === i && t.hp > 0) {
        t.assignment = undefined
        t.invading = true
        t.goal = -1
      }
    }
    this.sight!.refresh(s.units)
    this.note(FORTS[i].name + ' captured · ' + FORTS[i].reward)
    if (war.captured.every(Boolean) && this.hearts().length) s.status = 'won'
  }
  private grant(amount: number) {
    this.forPlayers(() => {
      this.state.bone += amount
      this.state.stats.earned += amount
    })
  }

  hasWaystone() {
    return !!this.state.war || this.state.units.some((u) => u.kind === 'gatehouse' && u.hp > 0)
  }
  private openGround(p: Point) {
    return this.state.version >= 6 ? this.nav.reachable(p) : this.nav.dist(p, this.nav.fields[0]) >= 0
  }
  private landing(u: Unit, travel = true) {
    const n = this.world.n,
      min = DEFS[u.kind].size / 2 + 0.5
    const open: Point[] = []
    const queued = this.state.war ? this.orders : []
    for (let r = min; r <= min + (this.state.war ? 4 : 0) && !open.length; r++) {
      for (let x = -r; x <= r; x++)
        for (let y = -r; y <= r; y++) {
          if (Math.max(Math.abs(x), Math.abs(y)) !== r) continue
          const p = { x: u.x + x, y: u.y + y }
          if (p.x < 0 || p.x >= n || p.y < 0 || p.y >= n || !this.openGround(p)) continue
          if (
            !this.state.units.some(
              (t) => t.hp > 0 && (!travel || t !== this.hero) && DEFS[t.kind].speed && d2(p, t) < 0.81,
            ) &&
            !queued.some((j) => !j.repair && inside(p, j, DEFS[j.kind].size)) &&
            (r === min || this.clearLine(p, toward(u, p, min)))
          )
            open.push(p)
        }
    }
    return open.sort((a, b) => b.y - a.y || Math.abs(a.x - u.x) - Math.abs(b.x - u.x))[0]
  }
  private clearBondAuras() {
    for (const u of this.state.units) if (u.auras) u.auras = 0
  }
  outposts(owner = this.player, adding?: Point) {
    const held = new Set<number>()
    if (adding) {
      const i = this.world.outposts.findIndex((p) => d2(p, adding) < 64)
      if (i >= 0) held.add(i)
    }
    for (const u of this.state.units) {
      if (
        u.team !== 1 ||
        u.owner !== owner ||
        u.hp <= 0 ||
        DEFS[u.kind].speed ||
        u.kind === 'fence' ||
        u.kind === 'crypt' ||
        (commandPost(u) && !u.linked)
      )
        continue
      const i = this.world.outposts.findIndex((p) => d2(p, u) < 64)
      if (i >= 0) held.add(i)
    }
    return held.size
  }
  hearthIncome() {
    return rank(this.state, 2) > 0 ? Math.min(3, this.outposts()) : 0
  }
  economy() {
    const s = this.state
    const modern = usesCardEconomy(s)
    const heart = this.crypt.hp ? incomeFrom(this.crypt, s.version) : s.war && !this.exploring ? 1 : 0
    const hearths = this.hearthIncome()
    let vaults = 0,
      posts = 0
    for (const u of s.units) {
      if (!this.owns(u) || u.hp <= 0) continue
      if (u.kind === 'vault') vaults += incomeFrom(u, s.version)
      else if (u.kind === 'outpost') posts += incomeFrom(u, s.version)
    }
    const gross = heart + hearths + vaults + posts
    const limit = modern ? incomeLimit(s) : Infinity
    const escrow = modern ? committed(s) : 0
    const room = modern ? Math.max(0, RESERVE - s.bone - escrow) : Infinity
    const rate = Math.min(gross, limit, room)
    return { heart, hearths, vaults, posts, gross, limit, escrow, rate, full: room === 0 }
  }
  incomeRate() {
    return this.economy().rate
  }
  /** Expected after completion with all other sources unchanged. Purchases
   * can make room in the reserve, so compare sustainable production rates. */
  siteIncome(kind: 'vault' | 'outpost', p: Preview) {
    const { gross, limit, hearths } = this.economy()
    const next = rank(this.state, 2) > 0 ? Math.min(3, this.outposts(this.player, p)) : 0
    const potential =
      incomeFrom({ kind, level: 1, linked: true, deposit: p.deposit, bonus: p.bonus }, this.state.version) +
      next -
      hearths
    return { potential, gain: Math.min(limit, gross + potential) - Math.min(limit, gross) }
  }
  private bonus(p: Point) {
    return this.world.outposts.some((o) => d2(o, p) < 64)
  }

  preview(kind: Kind, x: number, y: number, committing?: Job): Preview {
    const s = this.state,
      d = DEFS[kind],
      size = d.size
    const p: Preview = {
      x: Math.round(x - size / 2) + size / 2,
      y: Math.round(y - size / 2) + size / 2,
      ok: false,
      reason: '',
      path: [],
      route: [],
      eta: 0,
      danger: false,
      bonus: false,
    }
    const fail = (reason: string) => {
      p.reason = reason
      return p
    }
    if (
      !Number.isFinite(x + y) ||
      !Number.isFinite(p.x + p.y) ||
      p.x < size / 2 ||
      p.y < size / 2 ||
      p.x > this.world.n - size / 2 ||
      p.y > this.world.n - size / 2
    )
      return fail('Outside the cemetery')
    if (!d.cost || (usesCardEconomy(s) && kind === 'barracks')) return fail('Unavailable blueprint')
    if (!committing && cardOrder(s, kind)) return fail('Card already in use')
    if (s.war) {
      if (this.exploring) return fail('Found a Heart first')
      if (!this.known(p)) {
        // A frontier post is a scouting order too. Knell has to walk
        // there and reveal the site before the foundation may commit.
        if (kind !== 'outpost' || committing) return fail('Explore this ground first')
        p.scout = true
      }
      if (this.world.frontier!.keeps.some((q, i) => !s.war!.captured[i] && within(p, q, CITADEL_BUFFER)))
        return fail('Inside a hostile stronghold')
      if (!supply(s, p, kind === 'outpost'))
        return fail(
          kind === 'outpost'
            ? 'Move closer to a linked Heart or Post'
            : 'Outside territory · extend with a Lantern Post',
        )
      if (
        kind === 'outpost' &&
        (s.units.some((t) => t.kind === 'outpost' && t.hp > 0 && d2(t, p) < sq(POST_SPACING)) ||
          this.orders.some(
            (t) => t !== committing && t.kind === 'outpost' && !t.repair && d2(t, p) < sq(POST_SPACING),
          ))
      )
        return fail('Leave ' + POST_SPACING + ' tiles between Lantern Posts')
      const here = this.world.zone![cell(s.n, p)]
      p.high = here === CHART.hill && TOWERS.includes(kind)
      p.deposit = here === CHART.field && ['vault', 'outpost'].includes(kind)
    }
    if (
      !committing &&
      !permanent(s, kind) &&
      !s.choices.includes(kind) &&
      (s.council || !LEGACY_ARMORY.includes(kind))
    )
      return fail('Blueprint already used')
    if (s.reform) return fail('Knell is reforming')
    for (const job of this.orders) {
      const span = (size + DEFS[job.kind].size) / 2
      if (job !== committing && !job.repair && Math.abs(job.x - p.x) < span && Math.abs(job.y - p.y) < span)
        return fail('Construction already queued here')
    }
    const mobiles: Unit[] = []
    for (const u of s.units) {
      if (u.hp < 1 || !DEFS[u.kind].speed) continue
      if (s.war && u.team === 2 && !committing && !this.visible(u)) continue
      mobiles.push(u)
      if (inside(u, p, size))
        return fail(
          u.team === 2
            ? 'Occupied by the living'
            : u === this.hero
              ? 'Move Knell clear first'
              : 'Occupied by an ally',
        )
      if (u.team === 2 && d2(u, p) < 100) p.danger = true
    }
    p.bonus = kind === 'vault' && this.bonus(p)
    const conflict = this.nav.check(p, size, this.hero, mobiles)
    if (conflict) return fail(conflict)
    const field = this.field(p, size / 2 + 1.6)
    if (this.nav.dist(this.hero, field) < 0) return fail('Knell cannot reach this spot')
    if (!committing) {
      p.path = this.nav.path(this.hero, field)
      const travel = lengthOf(p.path)
      p.eta = Math.ceil((travel / moveSpeed(this.hero)) * HZ) + duration(s, kind)
      if (!d.speed) {
        const gate = this.world.gates[this.upcoming().gates[0]!]!
        const current = this.nav.path(gate, this.nav.fields[0]!)
        // Only a footprint at or touching this approach can invalidate it.
        p.route = current.some((q) => inside(q, p, size + 2)) ? this.nav.preview(p, size, gate) : current
      }
      const price = buildPrice(s, kind)
      if (s.bone < price) return fail('Need ' + (price - s.bone) + ' more Bone')
      if (!s.council && s.echo < d.echo) return fail('Need ' + (d.echo - s.echo) + ' more Echo')
      if (s.jobs.length >= 24) return fail('Construction queue full')
    }
    p.ok = true
    return p
  }
  // Check every segment against the same temporary terrain, including all
  // earlier reservations. A failed stroke never changes costs, IDs or routes.
  previewLine(from: Point, to: Point, turn = 0): Preview {
    const s = this.state
    const first = this.preview('fence', from.x, from.y)
    const start = point(first)
    const dx = Math.floor(to.x) - Math.floor(from.x),
      dy = Math.floor(to.y) - Math.floor(from.y)
    const ax = Math.abs(dx),
      ay = Math.abs(dy),
      acrossFirst = turn === 1
    const vx = Math.sign(dx),
      vy = Math.sign(dy)
    // Turn 0 snaps to the longer axis. The two elbow modes share the
    // corner cell once, independent of direction or endpoint order.
    const length = (turn ? ax + ay : Math.max(ax, ay)) + 1
    const cells = Array.from({ length: Math.min(24, length) }, (_, i) => {
      if (!turn) return { x: start.x + (ax >= ay ? i * vx : 0), y: start.y + (ax < ay ? i * vy : 0) }
      return {
        x: start.x + vx * (acrossFirst ? Math.min(i, ax) : Math.max(0, i - ay)),
        y: start.y + vy * (acrossFirst ? Math.max(0, i - ax) : Math.min(i, ay)),
      }
    })
    first.segments = cells
    const fail = (reason: string, i?: number) => {
      first.ok = false
      first.reason = reason
      first.conflictIndex = i
      return first
    }
    if (![0, 1, 2].includes(turn)) return fail('Choose a wall shape')
    if (!Number.isFinite(length)) return fail('Choose a valid endpoint')
    if (!first.ok) return fail(first.reason, 0)
    if (length + s.jobs.length > 24) return fail('Room for ' + (24 - s.jobs.length) + ' more segments')
    if (length <= 1) return first
    const fee = DEFS.fence.cost * length
    const plan = new Nav(this.world, s.site, s.war ? this.hearts() : undefined)
    plan.blocked.set(this.nav.blocked)
    const actors: Point[] = s.units.filter((u) => u.hp > 0 && DEFS[u.kind].speed)
    const queue = this.orders
    for (const job of queue) {
      if (job.repair) continue
      const d = DEFS[job.kind]
      if (d.speed) actors.push(job)
      else plan.set(job, d.size, true)
    }
    for (const [i, cell] of cells.entries()) {
      if (
        s.war &&
        (!this.known(cell) ||
          !supply(s, cell) ||
          this.world.frontier!.keeps.some((t, k) => !s.war!.captured[k] && within(t, cell, CITADEL_BUFFER)))
      )
        return fail('Outside known, safe territory', i)
      if (queue.some((j) => !j.repair && inside(cell, j, DEFS[j.kind].size))) return fail('Already queued', i)
      if (actors.some((u) => inside(u, cell, 1))) return fail('A unit is in the way', i)
      if (!first.danger) first.danger = s.units.some((u) => u.team === 2 && u.hp > 0 && d2(u, cell) < 100)
      const conflict = plan.check(cell, 1, this.hero, actors)
      if (conflict) return fail(conflict, i)
      plan.set(cell, 1, true)
    }
    const gate = this.world.gates[this.upcoming().gates[0]]
    first.route = plan.path(gate, plan.fields[0])
    first.eta += (length - 1) * (duration(s, 'fence') + Math.ceil(HZ / moveSpeed(this.hero)))
    if (s.bone < fee) return fail('Need ' + (fee - s.bone) + ' more Bone')
    return first
  }
  bell(index: number) {
    const w = this.world,
      s = this.state
    const ids: number[] = []
    const b = w.bells[index]!,
      goal = w.approaches[index]!,
      via = this.nav.fields[index + 1]!,
      home = this.nav.fields[0]!
    const range = (BELL.range * w.n) / 192
    let leader: Unit | undefined
    for (const u of s.units) {
      if (
        u.team !== 2 ||
        u.hp <= 0 ||
        u.diverted ||
        u.assignment ||
        DEFS[u.kind].elite ||
        d2(u, b) > range * range
      )
        continue
      ids.push(u.id)
      if (!leader || this.nav.dist(u, home) < this.nav.dist(leader, home)) leader = u
    }
    const path = (leader ? this.nav.path(leader, via) : []).concat(this.nav.path(goal, home))
    // The line and estimate both describe the most advanced eligible enemy.
    const direct = leader ? lengthOf(this.nav.path(leader, home)) : 0
    return { ids, detour: leader ? Math.max(0, Math.round(lengthOf(path) - direct)) : 0, path, range }
  }
  upcoming(): Wave {
    const s = this.state
    if (s.status === 'wave' && s.wavePlan) return s.wavePlan
    return this.forecast(s.status === 'wave' ? s.wave : s.wave + 1)
  }
  forecast(number: number): Wave {
    const { state: s, world: w } = this
    if (number === s.wave && s.status === 'wave' && s.wavePlan) return s.wavePlan
    if (s.war) return siegeWave(s, number)
    const wave = Math.max(1, Math.min(number, WAVES.length))
    const spec = WAVES[wave - 1]!
    const gates = w.gates.map((_, i) => i)
    gates.sort(
      (a, b) =>
        this.nav.dist(w.gates[a]!, this.nav.fields[0]!) - this.nav.dist(w.gates[b]!, this.nav.fields[0]!),
    )
    const base = hash(w.code + '-' + wave) % gates.length
    const first = wave === 1 ? gates[0]! : gates[base]!
    const selected = [first]
    for (let i = 1; i < spec.entries; i++) {
      const next = gates[(base + i * 3) % gates.length]!
      if (next !== first) selected.push(next)
    }
    const mix = { ...spec.mix }
    const shields = [0, 0, 0, 0, 6, 8, 7, 18, 12, 18, 26, 32][wave - 1]
    if (s.council && shields) {
      mix.knight! -= shields
      mix.bulwark = shields
    }
    if (s.eclipse && wave >= 3) {
      const heralds = [0, 0, 2, 3, 3, 4, 6, 7, 8, 10, 12, 14][wave - 1]
      mix.archer! -= heralds
      mix.herald = heralds
    }
    if ((s.version >= 2 || s.updated) && wave >= 3) {
      const hounds = [0, 0, 5, 0, 7, 12, 9, 0, 16, 13, 14, 18][wave - 1]
      if (hounds) {
        const { knight, ...support } = mix
        return { gates: selected, mix: { knight: knight! - hounds, hound: hounds, ...support } }
      }
    }
    return { gates: selected, mix }
  }
  private start() {
    const s = this.state,
      w = this.upcoming()
    // A new funnel may alter paths. It must not move already announced arrivals.
    s.wavePlan = w
    s.status = 'wave'
    s.tutorial = false
    s.wave++
    s.waveStart = s.tick
    s.countdown = 0
    const lineup = this.shuffle(
      (Object.entries(w.mix) as [Kind, number][]).flatMap(([k, n]) => Array<Kind>(n).fill(k)),
    )
    const duration = (s.wave === 1 ? 10 : 12 + s.wave * 1.3) * HZ
    const groups = 3 + Math.floor(s.wave / 3),
      groupSize = Math.ceil(lineup.length / groups)
    s.spawns = lineup.map((kind, i) => {
      const group = Math.floor(i / groupSize)
      const ratio = (group + ((i % groupSize) / groupSize) * 0.61) / groups
      return {
        kind,
        gate: w.gates[(group + Math.floor(i / 4)) % w.gates.length]!,
        at: s.tick + Math.floor(duration * ratio),
      }
    })
  }
  private cancel(index: number) {
    const s = this.state
    const job = s.jobs.splice(index, 1)[0]!
    if (
      !usesCardEconomy(s) &&
      job.slot !== undefined &&
      s.choices[job.slot] === job.replacement &&
      !s.choices.includes(job.kind)
    ) {
      const c = s.council
      if (!c || !job.replacement) s.choices[job.slot] = job.kind
      else {
        const restore = s.choices.slice()
        restore[job.slot] = job.kind
        const later = job.stock
          ? s.log
              .slice(job.stock.sequence + 1)
              .filter((cmd) => !s.war || cmd.playerId === this.player)
              .filter(
                (cmd) =>
                  cmd.action === 'refresh' ||
                  ((cmd.action === 'build' || cmd.action === 'upgrade') &&
                    cmd.payload.kind &&
                    !BASIC.includes(cmd.payload.kind) &&
                    !LEGACY_EXPANSION.includes(cmd.payload.kind)),
              )
          : []
        const reused = later.some((cmd) => cmd.action === 'refresh' || cmd.payload.kind === job.replacement)
        // A second job can have taken the last other card of the new
        // role. Never collapse the available roles or overwrite a new draw.
        if (!reused && new Set(restore.map(role)).size === 3) {
          s.choices = restore
          if (job.stock && !later.length) {
            s.bag = job.stock.bag
            c.seed = job.stock.seed
          } else s.bag = [job.replacement, ...s.bag.filter((k) => k !== job.replacement)]
          c.pinned = c.pinned.filter((k) => k !== job.replacement)
          if (job.pinned && c.pinned.length < pinLimit(s)) c.pinned.push(job.kind)
        }
      }
    }
    s.bone += job.cost
    s.echo += job.echo
    s.stats.spent -= job.cost
    if (job.id === this.hero.target) this.hero.target = 0
    if (s.version >= 5 && !s.jobs.length && this.hero.order === 'auto') this.hero.anchor = point(this.hero)
  }
  command(action: string, payload: Payload = {}) {
    const { sequence, tick } = this.state
    return this.apply({ tick, playerId: this.player, sequence: sequence + 1, action, payload })
  }
  apply(cmd: Command): string {
    const s = this.state
    if (
      !Number.isInteger(cmd.playerId) ||
      cmd.playerId < 1 ||
      cmd.playerId > this.seats ||
      cmd.tick !== s.tick ||
      cmd.sequence !== s.sequence + 1
    )
      return 'Stale or invalid command'
    if (s.status === 'won' || s.status === 'lost') return 'Match over'
    const error = this.onBoard(cmd.playerId, () => this.execute(cmd.action, cmd.payload))
    if (error) return error
    if (s.war && ['salvage', 'warp', 'upgrade'].includes(cmd.action)) this.sight!.refresh(s.units)
    s.sequence++
    s.log.push({ ...cmd, payload: JSON.parse(JSON.stringify(cmd.payload)) })
    return ''
  }
  private execute(action: string, p: Payload) {
    const s = this.state,
      h = this.hero
    const u = this.ids.get(p.id ?? -1)
    const x = p.x!,
      y = p.y!,
      kind = p.kind!
    const valid = Number.isFinite(x) && Number.isFinite(y) && x >= 0 && y >= 0 && x < s.n && y < s.n
    const pay = (amount: number, echo = 0) => {
      s.bone -= amount
      s.echo -= echo
      s.stats.spent += amount
    }
    if (s.war) {
      const war = s.war,
        seat = war.seats[this.player - 1]
      if (this.exploring) {
        if (action === 'claim') {
          if (!valid) return 'Choose a settlement'
          const q = this.survey({ x, y })
          if (!q.ok) return q.reason
          seat.claim = point(q)
          h.dest = null
          h.focus = 0
          return ''
        }
        if (action === 'unclaim' && seat.claim) {
          seat.claim = null
          return ''
        }
        if (!['eclipse', 'move'].includes(action)) return 'Wait for all Hearts to be founded'
      }
      if (action === 'eclipse' && this.player !== 1) return 'Only the host can change difficulty'
      if (
        u &&
        [
          'upgrade',
          'repair',
          'salvage',
          'release',
          'priority',
          'postRally',
          'autoGuard',
          'cancelTrain',
        ].includes(action) &&
        !this.owns(u)
      )
        return 'Another keeper commands this ally'
      if (action === 'rebuild') {
        if (!u || u.kind !== 'crypt' || u.hp || !war.seats[u.owner - 1].planted)
          return 'Choose a fallen Heart'
        if (s.reform || s.jobs.length >= 24 || this.orders.some((j) => j.repair === u.id))
          return 'Reconstruction unavailable or already queued'
        if (s.bone < 110) return 'Need ' + (110 - s.bone) + ' more Bone'
        pay(110)
        s.jobs.push({
          ...point(u),
          id: s.nextId++,
          kind: 'crypt',
          cost: 110,
          repair: u.id,
          progress: 0,
          echo: 0,
          rebuild: true,
        })
        return ''
      }
      if (action === 'train') {
        if (!u) return 'Select a post or barracks'
        return this.train(u, kind)
      }
      if (action === 'cancelTrain') {
        if (!u?.drill) return 'No training to cancel'
        s.bone += u.drill.cost
        s.stats.spent -= u.drill.cost
        u.drill = undefined
        return ''
      }
      if (action === 'postRally') {
        if (!u || !commandPost(u) || u.hp <= 0) return 'Select a post or barracks'
        if (p.clear === true) {
          u.rallyPoint = undefined
          return ''
        }
        if (!valid || !this.openGround({ x, y })) return 'Choose open ground for recruits'
        u.rallyPoint = { x, y }
        return ''
      }
      if (action === 'autoGuard') {
        if (usesCardEconomy(s)) return 'Unavailable order'
        if (!u || u.kind !== 'barracks' || u.hp <= 0) return 'Select an allied barracks'
        u.disabled = !u.disabled
        return ''
      }
      if (action === 'attack' && u && !this.visible(u)) return 'Scout the target first'
    }
    if (s.version >= 5 && (action === 'formation' || action === 'group')) {
      const seat = this.company
      if (action === 'formation') {
        if (typeof p.formation !== 'string' || !Object.hasOwn(formations, p.formation))
          return 'Choose formation'
        if (!s.war) s.company = seat
        seat.formation = p.formation
        return ''
      }
      if (action === 'group') {
        if (
          !Number.isInteger(p.index) ||
          p.index! < 0 ||
          p.index! > 2 ||
          !Array.isArray(p.ids) ||
          !p.ids.length ||
          new Set(p.ids).size !== p.ids.length ||
          p.ids.some((id) => {
            const a = this.ids.get(id)
            return !a || !this.owns(a) || a.hp < 1 || !isTroop(a.kind)
          })
        )
          return 'Select a group of your troops'
        if (!s.war) s.company = seat
        seat.groups[p.index!] = p.ids.slice()
        return ''
      }
    }
    switch (action) {
      case 'eclipse':
        if (s.tick || s.sequence || s.wave || !s.ledger || s.stress)
          return 'Choose Eclipse at the start of a match'
        s.eclipse = true
        break
      case 'tally': {
        if (s.ledger || !s.council) return 'Already recording or not converted'
        beginLedger(s)
        break
      }
      case 'renew': {
        if (s.council) return 'Already converted'
        if (s.version === 1 && !s.updated) return 'Update this legacy run first'
        const surplus = s.echo * ECHO_CONVERSION
        s.bone += surplus
        s.stats.earned += surplus
        s.echo = 0
        for (const j of s.jobs) {
          j.cost += j.echo * ECHO_CONVERSION
          s.stats.spent += j.echo * ECHO_CONVERSION
          j.echo = 0
        }
        s.council = council(s.rng)
        for (const unit of s.units)
          if (unit.team === 1 && unit.level > 1) {
            unit.invested = promotionCost(unit.kind, 1) + (unit.level >= 3 ? promotionCost(unit.kind, 2) : 0)
          }
        s.bag = []
        deal(s, -1, true)
        this.note('Five stars unlocked · ' + surplus + ' Bone from the old reserve')
        break
      }
      case 'pin': {
        const c = s.council
        if (!c || !s.choices.includes(kind)) return 'Select a rotating offer'
        if (cardOrder(s, kind) && !c.pinned.includes(kind)) return 'Card already in use'
        const i = c.pinned.indexOf(kind)
        if (i >= 0) c.pinned.splice(i, 1)
        else {
          if (c.pinned.length >= pinLimit(s)) c.pinned.shift()
          c.pinned.push(kind)
        }
        break
      }
      case 'rite': {
        const i = p.index!,
          reason = studyBlocked(s, i)
        if (reason) return reason
        const c = s.council!
        pay(RITE_COST[c.ranks[i]])
        c.ranks[i]++
        if (i === 1 && c.ranks[i] === 1) {
          for (const unit of s.units)
            if (this.owns(unit) && unit.hp > 0) {
              const hp = reinforced(s, unit.kind)
              unit.maxHp += hp
              unit.hp += hp
            }
        }
        this.fx('mastery', this.crypt, this.crypt, 15, 3, c.ranks[i])
        break
      }
      case 'release': {
        if (!s.council || !u || u.team !== 1 || u.level !== 5 || u.bond === undefined)
          return 'Select a bell bearer'
        if (!u.hp || u.refit) return 'Wait until ready'
        const gain = Math.ceil(DEFS[u.kind].hp * 0.5)
        const health = u.hp / u.maxHp
        u.maxHp -= gain
        u.hp = Math.max(1, Math.ceil(u.maxHp * health))
        u.invested = Math.max(0, (u.invested ?? 0) - (u.bondPaid ?? promotionCost(u.kind, 4, s.version)))
        u.bondPaid = undefined
        u.level = 4
        u.bond = undefined
        this.clearBondAuras()
        break
      }
      case 'warp': {
        if (
          !s.council ||
          !u ||
          u.hp <= 0 ||
          !(
            u.kind === 'gatehouse' ||
            (s.war && (u.kind === 'crypt' || (u.kind === 'outpost' && u.linked))) ||
            (u === this.crypt && this.hasWaystone())
          )
        )
          return 'Choose a Waystone'
        if (s.reform || s.jobs.length || h.ability || u.refit) return 'Finish work and wait for Knell'
        if (s.council.warp > 0) return 'Warp recharging'
        const to = this.landing(u)
        if (!to) return 'No safe landing space'
        this.fx('warp', h, h, 15, 1.6)
        h.x = h.px = to.x
        h.y = h.py = to.y
        h.order = 'auto'
        h.dest = null
        h.focus = 0
        h.windup = 0
        h.moving = false
        if (u.path === 1 && u.kind === 'gatehouse') this.heal(h, 150, u.id)
        s.council.warp = Math.round((s.war && u.kind !== 'gatehouse' ? 22 : travelTime(u)) * HZ)
        if (s.version >= 5) {
          h.anchor = undefined
          h.pursue = undefined
          h.patrol = undefined
          h.chaseOrigin = undefined
        }
        this.fx('warp', h, h, 18, 1.7)
        break
      }
      case 'relic': {
        const pick = p.index!
        if (!Number.isInteger(pick) || !RELICS[pick] || s.relics?.includes(pick))
          return 'Choose a different relic'
        if (!relicCount(s))
          return s.war ? 'Explore ruins or clear wave 4 or 8' : 'Clear wave 4 or 8 to earn a relic'
        ;(s.relics ??= []).push(pick)
        if (pick === 0) {
          s.bells = s.bells.map((t) => Math.ceil(t * 0.75))
          s.lockout = Math.ceil(s.lockout * 0.75)
        }
        break
      }
      case 'priority':
        if (!u || !aimable(u.kind) || u.team !== 1 || u.hp <= 0) return 'Select a weapon tower'
        if (!Number.isInteger(p.index) || !PRIORITIES[p.index!] || (p.index === 3 && !s.eclipse))
          return 'Choose a targeting rule'
        u.priority = p.index
        break
      case 'update':
        if (s.version !== 1 || s.updated) return 'Already updated'
        // Record the transition at this exact tick to preserve old command logs.
        s.updated = true
        break
      case 'learned':
        s.tutorial = false
        break
      case 'start':
        if (s.status !== 'prep') return 'Wave in progress'
        this.start()
        break
      case 'wall': {
        if (!valid || !Number.isFinite(p.endX) || !Number.isFinite(p.endY)) return 'Choose both endpoints'
        const preview = this.previewLine({ x, y }, { x: p.endX!, y: p.endY! }, p.turn)
        if (!preview.ok) return preview.reason
        const cells = preview.segments!,
          batch = s.nextId,
          cost = DEFS.fence.cost
        pay(cost * cells.length)
        for (const cell of cells)
          s.jobs.push({
            id: s.nextId++,
            kind: 'fence',
            ...cell,
            cost,
            echo: 0,
            repair: 0,
            progress: 0,
            batch,
          })
        h.order = 'auto'
        h.dest = null
        h.focus = 0
        break
      }
      case 'build': {
        if (!Object.hasOwn(DEFS, kind) || !valid) return 'Choose a valid cell'
        const next = this.preview(kind, x, y)
        if (!next.ok) return next.reason
        const cost = buildPrice(s, kind),
          echo = s.council ? 0 : DEFS[kind].echo
        pay(cost, echo)
        const job: Job = { ...point(next), id: s.nextId++, kind, cost, echo, progress: 0, repair: 0 }
        s.jobs.push(job)
        if (!usesCardEconomy(s) && s.choices.includes(kind)) {
          if (s.council && s.ledger)
            job.stock = { sequence: s.sequence, seed: s.council.seed, bag: s.bag.slice() }
          if (s.council?.pinned.includes(kind)) {
            job.pinned = true
            s.council.pinned = s.council.pinned.filter((k) => k !== kind)
          }
          job.slot = s.choices.indexOf(kind)
          this.deal(job.slot)
          job.replacement = s.choices[job.slot]
        }
        h.order = 'auto'
        h.dest = null
        h.focus = 0
        break
      }
      case 'cancelBatch': {
        const id = p.id
        if (!id || !s.jobs.some((j) => j.batch === id)) return 'No queued fence line'
        for (let i = s.jobs.length - 1; i >= 0; i--) if (s.jobs[i].batch === id) this.cancel(i)
        break
      }
      case 'cancel': {
        const i = p.id === undefined ? s.jobs.length - 1 : s.jobs.findIndex((j) => j.id === p.id)
        if (i < 0) return 'No queued job'
        this.cancel(i)
        break
      }
      case 'upgrade':
      case 'repair':
      case 'salvage': {
        if (!u || u.team !== 1 || u.hp <= 0) return 'Select an ally'
        const trade = action === 'upgrade' && p.kind !== undefined
        const price = this.price(u, trade)
        if (trade && (p.kind !== u.kind || price.slot < 0 || !price.saving))
          return 'A matching rotating card is required'
        if (action === 'salvage') {
          if (u === h || u === this.crypt) return 'Cannot salvage'
          s.bone += price.salvage
          this.remove(u)
          this.clean()
        } else if (action === 'repair') {
          if (s.jobs.length >= 24) return 'Construction queue full'
          if (DEFS[u.kind].speed || !price.repair) return 'No repairs needed'
          if (s.bone < price.repair) return 'Need more Bone'
          if (s.jobs.some((j) => j.repair === u.id)) return 'Repair already queued'
          if (s.reform) return 'Knell is reforming'
          pay(price.repair)
          s.jobs.push({
            ...point(u),
            id: s.nextId++,
            kind: u.kind,
            cost: price.repair,
            echo: 0,
            progress: 0,
            repair: u.id,
          })
        } else if (s.council) {
          if (u.level >= 5) return 'Maximum level reached'
          if (u.refit) return 'Wait for this upgrade to finish'
          if (u.ability) return 'Finish Last Chime first'
          if (u.level === 1 && p.index !== undefined) return 'Reach level two first'
          if ((u.level === 2 || u.level === 3) && p.index !== 0 && p.index !== 1)
            return u.level === 2 ? 'Choose a mastery' : 'Choose a temper'
          if (u.level === 4) {
            const why = bondBlocked(s, p.index!)
            if (why) return why
          }
          if (s.bone < price.upgrade) return 'Need ' + (price.upgrade - s.bone) + ' more Bone.'
          // Commit the card only after all branch, ownership and currency checks.
          if (trade) {
            this.fulfillCard(u.kind)
            if (u.level === 4) u.bondPaid = price.upgrade
          }
          pay(price.upgrade)
          u.invested = (u.invested ?? 0) + price.upgrade
          const gain = hpGain(u, p.index)
          if (u.level === 2) u.path = p.index as 0 | 1
          else if (u.level === 3) u.temper = p.index as 0 | 1
          else if (u.level === 4) u.bond = p.index
          u.level++
          if (s.war && u.kind === 'outpost') reconnect(s)
          u.maxHp += gain
          u.hp += gain
          if (s.status === 'wave' && refitSeconds(u)) {
            u.refit = refitSeconds(u) * HZ
            u.windup = 0
          }
          this.fx('mastery', u, u, 21, DEFS[u.kind].size, u.level)
        } else {
          if (u.level >= 3) return 'Maximum level reached'
          if (u.level === 1 && p.index !== undefined) return 'Reach level two first'
          if (u.level === 2 && ((p.index !== 0 && p.index !== 1) || !MASTERY[u.kind]))
            return 'Choose a mastery'
          if (s.bone < price.upgrade || s.echo < price.echo)
            return 'Need ' + price.upgrade + ' Bone and ' + price.echo + ' Echo'
          pay(price.upgrade, price.echo)
          const legacy = s.version === 1 && !s.updated
          const gain =
            legacy && u.level === 1
              ? Math.ceil(u.maxHp * (u.kind === 'fence' ? 1 : 0.55))
              : hpGain(u, p.index)
          if (u.level === 2) u.path = p.index as 0 | 1
          u.level++
          u.maxHp += gain
          u.hp += gain
          if (legacy) this.fx('build', u, u, 13)
          else this.fx('mastery', u, u, 21, DEFS[u.kind].size, u.level)
        }
        break
      }
      case 'refresh':
        if (s.council) {
          if (usesCardEconomy(s) && !canRedraw(s)) return 'All cards are pinned or in use'
          const charge = redrawCost(s)
          if (s.bone < charge) return 'Need ' + (charge - s.bone) + ' more Bone.'
          pay(charge)
          s.council.redraws++
          this.deal()
          break
        }
        if (s.echo < 1) return 'Need 1 Echo'
        s.echo--
        this.deal()
        break
      case 'bell': {
        const i = p.index!
        if (!Number.isInteger(i) || !this.world.bells[i]) return 'Select a bell'
        if (s.bells[i]! > 0 || s.lockout > 0) return 'Bell cooling down'
        const preview = this.bell(i)
        if (!preview.ids.length && !s.tutorial) return 'No eligible enemies in range'
        for (const id of preview.ids) {
          const enemy = this.ids.get(id)!
          enemy.goal = i
          enemy.diverted = true
          enemy.target = enemy.windup = 0
          enemy.facing = angle(enemy, this.nav.next(enemy, this.nav.fields[i + 1]!))
        }
        const b = this.world.bells[i]!
        this.fx('ring', b, b, 33, preview.range, i)
        if (!s.tutorial || preview.ids.length) {
          const factor = s.relics?.includes(0) ? 0.75 : 1
          s.bells[i] = Math.ceil(BELL.cooldown * factor)
          s.lockout = Math.ceil(BELL.lockout * factor)
          if (s.version >= 2 || s.updated) (s.songs ??= [0, 0, 0])[i] = rank(s, 2) >= 3 ? 20 * HZ : SONG_TICKS
          if (s.council) {
            const vaults = s.units.filter(
              (t) => this.owns(t) && t.kind === 'vault' && t.hp > 0 && t.path === 1,
            )
            // A diverted enemy can only pay one toll across all Vaults.
            const bounty = Math.min(
              24 * vaults.length,
              usesCardEconomy(s) ? preview.ids.length * 2 : Infinity,
            )
            let left = bounty
            for (const v of vaults) {
              const row = s.ledger?.rows[v.id]
              const gain = Math.min(24, left)
              if (row) row.bone += gain
              left -= gain
            }
            s.bone += bounty
            s.stats.earned += bounty
          }
        }
        s.stats.rings++
        s.stats.diverted += preview.ids.length
        break
      }
      case 'chime': {
        if (!valid) return 'Choose a direction'
        if (s.chime || s.reform || h.ability || h.refit) return 'Last Chime is not ready'
        h.facing = angle(h, { x, y })
        h.aimX = x
        h.aimY = y
        h.ability = true
        h.windup = CHIME.windup
        s.chime = h.path === 0 ? 180 : CHIME.cooldown
        break
      }
      case 'march':
      case 'patrol':
      case 'guard':
      case 'move':
      case 'hold':
      case 'rally':
      case 'attack': {
        if (!Array.isArray(p.ids) || !p.ids.length || new Set(p.ids).size !== p.ids.length)
          return 'Select Knell or a squad'
        const allies = p.ids.map((id) => this.ids.get(id))
        if (s.version < 5 && ['guard', 'march', 'patrol'].includes(action)) return 'Unavailable order'
        if (allies.some((a) => !a || !this.owns(a) || a.hp <= 0 || !DEFS[a.kind].speed))
          return 'Select living allies'
        if (action === 'attack' && (!u || u.hp <= 0 || u.team !== 2)) return 'Select a living enemy'
        const moving = ['move', 'rally', 'march', 'patrol'].includes(action)
        if (moving) {
          if (!valid || !this.openGround({ x, y })) return 'Unreachable ground'
          if (
            this.exploring &&
            s.war?.seats.some(
              (seat, i) => i !== this.player - 1 && seat.claim && inside({ x, y }, seat.claim, 4),
            )
          )
            return 'A teammate has reserved this Heart site'
        }
        if (allies.includes(h) && s.jobs.length) return 'Finish or cancel queued work first'
        if (s.war && this.exploring) s.war.seats[this.player - 1].claim = null
        const style = this.company.formation
        const slots =
          moving && allies.length > 1
            ? style && style !== 'ranks'
              ? formationSlots(
                  { x, y },
                  allies[0]!,
                  allies.length,
                  style,
                  (t) =>
                    t.x >= 0 &&
                    t.y >= 0 &&
                    t.x < s.n &&
                    t.y < s.n &&
                    this.openGround(t) &&
                    this.clearLine({ x, y }, t),
                )
              : this.formation({ x, y }, allies.length)
            : []
        for (const [i, a] of (allies as Unit[]).entries()) {
          a.order = action
          a.focus = action === 'attack' ? u!.id : 0
          a.dest = moving ? { x, y } : null
          if (s.version >= 5) {
            a.anchor = point(a)
            a.pursue = undefined
            a.chaseOrigin = undefined
            a.fallbackAt = undefined
            a.patrol = action === 'patrol' ? [point(a), { x, y }] : undefined
            a.lineSlot = action === 'patrol' ? slots[i] : undefined
          }
          a.formation = slots[i]
          if (!a.ability) a.windup = 0
        }
        break
      }
      default:
        return 'Unknown order'
    }
    return ''
  }
  private clearLine(start: Point, end: Point) {
    const n = this.world.n,
      steps = Math.ceil(dist(start, end) * 4)
    for (let i = 1; i <= steps; i++) {
      const x = Math.floor(start.x + ((end.x - start.x) * i) / steps)
      const y = Math.floor(start.y + ((end.y - start.y) * i) / steps)
      if (x < 0 || y < 0 || x >= n || y >= n || this.nav.blocked[y * n + x]) return false
    }
    return true
  }
  /** All squad members share a route until their final formation is in
   * sight. Never compute a separate full field for every slot in a group. */
  private formation(p: Point, count: number) {
    const slots = [p]
    for (let r = 1; r <= 9 && slots.length < count; r++) {
      const total = Math.floor(r * 5.5)
      for (let j = 0; j < total && slots.length < count; j++) {
        const a = (j * 2 * Math.PI) / total
        const q = { x: p.x + 1.32 * r * cos(a), y: p.y + 1.32 * r * sin(a) }
        if (this.clearLine(p, q) && this.openGround(q)) slots.push(q)
      }
    }
    return slots
  }

  private fx(
    kind: Effect['kind'],
    a: Point,
    b: Point,
    duration: number,
    radius = 0,
    value = 0,
    points: Point[] = [],
  ) {
    const s = this.state
    if (
      s.effects.length > 480 &&
      kind !== 'ring' &&
      kind !== 'chime' &&
      kind !== 'echo' &&
      kind !== 'marshal' &&
      kind !== 'priest'
    )
      return
    s.effects.push({
      kind,
      ...point(a),
      tx: b.x,
      ty: b.y,
      duration,
      age: 0,
      source: (a as Unit).id ?? 0,
      radius,
      angle: angle(a, b),
      value,
      points,
    })
  }
  private remove(u: Unit) {
    const s = this.state
    u.hp = 0
    if (u.drill) {
      s.bone += u.drill.cost
      s.stats.spent -= u.drill.cost
      u.drill = undefined
    }
    if (u.assignment) this.resolveTerritory(u)
    if (u === this.hero) {
      if (s.version >= 5) {
        u.anchor = undefined
        u.pursue = undefined
        u.patrol = undefined
        u.lastHitBy = undefined
        u.chaseOrigin = undefined
      }
      s.reform = 9 * HZ
      s.stats.deaths++
      u.windup = 0
      u.ability = false
      u.order = 'auto'
      u.dest = null
      u.focus = 0
      u.moving = false
      return
    }
    if (u === this.crypt) {
      if (s.war && this.hearts().length) {
        this.forPlayers(() => {
          for (let i = this.state.jobs.length - 1; i >= 0; i--)
            if (this.state.jobs[i].repair === u.id) this.cancel(i)
        })
        this.rebuildNav()
        this.note('Keeper ' + u.owner + ' lost a Heart · Open Bases to rebuild')
        return
      }
      s.status = 'lost'
      return
    }
    if (u.bond !== undefined) this.clearBondAuras()
    if (!DEFS[u.kind].speed) {
      if (s.version >= 2 || s.updated)
        for (let i = s.jobs.length - 1; i >= 0; i--) if (s.jobs[i].repair === u.id) this.cancel(i)
      this.nav.set(u, DEFS[u.kind].size, false)
      this.paths.clear()
    }
    this.ids.delete(u.id)
    if (s.war && commandPost(u)) reconnect(s)
  }
  assaulting(index: number) {
    const home = this.world.frontier!.keeps[index]
    return this.state.units.some(
      (t) => t.hp > 0 && t.team === 1 && DEFS[t.kind].speed && within(home, t, SIEGE_RADIUS),
    )
  }
  private hurt(u: Unit, value: number, from = 0): void {
    if (u.hp <= 0) return
    if (this.seats > 1) {
      const owner =
        u.team === 1 ? u.owner : this.ids.get(from)?.owner || this.state.ledger?.rows[from]?.owner || 1
      if (owner !== this.player) return this.onBoard(owner, () => this.hurt(u, value, from))
    }
    if (u.assignment?.type === 'boss' && !this.assaulting(u.assignment.fort)) {
      if (u.flash <= 0) {
        this.fx('block', u, u, 9)
        u.flash = 6
      }
      return
    }
    if (this.state.version >= 5 && from && this.ids.get(from)?.team !== u.team) {
      u.lastHitBy = from
      u.lastHitAt = this.state.tick
    }
    if (this.state.stats.firstContact < 0)
      this.state.stats.firstContact = this.state.tick - this.state.waveStart
    if (this.state.council) {
      if (u.team === 1) {
        if (u.temper === 1 && ['vault', 'crypt', 'gatehouse', 'outpost', 'barracks'].includes(u.kind))
          value = Math.round(value * 0.75)
        if (hasAura(u, 1)) value = Math.round(value * 0.8)
        value = Math.max(1, value - armor(u))
      } else {
        if (u.assignment?.type === 'boss' && !u.marked) {
          const armor = campArmor(this.state, u.assignment.fort)
          const origin = this.ids.get(from)?.kind ?? this.state.ledger?.rows[from]?.kind
          if (armor && origin !== 'siege') value = Math.max(1, Math.round((value * (100 - armor)) / 100))
        }
        if (u.banner && !u.marked && !u.diverted) {
          const bearer = this.ids.get(u.banner)
          if (bearer && bearer.hp > 0 && !bearer.marked && !bearer.diverted)
            value = Math.max(1, Math.round(value * 0.6))
        }
        if (u.marked) value = Math.round(value * (1 + u.marked / 100))
        if (u.diverted && rank(this.state, 0) >= 2) value = Math.round(value * 1.25)
      }
    }
    if (u.kind === 'guard' && u.path === 0) value = Math.round(value * 0.65)
    if (u.team === 1 && !DEFS[u.kind].speed && this.state.relics?.includes(3))
      value = Math.round(value * 0.75)
    const s = this.state,
      absorbed = Math.min(u.shield, value)
    if (s.ledger && !s.stress) {
      const row = s.ledger.rows[u.team === 2 ? from : u.id]
      if (row) {
        const actual = Math.min(value, u.hp + u.shield)
        if (u.team === 2) {
          row.damage += actual
          if (value >= u.hp + u.shield) row.kills++
        } else row.taken += actual
      }
    }
    u.shield -= absorbed
    u.hp -= value - absorbed
    u.flash = 4
    if (u.hp <= 0) {
      this.fx('death', u, u, 12)
      if (u.team === 2) {
        s.stats.kills++
        const elite = DEFS[u.kind].elite
        const gain = s.council
          ? (elite ? 36 : 2) +
            (rank(s, 2) >= 2 ? 1 : 0) +
            (u.diverted && s.relics?.includes(5) ? (usesCardEconomy(s) ? 1 : 3) : 0)
          : elite
            ? 22
            : 2
        s.bone += gain
        s.stats.earned += gain
        if (elite && !s.council) s.echo += 2
      }
      if (s.stress && u.team === 1) {
        u.hp = u.maxHp
        return
      }
      if (
        s.council &&
        s.status === 'wave' &&
        isTroop(u.kind) &&
        rank(s, 1) >= 3 &&
        s.council.rescueWave !== s.wave
      ) {
        s.council.rescueWave = s.wave
        const p = this.homePoint()
        u.x = u.px = p.x
        u.y = u.py = p.y
        u.hp = u.maxHp
        u.focus = u.windup = u.cooldown = u.stun = u.target = 0
        u.order = 'auto'
        if (s.version >= 5) {
          u.anchor = point(p)
          u.pursue = undefined
          u.patrol = undefined
        }
        u.dest = null
        u.formation = undefined
        u.moving = false
        this.note('Second burial · ' + DEFS[u.kind].name + ' returned')
        this.fx('reform', u, u, 18)
        return
      }
      this.remove(u)
      if (u.kind === 'fence' && u.temper === 0) {
        this.fx('hit', u, u, 12, 3.5)
        this.grid.visit(u, 3.5, 2, (t) => this.hurt(t, 160, u.id))
      }
    } else this.fx('hit', u, u, 5, 0, value)
  }
  private walk(u: Unit, p: Point, speed = moveSpeed(u)) {
    const n = this.world.n
    const len = dist(u, p)
    if (u.slowed) speed *= 1 - u.slowed / 100
    if (len < 0.001) return
    const k = Math.min(1, (speed * (u.team === 2 && n === 256 ? GRAND_ENEMY_SPEED : 1)) / (HZ * len))
    const nx = u.x + (p.x - u.x) * k,
      ny = u.y + (p.y - u.y) * k
    if (nx < 0 || ny < 0 || nx >= n || ny >= n) return
    if (this.nav.blocked[Math.floor(ny) * n + Math.floor(nx)]) return
    if (u.kind === 'rider') u.gallop = Math.min(rideLength(u), (u.gallop ?? 0) + len * k)
    u.facing = angle(u, p)
    u.moving = true
    u.x = nx
    u.y = ny
  }
  private work(job: Job) {
    const s = this.state,
      h = this.hero
    const d = DEFS[job.kind],
      radius = d.size / 2 + 1.6
    const field = this.field(job, radius)
    const error = (why: string) => {
      this.cancel(0)
      this.note(why + ' · refunded')
    }
    // The builder can walk across the next reserved segment while approaching
    // a job. Leave its footprint before the hammer falls, even at a corner.
    if (!job.repair && (s.version >= 2 || s.updated) && inside(h, job, d.size)) {
      const candidates: Point[] = []
      const r = (d.size + 1) / 2
      for (let j = -r; j <= r; j++)
        for (let i = -r; i <= r; i++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue
          const q = { x: job.x + i, y: job.y + j }
          if (this.openGround(q) && !this.nav.blocked[(q.y | 0) * s.n + (q.x | 0)]) candidates.push(q)
        }
      const score = (p: Point) =>
        d2(p, h) + (s.jobs.some((j) => j !== job && inside(p, j, DEFS[j.kind].size)) ? 100 : 0)
      candidates.sort((a, b) => score(a) - score(b))
      if (!candidates.length) return error('No safe position to build from')
      const q = candidates[0]
      this.walk(h, this.clearLine(h, q) ? q : this.nav.next(h, this.field(q)))
      return
    }
    const distance = this.nav.dist(h, field)
    if (distance < 0) return error('Knell cannot reach the site')
    if (distance > 0) {
      this.walk(h, this.nav.next(h, field))
      return
    }
    h.facing = angle(h, job)
    h.target = job.id
    if (++job.progress < jobDuration(s, job)) return
    if (job.repair) {
      const target = this.ids.get(job.repair)
      if (!target || (!target.hp && !job.rebuild) || (job.rebuild && target.hp > 0))
        return error('Repair target lost')
      target.hp = target.maxHp
      if (job.rebuild) {
        this.rebuildNav()
        this.note('Heart restored · Keeper ' + target.owner)
      }
      this.fx('build', target, target, 13)
    } else {
      const preview = this.preview(job.kind, job.x, job.y, job)
      if (!preview.ok) return error(preview.reason)
      if (!d.speed) {
        this.nav.set(job, d.size, true)
        this.paths.clear()
      }
      if (usesCardEconomy(s)) this.fulfillCard(job.kind)
      const u = this.add(job.kind, job)
      if (usesCardEconomy(s) && job.cost !== d.cost) u.builtFor = job.cost
      u.bonus = preview.bonus
      if (s.war && commandPost(u)) reconnect(s)
      this.fx('build', u, u, 15)
      s.stats.built++
    }
    s.jobs.shift()
    h.target = 0
    if (s.version >= 5) h.anchor = point(h)
  }
  private navigate(u: Unit, p: Point, stop = 0.27, local = false) {
    const d = d2(u, p)
    if (d <= sq(stop)) return true
    if (d <= 18 * 18 && this.clearLine(u, p)) {
      this.walk(u, p)
      return true
    }
    if (local) {
      const step = this.skirmish.first(this.nav, u, p, Math.max(0.73, stop))
      if (!step) return false
      this.walk(u, step)
      return true
    }
    const returning = u.patrol && p === u.dest && p.x === u.patrol[0].x && p.y === u.patrol[0].y
    if (returning || p === u.formation || p === u.anchor) {
      const next = this.nav.individualStep(u, p)
      if (!next) return false
      this.walk(u, next)
      return true
    }
    const field = this.field(p)
    if (this.nav.dist(u, field) < 0) return false
    this.walk(u, this.nav.next(u, field))
    return true
  }
  private retaliation(u: Unit) {
    return u.lastHitBy && this.state.tick - (u.lastHitAt ?? 0) < HZ * 3
      ? this.ids.get(u.lastHitBy)
      : undefined
  }
  /** Do not spend an entire march firing at an invulnerable commander.
   * Enter the ward unless a friendly has already broken it. A guarding
   * unit stays on its post when the ward lies beyond its leash. */
  private approachWard(u: Unit, enemy: Unit) {
    const a = enemy.assignment
    if (a?.type !== 'boss' || within(u, a.home, SIEGE_RADIUS) || this.assaulting(a.fort)) return false
    if (u.order === 'hold') return true
    if (
      (u.order === 'auto' || u.order === 'guard') &&
      u.anchor &&
      !within(u.anchor, a.home, interceptLimit(u) + SIEGE_RADIUS - 1)
    )
      return false
    if (!this.navigate(u, a.home, SIEGE_RADIUS - 1, true)) this.navigate(u, a.home, SIEGE_RADIUS - 1)
    return true
  }
  private hostilePost(u: Unit) {
    const guard = u.assignment!,
      home = guard.home,
      patrol = guard.type === 'patrol'
    const tether = patrol ? 12 : guard.type === 'boss' ? 6 : 15
    const range = reach(u, this.state)
    const near = this.grid.closest(u, range, 1, false, undefined, !!u.cooldown)
    if (near) {
      this.aim(u, near)
      return
    }
    if ((u.id + this.state.tick) % 5 === 0 || !u.pursue) {
      const danger = this.retaliation(u)
      const t =
        this.grid.closest(u, patrol ? 8 : 11, 1) ??
        (danger && danger.hp > 0 && within(u, danger, 14) ? danger : undefined)
      u.pursue = t && within(home, t, tether + range) ? t.id : 0
    }
    const foe = this.ids.get(u.pursue ?? 0)
    if (foe && foe.hp && within(u, home, tether) && within(foe, home, tether + range)) {
      if (
        this.navigate(
          u,
          foe,
          Math.max(0.6, range - 0.25) + (!DEFS[foe.kind].speed ? DEFS[foe.kind].size * 0.5 : 0),
          true,
        )
      )
        return
    }
    u.pursue = undefined
    if (patrol && guard.route) {
      const next = guard.leg ? home : guard.route
      if (within(u, next, 1.15)) guard.leg = !guard.leg
      else this.navigate(u, next, 1, true)
    } else if (!within(u, home, guard.type === 'boss' ? 1 : 5)) {
      this.navigate(u, home, guard.type === 'boss' ? 0.5 : 4, true)
    }
  }
  private invader(u: Unit) {
    const s = this.state
    if (u.goal >= 0) {
      const field = this.nav.fields[u.goal + 1]
      if (this.nav.dist(u, field) > 0) {
        this.walk(u, this.nav.next(u, field))
        return
      }
      u.goal = -1
    }
    if (u.kind === 'acolyte' && !u.cooldown) {
      let wounded: Unit | undefined
      this.grid.visit(u, 7.2, 2, (a) => {
        if (a !== u && a.hp < a.maxHp && (!wounded || a.hp / a.maxHp < wounded.hp / wounded.maxHp))
          wounded = a
      })
      if (wounded) {
        this.aim(u, wounded)
        return
      }
    }
    if (u.assignment) {
      this.hostilePost(u)
      return
    }
    const home = this.nav.fields[0],
      range = reach(u, s)
    // A unit between blows only needs contact, not a new ranked target.
    const near = this.grid.closest(u, range, 1, false, undefined, !!u.cooldown)
    if (near) {
      u.pressure = (u.pressure ?? 0) + 1
      // Fights can divert a column briefly, but a decoy cannot pin it forever.
      if (u.pressure > HZ * 5) {
        if (u.cooldown && this.nav.dist(u, home) > 0) {
          this.walk(u, this.nav.next(u, home))
          return
        }
        for (let i = 1; i <= this.seats; i++) {
          const heart = this.heart(i)
          if (heart.hp > 0 && edgeDistance2(u, heart) <= sq(range)) {
            this.aim(u, heart)
            return
          }
        }
      }
      if (u.kind === 'sapper' && DEFS[near.kind].speed) {
        let structure: Unit | undefined
        this.grid.visit(u, range + 2, 1, (v) => {
          if (!DEFS[v.kind].speed && edgeDistance2(u, v) <= sq(range)) structure = v
        })
        if (structure) {
          this.aim(u, structure)
          return
        }
      }
      this.aim(u, near)
      return
    }
    // Melee troops cut across a lane to intercept a nearby intruder.
    // Keep pursuit bounded in time, distance and path progress.
    if ((u.pressure ?? 0) < HZ * 5) {
      if ((s.tick + u.id) % 7 === 0) {
        let best = Infinity,
          target = 0
        const danger = this.retaliation(u)
        const here = this.nav.dist(u, home),
          search = Math.max(
            danger ? 9 : 0,
            u.kind === 'hound' ? 7.8 : u.kind === 'sapper' ? 8 : Math.max(6, range + 1.5),
          )
        this.grid.visit(u, search, 1, (t, distance) => {
          const mobile = DEFS[t.kind].speed > 0
          if (!mobile && u.kind !== 'sapper') return
          if (mobile && t !== danger && this.nav.dist(t, home) > here + 2.5) return
          const score = distance + (mobile && u.kind === 'sapper' ? 75 : 0) - (t === danger ? 36 : 0)
          if (score < best) {
            best = score
            target = t.id
          }
        })
        u.pursue = target
      }
      const focus = this.ids.get(u.pursue ?? 0)
      if (focus && focus.hp > 0 && within(focus, u, 9)) {
        u.pressure = (u.pressure ?? 0) + 1
        if (DEFS[focus.kind].speed && this.clearLine(u, focus)) {
          this.walk(u, focus)
          return
        }
        if (
          this.navigate(
            u,
            focus,
            Math.max(0.7, range - 0.22) + (DEFS[focus.kind].speed ? 0 : DEFS[focus.kind].size / 2),
            true,
          )
        )
          return
      }
    }
    // Recover attention between skirmishes, never while a decoy is
    // actively engaging this column.
    if (u.pressure && (!u.pursue || !this.ids.get(u.pursue)?.hp || !within(u, this.ids.get(u.pursue)!, 9)))
      u.pressure = Math.max(0, u.pressure - 2)
    this.walk(u, this.nav.next(u, home))
  }
  private fieldTroop(u: Unit) {
    const s = this.state
    const strict = u.order === 'hold',
      support = supportKind(u.kind)
    const range = reach(u, s),
      heal = u.kind === 'mender'
    if (u.order === 'attack' && !this.ids.get(u.focus)?.hp) {
      u.order = 'guard'
      u.focus = 0
      u.anchor = point(u)
    }
    const focus = u.focus ? this.ids.get(u.focus) : undefined
    const attacking = u.order === 'attack' && focus && !support
    const marching = u.order === 'patrol' || u.order === 'rally' || u.order === 'march'
    if (!u.anchor) u.anchor = point(u)
    if (attacking) {
      if (this.approachWard(u, focus)) return
      if (d2(u, focus) > sq(range + 0.28)) {
        if (!this.navigate(u, focus, range - 0.1)) u.focus = 0
      } else this.aim(u, focus)
      return
    }
    const forced = u.order === 'move' || (u.order === 'attack' && support)
    if (support && u.order === 'attack' && focus && d2(u, focus) > sq(6.3)) {
      this.navigate(u, focus, 6)
      return
    }
    const spot = marching ? (u.chaseOrigin ?? u) : u.anchor
    const danger = this.retaliation(u)
    let target: Unit | undefined
    if (!forced || (support && u.order === 'attack')) {
      if (heal && !u.cooldown) this.healPulse(u)
      const radius = strict
        ? range + 0.3
        : Math.max(interceptRange(u), range + 0.5, !support && danger ? interceptLimit(u) : 0)
      const range2 = range * range,
        leash = interceptLimit(u)
      let best = Infinity
      if (support) {
        this.grid.visit(u, radius, 1, (t, distance) => {
          if (t === u || !t.hp || (!DEFS[t.kind].speed && distance > range2)) return
          if (heal ? t.hp >= t.maxHp : t.shield >= 135) return
          if (distance > range2 && ((!heal && t.hp === t.maxHp && !t.flash) || marching)) return
          if (!marching && distance > range2 && !within(t, spot, leash)) return
          const need = heal ? (t.hp / t.maxHp) * 60 : t.shield * 0.6
          const score = need + (t.flash > 0 ? -20 : 0) + distance * 0.2 + (DEFS[t.kind].speed ? 0 : 12)
          if (score < best) {
            best = score
            target = t
          }
        })
      } else {
        const reach2 = sq(range + 0.3),
          notice2 = sq(Math.max(range + 0.32, interceptRange(u)))
        const specialty = u.kind,
          prior = u.pursue
        const loneHeart = this.seats === 1 ? this.crypt.id : 0
        this.grid.visit(u, radius, 2, (t, distance) => {
          if (!strict && distance > range2 && !within(t, spot, leash)) return
          if (t !== danger && distance > notice2) return
          const vulnerable = t.kind === 'acolyte' || (t.kind === 'herald' && !t.marked && !t.diverted)
          let score = distance + (t.id === prior ? -7 : 0) - (t === danger ? 18 : 0)
          if (t.windup && (loneHeart ? t.target === loneHeart : this.ids.get(t.target)?.kind === 'crypt'))
            score -= 35
          if (distance <= reach2) score -= 65
          if (specialty === 'ranger' && DEFS[t.kind].elite) score -= 90
          if (specialty === 'siege' && t.assignment?.type === 'boss') score -= 250
          if (specialty === 'hexer' && (t.kind === 'bulwark' || vulnerable) && !t.marked) score -= 65
          if (specialty === 'reaper' && t.hp < t.maxHp * 0.3) score -= 13
          if (vulnerable) score -= 9
          if (score < best) {
            best = score
            target = t
          }
        })
      }
    }
    if (support && u.cooldown && marching) target = undefined
    if (target && !support && !strict && this.approachWard(u, target)) {
      u.pursue = target.id
      return
    }
    if (target && within(u, target, range + (support ? 0 : 0.32))) {
      u.pursue = target.id
      if (!heal) this.aim(u, target)
      return
    }
    if (!strict && !forced && target && !u.refit && (!u.fallbackAt || u.fallbackAt <= s.tick)) {
      if (!within(u, spot, interceptLimit(u))) u.fallbackAt = s.tick + HZ
      else if (this.navigate(u, target, range - 0.2, true)) {
        if (marching && !u.chaseOrigin) u.chaseOrigin = point(u)
        u.pursue = target.id
        return
      }
    }
    u.pursue = undefined
    if (strict) return
    if (u.chaseOrigin && marching) {
      if (!within(u, u.chaseOrigin, interceptLimit(u) - 1)) u.fallbackAt = s.tick + HZ * 2
      u.chaseOrigin = undefined
    }
    if (u.dest) {
      const slot = u.formation
      const step = slot && this.clearLine(u, slot) && within(u, slot, 19) ? slot : u.dest
      const arrive = slot && step === slot ? 0.34 : 0.13
      if (!within(u, step, arrive) && this.navigate(u, step, arrive)) return
      if (u.order === 'patrol' && u.patrol) {
        const returning = u.dest.x === u.patrol[1].x && u.dest.y === u.patrol[1].y
        u.dest = point(u.patrol[returning ? 0 : 1])
        u.formation = returning ? undefined : u.lineSlot
      } else {
        u.order = u.order === 'rally' ? 'hold' : 'guard'
        u.anchor = point(u)
        u.dest = null
        u.formation = undefined
      }
      return
    }
    if (!within(u, spot, 0.65)) {
      if (!this.navigate(u, spot, 0.4, true) && !this.navigate(u, spot, 0.4)) u.anchor = point(u)
    }
  }
  private enemy(u: Unit) {
    if (this.state.version >= 5) return this.invader(u)
    if (u.goal >= 0 && this.nav.dist(u, this.nav.fields[u.goal + 1]) === 0) u.goal = -1
    const advance = () => this.walk(u, this.nav.next(u, this.nav.fields[u.goal + 1]))
    if (u.goal >= 0) {
      advance()
      return
    }
    const target = this.grid.closest(u, reach(u, this.state), 1)
    if (!target) {
      advance()
      return
    }
    // A single ranged attacker used to pin a whole wave by shooting a
    // regenerating guard from safety. After five seconds of fighting, push
    // toward the Heart during recovery and prioritize it when in range.
    if (this.state.version >= 2 || this.state.updated) {
      u.pressure = (u.pressure ?? 0) + 1
      if (u.pressure > HZ * 5) {
        if (u.cooldown && this.nav.dist(u, this.nav.fields[0]) > 0) {
          advance()
          return
        }
        if (edgeDistance2(u, this.crypt) <= sq(reach(u, this.state))) {
          this.aim(u, this.crypt)
          return
        }
      }
    }
    this.aim(u, target)
  }
  private aim(u: Unit, target: Unit) {
    if (u.cooldown > 0) return
    u.target = target.id
    u.aimX = target.x
    u.aimY = target.y
    u.facing = angle(u, target)
    u.windup = DEFS[u.kind].windup
  }
  private defend(u: Unit) {
    const d = DEFS[u.kind]
    if (!d.range || d.attack === 'aura' || u.refit) return
    if (
      this.state.version >= 5 &&
      (isTroop(u.kind) ||
        (u === this.hero &&
          (this.state.war || !this.state.tutorial || ['guard', 'march', 'patrol'].includes(u.order))))
    )
      return this.fieldTroop(u)
    if (d.attack === 'mend') {
      if (!u.cooldown) this.healPulse(u)
      return
    }
    const p = u.dest
    if (p) {
      if (u.order === 'rally' && !u.cooldown && isTroop(u.kind) && u.kind !== 'cantor') {
        const threat = this.grid.closest(u, reach(u, this.state), 2)
        if (threat) {
          this.aim(u, threat)
          return
        }
      }
      const f = this.field(p),
        distance = this.nav.dist(u, f)
      const slot = u.formation
      if (slot && distance >= 0 && distance < 20 && this.clearLine(u, slot)) {
        if (dist(u, slot) > 0.18) {
          this.walk(u, slot)
          return
        }
      } else if (distance > 0) {
        this.walk(u, this.nav.next(u, f))
        return
      } else if (distance === 0 && dist(u, p) > 0.12) {
        this.walk(u, p)
        return
      }
      if (distance < 0) this.note('Path blocked')
      u.order = u.order === 'rally' ? 'hold' : 'auto'
      u.dest = null
      u.formation = undefined
    }
    const focus = this.ids.get(u.focus)
    if (focus && d2(u, focus) > sq(reach(u, this.state) + 0.3)) {
      if (d2(u, focus) < 81 && this.clearLine(u, focus)) {
        this.walk(u, focus)
        return
      }
      const cell = { x: Math.floor(focus.x) + 0.5, y: Math.floor(focus.y) + 0.5 }
      const f = this.field(cell)
      this.walk(u, this.nav.next(u, f))
      return
    }
    if (u.cooldown) return
    if (u.priority && aimable(u.kind)) {
      // Acquire once at wind-up. Changing priority never retargets a shot in flight.
      let preferred: Unit | undefined,
        best = Infinity
      this.grid.visit(u, reach(u, this.state) + 0.35, 2, (t) => {
        const score =
          u.priority === 3
            ? (t.kind === 'herald' && !t.marked && !t.diverted ? -10000 : 0) + d2(u, t)
            : u.priority === 2
              ? -t.hp
              : this.nav.dist(t, this.nav.fields[0])
        if (score < best || (score === best && preferred && t.id < preferred.id)) {
          preferred = t
          best = score
        }
      })
      if (preferred) this.aim(u, preferred)
      return
    }
    if (d.attack === 'focus' && !u.priority && u.focusId) {
      const current = this.unitByID(u.focusId)
      if (current && current.hp > 0 && d2(u, current) <= sq(reach(u, this.state) + 0.35)) {
        this.aim(u, current)
        return
      }
    }
    if (!focus && d.attack === 'hunt') {
      let elite: Unit | undefined
      this.grid.visit(u, reach(u, this.state), 2, (t) => {
        if (DEFS[t.kind].elite && (!elite || d2(u, t) < d2(u, elite))) elite = t
      })
      if (elite) {
        this.aim(u, elite)
        return
      }
    }
    if (!focus && !u.priority && d.attack === 'raven') {
      let prey: Unit | undefined
      this.grid.visit(u, reach(u, this.state), 2, (enemy) => {
        if (!prey || enemy.hp < prey.hp) prey = enemy
      })
      if (prey) {
        this.aim(u, prey)
        return
      }
    }
    const target =
      d.attack === 'shield'
        ? this.grid.closest(u, reach(u, this.state), 1, true)
        : (focus ?? this.grid.closest(u, reach(u, this.state), 2))
    if (target) this.aim(u, target)
  }
  private fire(u: Unit) {
    const s = this.state,
      d = DEFS[u.kind],
      t = this.ids.get(u.target)
    const end = { x: u.aimX, y: u.aimY }
    const damage = power(s, u)
    u.lastAction = s.tick
    u.cooldown = interval(s, u) - d.windup
    if (u.ability) {
      u.ability = false
      this.fx('chime', u, end, 12, CHIME.range)
      this.sweep(u, u.facing, CHIME.range, CHIME.angle, chimePower(s, u), 2)
      s.shots.push({
        kind: 'echo',
        ...point(u),
        tx: end.x,
        ty: end.y,
        source: u.id,
        target: 0,
        damage: chimePower(s, u, true),
        due: s.tick + 10,
        radius: CHIME.range,
        angle: u.facing,
        duration: 10,
        hits: [],
      })
      return
    }
    switch (d.attack) {
      case 'revive':
        if (t && t.team === 2 && within(t, u, 8)) {
          this.heal(t, 38)
          this.fx('acolyte', u, t, 12)
        } else if (t && t.team === 1 && edgeDistance2(u, t) <= sq(d.range + 1)) {
          this.hurt(t, damage, u.id)
          this.fx('acolyte', u, t, 10, 0, 1)
        }
        break
      case 'judgment':
        this.fx('inquisitor', u, end, 14, 5.7)
        this.grid.visit(end, 6, 1, (v) => {
          if (Math.abs(end.x - v.x) <= 1.3 || Math.abs(end.y - v.y) <= 1.3) this.hurt(v, damage, u.id)
        })
        break
      case 'quake':
        this.fx('colossus', u, u, 16, 8)
        this.grid.visit(u, 8, 1, (v) => {
          if (d2(u, v) >= 2.35 ** 2) {
            this.hurt(v, damage, u.id)
            if (v.hp > 0) v.stun = Math.max(v.stun, 12)
          }
        })
        break
      case 'demolish':
        this.fx(u.kind, u, end, 12, d.range)
        if (t && edgeDistance2(u, t) <= sq(d.range + 0.9))
          this.hurt(t, damage * (DEFS[t.kind].speed ? 1 : 3), u.id)
        break
      case 'cut':
      case 'spear':
        this.fx(u.kind, u, end, 8, reach(u, this.state))
        if (u === this.hero) {
          const hits = this.sweep(u, u.facing, reach(u, this.state) + 0.48, 2.3, damage, 2)
          if (hits && u.path === 1) this.heal(u, 15, u.id)
        } else if (t && edgeDistance2(u, t) <= sq(reach(u, this.state) + 0.9)) {
          this.hurt(t, damage, u.id)
          if (t.kind === 'fence' && t.path === 1) this.hurt(u, 26, t.id)
          if (d.attack === 'spear' && !DEFS[t.kind].elite) t.stun = 7
        }
        break
      case 'burn': {
        const radius = u.path === 0 ? 3.8 : 2.5
        const center = t ?? end
        this.fx('pyre', u, center, 12, radius)
        this.grid.visit(center, radius, 2, (enemy) => {
          this.hurt(enemy, damage, u.id)
          if (!enemy.hp) return
          const heat = burnPower(s, u)
          if (s.ledger && heat >= (enemy.fire ?? 0)) enemy.fireOwner = u.id
          enemy.fire = Math.max(enemy.fire ?? 0, heat)
          const ticks = (u.path === 1 ? 6 : 3) * HZ
          if (!enemy.fireTicks) enemy.fireTicks = ticks
          else enemy.fireTicks = Math.max(enemy.fireTicks, ticks - HZ + (enemy.fireTicks % HZ || HZ))
        })
        break
      }
      case 'peal': {
        const radius = reach(u, s) + 0.35
        this.grid.visit(u, radius, 2, (enemy) =>
          this.hurt(enemy, damage * (enemy.diverted ? (u.path === 1 ? 3 : 2) : 1), u.id),
        )
        this.fx('organ', u, u, 16, radius)
        break
      }
      case 'focus': {
        if (t && t.hp > 0 && d2(t, u) <= sq(reach(u, s) + 1)) {
          u.focusTicks = u.focusId === t.id ? Math.min(beamMax(u), (u.focusTicks ?? 0) + 1) : 0
          u.focusId = t.id
          this.fx('lens', u, t, 8, 0, u.focusTicks)
          this.hurt(
            t,
            Math.round(damage * (1 + 0.35 * u.focusTicks) * (u.path === 1 && DEFS[t.kind].elite ? 1.6 : 1)),
            u.id,
          )
        } else {
          u.focusId = 0
          u.focusTicks = 0
        }
        break
      }
      case 'raven': {
        const prey: Unit[] = []
        this.grid.visit(u, reach(u, s) + 0.35, 2, (v) => prey.push(v))
        prey.sort((a, b) => a.hp - b.hp || a.id - b.id)
        if (t && t.hp > 0 && !prey.slice(0, 1).includes(t) && prey.includes(t))
          prey.splice(0, 0, ...prey.splice(prey.indexOf(t), 1))
        for (const enemy of prey.slice(0, ravenCount(u))) {
          const n = damage * (u.path === 1 && enemy.hp < enemy.maxHp * 0.5 ? 2 : 1)
          this.project(u, enemy, n, Math.max(6, Math.ceil((dist(u, enemy) * HZ) / 17)), 0.3, enemy.id)
        }
        break
      }
      case 'hex': {
        const target = t ?? end
        const mark = (enemy: Unit) => {
          this.hurt(enemy, damage, u.id)
          if (enemy.hp <= 0) return
          enemy.marked = Math.max(enemy.marked ?? 0, hexPower(u))
          enemy.markTicks = (u.level > 1 ? 6 : 4) * HZ
        }
        if (u.path === 1) this.grid.visit(target, 2.6, 2, mark)
        else if (t) mark(t)
        this.fx('hexer', u, target, 12, u.path === 1 ? 2.6 : 0.75)
        break
      }
      case 'execute': {
        const radius = reach(u, s) + 0.6
        this.fx('reaper', u, end, 11, radius)
        this.grid.visit(u, radius, 2, (enemy) => {
          const delta = angle(u, enemy) - u.facing
          if (Math.cos(delta) < -0.18) return
          const kill = !DEFS[enemy.kind].elite && enemy.hp <= enemy.maxHp * (u.path === 0 ? 0.35 : 0.2)
          this.hurt(enemy, kill ? (enemy.hp + enemy.shield) * (enemy.banner ? 2 : 1) : damage, u.id)
          if (!enemy.hp && u.path === 1) this.heal(u, 35, u.id)
        })
        break
      }
      case 'chargeLance': {
        const charged = (u.gallop ?? 0) >= rideLength(u) - 1e-5
        const length = reach(u, s) + (charged ? 2.7 : 0.6)
        const x = cos(u.facing),
          y = sin(u.facing)
        const power = damage * (charged ? (u.path === 0 ? 4 : 3) : 1)
        this.fx('rider', u, { x: u.x + x * length, y: u.y + y * length }, 9, length, Number(charged))
        if (charged) u.gallop = 0
        this.grid.visit(u, length, 2, (v) => {
          const dx = v.x - u.x,
            dy = v.y - u.y
          if (dx * x + dy * y < 0 || Math.abs(dx * y - dy * x) > (charged ? 1 : 0.68)) return
          this.hurt(v, power, u.id)
          if (charged && u.path === 1 && !DEFS[v.kind].elite) v.stun = Math.max(v.stun, 24)
        })
        break
      }
      case 'hunt': {
        const fireAt = (enemy: Unit, k: number) => {
          const amount = Math.round(damage * k * (u.path === 0 && DEFS[enemy.kind].elite ? 2 : 1))
          this.project(u, enemy, amount, Math.max(3, Math.ceil((dist(u, enemy) * HZ) / 28)), 0.4, enemy.id)
        }
        if (t) {
          fireAt(t, 1)
          if (u.path === 1) {
            const other = this.grid.closest(u, reach(u, this.state), 2, false, [t])
            if (other) fireAt(other, 0.65)
          }
        }
        break
      }
      case 'crush': {
        let hit = false
        this.grid.visit(u, reach(u, this.state) + 0.35, 2, (enemy) => {
          this.hurt(enemy, damage, u.id)
          hit = true
          if (u.path === 0 && !DEFS[enemy.kind].elite) enemy.stun = Math.max(enemy.stun, 8)
        })
        if (u.path === 1 && hit) this.protect(u, 42, u.id)
        this.fx('warden', u, u, 12, reach(u, this.state) + 0.35)
        break
      }
      case 'frost': {
        const radius = blastRadius(u)
        this.fx('frost', u, end, 14, radius)
        this.grid.visit(end, radius, 2, (enemy) => {
          this.hurt(enemy, damage, u.id)
          this.freeze(enemy, chill(u), u.path === 0 ? 60 : 40)
        })
        break
      }
      case 'bolt': {
        const r = reach(u, this.state) + 2
        const to = { x: u.x + cos(u.facing) * r, y: u.y + sin(u.facing) * r }
        this.project(u, to, damage, Math.ceil((r * HZ) / 30), 0.8)
        break
      }
      case 'arrow':
        this.project(u, end, damage, Math.max(3, Math.ceil((dist(u, end) * HZ) / 19)), 0.6)
        break
      case 'lob':
        this.project(u, end, damage, 16, blastRadius(u))
        break
      case 'shield':
        this.project(u, end, damage, 9, 0.5)
        if (u.path === 0 && t) {
          const ally = this.grid.closest(u, reach(u, this.state), 1, true, [t])
          if (ally) this.project(u, ally, damage, 9, 0.5, ally.id)
        }
        break
      case 'arc': {
        const points: Point[] = []
        let head = t
        for (let i = 0; i < jumps(u) && head; i++) {
          this.hurt(head, damage, u.id)
          if (u.path === 1) this.freeze(head, chill(u), 40)
          points.push(point(head))
          head = this.grid.closest(head, 4.25, 2, false, points)
        }
        this.fx('wisp', u, end, 9, 0, 0, points)
        break
      }
      case 'sun':
        this.fx(u.kind, u, end, 12, 3.4)
        this.grid.visit(end, 3.4, 1, (v) => this.hurt(v, damage, u.id))
        break
      case 'charge': {
        const r = reach(u, this.state) + 1
        this.project(u, { x: u.x + cos(u.facing) * r, y: u.y + sin(u.facing) * r }, damage, 10, 1.55)
        u.stun = 10
        break
      }
      case 'banner':
        this.project(u, end, damage, 16, reach(u, this.state) + 1)
        break
    }
  }
  private sweep(p: Point, a: number, r: number, width: number, damage: number, team: number) {
    let hits = 0
    this.grid.visit(p, r, team, (t) => {
      const delta = angle(p, t) - a
      const f = Math.atan2(Math.sin(delta), Math.cos(delta))
      if (Math.abs(f) <= width / 2) {
        hits++
        this.hurt(t, damage, (p as Unit).id ?? (p as Shot).source)
      }
    })
    return hits
  }
  private project(u: Unit, b: Point, damage: number, duration: number, radius: number, target = u.target) {
    const kind = u.kind === 'siege' ? 'siege' : (PROJECTILE[DEFS[u.kind].attack] ?? u.kind)
    this.fx(kind, u, b, duration, radius, kind === 'ranger' || kind === 'roost' ? target : 0)
    this.state.shots.push({
      kind,
      ...point(u),
      tx: b.x,
      ty: b.y,
      damage,
      due: this.state.tick + duration,
      target,
      ...(kind === 'ballista' && u.path === 0 ? { maxHits: pierces(u) } : {}),
      ...(kind === 'siege' ? { siege: u.path === 0 ? 3 : 2 } : {}),
      ...(kind === 'cantor' && u.path === 1 ? { healing: 45 } : {}),
      source: u.id,
      radius,
      angle: u.facing,
      duration,
      hits: [],
    })
  }
  /** Sweep the portion actually traversed this tick. A shot never re-hits
   * the same unit, even across a checkpoint or if the target turns around. */
  private advance(p: Shot) {
    const fraction = 1 - (p.due - this.state.tick) / p.duration
    if (p.kind === 'marshal') {
      const r = p.radius * fraction
      this.grid.visit(p, r + 3, 1, (t) => {
        if (p.hits.includes(t.id)) return
        const a = angle(p, t) - p.angle
        const distance = Math.sqrt(edgeDistance2(p, t))
        if (
          distance <= r &&
          distance >= r - p.radius / p.duration - 0.35 &&
          bannerHit(Math.atan2(Math.sin(a), Math.cos(a)))
        ) {
          p.hits.push(t.id)
          this.hurt(t, p.damage, p.source)
        }
      })
      return
    }
    const charge = p.kind === 'captain'
    if (!charge && (p.kind !== 'ballista' || p.hits.length >= (p.maxHits ?? 4))) return
    const x = cos(p.angle),
      y = sin(p.angle)
    const length = Math.hypot(p.tx - p.x, p.ty - p.y),
      end = length * fraction,
      start = end - length / p.duration
    const center = { x: p.x + x * end, y: p.y + y * end }
    if (charge) {
      const u = this.ids.get(p.source)
      if (!u) return
      this.walk(u, center, 18)
    }
    // Sort only the contacts in this short segment so a shield actually
    // protects the soldier standing behind it, independent of insertion ID.
    const contacts: { unit: Unit; along: number }[] = []
    this.grid.visit(center, charge ? 5 : 3.3, charge ? 1 : 2, (t) => {
      if ((!charge && p.hits.length >= (p.maxHits ?? 4)) || p.hits.includes(t.id)) return
      const dx = t.x - p.x,
        dy = t.y - p.y,
        along = dx * x + dy * y
      const pad = DEFS[t.kind].speed ? 0.23 : DEFS[t.kind].size * 0.5
      if (along < start - pad || along > end + pad || Math.abs(dx * y - dy * x) > p.radius) return
      if (charge || !this.state.council) {
        p.hits.push(t.id)
        this.hurt(t, p.damage, p.source)
      } else contacts.push({ unit: t, along })
    })
    for (const { unit } of contacts.sort((a, b) => a.along - b.along || a.unit.id - b.unit.id)) {
      if (p.hits.length >= (p.maxHits ?? 4)) break
      p.hits.push(unit.id)
      if (unit.kind === 'bulwark' && !unit.marked) {
        this.hurt(unit, Math.max(1, Math.round(p.damage * 0.3)), p.source)
        p.maxHits = p.hits.length
        this.fx('block', unit, unit, 9)
        const bolt = this.state.effects.find(
          (e) => e.kind === 'ballista' && e.source === p.source && e.age < e.duration,
        )
        if (bolt) bolt.age = bolt.duration
        break
      }
      this.hurt(unit, p.damage, p.source)
    }
  }
  private impact(p: Shot) {
    const t = this.ids.get(p.target),
      end = { x: p.tx, y: p.ty }
    switch (p.kind) {
      case 'roost':
      case 'ranger':
        if (t && t.hp > 0) this.hurt(t, p.damage, p.source)
        break
      case 'archer':
        if (t && d2(t, end) < sq(1.5)) this.hurt(t, p.damage, p.source)
        break
      case 'siege':
      case 'mortar':
        this.fx('hit', end, end, 11, p.radius)
        this.grid.visit(end, p.radius, 2, (v) =>
          this.hurt(v, p.damage * (DEFS[v.kind].elite ? (p.siege ?? 1) : 1), p.source),
        )
        break
      case 'cantor':
        if (t && t.hp > 0) {
          this.protect(t, p.damage, p.source)
          if (p.healing) this.heal(t, p.healing, p.source)
        }
        break
      case 'echo':
        this.fx('echo', p, end, 11, p.radius)
        this.sweep(p, p.angle, p.radius, CHIME.angle, p.damage, 2)
        break
    }
  }

  private freeze(u: Unit, percent: number, ticks: number) {
    const amount = DEFS[u.kind].elite ? percent / 2 : percent
    if (u.hp <= 0 || (u.slowed ?? 0) > amount) return
    u.slowed = amount
    u.slowUntil = this.state.tick + ticks
  }
  private protect(u: Unit, gain: number, from: number) {
    const shield = Math.min(150, u.shield + gain),
      row = this.state.ledger?.rows[from]
    if (row) row.shield += shield - u.shield
    u.shield = shield
  }
  private heal(u: Unit, value: number, from = 0) {
    if (u.hp <= 0 || u.hp >= u.maxHp) return
    const amount = Math.min(u.maxHp - u.hp, value)
    const row = this.state.ledger?.rows[from]
    if (row) row.healing += amount
    u.hp += amount
    this.fx('heal', u, u, 15, 0, amount)
  }
  private healPulse(u: Unit) {
    const wounded: Unit[] = []
    this.grid.visit(u, reach(u, this.state), 1, (t) => {
      if (t.hp < t.maxHp) wounded.push(t)
    })
    if (!wounded.length) {
      u.cooldown = 6
      return
    }
    wounded.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp || a.id - b.id)
    const allies = wounded.slice(0, pulses(u))
    u.cooldown = interval(this.state, u)
    u.lastAction = this.state.tick
    this.fx('well', u, u, 17, reach(u, this.state), 0, allies.map(point))
    for (const ally of allies) this.heal(ally, power(this.state, u), u.id)
  }
  private support() {
    const s = this.state
    const pulse = s.tick % HZ === 0
    if (s.eclipse) {
      for (const t of s.units) if (t.banner) t.banner = 0
      for (const source of s.units)
        if (source.kind === 'herald' && source.hp > 0 && !source.diverted && !source.marked) {
          this.grid.visit(source, STANDARD_RANGE, 2, (ally) => {
            if (ally.kind !== 'herald' && !DEFS[ally.kind].elite && !ally.diverted && !ally.marked)
              ally.banner = source.id
          })
        }
    }
    for (const u of s.units) {
      if (u.slowUntil !== undefined && s.tick >= u.slowUntil) {
        u.slowUntil = undefined
        u.slowed = undefined
      }
      if (u.team === 2 && s.council) {
        if (u.markTicks && --u.markTicks === 0) u.marked = 0
        if (u.fireTicks && u.fire) {
          u.fireTicks--
          if (u.fireTicks % HZ === 0) {
            this.hurt(u, u.fire, u.fireOwner)
            this.fx('blaze', u, u, 9)
          }
          if (!u.fireTicks) u.fire = 0
        }
      }
      if (u.team !== 1) continue
      if (u.auras) u.auras = 0
      if (u.boost) u.boost = 0
      if (pulse && u.hp > 0 && s.songs?.[1]) this.heal(u, 10)
      if (pulse && u.hp > 0 && s.war?.captured[1] && DEFS[u.kind].speed) this.heal(u, 5)
    }
    if (pulse)
      this.forPlayers(() => {
        if (this.crypt.path === 1) this.heal(this.crypt, 10, this.crypt.id)
      })
    if (s.council)
      for (const source of s.units)
        if (source.hp > 0 && !source.refit && source.bond !== undefined) {
          const flag = 1 << source.bond
          this.grid.visit(source, bondRadius(s, source), 1, (u) => {
            u.auras = (u.auras ?? 0) | flag
          })
        }
    // Do not compound auras. The largest nearby beacon supplies the bonus.
    for (const source of s.units)
      if (source.hp > 0 && source.kind === 'beacon' && !source.refit) {
        const bonus = power(this.board(source.owner), source)
        this.grid.visit(source, reach(source, this.board(source.owner)), 1, (t) => {
          if (['shield', 'mend', 'aura', 'none'].includes(DEFS[t.kind].attack)) return
          t.boost = Math.max(bonus, t.boost ?? 0)
        })
      }
    if (s.songs) for (let i = 0; i < s.songs.length; i++) if (s.songs[i] > 0) s.songs[i]--
  }
  private income() {
    const s = this.state
    const { rate, heart, hearths } = this.economy()
    const row = s.ledger?.rows[this.crypt.id]
    if (row) row.bone += Math.min(rate, heart)
    let rest = Math.max(0, rate - heart - hearths)
    for (const u of s.units) {
      if (!this.owns(u) || !(u.kind === 'vault' || (u.kind === 'outpost' && u.linked)) || u.hp <= 0) continue
      const gain = Math.min(rest, incomeFrom(u, s.version))
      if (!gain) continue
      const source = s.ledger?.rows[u.id]
      if (source) source.bone += gain
      rest -= gain
      this.fx('income', u, u, 18, 0, gain)
    }
    s.bone += rate
    s.stats.earned += rate
  }
  private homePoint() {
    const c = this.crypt.hp ? this.crypt : (this.hearts()[0] ?? this.crypt)
    for (let r = 3; r < 16; r++)
      for (let i = 0; i < 8 * r; i++) {
        const a = (i * Math.PI) / (4 * r)
        const p = { x: Math.floor(c.x + cos(a) * r) + 0.5, y: Math.floor(c.y + sin(a) * r) + 0.5 }
        if (this.openGround(p)) return p
      }
    return this.world.gates[0]!
  }
  private spawn(kind: Kind, p: Point) {
    const u = this.add(kind, p, 2)
    const jitter = { x: p.x + (this.random() - 0.5) * 2.6, y: p.y + (this.random() - 0.5) * 2.6 }
    if (this.nav.dist(jitter, this.nav.fields[0]!) >= 0) {
      u.px = u.x = jitter.x
      u.py = u.y = jitter.y
    }
    if (this.state.war) u.invading = true
    this.state.stats.spawned++
    return u
  }
  private clean() {
    const s = this.state
    let i = 0
    for (const u of s.units) if (u.hp > 0 || u.id <= this.seats * 2) s.units[i++] = u
    s.units.length = i
  }
  step(): void {
    if (this.player !== 1) {
      this.onBoard(1, () => this.step())
      return
    }
    const s = this.state
    if (s.status === 'won' || s.status === 'lost') return
    ++s.tick
    if (this.exploring) {
      this.surveyTick()
      return
    }
    if (s.tick % HZ === 0 && !s.tutorial) this.forPlayers(() => this.income())
    for (const a of this.views) {
      if (a.chime) a.chime--
      if (a.council?.warp) a.council.warp--
    }
    if (s.council) for (const u of s.units) if (u.refit) u.refit--
    if (s.lockout) s.lockout--
    for (let i = 0; i < 3; i++) if (s.bells[i]!) s.bells[i]!--
    this.forPlayers(() => {
      const a = this.state
      if (a.reform && --a.reform === 0) {
        const h = this.hero,
          p = this.homePoint()
        h.x = h.px = p.x
        h.y = h.py = p.y
        h.hp = h.maxHp
        if (s.version >= 5) {
          h.anchor = point(h)
          h.pursue = undefined
        }
        this.fx('reform', h, h, 21)
      }
    })
    if (s.status === 'prep' && !s.tutorial && --s.countdown <= 0) this.start()
    while (s.spawns.length && s.spawns[0]!.at <= s.tick) {
      const spawn = s.spawns.shift()!
      this.spawn(spawn.kind, this.world.gates[spawn.gate]!)
    }
    let i = 0
    for (const e of s.effects) if (++e.age < e.duration) s.effects[i++] = e
    s.effects.length = i
    this.grid.reset(s.units)
    if (s.version >= 2 || s.updated) this.support()
    for (const u of s.units) {
      u.px = u.x
      u.py = u.y
      u.moving = false
    }
    i = 0
    for (const shot of s.shots) {
      this.advance(shot)
      if (shot.due <= s.tick) this.impact(shot)
      else s.shots[i++] = shot
    }
    s.shots.length = i
    for (const u of s.units) {
      if (u.hp <= 0) continue
      if (u.flash) u.flash--
      if (u.stun) {
        u.stun--
        continue
      }
      if (u.cooldown) u.cooldown--
      if (u.owner > 1) this.selectSeat(u.owner)
      if (u.windup) {
        if (--u.windup === 0) this.fire(u)
      } else if (u.team === 2) this.enemy(u)
      else if (u === this.hero && this.state.jobs.length) this.work(this.state.jobs[0])
      else if (commandPost(u)) this.recruiting(u)
      else this.defend(u)
      if (this.player !== 1) this.selectSeat(1)
    }
    for (const u of s.units)
      if (u.hp > 0 && (u.team === 2 || (isTroop(u.kind) && (s.version < 5 || u.order !== 'hold')))) {
        this.grid.separate(u, this.nav.blocked, this.world.n)
      }
    this.clean()
    if (s.stress) {
      this.replenish()
      return
    }
    if (s.war) {
      if (s.tick % 4 === 0) this.exploreSites()
      this.sight!.refresh(s.units)
    }
    if (
      s.status === 'wave' &&
      !s.spawns.length &&
      !s.units.some((u) => u.team === 2 && (!s.war || u.invading))
    ) {
      s.stats.cleared = s.wave
      s.status = !s.war && s.wave === WAVES.length ? 'won' : 'prep'
      s.countdown = 400
      if (s.council) {
        for (const a of this.views) a.council!.redraws = 0
      } else s.echo += 2 + s.units.filter((u) => u.kind === 'vault' && u.path === 1).length
      const reward = s.council ? 30 : 20
      this.grant(reward)
    }
  }
  stress(count: number, clustered: boolean) {
    const s = this.state,
      c = this.crypt
    s.status = 'wave'
    s.wave = 10
    s.stress = { count, clustered }
    s.tutorial = false
    s.bone = 12000
    if (!s.council) s.echo = 300
    s.spawns = []
    let placed = 0
    for (let r = 5; placed < 30 && r <= 28; r += 4)
      for (let i = 0; i < r * 1.8 && placed < 30; i++) {
        const a = (i * 2 * Math.PI) / Math.ceil(1.8 * r)
        const p = { x: c.x + Math.round(r * Math.cos(a)), y: c.y + Math.round(r * Math.sin(a)) }
        if (this.nav.check(p, 2, this.hero)) continue
        this.add(TOWERS[placed % TOWERS.length], p)
        this.nav.set(p, 2, true)
        placed++
      }
    this.paths.clear()
    for (let i = 0; i < 40; i++) {
      const p = this.nearCrypt(5, 12)
      this.add(TROOPS[i % TROOPS.length], p)
    }
    this.replenish()
  }
  private nearCrypt(min: number, max: number) {
    const c = this.crypt
    for (let i = 0; i < 80; i++) {
      const r = min + (max - min) * this.random(),
        a = this.random() * Math.PI * 2
      const p = { x: c.x + cos(a) * r, y: c.y + sin(a) * r }
      if (this.nav.dist(p, this.nav.fields[0]!) >= 0) return p
    }
    return this.homePoint()
  }
  private replenish() {
    const s = this.state
    const { count, clustered } = s.stress!
    let active = 0
    for (const u of s.units) if (u.team === 2) active++
    for (let i = active; i < count; i++) {
      const p = clustered || i % 4 === 0 ? this.nearCrypt(6, clustered ? 22 : 18) : this.world.gates[i % 8]!
      this.spawn(
        s.stats.spawned % 109 === 0
          ? 'captain'
          : s.stats.spawned % 7 === 6
            ? 'bulwark'
            : s.stats.spawned % 5
              ? 'knight'
              : 'archer',
        p,
      )
    }
  }
}

/** Two single-linked bucket lists per cell. No map allocations in range queries. */
class Grid {
  private width: number
  private heads: Int32Array
  private links = new Int32Array(64)
  private footprints = new Uint8Array(64)
  private units: Unit[] = []
  constructor(size: number) {
    this.width = Math.ceil(size / 4)
    this.heads = new Int32Array(this.width * this.width * 2)
  }
  reset(units: Unit[]) {
    this.units = units
    if (this.links.length < units.length) {
      this.links = new Int32Array(units.length * 2)
      this.footprints = new Uint8Array(this.links.length)
    }
    this.heads.fill(-1)
    for (let i = 0; i < units.length; i++) {
      const u = units[i]!
      if (u.hp <= 0) continue
      const bucket = (Math.floor(u.y / 4) * this.width + Math.floor(u.x / 4)) * 2 + u.team - 1
      const def = DEFS[u.kind]
      this.footprints[i] = def.speed ? 0 : def.size
      this.links[i] = this.heads[bucket]!
      this.heads[bucket] = i
    }
  }
  separate(u: Unit, blocked: Uint8Array, n: number) {
    const w = this.width
    const x0 = Math.max(0, Math.floor((u.x - 1) / 4)),
      x1 = Math.min(w - 1, Math.floor((u.x + 1) / 4))
    const y0 = Math.max(0, Math.floor((u.y - 1) / 4)),
      y1 = Math.min(w - 1, Math.floor((u.y + 1) / 4))
    let budget = 14,
      vx = 0,
      vy = 0
    for (let y = y0; y <= y1 && budget > 0; y++)
      for (let x = x0; x <= x1 && budget > 0; x++) {
        for (let i = this.heads[(y * w + x) * 2 + u.team - 1]!; i >= 0 && budget-- > 0; i = this.links[i]!) {
          const v = this.units[i]!
          if (u === v || v.hp <= 0) continue
          const dx = u.x - v.x,
            dy = u.y - v.y,
            dd = dx * dx + dy * dy
          if (dd >= 1) continue
          if (dd < 0.00001) {
            vx += u.id > v.id ? 0.12 : -0.12
            vy += u.id % 2 ? 0.08 : -0.08
            continue
          }
          const f = (1 / Math.sqrt(dd) - 1) * 0.25
          vx += dx * f
          vy += dy * f
        }
      }
    if (!vx && !vy) return
    const k = Math.min(1, 0.132 / Math.sqrt(vx * vx + vy * vy))
    const x = u.x + vx * k,
      y = u.y + vy * k
    if (x >= 0 && x < n && y >= 0 && y < n && !blocked[(y | 0) * n + (x | 0)]) {
      u.x = x
      u.y = y
    }
  }
  visit(p: Point, r: number, team: number, callback: (u: Unit, distanceSquared: number) => void) {
    const r2 = r * r,
      px = p.x,
      py = p.y
    const w = this.width,
      x0 = Math.max(0, Math.floor((p.x - r - 1) / 4)),
      x1 = Math.min(w - 1, Math.floor((p.x + r + 1) / 4))
    const y0 = Math.max(0, Math.floor((p.y - r - 1) / 4)),
      y1 = Math.min(w - 1, Math.floor((p.y + r + 1) / 4))
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        let budget = 80
        for (let i = this.heads[(y * w + x) * 2 + team - 1]!; i >= 0 && budget-- > 0; i = this.links[i]!) {
          const u = this.units[i]!
          if (u.hp <= 0) continue
          const dx = px - u.x,
            dy = py - u.y,
            distance = dx * dx + dy * dy
          if (distance <= r2) callback(u, distance)
        }
      }
  }
  closest(p: Point, r: number, team: number, shield = false, skip?: Point[], first = false) {
    const w = this.width,
      pad = team === 1 ? 2.8 : 0.35,
      range = r + pad
    const x0 = Math.max(0, Math.floor((p.x - range) / 4)),
      x1 = Math.min(w - 1, Math.floor((p.x + range) / 4))
    const y0 = Math.max(0, Math.floor((p.y - range) / 4)),
      y1 = Math.min(w - 1, Math.floor((p.y + range) / 4))
    let best: Unit | undefined
    const strike2 = sq(r + 0.35),
      base2 = sq(r),
      px = p.x,
      py = p.y
    let min = Infinity
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        let budget = 48
        for (let i = this.heads[(y * w + x) * 2 + team - 1]!; i >= 0 && budget-- > 0; i = this.links[i]!) {
          const u = this.units[i]!
          if (u === p || u.hp <= 0 || (shield && u.shield >= 135) || skip?.some((pos) => d2(pos, u) < 0.001))
            continue
          const size = this.footprints[i]
          const dx = px - u.x,
            dy = py - u.y
          const v = !size
            ? dx * dx + dy * dy
            : sq(Math.max(0, Math.abs(dx) - size / 2)) + sq(Math.max(0, Math.abs(dy) - size / 2))
          if (v > (size ? base2 : strike2)) continue
          if (first) return u
          const score = shield ? u.shield * 2 + v - (u.flash ? 80 : 0) : v
          if (score < min) {
            min = score
            best = u
          }
        }
      }
    return best
  }
}
