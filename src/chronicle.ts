import { Match, HZ, type Command } from './sim'
import { btn, frame, svg } from './icons'
import { fieldRecord, type RecordSummary } from './ledger'
import { soundButton } from './sound-panel'

const recordKey = 'gravehold.chronicle.1'
const replayKey = 'gravehold.replay.1'
const safe = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
export const clockText = (ticks: number) => {
  const seconds = Math.floor(ticks / HZ)
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}
export type Result = {
  report?: RecordSummary
  claims?: number
  seats?: number
  eclipse?: boolean
  won: boolean
  wave: number
  code: string
  site: number
  tick: number
  slain: number
  diverted: number
  built: number
  rings: number
  reforms: number
  earned: number
  spent: number
  health: number
  max: number
}
export function score(m: Match): Result {
  const s = m.state,
    t = s.stats
  return {
    report: s.ledger ? fieldRecord(m) : undefined,
    eclipse: s.eclipse,
    claims: s.war?.captured.filter(Boolean).length,
    seats: s.war?.seats.length,
    won: s.status === 'won',
    wave: s.wave,
    code: m.world.code,
    site: s.site,
    tick: s.tick,
    slain: t.kills,
    diverted: t.diverted,
    built: t.built,
    rings: t.rings,
    reforms: t.deaths,
    earned: t.earned,
    spent: t.spent,
    health: s.units.filter((t) => t.kind === 'crypt').reduce((n, t) => n + t.hp, 0),
    max: s.units.filter((t) => t.kind === 'crypt').reduce((n, t) => n + t.maxHp, 0),
  }
}
type Records = {
  games: number
  wins: number
  slain: number
  best: number
  fastest: number
  conquestTime?: number
  recent: Result[]
}
const fresh = (): Records => ({ games: 0, wins: 0, slain: 0, best: 0, fastest: 0, recent: [] })
type Marker = { tick: number; sequence: number; state: string }
export type Clip = {
  start: Marker
  end: number
  orders: Command[]
  code: string
  lastFort?: number
  keeper?: number
}

