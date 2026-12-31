import { ElementMixer } from './basic-audio'
import { audioUrl } from './audio-url'
import bank from './sound-bank.json'

export type Cue = keyof typeof bank.clips
export type Song = Exclude<keyof typeof bank.loops, 'churchyard'> | 'triumph' | 'lament'
type Asset = Song | 'cues' | 'churchyard'
type Channel = 'music' | 'effects' | 'ambience'
export type Slider = Channel | 'master'
const labels: Record<Song, string> = {
  vespers: bank.loops.vespers.name,
  charge: bank.loops.charge.name,
  procession: bank.loops.procession.name,
  marshal: bank.loops.marshal.name,
  triumph: 'The Heart Endures',
  lament: 'The Last Toll',
}
const base = { master: 82, music: 54, effects: 72, ambience: 32, muted: false }
const storage = 'gravehold.audio.1'
export type Volumes = typeof base
function preferences(): Volumes {
  const result = { ...base }
  try {
    const raw = JSON.parse(localStorage.getItem(storage) ?? '{}')
    for (const id of ['master', 'music', 'effects', 'ambience'] as const) {
      if (Number.isFinite(raw[id])) result[id] = Math.max(0, Math.min(100, Math.round(raw[id])))
    }
    result.muted = raw.muted === true
  } catch {
    /* Private browsing may deny storage. Keep per-session controls. */
  }
  return result
}
const toGain = (level: number) => (level / 100) ** 1.25
function ramp(gain: AudioParam, value: number, when: number, fade: number) {
  gain.cancelScheduledValues(when)
  gain.setValueAtTime(gain.value, when)
  gain.linearRampToValueAtTime(value, when + fade)
}
type Bed = {
  asset: Song | 'churchyard'
  node: AudioBufferSourceNode
  level: GainNode
  started: number
  offset: number
}
type Voice = {
  source: AudioBufferSourceNode
  level: GainNode
  pan?: StereoPannerNode
  priority: number
  name: Cue
  channel: Channel
  start: number
}
export type CueOptions = {
  vol?: number
  rate?: number
  pan?: number
  gap?: number
  priority?: number
  ambient?: boolean
  delay?: number
}
export class Mixer {
  readonly settings = preferences()
  private basic?: ElementMixer
  private ctx?: AudioContext
  private master?: GainNode
  private channel?: Record<Channel, GainNode>
  private submix?: GainNode
  private compressor?: DynamicsCompressorNode
  private loopGain?: GainNode
  private assets = new Map<Asset, AudioBuffer>()
  private pending = new Map<Asset, Promise<AudioBuffer | undefined>>()
  private unavailable = new Set<Asset>()
  private clips = new Map<Cue, AudioBuffer>()
  private voices = new Set<Voice>()
  private last = new Map<Cue, number>()
  private positions = new Map<Song, number>()
  private playing?: Bed
  private air?: Bed
  private scene: Song = 'vespers'
  private nextWild = 6
  private nextDuck = 0
  private endsAt = 0
  private lastWarning = 0
  private mixOpen = false
  private paused = false
  private hidden = false
  private unsupported = false
  private disposed = false
  private compact = matchMedia('(pointer:coarse)').matches
  low = false
  private played: Partial<Record<Cue, number>> = {}
  private highest = 0
  private skipped = 0
  private sequence = 0

  get song() {
    return this.scene
  }
  get title() {
    return labels[this.scene]
  }
  get silent() {
    return this.settings.muted || !this.settings.master
  }
  get state() {
    if (this.basic) return this.basic.state
    return this.unsupported
      ? 'unsupported'
      : this.unavailable.size
        ? 'partial'
        : (this.ctx?.state ?? 'locked')
  }
  get limit() {
    return this.basic?.limit ?? (this.low ? 9 : this.compact ? 13 : 18)
  }
  get available() {
    return (
      !this.silent &&
      !this.hidden &&
      (this.basic
        ? this.basic.state === 'running' || this.basic.state === 'partial'
        : this.ctx?.state === 'running')
    )
  }
  get canHearWorld() {
    return this.available && this.settings.effects > 0 && !this.paused
  }
  get stats() {
    if (this.basic) return this.basic.stats
    let bytes = 0
    for (const asset of [...this.assets.values(), ...this.clips.values()])
      bytes += asset.length * asset.numberOfChannels * 4
    return {
      mode: 'graph',
      name: this.scene,
      playing: this.playing?.asset,
      ambience: !!this.air,
      context: this.ctx?.state,
      failed: [...this.unavailable],
      pending: this.pending.size,
      cues: this.clips.size,
      count: this.voices.size,
      max: this.highest,
      dropped: this.skipped,
      played: { ...this.played },
      limit: this.limit,
      bufferMiB: Math.round((bytes / 1048576) * 100) / 100,
      sampleRate: this.ctx?.sampleRate,
    }
  }

