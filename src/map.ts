/** Deterministic cemetery geometry. Coordinates are measured from the north-west
 * corner of the playable square. Objects are centered, including even footprints. */
export type Point = { x: number; y: number }
export interface World {
  frontier?: import('./frontier').FrontierMap
  zone?: Uint8Array
  horizontalDecks?: boolean
  n: number
  seed: string
  code: string
  version: number
  family: string
  terrain: Uint8Array
  road: Uint8Array
  reserved: Uint8Array
  sites: Point[]
  bells: Point[]
  approaches: Point[]
  gates: Point[]
  outposts: Point[]
  attempts: number
  fallback: boolean
  share: number
}
export const GENERATOR_VERSION = 1
export const FOOTPRINT = { crypt: 4, tower: 2, vault: 3, fence: 1 } as const
export const BASE_BELL_RANGE = 72
export const CITADEL_BUFFER = 14
export const GRAND_ENEMY_SPEED = 1.25
const cryptHalf = FOOTPRINT.crypt / 2
// All adjacent orthogonal cells but no diagonal-only corner cells.
const cryptRange = Math.hypot(cryptHalf + 0.5, cryptHalf - 0.5) + 1e-6
export const FAMILIES = ['Looped Cloisters', 'Ravine Crossings', 'Burial Terraces'] as const
export const LAND = { Wall: 1, Cypress: 2, Headstone: 3, Water: 4, Hedge: 5, Bell: 6, Cliff: 7 } as const
export function parseCode(code: string): { n: number; seed: string; conquest?: boolean } | null {
  const match = /^G[HC]1-([SG])-(.+)$/i.exec(code.trim())
  if (!match) return null
  try {
    return {
      n: match[1].toUpperCase() === 'S' ? 192 : 256,
      seed: decodeURIComponent(match[2]),
      ...(/^GC/i.test(code.trim()) ? { conquest: true } : {}),
    }
  } catch {
    return null
  }
}
export function mapCode(n: number, seed: string) {
  return 'GH' + GENERATOR_VERSION + '-' + (n === 192 ? 'S' : 'G') + '-' + encodeURIComponent(seed)
}
export function hash(seed: string) {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  return (h ^ (h >>> 16)) >>> 0
}
export function stream(s: number) {
  return () => {
    let t = (s = (s + 0x6d2b79f5) | 0)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export function cell(n: number, p: Point) {
  return Math.floor(p.y) * n + Math.floor(p.x)
}
export function center(n: number, i: number) {
  return { x: (i % n) + 0.5, y: ((i / n) | 0) + 0.5 }
}
function span(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}
function align(p: Point, size: number) {
  return { x: Math.round(p.x - size / 2), y: Math.round(p.y - size / 2) }
}
function stamp(mask: Uint8Array, n: number, p: Point, size: number, value = 1) {
  const { x, y } = align(p, size)
  const left = Math.max(x, 0),
    right = Math.min(x + size, n)
  for (let j = Math.max(0, y); j < Math.min(n, y + size); j++) mask.fill(value, j * n + left, j * n + right)
}
/** Flood from an approach rather than the raw map edge so tiny islands cannot
 * inflate the buildable count. A diagonal cannot cross a sealed orthogonal pair. */
export function flood(blocked: Uint8Array, n: number, start: number, seen: Uint8Array, q: Int32Array) {
  seen.fill(0)
  if (blocked[start]) return
  q[0] = start
  seen[start] = 1
  let end = 1
  for (let i = 0; i < end; i++) {
    const a = q[i],
      x = a % n
    if (x && !seen[a - 1] && !blocked[a - 1]) seen[(q[end++] = a - 1)] = 2
    if (x < n - 1 && !seen[a + 1] && !blocked[a + 1]) seen[(q[end++] = a + 1)] = 3
    if (a >= n && !seen[a - n] && !blocked[a - n]) seen[(q[end++] = a - n)] = 4
    if (a < blocked.length - n && !seen[a + n] && !blocked[a + n]) seen[(q[end++] = a + n)] = 5
  }
}
/** Given a reachable footprint, a contiguous open apron proves that every
 * incoming route can bypass the new building without another flood. */
function bypass(blocked: Uint8Array, n: number, x: number, y: number, size: number) {
  if (!x || !y || x + size >= n || y + size >= n) return false
  let i = (y - 1) * n + x - 1
  let prev = blocked[i],
    runs = 0
  for (let side = 0; side < 4; side++) {
    const step = side === 0 ? 1 : side === 1 ? n : side === 2 ? -1 : -n
    for (let j = 0; j <= size; j++) {
      i += step
      if (prev && !blocked[i] && ++runs > 1) return false
      prev = blocked[i]
    }
  }
  return true
}
function entrances(n: number, home: Point) {
  const doors: number[] = []
  for (let i = -cryptHalf; i < cryptHalf; i++) {
    doors.push(
      (home.y - cryptHalf - 1) * n + home.x + i,
      (home.y + cryptHalf) * n + home.x + i,
      (home.y + i) * n + home.x - cryptHalf - 1,
      (home.y + i) * n + home.x + cryptHalf,
    )
  }
  return doors
}
/** For the few remaining ambiguous footprints, prove a short replacement
 * path between the cut ends of the original tree. A miss requires a full
 * recheck, never an assumption that a longer bypass is impossible. */
function replacement(
  i: number,
  n: number,
  blocked: Uint8Array,
  witness: Uint8Array,
  q: Int32Array,
  seen: Uint8Array,
) {
  const x = i % n,
    y = (i / n) | 0
  const x0 = Math.max(0, x - 7),
    x1 = Math.min(n - 1, x + 8),
    y0 = Math.max(0, y - 7) * n,
    y1 = Math.min(n - 1, y + 8) * n
  const ends = [i - n, i - n + 1, i + n + n, i + n + n + 1]
  if (x > 0) ends.push(i - 1, i + n - 1)
  if (x + 2 < n) ends.push(i + 2, i + n + 2)
  const start = ends.find((j) => witness[j])
  if (start === undefined) return false
  blocked[i] = blocked[i + 1] = blocked[i + n] = blocked[i + n + 1] = 8
  let end = 1
  seen[(q[0] = start)] = 1
  for (let j = 0; j < end; j++) {
    const a = q[j],
      u = a % n
    if (u > x0 && !seen[a - 1] && !blocked[a - 1]) seen[(q[end++] = a - 1)] = 1
    if (u < x1 && !seen[a + 1] && !blocked[a + 1]) seen[(q[end++] = a + 1)] = 1
    if (a >= y0 + n && !seen[a - n] && !blocked[a - n]) seen[(q[end++] = a - n)] = 1
    if (a < y1 && !seen[a + n] && !blocked[a + n]) seen[(q[end++] = a + n)] = 1
  }
  const ok = ends.every((j) => !witness[j] || seen[j])
  for (let j = 0; j < end; j++) seen[q[j]] = 0
  blocked[i] = blocked[i + 1] = blocked[i + n] = blocked[i + n + 1] = 0
  return ok
}

/** Union of legal tower footprints. One spanning tree proves every placement
 * off its routes. Where a route intersects the footprint, first test a local
 * bypass and, if ambiguous, run the actual placement connectivity check.
 * With no selected site, evaluate empty terrain before placing the crypt. */
export function masks(world: World, site?: number, current?: Nav, captured: readonly boolean[] = []) {
  const { n, approaches, gates, reserved } = world
  const nav = current
    ? new Nav(world, current.site, current.homes)
    : site === undefined
      ? undefined
      : new Nav(world, site)
  // Keep the debug calculation separate from pending simulation checks.
  if (current && nav) nav.blocked.set(current.blocked)
  const blocked = nav?.blocked ?? world.terrain.slice()
  const reachable = new Uint8Array(n * n),
    usable = new Uint8Array(n * n)
  const q = new Int32Array(n * n),
    witness = new Uint8Array(n * n)
  const root = cell(n, gates[0])
  flood(blocked, n, root, reachable, q)
  const steps = [0, 0, 1, -1, n, -n]
  const f = world.frontier
  const targets = [...gates, ...approaches, ...(f ? [...f.camps, ...f.watches, ...f.keeps] : [])].map((p) =>
    cell(n, p),
  )
  for (const home of nav?.homes ?? []) {
    const entrance = entrances(n, home).find((i) => reachable[i])
    if (entrance !== undefined) targets.push(entrance)
  }
  // The protected radius is checked against a tower's center, not its
  // upper left cell. Apply it to the empty map and the live debug view.
  const fortified = f ? new Uint8Array(n * n) : undefined
  if (f && fortified)
    for (const [index, keep] of f.keeps.entries()) {
      if (captured[index]) continue
      const r = CITADEL_BUFFER
      for (let y = Math.max(1, Math.ceil(keep.y - r)); y <= Math.min(n - 1, keep.y + r); y++) {
        for (let x = Math.max(1, Math.ceil(keep.x - r)); x <= Math.min(n - 1, keep.x + r); x++)
          if ((x - keep.x) ** 2 + (y - keep.y) ** 2 <= r * r) fortified[(y - 1) * n + x - 1] = 1
      }
    }
  // Prefer a tree along maintained roads. Their width makes the connectivity
  // proof independent of most obstacles in the gardens.
  const paths = new Uint8Array(n * n),
    roadOnly = new Uint8Array(n * n)
  for (let i = 0; i < paths.length; i++) roadOnly[i] = world.road[i] ? blocked[i] : 1
  flood(roadOnly, n, root, paths, q)
  const tree = targets.every((i) => paths[i]) ? paths : reachable
  for (let i of targets) {
    while (tree[i] && !witness[i]) {
      witness[i] = 1
      i += steps[tree[i]]
    }
  }
  const query = new Uint8Array(n * n),
    pending: number[] = [],
    marks = new Uint8Array(n * n)
  let covered = 0
  for (let i = 0; i < n * n - n; i++) {
    if (i % n === n - 1 || !reachable[i] || !reachable[i + 1] || !reachable[i + n] || !reachable[i + n + 1])
      continue
    if (fortified?.[i] || reserved[i] || reserved[i + 1] || reserved[i + n] || reserved[i + n + 1]) continue
    if (witness[i] || witness[i + 1] || witness[i + n] || witness[i + n + 1]) {
      const x = i % n,
        y = (i / n) | 0
      if (!bypass(blocked, n, x, y, 2)) {
        pending.push(i)
        continue
      }
    }
    usable[i] = usable[i + 1] = usable[i + n] = usable[i + n + 1] = 1
  }
  for (const i of pending) {
    if (usable[i] && usable[i + 1] && usable[i + n] && usable[i + n + 1]) continue
    if (!replacement(i, n, blocked, witness, q, marks)) {
      if (nav) {
        if (nav.check({ x: (i % n) + 1, y: ((i / n) | 0) + 1 }, 2)) continue
      } else {
        blocked[i] = blocked[i + 1] = blocked[i + n] = blocked[i + n + 1] = 8
        flood(blocked, n, root, query, q)
        blocked[i] = blocked[i + 1] = blocked[i + n] = blocked[i + n + 1] = 0
        if (!targets.every((t) => query[t])) continue
      }
    }
    usable[i] = usable[i + 1] = usable[i + n] = usable[i + n + 1] = 1
  }
  for (let i = 0; i < usable.length; i++) {
    covered += usable[i]
    if (reachable[i]) reachable[i] = 1
  }
  return { reachable, usable, share: covered / (n * n) }
}

function design(n: number, seed: string, attempt: number, fallback = false): World {
  const code = mapCode(n, seed)
  const family = fallback ? 0 : hash(code) % 3
  const rand = stream(hash((fallback ? 'sanctuary' + n : code) + '/' + attempt))
  const integer = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1))
  const pick = <T>(a: T[]) => a[integer(0, a.length - 1)]
  const point = (x: number, y: number) => ({ x: Math.floor(x + 1e-8) + 0.5, y: Math.floor(y + 1e-8) + 0.5 })
  const clamp = (x: number) => Math.min(n - 1, Math.max(0, Math.floor(x)))
  const terrain = new Uint8Array(n * n),
    road = new Uint8Array(n * n),
    reserved = new Uint8Array(n * n)
  const safe = new Uint8Array(n * n)
  const disc = (p: Point, r: number, arr: Uint8Array, v = 1) => {
    for (let y = clamp(p.y - r); y <= clamp(p.y + r); y++) {
      for (let x = clamp(p.x - r); x <= clamp(p.x + r); x++) {
        if ((x + 0.5 - p.x) ** 2 + (y + 0.5 - p.y) ** 2 <= r * r + 1e-7) arr[y * n + x] = v
      }
    }
  }
  function line(a: Point, b: Point, r: number, arr: Uint8Array, v = 1) {
    const d = Math.ceil(span(a, b) * 1.5)
    if (!d) return disc(a, r, arr, v)
    for (let i = 0; i <= d; i++)
      disc({ x: a.x + ((b.x - a.x) * i) / d, y: a.y + ((b.y - a.y) * i) / d }, r, arr, v)
  }
  function polar(a: Point, angle: number, r: number) {
    return point(a.x + Math.cos(angle) * r, a.y + Math.sin(angle) * r)
  }
  const mid = { x: n / 2 + integer(-5, 5), y: n / 2 + integer(-5, 5) }
  const angle = rand() * Math.PI * 2
  const sites = [angle, angle + Math.PI + rand() * 0.35 - 0.175].map((theta, j) => {
    const p = polar(mid, theta, (j ? 0.17 : 0.115) * n)
    return { x: Math.floor(p.x), y: Math.floor(p.y) }
  })
  for (const p of sites) {
    stamp(safe, n, p, 16)
    // Two apron strips with space for four six-cell runs and a central
    // two-cell passage. Center on half tiles to keep north/south symmetric.
    for (const j of [-1, 1]) {
      const a = { x: p.x - 6.5, y: p.y + j * 9.5 }
      const b = { x: p.x + 6.5, y: p.y + j * 9.5 }
      line(a, b, 1.45, safe)
    }
  }
  const gates: Point[] = []
  for (let e = 0; e < 4; e++)
    for (let k = 0; k < 2; k++) {
      const a = integer(Math.round(n * 0.16), Math.round(n * 0.35)) + (n / 2) * k + 0.5
      const p = [
        { x: a, y: 1.5 },
        { x: n - 1.5, y: a },
        { x: n - a, y: n - 1.5 },
        { x: 1.5, y: n - a },
      ][e]
      gates.push(p)
      disc(p, 4.6, reserved)
      disc(p, 6, safe)
    }
  const bells: Point[] = []
  for (let i = 0; i < 3; i++) {
    let p = mid
    for (let t = 0; t < 20; t++) {
      p = polar(
        mid,
        angle + 1.32 + (Math.PI * 2 * i) / 3 + rand() * 0.45,
        integer(Math.ceil(0.22 * n), Math.ceil(0.29 * n)),
      )
      if (sites.every((s) => Math.max(Math.abs(p.x - s.x), Math.abs(p.y - s.y)) > 25)) break
    }
    bells.push(p)
    disc(p, 8, safe)
  }
  const approaches = bells.map((p) => ({ x: p.x, y: p.y + 2 }))
  // One clearing per district, jittered to avoid grids. Buffer the whole lot so
  // capacity does not depend on where a road happens to cross it.
  const outposts: Point[] = []
  const enough = n === 192 ? 26 : 44
  function addLot(p: Point) {
    if (
      sites.some((s) => Math.max(Math.abs(s.x - p.x), Math.abs(s.y - p.y)) < 23) ||
      [...bells, ...gates].some((s) => span(s, p) < 16) ||
      outposts.some((s) => Math.max(Math.abs(s.x - p.x), Math.abs(s.y - p.y)) < 16)
    )
      return
    outposts.push(p)
    stamp(safe, n, p, 13)
  }
  const candidates: Point[] = []
  for (let y = 16; y < n; y += 32)
    for (let x = 16; x < n; x += 32) candidates.push(point(x + integer(-5, 5), y + integer(-5, 5)))
  while (candidates.length && outposts.length < enough)
    addLot(candidates.splice(integer(0, candidates.length - 1), 1)[0])
  for (let k = 0; k < 400 && outposts.length < enough; k++)
    addLot(point(integer(10, n - 11), integer(10, n - 11)))
  // Build a backbone with an outer circuit, an inner circuit and spokes. Mark
  // roads before dressing so they naturally cut crossings through the ravines.
  function trail(a: Point, b: Point, r: number) {
    const d = span(a, b)
    const bend = Math.min(26, d * 0.47) * (rand() * 2 - 1)
    const c = point(
      (a.x + b.x) * 0.5 + ((a.y - b.y) * bend) / (1 + d),
      (a.y + b.y) * 0.5 + ((b.x - a.x) * bend) / (1 + d),
    )
    let prev = a
    const steps = 1 + Math.ceil(d / 6)
    for (let k = 1; k <= steps; k++) {
      const t = k / steps,
        u = 1 - t
      const next = {
        x: u * u * a.x + 2 * t * u * c.x + t * t * b.x,
        y: u * u * a.y + 2 * t * u * c.y + t * t * b.y,
      }
      line(prev, next, r, road)
      prev = next
    }
  }
  const near = (p: Point, points: Point[]) => points.reduce((a, b) => (span(a, p) < span(b, p) ? a : b))
  const junctions = gates.map((g) =>
    point(g.x * 0.66 + mid.x * 0.34 + integer(-6, 6), g.y * 0.66 + mid.y * 0.34 + integer(-6, 6)),
  )
  for (let i = 0; i < 8; i++) {
    const j = junctions[i]
    trail(j, junctions[(i + 1) % 8], 1.55)
    trail(gates[i], j, 2.45)
    trail(j, near(j, sites), 1.85)
    disc(j, 3.8, road)
  }
  for (let i = 0; i < 3; i++) {
    const b = approaches[i]
    trail(b, near(b, junctions), 1.85)
    trail(b, approaches[(i + 1) % 3], 1.55)
    trail(b, near(b, sites), 1.7)
    disc(b, 4.7, road)
    disc(b, 1.3, reserved)
  }
  trail(sites[0], sites[1], 2.35)
  for (const p of sites) disc(p, 6.2, road)
  // Feeder paths to the clearings. Connect to an existing trail near the
  // clearing rim, keeping its center open for building.
  for (const p of outposts) {
    const q = near(p, [...junctions, ...approaches])
    const t = 5 / Math.max(5, span(p, q))
    trail({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t }, q, 1.25)
  }
  for (let i = 0; i < safe.length; i++) if (road[i]) safe[i] = 1
  function arc(c: Point, r: number, a: number, b: number, type: number) {
    let prev = polar(c, a, r)
    const length = Math.ceil((b - a) * r)
    for (let k = 1; k <= length; k++) {
      const p = polar(c, a + (k * (b - a)) / length, r)
      line(prev, p, 0.72, terrain, type)
      prev = p
    }
  }
  if (family === 1) {
    const flip = rand() < 0.5
    for (const ratio of [0.27, 0.7]) {
      const phase = rand() * 6.28
      for (let i = 0; i < n; i++) {
        const t = i / n
        const v = n * ratio + Math.sin(t * 7 + phase) * n * 0.065 + Math.sin(t * 18 + phase) * 5
        disc(
          flip ? point(i, v) : point(v, i),
          2.8 + 1.4 * Math.sin(t * 19) + rand() * 0.8,
          terrain,
          LAND.Water,
        )
      }
    }
  } else if (family === 2) {
    const flip = rand() < 0.5
    for (let k = 1; k <= 5; k++) {
      const phase = rand() * 6.28
      let y = 0
      for (let x = 0; x < n; x += 6) {
        const next = Math.floor((k * n) / 6 + Math.sin(phase + (x / n) * 8) * 8) + integer(-1, 1)
        if (x && rand() < 0.85)
          line(
            flip ? point(y, x) : point(x, y),
            flip ? point(next, x) : point(x, next),
            0.78,
            terrain,
            LAND.Cliff,
          )
        if (rand() < 0.91)
          line(
            flip ? point(next, x) : point(x, next),
            flip ? point(next, x + 6) : point(x + 6, next),
            1,
            terrain,
            LAND.Cliff,
          )
        y = next
      }
    }
  } else {
    for (const c of [...approaches, ...junctions, ...outposts.filter(() => rand() < 0.5)]) {
      const a = rand() * 6.28,
        r = integer(10, 17)
      for (let j = 0; j < 4; j++)
        arc(c, r, a + (j * Math.PI) / 2, a + (j * Math.PI) / 2 + 0.65 + rand() * 0.65, rand() < 0.2 ? 5 : 1)
    }
  }
  for (const b of bells) for (let j = 0; j < 3; j++) arc(b, 9, 0.6 + j * 2.1, 1.95 + j * 2.1, 1)
  for (const c of outposts) {
    const a = rand() * Math.PI * 2
    const radius = integer(8, 11)
    for (let j = 0; j < 4; j++) {
      if (rand() < 0.25) continue
      const start = a + (j * Math.PI) / 2
      arc(c, radius, start, start + 0.8 + rand() * 0.5, rand() < 0.25 ? 5 : 1)
    }
  }
  // Broken walls at the boundaries and garden edges, clustered stones, trees,
  // hedges and scattered graves leave pockets of usable land between districts.
  for (let k = 0; k < (n * n) / 116; k++) {
    const a = point(integer(2, n - 3), integer(2, n - 3))
    const b = { ...a }
    const axis = rand() < 0.5 ? 'x' : 'y'
    b[axis] = Math.min(n - 2, b[axis] + integer(2, 10))
    const type = rand() < 0.77 ? 1 : 5
    line(a, b, 0.62, terrain, type)
    if (rand() < 0.55) {
      const c = { ...b }
      c[axis === 'x' ? 'y' : 'x'] += integer(-6, 6)
      line(b, c, 0.62, terrain, type)
    }
  }
  for (let i = 0; i < n; i++) {
    for (const j of [i, i * n, (n - 1) * n + i, (i + 1) * n - 1]) terrain[j] = 1
  }
  for (let j = 0; j < (n * n) / 37; j++) {
    const p = point(integer(0, n - 1), integer(0, n - 1))
    const type = pick([2, 2, 3, 3, 3, 5, 5])
    const count = integer(3, 8)
    for (let k = 0; k < count; k++) {
      const i = clamp(p.y + integer(-3, 3)) * n + clamp(p.x + integer(-3, 3))
      if (!terrain[i]) terrain[i] = type
    }
  }
  // The broader entry and the walled entry have distinct enclosures. Keep
  // intentional openings in addition to the road cuts.
  for (let k = 0; k < 2; k++) {
    const c = sites[k]
    for (let j = 0; j < 4; j++) {
      const start = (j * Math.PI) / 2
      const r = k ? 10 : 11
      arc(c, r, start + 0.07, start + (k ? 1.42 : 1.1), 1)
      if (!k) arc(c, r + 2, start + 1.15, start + 1.44, 5)
      for (const t of [2, 5, 2, 3, 3, 5, 3, 2]) {
        const a = start + rand() * 1.57
        const g = polar(c, a, r + integer(1, 4))
        terrain[cell(n, g)] = t
      }
    }
  }
  for (let i = 0; i < safe.length; i++) if (safe[i]) terrain[i] = 0
  for (const b of bells) {
    stamp(terrain, n, b, 3, 6)
    stamp(reserved, n, b, 3)
    stamp(road, n, b, 3)
  }
  return {
    n,
    seed,
    code,
    version: GENERATOR_VERSION,
    family: FAMILIES[family],
    terrain,
    road,
    reserved,
    sites,
    bells,
    approaches,
    gates,
    outposts,
    attempts: attempt + 1,
    fallback,
    share: 0,
  }
}

