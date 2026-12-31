import type { Match } from '../src/sim'
import { commander } from './strategy'

/** Default for the soak harness. No economy overrides or privileged actions. */
export function bot(m: Match, rush = false) {
  return commander(m, 'company', rush)
}