// Record bounded snapshots from real matches, independently of simulation
// state. A mid-wave Continue can still show everything since the reload.
export class Recorder {
  private snapshots: Marker[] = []
  reset(m: Match) {
    this.snapshots = []
    this.mark(m)
  }
  mark(m: Match) {
    const s = m.state
    if (s.stress) return
    this.snapshots.push({ tick: s.tick, sequence: s.sequence, state: m.save() })
    if (this.snapshots.length > 10) this.snapshots.shift()
  }
  finish(m: Match): Clip | undefined {
    const end = m.state.tick,
      minimum = end - 45 * HZ
    const start = this.snapshots.find((s) => s.tick >= minimum)
    if (!start || start.tick >= end) return
    const fall = m.state.war?.victories?.at(-1)
    return {
      start,
      end,
      orders: m.state.log.slice(start.sequence),
      code: m.world.code,
      ...(m.state.status === 'won' && fall
        ? { lastFort: fall.fort, keeper: fall.owner }
        : { keeper: m.owner }),
    }
  }
}
export class Playback {
  m: Match
  readonly clip: Clip
  private cursor = 0
  constructor(clip: Clip) {
    this.clip = clip
    this.m = Match.load(clip.start.state)
    if (clip.keeper) this.m.selectSeat(clip.keeper)
    if (
      this.m.world.code !== clip.code ||
      this.m.state.tick !== clip.start.tick ||
      this.length < 1 ||
      this.length > 45 * HZ
    )
      throw Error('Invalid closing replay')
  }
  get length() {
    return this.clip.end - this.clip.start.tick
  }
  get position() {
    return this.m.state.tick - this.clip.start.tick
  }
  get done() {
    return this.position >= this.length
  }
  step() {
    if (this.done) return
    const { orders } = this.clip
    const before = this.m.state.tick
    while (this.cursor < orders.length && orders[this.cursor].tick === before) {
      const failure = this.m.apply(orders[this.cursor++])
      if (failure) throw Error(failure)
    }
    this.m.step()
    if (this.m.state.tick !== before + 1) throw Error('Replay ended early')
  }
  seek(frame: number) {
    if (!Number.isFinite(frame)) return
    const target = Math.max(0, Math.min(Math.round(frame), this.length))
    if (target < this.position) {
      this.m = Match.load(this.clip.start.state)
      if (this.clip.keeper) this.m.selectSeat(this.clip.keeper)
      this.cursor = 0
    }
    while (this.position < target) this.step()
  }
}
const count = (n: number) => n.toLocaleString('en-US')
function tile(name: string, value: string | number) {
  return (
    '<div class="ledger-tile"><small>' +
    name +
    '</small><b>' +
    (typeof value === 'number' ? count(value) : value) +
    '</b></div>'
  )
}
export class Chronicle {
  readonly recorder = new Recorder()
  records = fresh()
  latest?: Clip
  constructor() {
    try {
      const data = JSON.parse(localStorage.getItem(recordKey) ?? 'null') as Records | null
      if (
        data &&
        Array.isArray(data.recent) &&
        [data.games, data.wins, data.best, data.fastest, data.slain].every(Number.isSafeInteger)
      ) {
        data.recent = data.recent
          .filter(
            (x) =>
              x &&
              typeof x.code === 'string' &&
              typeof x.won === 'boolean' &&
              [x.wave, x.tick, x.slain, x.diverted].every(Number.isSafeInteger),
          )
          .slice(0, 8)
        this.records = data
      }
      const clip = JSON.parse(localStorage.getItem(replayKey) ?? 'null') as Clip | null
      if (
        clip &&
        clip.code === this.records.recent[0]?.code &&
        clip.end === this.records.recent[0].tick &&
        typeof clip.start?.state === 'string' &&
        Array.isArray(clip.orders)
      )
        this.latest = clip
    } catch {
      /* Sessions with blocked storage still receive their results. */
    }
  }
  finish(m: Match) {
    if (m.state.stress) return true
    const s = score(m),
      r = this.records
    r.games++
    r.wins += Number(s.won)
    r.best = Math.max(r.best, s.wave)
    r.slain += s.slain
    const time = s.seats ? 'conquestTime' : 'fastest'
    if (s.won && (!r[time] || s.tick < r[time])) r[time] = s.tick
    r.recent = [s, ...r.recent].slice(0, 8)
    this.latest = this.recorder.finish(m)
    try {
      localStorage.removeItem(replayKey)
      localStorage.setItem(recordKey, JSON.stringify(r))
      if (this.latest) localStorage.setItem(replayKey, JSON.stringify(this.latest))
      return true
    } catch {
      return false
    }
  }
  html() {
    const r = this.records
    return `<div class="modal book archive">
   <div class="book-head"><h2>Chronicle</h2>${btn('dismissDesk', 'Close')}</div>
   <div class="ledger-grid">${tile('Matches', r.games)}${tile('Victories', r.wins)}${tile('Slain', r.slain)}${tile(r.conquestTime ? 'Conquest' : 'Best time', r.conquestTime ? clockText(r.conquestTime) : r.fastest ? clockText(r.fastest) : '—')}</div>
   ${this.latest ? btn('watch', 'Watch last stand · ' + clockText(this.latest.end - this.latest.start.tick), '', 'wide primary') : ''}
   <div class="book-content">
   ${
     r.recent.length
       ? r.recent
           .map(
             (s, i) => `<article class="run-row">
    <div class="medal ${s.won ? 'won' : ''}">${svg(s.won ? 'bell' : 'crypt')}</div>
    <div><h3>${s.eclipse ? 'Eclipse · ' : ''}${s.won ? 'Victory' : 'Defeat'} · Wave ${s.wave}</h3>
    <p>${clockText(s.tick)} · ${count(s.slain)} slain · ${count(s.diverted)} diverted</p>
    <small>${safe(s.code)} · ${s.seats ? 'Conquest · ' + Number(s.claims) + '/4' : s.site ? 'Hollow' : 'Haven'}</small></div>
    <div class="run-links">${s.report ? btn('record-' + i, 'Report') : ''}${btn('revisit-' + i, 'Scout', 'Scout this map again')}</div></article>`,
           )
           .join('')
       : `
    <div class="empty-chronicle">${svg('book')}<h3>Your watch begins</h3><p>Finish a match to record your result here and replay its final moments.</p></div>`
   }
   </div><small>${r.conquestTime && r.fastest ? 'Best Survival · ' + clockText(r.fastest) + ' · ' : ''}Last eight matches on this device</small></div>`
  }
}
export function resultCard(s: Result, watch: boolean) {
  const integrity = Math.round((100 * s.health) / s.max)
  return `<section class="modal result ${s.won ? 'victory' : 'defeat'}">
  <div class="result-heading">
  ${frame(s.seats ? (s.won ? 'Four strongholds taken' : 'The last Heart has fallen') : s.won ? 'Twelve waves broken' : 'The Heart has fallen')}
  <h2>${s.won ? 'Victory' : 'Defeat'}</h2>
  <p>${s.eclipse ? 'Eclipse · ' : ''}Wave ${s.wave} · ${clockText(s.tick)} · ${integrity}% crypt health</p></div>
  <div class="ledger-grid">${tile('Slain', s.slain)}${tile('Diverted', s.diverted)}${tile('Built', s.built)}${tile('Rings', s.rings)}${tile('Bone earned', s.earned)}${tile('Bone spent', s.spent)}</div>
  <div class="result-actions">
   <small>${s.reforms} reform${s.reforms === 1 ? '' : 's'} · ${s.seats ? 'Conquest · ' + Number(s.claims) + '/4' : s.site ? 'Hollow' : 'Haven'}</small>
   ${btn('copy', safe(s.code), 'Copy map code', 'code')}
   <div class="row review-options">${s.report ? btn('report', 'Report', 'View battle report') : ''}${watch ? btn('watch', 'Watch last stand') : ''}</div>
   ${btn('retry', 'Retry Same Map', '', 'wide primary')}
   <div class="row">${btn('newmap', 'New Map')}${btn('exit', 'Title')}${soundButton()}</div>
  </div>
 </section>`
}