/** Dynamic navigation with one shared reverse field per active destination.
 * The walkable cell is the clearance class (all bodies are <= 0.96 tiles).
 * Reject diagonals if either orthogonal neighbor is solid. Road preference is
 * a route bias, not a velocity multiplier. */
export class Nav {
  revision = 0
  readonly world: World
  readonly site: number
  readonly blocked: Uint8Array
  readonly fields: Int32Array[] = []
  private cache: (Int32Array | undefined)[] = []
  private seen: Uint8Array
  private q: Int32Array
  private apron: Uint8Array
  private valid = false
  private pending: { index: number; size: number; local: boolean } | null = null
  private required: number[]
  private doors: number[][] = []
  readonly homes: Point[]
  private steps: number[]
  private queues: number[][] = Array.from({ length: 16 }, () => [])
  private partial?: Int32Array
  private individualRoutes = new WeakMap<
    Point,
    { goal: number; revision: number; route: Point[]; cursor: number }
  >()
  constructor(world: World, site: number, homes?: Point[]) {
    this.world = world
    this.site = site
    const { n, terrain, sites, gates, approaches } = world
    this.steps = [1, -1, n, -n, 1 + n, -1 + n, 1 - n, -1 - n]
    this.blocked = terrain.slice()
    this.homes = (homes ?? [sites[site]]).map((p) => ({ x: p.x, y: p.y }))
    for (const home of this.homes) stamp(this.blocked, n, home, FOOTPRINT.crypt, 8)
    this.seen = new Uint8Array(n * n)
    this.apron = new Uint8Array(n * n)
    this.q = new Int32Array(n * n)
    this.required = [...gates, ...approaches].map((p) => cell(n, p))
    if (world.frontier)
      this.required.push(
        ...[...world.frontier.watches, ...world.frontier.keeps, ...world.frontier.camps].map((p) =>
          cell(n, p),
        ),
      )
    const home = this.homes[0] ?? world.frontier!.spawn
    this.doors = this.homes.map((p) => entrances(n, p))
    for (let i = 0; i < 4; i++)
      Object.defineProperty(this.fields, i, {
        enumerable: true,
        get: () => {
          return (this.cache[i] ??= i
            ? this.field(approaches[i - 1])
            : this.field(home, this.homes.length ? cryptRange : 0, this.homes.slice(1)))
        },
      })
  }
  /** Validate a new settlement against every gate, crypt and resident. */
  connected(people: readonly Point[] = []) {
    const { n } = this.world
    flood(this.blocked, n, this.required[0], this.seen, this.q)
    this.valid = true
    return (
      this.required.every((i) => this.seen[i]) &&
      this.doors.every((row) => row.some((i) => this.seen[i])) &&
      people.every((p) => this.seen[cell(n, p)])
    )
  }
  /** A cell beside a Heart can be inside its attack radius but sealed off
   * from every road. Use the same component as placement for new arrivals. */
  reachable(p: Point) {
    const n = this.world.n
    if (p.x < 0 || p.y < 0 || p.x >= n || p.y >= n) return false
    if (!this.valid) this.connected()
    return !!this.seen[cell(n, p)]
  }
  /** Returns an empty string iff this footprint is legal. For most placements
   * the one-cell apron stays connected, so no global search is necessary. */
  check(p: Point, size: number, actor?: Point, mobiles?: readonly Point[]): string {
    const { n, terrain, reserved } = this.world
    const { x, y } = align(p, size)
    this.pending = null
    if (
      !Number.isInteger(size) ||
      size < 1 ||
      !Number.isFinite(x + y) ||
      x < 0 ||
      x + size > n ||
      y < 0 ||
      y + size > n
    )
      return 'Outside the cemetery'
    if (actor && actor.x >= x && actor.x < x + size && actor.y >= y && actor.y < y + size)
      return 'Move Knell off the site'
    for (let j = y; j < y + size; j++)
      for (let k = x; k < x + size; k++) {
        const i = j * n + k
        if (terrain[i])
          return (
            ['', 'Stone wall', 'Cypress', 'Headstone', 'Ravine', 'Thorn hedge', 'Bell tower', 'Terrace'][
              terrain[i]
            ] + ' blocks the site'
          )
        if (reserved[i]) {
          if (this.world.frontier) {
            if (this.world.zone?.[i] === 4) return 'Keep the bridge clear'
            if (this.world.frontier.keeps.some((q) => Math.hypot(q.x - k - 0.5, q.y - j - 0.5) <= 12))
              return 'Keep the stronghold entrance clear'
            if (this.world.frontier.camps.some((q) => Math.hypot(q.x - k - 0.5, q.y - j - 0.5) <= 3))
              return 'Keep the patrol route clear'
          }
          return 'Keep gates and bell steps clear'
        }
        if (this.blocked[i]) return 'Occupied by a building'
      }
    if (!this.valid) {
      flood(this.blocked, n, this.required[0], this.seen, this.q)
      this.valid = true
    }
    const index = y * n + x
    if (!this.seen[index]) return 'No path for Knell'
    const local = bypass(this.blocked, n, x, y, size)
    if (
      local &&
      this.homes.some(
        (home, j) =>
          Math.abs(home.x - p.x) <= 3 + size / 2 &&
          Math.abs(home.y - p.y) <= 3 + size / 2 &&
          !this.doors[j].some(
            (i) => this.seen[i] && (i % n < x || i % n >= x + size || i < y * n || i >= (y + size) * n),
          ),
      )
    ) {
      return 'Keep a route to the Crypt'
    }
    if (!local) {
      stamp(this.blocked, n, p, size, 8)
      flood(this.blocked, n, this.required[0], this.apron, this.q)
      stamp(this.blocked, n, p, size, 0)
      if (actor && !this.apron[cell(n, actor)]) return 'Would trap Knell'
      if (!this.required.every((i) => this.apron[i])) return 'Would seal a gate or bell route'
      if (!this.doors.every((row) => row.some((i) => this.apron[i]))) return 'Keep a route to the Crypt'
      if (mobiles?.some((u) => !this.apron[cell(n, u)])) return 'Would trap a unit'
      let accessible = false
      for (let k = 0; k < size; k++) {
        if (
          (y > 0 && this.apron[index - n + k]) ||
          (y + size < n && this.apron[index + size * n + k]) ||
          (x > 0 && this.apron[index + k * n - 1]) ||
          (x + size < n && this.apron[index + k * n + size])
        )
          accessible = true
      }
      if (!accessible) return 'No access for Knell'
    } else if (actor && !this.seen[cell(n, actor)]) return 'Knell cannot reach the site'
    this.pending = { index, size, local }
    return ''
  }
  set(p: Point, size: number, blocked: boolean) {
    this.revision++
    const n = this.world.n
    stamp(this.blocked, n, p, size, blocked ? 8 : 0)
    const { x, y } = align(p, size)
    const change = this.pending
    if (change && blocked && change.index === y * n + x && change.size === size) {
      if (change.local) stamp(this.seen, n, p, size, 0)
      else {
        const tmp = this.seen
        this.seen = this.apron
        this.apron = tmp
      }
    } else this.valid = false
    this.pending = null
    this.cache.length = 0
  }
  /** Shared reverse field for a destination used by a whole company. */
  field(goal: Point, radius = 0, additional: Point[] = []): Int32Array {
    return this.solve(goal, radius, additional)
  }
  /** A patrol's return leg often has one unique destination per soldier.
   * Search back from that destination just far enough to cover this soldier.
   * Finish all equal-cost candidates so next() has exactly the same tie
   * breaks as a full field, even after resuming halfway along a path. */
  individualPath(from: Point, to: Point) {
    const source = cell(this.world.n, from)
    if (this.blocked[source] || this.blocked[cell(this.world.n, to)]) return []
    return this.path(from, this.solve(to, 0, [], source))
  }
  individualStep(from: Point, to: Point) {
    const n = this.world.n,
      at = cell(n, from),
      goal = cell(n, to)
    let saved = this.individualRoutes.get(from)
    if (saved && saved.revision === this.revision && saved.goal === goal) {
      const next = saved.route[saved.cursor + 1]
      if (next && cell(n, next) === at) saved.cursor++
      if (saved.route.length === 0 || cell(n, saved.route[saved.cursor]) !== at) saved = undefined
    } else saved = undefined
    if (!saved) {
      const route = this.individualPath(from, to)
      if (!route.length) return
      saved = { goal, revision: this.revision, route, cursor: 0 }
      this.individualRoutes.set(from, saved)
    }
    return saved.route[saved.cursor + 1] ?? from
  }
  private solve(goal: Point, radius: number, additional: Point[], source = -1) {
    const { n, road } = this.world
    const blocked = this.blocked,
      steps = this.steps,
      queues = this.queues
    const single = source >= 0
    const field = single ? (this.partial ??= new Int32Array(n * n)) : new Int32Array(n * n)
    const sx = source % n,
      sy = (source / n) | 0
    // A road step costs 4 and a diagonal costs 6. This consistent lower
    // bound changes by at most 6 per edge. The largest priority increment
    // is therefore 7 + 6, within the 16 rotating integer buckets.
    const estimate = (i: number) => {
      const dx = Math.abs((i % n) - sx),
        dy = Math.abs(((i / n) | 0) - sy)
      return 4 * Math.max(dx, dy) + 2 * Math.min(dx, dy)
    }
    field.fill(-1)
    let d = single ? estimate(cell(n, goal)) : 0
    const plant = (goal: Point) => {
      const x0 = Math.max(0, Math.floor(goal.x - radius)),
        x1 = Math.min(n - 1, Math.floor(goal.x + radius))
      const y0 = Math.max(0, Math.floor(goal.y - radius)),
        y1 = Math.min(n - 1, Math.floor(goal.y + radius))
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          if (blocked[y * n + x]) continue
          if (radius > 0 && (x + 0.5 - goal.x) ** 2 + (y + 0.5 - goal.y) ** 2 > radius * radius) continue
          field[y * n + x] = 0
          queues[d & 15].push(y * n + x)
        }
    }
    plant(goal)
    for (const p of additional) plant(p)
    let left = queues[d & 15].length
    while (left) {
      if (single && field[source] >= 0 && d > field[source]) break
      const stack = queues[d & 15]
      if (!stack.length) {
        d++
        continue
      }
      const i = stack.pop()!
      left--
      const distance = field[i]
      if (distance + (single ? estimate(i) : 0) !== d) continue
      const x = i % n
      for (let k = 0; k < 8; k++) {
        if (((k === 0 || k === 4 || k === 6) && x === n - 1) || ((k === 1 || k === 5 || k === 7) && x === 0))
          continue
        const j = i + steps[k]
        if (j < 0 || j >= field.length || blocked[j]) continue
        if (k >= 4 && (blocked[i + steps[k & 1]] || blocked[i + steps[k < 6 ? 2 : 3]])) continue
        const cost = distance + (road[j] ? 4 : 5) + (k >= 4 ? 2 : 0)
        if (field[j] === -1 || field[j] > cost) {
          field[j] = cost
          queues[(cost + (single ? estimate(j) : 0)) & 15].push(j)
          left++
        }
      }
    }
    if (single) for (const queue of queues) queue.length = 0
    return field
  }
  dist(p: Point, f: Int32Array) {
    const d = f[cell(this.world.n, p)]
    return d >= 0 ? d / 4 : -1
  }
  next(p: Point, f: Int32Array): Point {
    const n = this.world.n,
      steps = this.steps,
      b = this.blocked
    const i = cell(n, p),
      x = i % n
    if (!(f[i] > 0)) return { x: p.x, y: p.y }
    let best = i,
      d = f[i] + 1
    for (let k = 0; k < 8; k++) {
      if (((k === 0 || k === 4 || k === 6) && x === n - 1) || ((k === 1 || k === 5 || k === 7) && x === 0))
        continue
      const j = i + steps[k]
      if (j < 0 || j >= f.length || b[j] || f[j] < 0) continue
      if (k >= 4 && (b[i + steps[k & 1]] || b[i + steps[k < 6 ? 2 : 3]])) continue
      const cost = f[j] + (k >= 4 ? 2 : 0)
      if (cost <= d) {
        d = cost
        best = j
      }
    }
    return center(n, best)
  }
  path(p: Point, f: Int32Array) {
    const n = this.world.n
    if (!(f[cell(n, p)] >= 0)) return []
    const route: Point[] = [{ x: p.x, y: p.y }]
    for (let i = 0; i < n * n && f[cell(n, p)] > 0; i++) {
      const q = this.next(p, f)
      if (f[cell(n, q)] >= f[cell(n, p)]) break
      route.push(q)
      p = q
    }
    return route
  }
  preview(
    p: Point,
    size: number,
    from: Point,
    goal = this.homes[0] ?? this.world.sites[this.site],
    radius = cryptRange,
  ) {
    const n = this.world.n
    const { x, y } = align(p, size)
    if (x < 0 || y < 0 || x + size > n || y + size > n) return []
    for (let j = y; j < y + size; j++)
      for (let k = x; k < x + size; k++) if (this.blocked[j * n + k]) return []
    stamp(this.blocked, n, p, size, 8)
    const result = this.path(from, this.field(goal, radius, this.homes.slice(1)))
    stamp(this.blocked, n, p, size, 0)
    return result
  }
}