  // Call synchronously inside a user gesture, including the first tap on iOS.
  // Browser/OS playback policy is independent from the game mute switch.
  activate = () => {
    if (this.disposed || this.unsupported || this.hidden || document.hidden || this.silent) return
    if (this.basic) {
      if (this.basic.state !== 'running') this.basic.resume()
      return
    }
    if (!this.ctx) {
      try {
        const Audio =
          window.AudioContext ??
          (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (!Audio) {
          this.fallback()
          return
        }
        try {
          this.ctx = new Audio({ sampleRate: 32000, latencyHint: 'interactive' })
        } catch {
          this.ctx = new Audio()
        }
        const ctx = this.ctx,
          master = ctx.createGain(),
          compressor = ctx.createDynamicsCompressor()
        this.compressor = compressor
        compressor.threshold.value = -13
        compressor.knee.value = 8
        compressor.ratio.value = 7
        compressor.attack.value = 0.003
        compressor.release.value = 0.18
        compressor.connect(master).connect(ctx.destination)
        this.master = master
        const make = () => {
          const g = ctx.createGain()
          g.connect(compressor)
          return g
        }
        this.channel = { music: make(), effects: make(), ambience: make() }
        this.loopGain = ctx.createGain()
        this.loopGain.connect(this.channel.ambience)
        this.submix = ctx.createGain()
        this.submix.connect(this.channel.music)
        this.applyLevels(true)
        // A real source is started in the original trusted event. Mobile Safari
        // can otherwise leave a newly resumed graph waiting for its first buffer.
        const prime = ctx.createBufferSource()
        prime.buffer = ctx.createBuffer(1, 1, ctx.sampleRate)
        prime.connect(master)
        prime.onended = () => prime.disconnect()
        prime.start()
        this.ensureAssets()
      } catch {
        this.fallback()
        return
      }
    }
    if (this.ctx && this.ctx.state !== 'running') {
      void this.ctx
        .resume()
        .then(() => {
          if (!this.hidden) this.ensureAssets()
        })
        .catch(() => {})
    }
  }
  private fallback() {
    void this.ctx?.close().catch(() => {})
    this.ctx = undefined
    try {
      if (!window.Audio || !new Audio().canPlayType('audio/mpeg')) {
        this.unsupported = true
        return
      }
      this.basic = new ElementMixer(this.settings, this.scene)
      this.basic.pause(this.paused)
      this.basic.audition(this.mixOpen)
    } catch {
      this.unsupported = true
    }
  }
  bind() {
    for (const type of ['pointerdown', 'touchend', 'keydown', 'click'])
      document.addEventListener(type, this.activate, { capture: true, passive: true })
    document.addEventListener('visibilitychange', this.visibility)
    window.addEventListener('pagehide', this.background)
    window.addEventListener('pageshow', this.visibility)
  }
  private visibility = () => {
    if (document.hidden) {
      this.background()
      return
    }
    this.hidden = false
    if (this.basic) {
      this.basic.resume()
      return
    }
    if (this.ctx && !this.silent) {
      this.applyLevels()
      void this.ctx
        .resume()
        .then(() => this.ensureAssets())
        .catch(() => {})
    }
  }
  private background = () => {
    this.hidden = true
    this.basic?.suspend()
    this.stopVoices(true)
    if (this.ctx && this.master) {
      const t = this.ctx.currentTime
      this.master.gain.cancelScheduledValues(t)
      this.master.gain.setValueAtTime(0, t)
      void this.ctx.suspend().catch(() => {})
    }
  }
  dispose() {
    this.disposed = true
    this.basic?.dispose()
    for (const type of ['pointerdown', 'touchend', 'keydown', 'click'])
      document.removeEventListener(type, this.activate, true)
    document.removeEventListener('visibilitychange', this.visibility)
    window.removeEventListener('pagehide', this.background)
    window.removeEventListener('pageshow', this.visibility)
    this.stopVoices(true)
    this.stopBed(this.playing, 0)
    this.stopBed(this.air, 0)
    this.compressor?.disconnect()
    void this.ctx?.close().catch(() => {})
    this.clips.clear()
    this.assets.clear()
  }
  private applyLevels(immediate = false) {
    if (!this.ctx || !this.master || !this.channel) return
    const t = this.ctx.currentTime
    const set = (g: GainNode, v: number) => {
      if (immediate) g.gain.value = v
      else ramp(g.gain, v, t, 0.035)
    }
    set(this.master, this.silent || this.hidden ? 0 : toGain(this.settings.master))
    for (const id of ['music', 'effects', 'ambience'] as const)
      set(this.channel[id], toGain(this.settings[id]))
    this.attenuate()
  }
  private attenuate() {
    if (!this.ctx || !this.submix || !this.loopGain) return
    const t = this.ctx.currentTime
    const paused = this.paused && !this.mixOpen
    ramp(this.submix.gain, paused ? 0.2 : 1, t, 0.18)
    ramp(this.loopGain.gain, paused ? 0.1 : 0.67, t, 0.18)
    this.nextDuck = 0
  }
  setPaused(paused: boolean) {
    this.paused = paused
    this.basic?.pause(paused)
    if (paused) this.stopVoices(true)
    this.attenuate()
  }
  audition(active: boolean) {
    this.mixOpen = active
    this.basic?.audition(active)
    this.attenuate()
  }
  update(patch: Partial<Volumes>) {
    const wasMuted = this.silent
    Object.assign(this.settings, patch)
    try {
      localStorage.setItem(storage, JSON.stringify(this.settings))
    } catch {
      /* session only */
    }
    if (!this.silent) {
      this.activate()
      this.ensureAssets()
    } else this.stopVoices(true)
    if (!this.settings.effects) this.stopVoices(false)
    this.basic?.sync()
    this.applyLevels()
    if (wasMuted !== this.silent) document.body.classList.toggle('audio-muted', this.silent)
  }
  toggle() {
    if (this.silent) this.update({ muted: false, master: this.settings.master || base.master })
    else this.update({ muted: true })
  }
  reset() {
    this.update({ ...base })
  }

  private load(asset: Asset): Promise<AudioBuffer | undefined> {
    const ctx = this.ctx
    if (!ctx || this.disposed || this.unavailable.has(asset)) return Promise.resolve(undefined)
    const cached = this.assets.get(asset)
    if (cached) return Promise.resolve(cached)
    const pending = this.pending.get(asset)
    if (pending) return pending
    const request = fetch(audioUrl(asset))
      .then((response) => {
        if (!response.ok) throw Error('Missing ' + asset)
        return response.arrayBuffer()
      })
      .then((raw) => ctx.decodeAudioData(raw))
      .then((buffer) => {
        if (this.disposed) return undefined
        if (asset === 'cues') {
          // Independent slices make pitch variation safe. A slowed attack
          // cannot spill into its neighbour even with codec padding.
          const samples = buffer.getChannelData(0),
            rate = buffer.sampleRate
          const last = Object.values(bank.clips).at(-1)!
          const padding = buffer.duration - (last[0] + last[1] + 0.09) > 0.025 ? Math.round(0.0345 * rate) : 0
          for (const [name, [start, duration]] of Object.entries(bank.clips)) {
            const n = Math.round(start * rate) + padding,
              frames = Math.round(duration * rate)
            const cue = ctx.createBuffer(1, frames, rate)
            cue.getChannelData(0).set(samples.subarray(n, n + frames))
            this.clips.set(name as Cue, cue)
          }
        } else if (
          asset === 'churchyard' ||
          asset === 'triumph' ||
          asset === 'lament' ||
          asset === this.scene
        ) {
          this.assets.set(asset, buffer)
        }
        return buffer
      })
      .catch(() => {
        this.unavailable.add(asset)
        return undefined
      })
      .finally(() => this.pending.delete(asset))
    this.pending.set(asset, request)
    return request
  }
  private ensureAssets() {
    if (!this.ctx || this.disposed || this.silent || this.hidden) return
    if ((this.settings.effects || this.settings.ambience) && !this.clips.size) void this.load('cues')
    if (this.settings.ambience && !this.air)
      void this.load('churchyard').then((data) => {
        if (data && !this.disposed && !this.air && this.settings.ambience)
          this.air = this.startBed('churchyard', data, 0, 1.35)
      })
    if (this.settings.music && this.playing?.asset !== this.scene && (!this.isEnd() || this.endsAt === 0))
      this.requestScore()
  }
  private isEnd() {
    return this.scene === 'triumph' || this.scene === 'lament'
  }
  private startBed(asset: Song | 'churchyard', data: AudioBuffer, offset: number, fade: number) {
    const ctx = this.ctx!,
      t = ctx.currentTime,
      node = ctx.createBufferSource(),
      level = ctx.createGain()
    node.buffer = data
    if (asset !== 'triumph' && asset !== 'lament') {
      const loop = bank.loops[asset]
      node.loop = true
      node.loopStart = loop.start
      node.loopEnd = Math.min(loop.end, data.duration)
      // A short lead-in plays on the first visit; later visits retain position.
      if (offset >= node.loopEnd)
        offset = node.loopStart + ((offset - node.loopStart) % (node.loopEnd - node.loopStart))
    }
    node.connect(level).connect(asset === 'churchyard' ? this.loopGain! : this.submix!)
    level.gain.value = 0
    level.gain.linearRampToValueAtTime(1, t + fade)
    const bed = { asset, node, level, started: t, offset }
    node.onended = () => {
      node.disconnect()
      level.disconnect()
      if (this.playing === bed) this.playing = undefined
      if (this.air === bed) this.air = undefined
    }
    node.start(t, offset)
    return bed
  }
  private stopBed(bed: Bed | undefined, fade: number) {
    if (!bed || !this.ctx) return
    const t = this.ctx.currentTime
    if (bed.asset !== 'churchyard' && bed.node.loop)
      this.positions.set(bed.asset, t - bed.started + bed.offset)
    ramp(bed.level.gain, 0, t, fade)
    bed.node.stop(t + fade + 0.02)
  }
  private requestScore() {
    const target = this.scene,
      request = ++this.sequence
    if (!this.ctx || this.hidden || !this.settings.music || this.silent) {
      this.stopBed(this.playing, 0.22)
      this.playing = undefined
      return
    }
    if (this.playing?.asset === target) return
    const end = this.isEnd()
    if (end) {
      this.stopBed(this.playing, 0.34)
      this.playing = undefined
      this.stopVoices(false)
    }
    void this.load(target).then((data) => {
      if (
        !data ||
        this.disposed ||
        this.scene !== target ||
        request !== this.sequence ||
        this.silent ||
        this.hidden ||
        !this.settings.music
      )
        return
      this.stopBed(this.playing, end ? 0.15 : 1.35)
      this.playing = this.startBed(target, data, this.positions.get(target) ?? 0, end ? 0.12 : 1.35)
      if (end) this.endsAt = this.ctx!.currentTime + data.duration
      // The fading source retains its own buffer until onended. Avoid keeping
      // several waves of decoded stereo PCM on a phone.
      for (const k of this.assets.keys())
        if (k !== target && k !== 'churchyard' && k !== 'triumph' && k !== 'lament') this.assets.delete(k)
    })
  }
  setScore(song: Song) {
    if (song === this.scene) return
    this.scene = song
    this.endsAt = 0
    if (this.basic) {
      this.basic.change(song)
      return
    }
    this.requestScore()
  }
  warmEndings() {
    if (!this.ctx || this.silent || !this.settings.music || this.hidden) return
    void this.load('triumph')
    void this.load('lament')
  }
  resetScene(song: Song) {
    this.basic?.fresh()
    this.last.clear()
    this.stopVoices(true)
    this.lastWarning = 0
    this.setPaused(false)
    this.setScore(song)
  }
  private stopVoices(all: boolean) {
    this.basic?.stop(all)
    for (const v of this.voices) if (all || v.channel === 'effects') this.retire(v)
  }
  private retire(v: Voice) {
    this.voices.delete(v)
    const t = this.ctx!.currentTime
    ramp(v.level.gain, 0, t, 0.012)
    v.source.stop(t + 0.016)
  }
  private duck(t: number, amount: number) {
    if (!this.submix || t < this.nextDuck || this.isEnd()) return
    this.nextDuck = t + 0.4
    const g = this.submix.gain
    ramp(g, amount, t, 0.06)
    g.setTargetAtTime(1, t + 0.4, 0.26)
  }
  play(
    name: Cue,
    { vol = 1, rate = 1, pan = 0, gap = 0.08, priority = 1, ambient = false, delay = 0 }: CueOptions = {},
  ) {
    if (this.basic) return this.basic.play(name, { vol, rate, pan, gap, priority, ambient, delay })
    const ctx = this.ctx,
      clip = this.clips.get(name),
      channel = ambient ? 'ambience' : 'effects'
    if (!ctx || !clip || !this.available || !this.settings[channel] || vol <= 0.002) return false
    const t = ctx.currentTime
    if (t - (this.last.get(name) ?? -10) < gap) {
      this.skipped++
      return false
    }
    // A small pool with reserved headroom for UI, bosses and remote warnings.
    if (this.voices.size >= this.limit - (priority < 2 ? 3 : 0)) {
      let victim: Voice | undefined
      for (const v of this.voices)
        if (
          v.priority < priority &&
          (!victim ||
            v.priority < victim.priority ||
            (v.priority === victim.priority && v.start < victim.start))
        )
          victim = v
      if (!victim) {
        this.skipped++
        return false
      }
      this.retire(victim)
    }
    this.last.set(name, t)
    const source = ctx.createBufferSource(),
      level = ctx.createGain()
    source.buffer = clip
    source.playbackRate.value = Math.max(0.42, Math.min(2.3, rate))
    level.gain.value = Math.min(1.25, vol)
    source.connect(level)
    const bus = this.channel![channel]
    const stereo = pan && ctx.createStereoPanner ? ctx.createStereoPanner() : undefined
    if (stereo) {
      stereo.pan.value = Math.max(-0.84, Math.min(0.84, pan))
      level.connect(stereo).connect(bus)
    } else level.connect(bus)
    const voice: Voice = { source, level, priority, name, channel, start: t }
    this.voices.add(voice)
    this.highest = Math.max(this.highest, this.voices.size)
    this.played[name] = (this.played[name] ?? 0) + 1
    source.onended = () => {
      this.voices.delete(voice)
      source.disconnect()
      level.disconnect()
      stereo?.disconnect()
    }
    source.start(t + delay)
    if (priority >= 4) this.duck(t, 0.38)
    return true
  }
  warn() {
    const now = this.ctx?.currentTime ?? performance.now() / 1000
    if (now < this.lastWarning || !this.canHearWorld) return
    this.lastWarning = now + 5.2
    this.play('crack', { vol: 0.78, priority: 5 })
    this.play('thorn', { vol: 0.52, rate: 0.85, priority: 5, delay: 0.08 })
  }
  ambience() {
    if (this.basic) this.basic.sync()
    const now = this.ctx?.currentTime ?? performance.now() / 1000
    if (!this.available || this.paused || this.isEnd() || now < this.nextWild) return
    this.nextWild = now + 17 + Math.random() * 25
    const random = Math.random()
    const cue = random < 0.45 ? 'owl' : random < 0.75 ? 'crow' : random < 0.92 ? 'breeze' : 'passing'
    this.play(cue, {
      ambient: true,
      pan: (Math.random() - 0.5) * 1.15,
      rate: 0.92 + Math.random() * 0.15,
      vol: cue === 'breeze' ? 0.13 : 0.31,
    })
  }
}
