import { Mixer, type Cue, type Song } from './mixer'
import { DEFS, type Match, type Effect, type Payload } from './sim'
import type { Camera } from './camera'
import type { Point } from './map'

export const bells = ['moon', 'thorn', 'ember'] as const
export function scoreFor(status: Match['state']['status'], wave: number): Song {
  if (status === 'won') return 'triumph'
  if (status === 'lost') return 'lament'
  if (status === 'prep') return 'vespers'
  if (wave === 4 || wave === 8 || wave === 12) return 'marshal'
  return wave <= 3 || wave === 10 ? 'charge' : 'procession'
}
type EventSound = { cue: Cue; vol: number; rate: number; gap: number; priority: number }
const sound = (cue: Cue, vol: number, rate = 1, gap = 0.18, priority = 1): EventSound => ({
  cue,
  vol,
  rate,
  gap,
  priority,
})
const attacks: Partial<Record<Effect['kind'], EventSound>> = {
  knell: sound('swipe', 0.59, 0.91, 0.18, 3),
  herald: sound('pike', 0.48, 0.83, 0.3),
  colossus: sound('smash', 0.85, 0.65, 0.43, 4),
  inquisitor: sound('blast', 0.73, 1.21, 0.43, 4),
  sapper: sound('bash', 0.39, 1.15, 0.33),
  acolyte: sound('heal', 0.3, 1.26, 0.56),
  siege: sound('mortar', 0.6, 0.83, 0.27, 2),
  bulwark: sound('smash', 0.44, 0.92, 0.3),
  block: sound('clang', 0.38, 1.22, 0.31),
  pyre: sound('blast', 0.35, 1.47, 0.36, 2),
  organ: sound('windup', 0.38, 0.74, 0.6, 2),
  lens: sound('arc', 0.32, 0.78, 0.19),
  roost: sound('crow', 0.34, 1.3, 0.91),
  hexer: sound('soul', 0.32, 0.91, 0.36),
  reaper: sound('swipe', 0.44, 1.28, 0.29),
  rider: sound('pike', 0.47, 0.76, 0.3),
  warp: sound('passing', 0.59, 1.42, 0.49, 3),
  knight: sound('clang', 0.34, 0.95, 0.22),
  archer: sound('thwip', 0.29, 1.14, 0.21),
  hound: sound('snarl', 0.38, 1.15, 0.84),
  ballista: sound('bolt', 0.5, 0.85, 0.18, 2),
  wisp: sound('arc', 0.37, 1.27, 0.23, 2),
  mortar: sound('mortar', 0.64, 1.06, 0.31, 2),
  guard: sound('pike', 0.43, 1.17, 0.22),
  cantor: sound('heal', 0.23, 0.79, 0.85),
  frost: sound('frost', 0.37, 1.04, 0.42, 2),
  well: sound('heal', 0.22, 1.26, 0.95),
  ranger: sound('bow', 0.43, 1.37, 0.31, 2),
  warden: sound('bash', 0.64, 0.73, 0.35, 2),
  captain: sound('smash', 0.81, 0.78, 0.5, 3),
  priest: sound('blast', 0.72, 1.25, 0.55, 3),
  marshal: sound('blast', 0.94, 0.76, 0.85, 4),
  chime: sound('chime', 0.88, 1, 0.18, 4),
  echo: sound('chime', 0.31, 0.8, 0.18, 3),
}
const hit = sound('blade', 0.23, 1.28, 0.22)
const death = sound('ribs', 0.2, 0.92, 0.26)
const burst = sound('blast', 0.58, 1.16, 0.36, 2)
const randomRate = () => 0.932 + Math.random() * 0.136

/** Observer only. The runner's order, RNG, events, saves and clock never
 * depend on whether Web Audio is available or a clip has decoded. */
