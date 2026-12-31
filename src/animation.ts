import { jobDuration, interval } from './progression'
import { CHIME, DEFS, type Job, type Kind, type Unit } from './sim'

// Atlas indices encode clips separately so a company marching in from a
// distant gate pays for its gait only. Facings on the left share mirrored
// right-facing artwork. No cosmetic state enters the simulation or its RNG.
export const WALK = 32,
  STRIKE = 64,
  BLINK = 96
const ATTACK_SAMPLES = 24
const GAIT_SAMPLES = 24
const idleCount = (k: string) => {
  const d = DEFS[k as Kind]
  return d.speed ? 24 : k === 'ballista' ? 1 : d.damage || k === 'gatehouse' ? 12 : 4
}
export function atlasClip(k: string, index: number) {
  const d = DEFS[k as Kind]
  if (!d || k === 'fence')
    return {
      base: 0,
      count:
        k.startsWith('bell') || k.startsWith('fort') || k === 'camp' || k === 'relicShrine' || k === 'arch'
          ? 4
          : 1,
      pose: (i: number) => i,
    }
  if (index >= BLINK) return { base: BLINK, count: 1, pose: () => 11 }
  if (index >= STRIKE)
    return { base: STRIKE, count: ATTACK_SAMPLES, pose: (i: number) => 12 + (i * 4) / ATTACK_SAMPLES }
  if (index >= WALK)
    return { base: WALK, count: GAIT_SAMPLES, pose: (i: number) => 4 + (i * 4) / GAIT_SAMPLES }
  const count = idleCount(k)
  return { base: 0, count, pose: (i: number) => (4 * i) / count }
}
const strike = (progress: number) =>
  STRIKE + Math.min(ATTACK_SAMPLES - 1, Math.floor(Math.max(0, progress) * ATTACK_SAMPLES))
export function frameFor(
  u: Unit,
  now: number,
  reduced: boolean,
  job?: Job,
  state: { relics?: number[] } = {},
) {
  const d = DEFS[u.kind]
  if (u.kind === 'fence') return 0
  const alpha = now % 1
  if (u.windup) {
    const duration = u.ability ? CHIME.windup : d.windup
    const elapsed = (duration - u.windup + alpha) / duration
    // Hold tension, then accelerate through the hit on the release tick.
    return strike(elapsed < 0.68 ? (elapsed / 0.68) * 0.25 : 0.25 + ((elapsed - 0.68) / 0.32) * 0.25)
  }
  const release = now - u.lastAction
  if (release >= 0 && release < 9 && d.damage) {
    const reset = Math.max(1, Math.min(interval(state, u) - d.windup - 1, 9))
    if (release < reset) return strike(0.5 + (0.5 * release) / reset)
  }
  if (job?.progress) {
    const length = jobDuration(state, job)
    const cycle = length / Math.max(1, Math.round(length / 10))
    return strike(((job.progress - 1 + alpha) / cycle + 0.45) % 1)
  }
  if (reduced) return 0
  const phase = u.id * 0.61803398875
  if (u.moving) {
    const stride = u.kind === 'knell' ? 16 : d.elite ? 14 : 10.8
    return WALK + Math.floor(((now / stride + phase) % 1) * GAIT_SAMPLES)
  }
  if (u.kind === 'knell' && now % 95 > 93.2) return BLINK
  const count = idleCount(u.kind)
  return Math.floor(((now / (d.speed ? 26 : 21) + phase) % 1) * count)
}
export const interpolated = (u: Unit, alpha: number) => ({
  x: u.px + (u.x - u.px) * alpha,
  y: u.py + (u.y - u.py) * alpha,
})
