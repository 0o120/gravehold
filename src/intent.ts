import { type Point, type Nav, cell, center } from './map'
import type { Unit } from './sim'
import { DEFS } from './units'

export const interceptRange = (u: Unit) =>
  u.kind === 'knell' ? 5.3 : u.kind === 'rider' ? 10 : DEFS[u.kind].range >= 6 ? 11 : 7.5
export const interceptLimit = (u: Unit) => interceptRange(u) + 2.5

/** A short chase should never need a fresh whole-map reverse field per
 * moving target. Share scratch memory and search just the local detour.
 * No collision, timing or targeting state is retained in the searcher. */
export class SkirmishRoutes {
  private stamp: Uint32Array
  private prev: Int32Array
  private todo: Int32Array
  private generation = 0
  constructor(private n: number) {
    this.stamp = new Uint32Array(n * n)
    this.prev = new Int32Array(n * n)
    this.todo = new Int32Array(n * n)
  }
  first(nav: Nav, a: Point, b: Point, radius: number, max = 380): Point | undefined {
    const n = this.n,
      seen = this.stamp,
      q = this.todo,
      prev = this.prev,
      solid = nav.blocked,
      from = cell(n, a)
    if (++this.generation > 0xfffffffe) {
      seen.fill(0)
      this.generation = 1
    }
    const id = this.generation
    let end = 1
    q[0] = from
    seen[from] = id
    for (let j = 0; j < Math.min(end, max); j++) {
      let k = q[j]
      const x = k % n,
        y = (k / n) | 0
      if (k !== from && (x + 0.5 - b.x) ** 2 + (y + 0.5 - b.y) ** 2 <= radius * radius) {
        while (prev[k] !== from) k = prev[k]
        return center(n, k)
      }
      for (let dy = -1; dy < 2; dy++)
        for (let dx = -1; dx < 2; dx++) {
          const dest = k + dy * n + dx
          if (
            x + dx < 0 ||
            x + dx >= n ||
            dest < 0 ||
            dest >= solid.length ||
            seen[dest] === id ||
            solid[dest]
          )
            continue
          if (dx && dy && (solid[k + dx] || solid[k + n * dy])) continue
          seen[dest] = id
          prev[dest] = k
          q[end++] = dest
        }
    }
  }
}
export const activity = (u: Unit) => {
  if (u.ability) return 'Casting'
  if (u.refit) return 'Refitting'
  if (u.stun) return 'Stunned'
  if (u.order === 'hold') return 'Holding'
  if (u.order === 'move') return 'Moving'
  if (u.order === 'attack' && u.focus) return 'Focusing'
  if (u.pursue) return u.kind === 'mender' || u.kind === 'cantor' ? 'Supporting' : 'Intercepting'
  if (u.order === 'patrol') return 'Patrolling'
  if (u.order === 'march' || u.order === 'rally') return 'Advancing'
  if (u.moving) return 'Returning'
  return 'Guarding'
}