export class GameSound {
  readonly mix = new Mixer()
  private seen = new WeakSet<Effect>()
  private match?: Match
  private hp = 0
  private phase = ''
  private assaultUntil = 0
  private captures = 0
  private keeper = 1
  private heroDown = false
  private countdown = 0
  private limitSteps = 0
  private lastStep = -1
  private nearest = new Map<Cue, { fx: EventSound; pan: number; amp: number }>()
  private lastJob = 0
  private jobStrike = 0
  private readonly footstep: Cue[] = ['step', 'mail', 'bones', 'skeletal']
  init() {
    this.mix.bind()
    document.body.classList.toggle('audio-muted', this.mix.silent)
    if (import.meta.hot) import.meta.hot.dispose(() => this.mix.dispose())
  }
  title() {
    this.match = undefined
    this.phase = ''
    this.mix.resetScene('vespers')
  }
  begin(m: Match, scouting = false) {
    this.match = m
    const s = m.state
    this.seen = new WeakSet(s.effects)
    this.phase = s.status
    this.keeper = m.owner
    this.captures = s.war?.captured.filter(Boolean).length ?? 0
    this.assaultUntil = 0
    this.hp = m.crypt.hp
    this.heroDown = s.reform > 0
    this.countdown = s.countdown
    this.lastStep = -1
    this.limitSteps = 0
    this.lastJob = 0
    this.mix.resetScene(scouting ? 'vespers' : scoreFor(s.status, s.wave))
    if (!scouting) this.mix.warmEndings()
  }
  button(id: string) {
    if (
      id === 'sound' ||
      id === 'quiet' ||
      id === 'confirm' ||
      id === 'start' ||
      id === 'sell' ||
      id === 'upgrade' ||
      id === 'repair' ||
      id.startsWith('special') ||
      /^(study-|temper|bond)[0-2]$/.test(id) ||
      id === 'pin' ||
      id === 'bind' ||
      id === 'undo' ||
      id === 'refresh'
    )
      return
    if (id.startsWith('guide') || id === 'help' || id === 'rites' || id === 'relics' || id === 'queue')
      this.mix.play('coins', { vol: 0.32, rate: 0.74, priority: 3 })
    else if (id.startsWith('card') || id === 'squad')
      this.mix.play('select', { vol: 0.48, rate: 1.18, priority: 3 })
    else if (id.startsWith('bell')) this.mix.play('chip', { vol: 0.25, rate: 1.13, priority: 3 })
    else if (id === 'chime') this.mix.play('windup', { vol: 0.26, rate: 1.4, priority: 3, gap: 0.7 })
    else this.mix.play('tap', { vol: 0.39, rate: 1.07, priority: 3 })
  }
  deny() {
    this.mix.play('deny', { vol: 0.53, rate: 1.03, priority: 3, gap: 0.21 })
  }
  success(action: string, p: Payload) {
    const play = (cue: Cue, vol: number, rate = 1) => this.mix.play(cue, { vol, rate, priority: 3 })
    switch (action) {
      case 'build':
      case 'wall':
        play('place', 0.58)
        break
      case 'repair':
        play('forge', 0.4, 0.95)
        break
      case 'chime':
        play('swipe', 0.7, 0.62)
        break
      case 'hold':
      case 'rally':
      case 'attack':
        play('mail', 0.4, 1.24)
        break
      case 'move':
        play(p.ids?.includes(1) ? 'tap' : 'step', 0.39, 1.1)
        break
      case 'salvage':
        play('rubble', 0.44, 1.32)
        play('coins', 0.39)
        break
      case 'cancelBatch':
      case 'cancel':
        play('coins', 0.52)
        break
      case 'pin':
      case 'refresh':
      case 'priority':
        play('lock', 0.47, 1.14)
        break
      case 'relic':
        play('chime', 0.64, 1.12)
        break
    }
  }
  private relative(a: Camera, p: Point) {
    const screen = a.screen(p),
      x = ((screen.x - a.w / 2) * 2) / a.w,
      y = ((screen.y - a.h / 2) * 2) / a.h
    const d = Math.max(Math.abs(x), Math.abs(y))
    if (d > 1.18) return
    const focus = Math.min(1, Math.max(0.075, a.z / a.combat))
    return { pan: x * 0.64, amp: Math.sqrt(focus) * (1 - 0.44 * d) }
  }
  private world(fx: EventSound, p: Point, a: Camera) {
    const pos = this.relative(a, p)
    if (!pos && fx.priority < 4) return
    const amp = pos?.amp ?? 0.3,
      pan = pos?.pan ?? 0
    const last = this.nearest.get(fx.cue)
    if (!last || last.fx.priority < fx.priority || (last.fx.priority === fx.priority && last.amp < amp))
      this.nearest.set(fx.cue, { fx, pan, amp })
  }
  private effect(m: Match, a: Camera, e: Effect) {
    const mix = this.mix
    switch (e.kind) {
      case 'ring':
        mix.play(bells[e.value], { priority: 5, gap: 0.1, vol: 1.01 })
        break
      case 'reform':
        mix.play('heal', { priority: 4, vol: 0.71, rate: 0.86 })
        break
      case 'mastery':
        mix.play('forge', { vol: 0.64, rate: e.value >= 3 ? 1.1 + e.value * 0.04 : 1, priority: 4 })
        mix.play('chime', { vol: 0.48, rate: e.value === 3 ? 1.52 : 1.22, priority: 3, delay: 0.08 })
        break
      case 'build': {
        const u = m.unitByID(e.source)
        if (u && DEFS[u.kind].speed) {
          mix.play('bones', { vol: 0.5, priority: 3, gap: 0.35 })
          mix.play('soul', { vol: 0.32, priority: 3, rate: 1.75, gap: 0.52 })
        } else if (u?.kind === 'fence') this.world(sound('wood', 0.64, randomRate(), 0.15, 2), e, a)
        else mix.play('mason', { vol: 0.52, priority: 3, gap: 0.16, rate: randomRate() })
        break
      }
      case 'hound':
        this.world(e.source % 2 ? sound('growl', 0.39, 1.1, 0.9) : attacks.hound!, e, a)
        break
      case 'wisp':
        this.world(e.source % 3 === 0 ? sound('sparks', 0.32, 1.33, 0.27, 2) : attacks.wisp!, e, a)
        break
      case 'hit':
        this.world(e.radius ? burst : hit, e, a)
        break
      case 'death':
        if (e.source !== m.hero.id) this.world(death, e, a)
        break
      case 'income':
      case 'heal':
      case 'ward':
        break
      default: {
        const effect = attacks[e.kind]
        if (effect) this.world(effect, e, a)
      }
    }
  }
  private warnings(m: Match, a: Camera) {
    const s = m.state
    if (s.reform && !this.heroDown) this.mix.play('soul', { rate: 0.72, vol: 0.68, priority: 5 })
    this.heroDown = s.reform > 0
    if (m.crypt.hp < this.hp && m.crypt.hp > 0) this.mix.warn()
    this.hp = m.crypt.hp
    if (
      s.status === 'prep' &&
      !s.tutorial &&
      s.countdown <= 60 &&
      s.countdown > 0 &&
      s.countdown % 20 === 0 &&
      s.countdown !== this.countdown
    )
      this.mix.play('chip', { priority: 3, vol: 0.21, rate: 0.84 + 0.005 * (60 - s.countdown) })
    this.countdown = s.countdown
    const job = s.jobs[0]
    if (job && job.progress) {
      if (job.id !== this.lastJob) {
        this.lastJob = job.id
        this.jobStrike = 0
      }
      if (job.progress >= this.jobStrike + 10) {
        this.jobStrike = job.progress
        this.world(sound('timber', 0.38, 1.24, 0.29), m.hero, a)
      }
    }
    // The most urgent nearby wind-up and one set of footsteps are sufficient
    // even if a whole company enters the screen in a single frame.
    if (this.lastStep === s.tick) return
    this.lastStep = s.tick
    let warn = false,
      step = false
    const foot = s.tick >= this.limitSteps
    for (const u of s.units) {
      if (u.hp <= 0 || (u.team === 2 && !m.visible(u))) continue
      if (!warn && u.windup && u.team === 2 && DEFS[u.kind].elite && u.windup === DEFS[u.kind].windup) {
        const type = u.kind === 'priest' ? 'windup' : u.kind === 'marshal' ? 'horn' : 'mail'
        if (this.relative(a, u) || this.relative(a, { x: u.aimX, y: u.aimY })) {
          this.mix.play(type, { priority: 4, rate: u.kind === 'marshal' ? 0.78 : 1.17, vol: 0.6, gap: 1.4 })
          warn = true
        }
      }
      if (foot && !step && u.moving && u !== m.hero && a.z > a.combat * 0.54 && !this.mix.low) {
        const pos = this.relative(a, u)
        if (pos) {
          const clip = this.footstep[(u.id + Math.floor(s.tick / 7)) % this.footstep.length]
          this.mix.play(clip, { vol: 0.14 * pos.amp, rate: randomRate(), pan: pos.pan, gap: 0.26 })
          this.limitSteps = s.tick + 7
          step = true
        }
      }
      if (warn && (step || !foot)) break
    }
  }
  observe(m: Match, a: Camera) {
    if (this.match !== m) return
    const s = m.state,
      mix = this.mix
    if (s.war) {
      if (this.keeper !== m.owner) {
        this.hp = m.crypt.hp
        this.heroDown = !!s.reform
        this.keeper = m.owner
      }
      if (s.status !== 'won' && s.status !== 'lost' && !m.exploring) {
        const wins = s.war.captured.filter(Boolean).length
        if (wins > this.captures) {
          this.captures = wins
          mix.play('chime', { priority: 5, vol: 0.77, rate: 1.22 })
          mix.play('coins', { priority: 4, vol: 0.64, delay: 0.28 })
        }
        if (s.tick % 10 === 0 && s.war.captured.some((held, i) => !held && m.assaulting(i)))
          this.assaultUntil = s.tick + 80
        if (s.tick % 10 === 0 || s.status !== this.phase)
          mix.setScore(s.tick < this.assaultUntil ? 'marshal' : scoreFor(s.status, s.wave))
      }
    }
    if (s.status !== this.phase) {
      this.phase = s.status
      if (!s.war || s.status === 'won' || s.status === 'lost') mix.setScore(scoreFor(s.status, s.wave))
      if (s.status === 'wave') {
        mix.play('horn', { vol: 0.83, priority: 5, rate: s.wave % 4 === 0 ? 0.76 : 1.04 })
        if (s.wave % 4 === 0) mix.play('mortar', { vol: 0.56, priority: 4, delay: 0.18 })
      } else if (s.status === 'prep') {
        mix.play('coins', { vol: 0.48, priority: 3 })
        mix.play('heal', { vol: 0.56, priority: 4, rate: 1.23 })
      } else return
    }
    if (!mix.canHearWorld) {
      this.hp = m.crypt.hp
      this.heroDown = s.reform > 0
      return
    }
    this.nearest.clear()
    this.warnings(m, a)
    for (let i = s.effects.length - 1; i >= 0; i--) {
      const e = s.effects[i]
      if (e.age > 1) break
      if (this.seen.has(e)) continue
      this.seen.add(e)
      if (!s.war || m.visible(e) || m.visible({ x: e.tx, y: e.ty }) || e.kind === 'ring') this.effect(m, a, e)
    }
    let left = mix.low ? 2 : 4
    const pending = [...this.nearest.values()].sort((l, r) => r.fx.priority - l.fx.priority || r.amp - l.amp)
    for (const { fx, amp, pan } of pending) {
      const varied = fx.priority < 3 ? randomRate() : 1
      if (
        mix.play(fx.cue, {
          vol: fx.vol * amp,
          pan,
          rate: fx.rate * varied,
          gap: fx.gap,
          priority: fx.priority,
        }) &&
        --left === 0
      )
        break
    }
  }
}