// Test real incoming paths at generation time. A direct line to a bell
// underestimates the actual detour, so it is a cheap positive certificate.
// Ambiguous cases get the complete reverse-field measurement.
function strategicChoices(nav: Nav) {
  const { n, gates, bells, approaches, sites } = nav.world
  const s = sites[nav.site],
    home = nav.fields[0]
  const routes = gates.map((g) => nav.path(g, home))
  const sectors = new Set<number>()
  for (const route of routes) {
    const p = route.find((q) => span(q, s) < 12)
    if (!p) return false
    sectors.add((Math.round((Math.atan2(p.y - s.y, p.x - s.x) * 4) / Math.PI) + 8) & 7)
  }
  if (sectors.size < 2) return false
  const reach = (BASE_BELL_RANGE * n) / 192
  const total = (path: Point[], start = 0) => {
    let d = 0
    for (let i = start + 1; i < path.length; i++) d += span(path[i - 1], path[i])
    return d
  }
  let useful = 0
  for (let i = 0; i < 3; i++) {
    const goal = approaches[i]
    const back = total(nav.path(goal, home))
    let best = -Infinity,
      from: Point | undefined
    for (const route of routes) {
      const k = route.findIndex((q) => span(q, bells[i]) <= reach && span(q, s) > 14)
      if (k < 0) continue
      const benefit = span(route[k], goal) + back - total(route, k)
      if (benefit > best) {
        from = route[k]
        best = benefit
      }
      if (best >= 16) break
    }
    if (!from) continue
    if (best < 16) best += total(nav.path(from, nav.fields[i + 1])) - span(from, goal)
    if (best >= 16 && ++useful >= 2) return true
  }
  return false
}
function certify(w: World) {
  const { n, sites, gates, approaches, outposts } = w
  if (outposts.length < (n === 192 ? 24 : 40)) return false
  const { reachable, share } = masks(w)
  w.share = share
  if (share < 0.35 || [...sites, ...gates, ...approaches, ...outposts].some((p) => !reachable[cell(n, p)]))
    return false
  const seen = new Uint8Array(n * n),
    q = new Int32Array(n * n)
  for (let site = 0; site < 2; site++) {
    const s = sites[site]
    const nav = new Nav(w, site)
    flood(nav.blocked, n, cell(n, { x: s.x + 3.5, y: s.y + 2.5 }), seen, q)
    if ([...gates, ...approaches, ...outposts].some((p) => !seen[cell(n, p)])) return false
    if (gates.some((g) => span(g, s) < n * 0.22)) return false
    if (approaches.filter((p) => span(p, s) > 20).length < 2) return false
    if (!strategicChoices(nav)) return false
  }
  return true
}
export function generate(n: number, seed: string): World {
  if (n !== 192 && n !== 256) throw new Error('Unknown map size')
  const normalized = String(seed || 'vespers')
  for (let i = 0; i < 4; i++) {
    const w = design(n, normalized, i)
    if (certify(w)) return w
  }
  const base = design(n, normalized, 4, true)
  if (!certify(base)) throw new Error('Failed to validate sanctuary')
  return base
}
