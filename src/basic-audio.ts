import bank from './sound-bank.json'
import type { Cue, CueOptions, Song, Volumes } from './mixer'

type Music = { element: HTMLAudioElement; asset: Song; start: number; initial: number }
type Voice = {
  element: HTMLAudioElement
  name: Cue
  gain: number
  priority: number
  ambient: boolean
  timer?: number
}
import { audioUrl } from './audio-url'
const gain = (v: number) => (v / 100) ** 1.25
const time = () => performance.now() / 1000
function release(audio: HTMLAudioElement) {
  audio.onended = null
  audio.onerror = null
  audio.onloadedmetadata = null
  audio.onplaying = null
  audio.pause()
  audio.removeAttribute('src')
  audio.load()
}

/** Some embedded browsers offer media elements without an audio graph.
 * Use short independent files and a smaller, unpanned pool there. */
export class ElementMixer {
  private score?: Music
  private fading?: Music
  private fadeTime = 0
  private air: HTMLAudioElement
  private voices = new Set<Voice>()
  private positions = new Map<Song, number>()
  private last = new Map<Cue, number>()
  private counts: Partial<Record<Cue, number>> = {}
  private failed = new Set<string>()
  private duckUntil = 0
  private peak = 0
  private dropped = 0
  private suspended = false
  private quiet = false
  private preview = false
  private blocked = false
  readonly limit = 7

  constructor(
    private levels: Volumes,
    song: Song,
  ) {
    this.air = new Audio(audioUrl('churchyard', true))
    this.air.loop = true
    this.air.onerror = () => this.failed.add('churchyard')
    this.change(song)
    this.sync()
    this.start(this.air)
  }
  private start(el: HTMLAudioElement) {
    if (this.suspended || el.ended || !el.paused) return
    el.play()
      ?.then(() => {
        this.blocked = false
      })
      .catch((e) => {
        if (e.name === 'NotAllowedError') this.blocked = true
        else if (e.name !== 'AbortError') this.failed.add('media')
      })
  }
  resume() {
    this.suspended = false
    if (this.score) this.start(this.score.element)
    this.start(this.air)
    this.sync()
  }
  suspend() {
    this.suspended = true
    this.score?.element.pause()
    this.air.pause()
    if (this.fading) {
      release(this.fading.element)
      this.fading = undefined
    }
    this.stop(true)
  }
  dispose() {
    this.suspend()
    release(this.air)
    if (this.score) release(this.score.element)
    this.score = undefined
  }
  get state() {
    return this.suspended ? 'suspended' : this.failed.size ? 'partial' : this.blocked ? 'locked' : 'running'
  }
  get stats() {
    return {
      name: this.score?.asset,
      playing: this.score?.element.paused ? undefined : this.score?.asset,
      ambience: !this.air.paused,
      context: this.state,
      failed: [...this.failed],
      pending: 0,
      cues: Object.keys(bank.clips).length,
      count: this.voices.size,
      max: this.peak,
      dropped: this.dropped,
      played: { ...this.counts },
      limit: this.limit,
      bufferMiB: 0,
      sampleRate: undefined,
      mode: 'media',
      position: this.score?.element.currentTime,
    }
  }
  change(song: Song) {
    if (this.score?.asset === song) return
    const now = time()
    if (this.fading) release(this.fading.element)
    if (this.score?.element.loop) this.positions.set(this.score.asset, this.score.element.currentTime)
    this.fading = this.score
    this.fadeTime = now
    const element = new Audio(audioUrl(song, true))
    const end = song === 'triumph' || song === 'lament'
    element.loop = !end
    element.onerror = () => this.failed.add(song)
    if (end) this.stop(false)
    const saved = this.positions.get(song) ?? 0
    element.onloadedmetadata = () => {
      if (saved > 0 && saved < element.duration) element.currentTime = saved
    }
    this.score = { element, asset: song, start: now, initial: end ? 0.15 : 1.2 }
    this.sync()
    this.start(element)
  }
  private level(id: 'music' | 'effects' | 'ambience') {
    if (this.suspended || this.levels.muted) return 0
    return gain(this.levels.master) * gain(this.levels[id])
  }
  private adjust(element: HTMLAudioElement, value: number) {
    value = Math.max(0, Math.min(1, value))
    if (element.muted !== (value === 0)) element.muted = value === 0
    if (Math.abs(element.volume - value) > 0.002) element.volume = value
  }
  private wrap(asset: keyof typeof bank.loops, el: HTMLAudioElement) {
    const loop = bank.loops[asset]
    if (el.currentTime >= loop.end - 0.025 && !el.seeking) el.currentTime = loop.start
  }
  sync() {
    const now = time(),
      paused = this.quiet && !this.preview
    const music = this.level('music') * (paused ? 0.18 : now < this.duckUntil ? 0.38 : 0.88)
    if (this.score) {
      const { element, asset, start, initial } = this.score
      this.adjust(element, music * Math.min(1, (now - start) / initial))
      if (asset !== 'triumph' && asset !== 'lament') this.wrap(asset, element)
    }
    if (this.fading) {
      const t = (now - this.fadeTime) / 0.82
      if (t >= 1) {
        release(this.fading.element)
        this.fading = undefined
      } else this.adjust(this.fading.element, music * (1 - t))
    }
    this.wrap('churchyard', this.air)
    this.adjust(this.air, this.level('ambience') * (paused ? 0.1 : 0.65))
    for (const v of this.voices)
      this.adjust(v.element, this.level(v.ambient ? 'ambience' : 'effects') * v.gain)
  }
  pause(value: boolean) {
    this.quiet = value
    if (value) this.stop(true)
    this.sync()
  }
  audition(value: boolean) {
    this.preview = value
    this.sync()
  }
  private drop(v: Voice) {
    if (!this.voices.delete(v)) return
    clearTimeout(v.timer)
    release(v.element)
  }
  stop(all: boolean) {
    for (const v of this.voices) if (all || !v.ambient) this.drop(v)
  }
  fresh() {
    this.stop(true)
    this.last.clear()
    this.duckUntil = 0
  }
  play(name: Cue, { vol = 1, rate = 1, gap = 0.08, priority = 1, ambient = false, delay = 0 }: CueOptions) {
    const now = time(),
      main = this.level(ambient ? 'ambience' : 'effects')
    if (!main || !vol) return false
    if (now - (this.last.get(name) ?? -10) < gap) {
      this.dropped++
      return false
    }
    if (this.voices.size >= this.limit - (priority < 2 ? 2 : 0)) {
      const candidate = [...this.voices]
        .filter((v) => v.priority < priority)
        .sort((a, b) => a.priority - b.priority)[0]
      if (!candidate) {
        this.dropped++
        return false
      }
      this.drop(candidate)
    }
    const audio = new Audio(audioUrl('individual/' + name, true))
    const v: Voice = { element: audio, priority, gain: vol * 0.8, ambient, name }
    this.voices.add(v)
    this.last.set(name, now)
    this.counts[name] = (this.counts[name] ?? 0) + 1
    this.peak = Math.max(this.voices.size, this.peak)
    audio.onended = () => this.drop(v)
    audio.onerror = () => {
      this.failed.add(name)
      this.drop(v)
    }
    this.adjust(audio, main * v.gain)
    audio.preservesPitch = false
    audio.playbackRate = Math.max(0.55, Math.min(2, rate))
    const play = () => {
      if (!this.voices.has(v)) return
      audio.play()?.catch(() => this.drop(v))
    }
    if (delay) v.timer = window.setTimeout(play, delay * 1000)
    else play()
    if (priority >= 4) this.duckUntil = now + 0.78
    return true
  }
}
