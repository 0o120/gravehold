import '@fontsource/cinzel/latin-700.css'
import '@fontsource/cinzel-decorative/latin-700.css'
import '@fontsource/alegreya-sans/latin-500.css'
import '@fontsource/alegreya-sans/latin-700.css'
import './style.css'
import './inspector.css'
import './book.css'
import './sound.css'
import './chronicle.css'
import './hand.css'
import './report.css'
import './planning.css'
import './front.css'
import './shortcuts.css'
import './economy.css'
import { frontierWorld } from './frontier'
import { FieldCommands, surveyShell, conquestSetup } from './front-ui'
import { warTable, waveHint } from './planning'
import { battleReport } from './report'
import { hand, handControls, riteMenu } from './hand'
import { BASIC, role, isTroop } from './units'
import {
  CURRENT_RULES,
  usesCardEconomy,
  permanent,
  cardOrder,
  availableCard,
  RESERVE,
  buildPrice,
} from './economy'
import { BELLS, rank, forgePaths, studyBlocked } from './rites'
import { Chronicle, Playback, clockText, resultCard, score } from './chronicle'
import { GameSound } from './game-sound'
import { SoundPanel, titleSound, soundButton, quickMute } from './sound-panel'
import { fieldGuide } from './book'
import { orders } from './orders'
import { inspect, renderContext, shortfall, type InspectMode } from './inspector'
import { generate, parseCode, type Point } from './map'
import { SONGS, RELICS, relicCount, specialization } from './progression'
import { Match, DEFS, type Unit, type Kind, type Payload } from './sim'
import { Camera, clamp, SIN, type Pose } from './camera'
import { Renderer, names, sigils, type View } from './renderer'
import { svg, image, btn, keyBtn, cost, seconds, frame, html, mapLabel } from './icons'
import { input } from './input'
import { interpolated } from './animation'
const $ = (id: string) => document.getElementById(id)!
const ui = $('ui'),
  menu = $('menu'),
  mini = $('mini')
const navUI =
  btn('z+', '+', 'Zoom in') +
  btn('z−', '−', 'Zoom out') +
  keyBtn('map', svg('map') + '<small id="mapName">Map</small>', 'Map / Return (M)')
const storage = 'gravehold.solo.1',
  conquestStorage = 'gravehold.conquest.1',
  prefs = 'gravehold.settings'
const fresh = (): View => ({
  scouting: false,
  site: 0,
  selected: [1],
  bell: -1,
  debug: false,
  low: false,
  detail: false,
  showRoutes: false,
})
const get = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
const put = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v)
  } catch {
    toast('Storage unavailable · checkpoint could not be saved')
  }
}
function readObject(key: string) {
  try {
    const value = JSON.parse(get(key) || 'null')
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null
  } catch {
    return null
  }
}
const options = {
  low: false,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  learned: false,
  ...readObject(prefs),
}
const query = new URLSearchParams(location.search)
let timeout = 0
function toast(msg: string) {
  $('toast').textContent = msg
  clearTimeout(timeout)
  timeout = window.setTimeout(() => ($('toast').textContent = ''), 2900)
}
const esc = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
function nav() {
  return '<div id="zoom">' + navUI + '</div>'
}
export class Game {
  readonly chronicle = new Chronicle()
  readonly field = new FieldCommands(this, toast)
  count = 1
  readonly desk = document.createElement('dialog')
  review?: Playback
  private scrubbing = false
  private resumeScrub = false
  readonly audio = new GameSound()
  readonly sounds = new SoundPanel(this.audio.mix)
  r = new Renderer()
  get a() {
    return this.r.cam
  }
  m!: Match
  v = fresh()
  lesson = 0
  paused = false
  private pauseFrames = 0
  speed = 1
  active = false
  expanded = false
  size = 192
  seed = ''
  learn = true
  eclipse = false
  last = 0
  dt = 0
  lastUI = 0
  nextOrder = 'move'
  info = false
  choosingRite = -1
  tradingFor = 0
  reporting = -1
  planWave = 0
  planEnemy = 0
  private pickRelic = -1
  inspection: InspectMode = 'stats'
  keys = new Set<string>()
  lastSave = 0
  lastHit = 0
  hit?: Point
  over = false
  previous?: Pose
  wide = true
  short = false
  pinned = false
  mouseControls = false
  repeat = false
  wallTurn = 0
  wallFrom?: Point
  wallEnd?: Point
  hover?: Point // CSS pixels, projected after camera movement.
  cardKey = ''
  statusKey = ''
  lastJob = 0
  orderTime = 0
  metrics = { frames: [] as number[], ticks: [] as number[], missed: 0, generation: 0 }
  get testing() {
    return query.has('test') || query.has('stress')
  }
  async init() {
    await this.r.init()
    this.audio.init()
    this.desk.id = 'desk'
    document.body.append(this.desk)
    this.desk.onclose = () => this.desk.replaceChildren()
    this.desk.addEventListener('click', (event) => {
      if (event.target === this.desk) this.desk.close()
    })
    if (this.testing) Object.assign(window, { game: this })
    window.addEventListener('resize', () => this.resize())
    visualViewport?.addEventListener('resize', () => this.resize())
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.interrupt()
    })
    window.addEventListener('pagehide', () => this.interrupt())
    document.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('[data-act]')
      if (b) this.action(b.dataset.act!)
    })
    input(this)
    if (query.has('stress'))
      this.stress(Number(query.get('stress')), query.has('crowd'), query.has('detail'), query.has('low'))
    else this.title()
    requestAnimationFrame((t) => this.frame(t))
  }
  title() {
    this.active = false
    ui.inert = false
    this.paused = false
    this.over = false
    this.keys.clear()
    ui.innerHTML = ''
    mini.hidden = true
    document.body.className = 'title'
    this.audio.title()
    this.review = undefined
    const slots = [storage, conquestStorage]
      .map((key) => ({ key, save: readObject(key) }))
      .filter(({ save }) => Number.isInteger(save?.wave) && save.wave >= 1 && (save.war || save.wave <= 12))
      .sort((a, b) => (b.save.savedAt ?? 0) - (a.save.savedAt ?? 0))
    this.resumeSlots = slots.map(({ key }) => key)
    const savedButtons = slots
      .map(({ save }, i) => {
        const hint = save.war
          ? save.exploring
            ? 'Survey'
            : 'Forts ' + (Number.isInteger(save.forts) ? save.forts : 0) + '/4'
          : 'Wave ' + save.wave
        const label =
          slots.length > 1
            ? (save.war ? 'Conquest' : 'Survival') + '<small>' + hint + '</small>'
            : 'Continue · ' + hint
        return btn(
          i ? 'resumeOther' : 'continue',
          label,
          'Resume ' + (save.war ? 'Conquest' : 'Survival'),
          'wide',
        )
      })
      .join('')
    menu.innerHTML = `${titleSound()}<div class="front-tools">${btn('guide0', svg('book') + 'Guide', 'Field guide')}${btn('history', svg('flag') + 'Chronicle', 'Match history')}</div><div class="titleblock">${frame('The three bells')}<h1>Gravehold</h1>
  <div class="setup"><div class="row size">${btn('standard', 'Standard<small>192 × 192</small>', '', 'on')}${btn('grand', 'Grand<small>256 × 256</small>')}</div>
  <div class="seed"><input id="seed" type="text" maxlength="1100" autocorrect="off" spellcheck="false" autocomplete="off" aria-label="Map seed or code" placeholder="Seed or map code">${btn('random', '⟳', 'Roll a new seed')}</div>
  <div class="setup-options"><label><input id="learn" type="checkbox" ${options.learned ? '' : 'checked'}> Guided opening</label>${btn('difficulty', '<span id="difficulty"></span>', 'Choose difficulty')}</div>
  <div class="choose-game">${btn('conquest', 'Conquest<small>Take four forts</small>', 'Start Conquest', 'primary')}${btn('new', 'Survival<small>Hold 12 waves</small>', 'New Survival game')}</div>
  ${slots.length > 1 ? '<div class="resume-games"><b>Resume</b>' + savedButtons + '</div>' : savedButtons}</div></div>`
    this.pick(this.size)
    this.showMode()
    this.sounds.sync()
  }
  showMode() {
    html('difficulty', (this.eclipse ? svg('eclipse') + ' Eclipse' : 'Normal') + ' ▾')
  }
  chooseMode() {
    const choice = (id: string, icon: string, name: string, hint: string, selected: boolean) =>
      btn(
        id,
        image(icon) + '<span><b>' + name + '</b><small>' + hint + '</small></span>',
        name,
        selected ? 'on' : '',
      )
    this.desk.innerHTML = `<div class="modal book difficulty">
    <div class="book-head"><h2>Difficulty</h2>${btn('dismissDesk', 'Back')}</div>
    <div class="book-content">
    ${choice('normalMode', 'knell', 'Normal', 'Defend your Heart and master the bells. Conquer four commanders in Conquest or hold out for twelve waves in Survival.', !this.eclipse)}
    ${choice('eclipseMode', 'herald', 'Eclipse', 'A harder siege. Enemy health rises from 20% extra to 64% extra. Heralds join from wave 3. Break their protection with focused fire, marks or diversions.', this.eclipse)}
    </div></div>`
    this.desk.showModal()
  }
  pick(n: number) {
    this.size = n
    for (const d of ['standard', 'grand'])
      menu
        .querySelector('[data-act="' + d + '"]')
        ?.classList.toggle('on', n === (d === 'standard' ? 192 : 256))
  }
  conquer(size: number, seed: string, seats = 1) {
    this.size = size
    this.seed = seed
    this.count = seats
    const m = new Match(frontierWorld(size, seed), 0, this.learn, CURRENT_RULES, seats)
    if (this.eclipse) m.command('eclipse')
    this.start(m)
    this.save()
  }
  scout(size: number, seed: string) {
    this.review = undefined
    this.m = new Match(generate(size, seed), 0, this.learn)
    this.size = size
    this.seed = seed
    this.reset(true)
    ui.innerHTML = `<div class="plate atlas"><strong>${this.m.world.family}</strong>${btn('copy', mapLabel(this.m.world.code), 'Copy map code')}</div>
  ${btn('exit', '×', 'Back to title', 'exit')}${nav()}
  <div class="scout">
  <strong>${this.eclipse ? 'Eclipse · ' : ''}${this.resumeSlots.includes(storage) ? 'Claim replaces your Survival save' : 'Choose a Heart Crypt'}</strong>
  <div class="row">${btn('site0', 'A · Haven<small>Recommended</small>', '', 'on')}${btn('site1', 'B · Hollow<small>Alternate site</small>')}${btn('begin', 'Claim A', '', 'primary')}</div>
  <small>◇ Outposts &nbsp; · &nbsp; ▼ First attack &nbsp; · &nbsp; Tap a site to inspect</small></div>`
    this.resize()
    this.a.fly(this.m.crypt, this.a.fit, false, false)
    this.hud()
  }
  site(i: number) {
    this.v.site = i
    this.m = new Match(this.m.world, i, this.learn)
    for (const k of [0, 1]) ui.querySelector('[data-act="site' + k + '"]')!.classList.toggle('on', i === k)
    ui.querySelector('[data-act="begin"]')!.textContent = i ? 'Claim B' : 'Claim A'
    this.a.fly(this.m.crypt, this.a.build)
  }
  reset(scout = false) {
    this.last = performance.now()
    this.bottomLimit = 0
    this.v = { ...fresh(), scouting: scout, low: options.low }
    this.active = true
    ui.inert = false
    this.over = this.paused = this.expanded = this.info = false
    this.previous = undefined
    this.speed = 1
    this.lesson = 0
    this.nextOrder = 'move'
    this.dt = 0
    this.lastUI = 0
    this.lastSave = 0
    this.statusKey = ''
    this.lastJob = 0
    this.hover = undefined
    this.pinned = false
    this.repeat = false
    this.wallFrom = this.wallEnd = undefined
    this.wallTurn = 0
    this.tradingFor = 0
    this.cardKey = ''
    this.choosingRite = -1
    this.keys.clear()
    this.r.cam = new Camera(this.m.world.n)
    this.a.reduced = options.reduced
    this.r.routeKey = ''
    this.r.lastMini = 0
    mini.hidden = true
    menu.innerHTML = ''
    $('toast').textContent = ''
    document.body.className = scout ? 'scouting' : 'playing'
    this.audio.mix.low = this.v.low
    this.audio.begin(this.m, scout)
    this.sounds.sync()
  }
  start(m = this.m) {
    this.review = undefined
    this.m = m
    this.eclipse = !!m.state.eclipse
    if (m.state.version === 1 && !m.state.updated) m.command('update')
    if (!m.state.council) m.command('renew')
    if (!m.state.ledger) m.command('tally')
    this.chronicle.recorder.reset(m)
    this.reset()
    this.field.reset()
    this.v.selected = [m.hero.id]
    this.count = m.seats
    const h = image('knell', true)
    ui.innerHTML = `<div class="plate purse">${keyBtn('plan', svg('bone') + '<b id="bone"></b><small id="income"></small>', 'Plan your hand and scout waves (I)')}${btn('crypt', svg('crypt') + '<b id="hp"></b>', 'Heart Crypt · inspect')}</div>
  <div class="plate wave">${btn('wave', '<span id="wave"></span>', 'Wave details and attack routes')}<div class="bells">${names.map((name, i) => btn('bell' + i, svg('bell') + '<small id="bell' + i + '"></small>', name + ' bell')).join('')}</div></div>
  <div class="transport">${quickMute()}${btn('speed', '1×', 'Game speed')}${keyBtn('pause', svg('pause'), 'Pause (P)')}</div>
  <div id="intel"></div>${nav()}
  <div id="dock">${keyBtn('hero', h + '<span id="ghost"></span>', 'Find Knell (Space)', 'round portrait')}<div id="kit"></div>
  ${keyBtn('chime', svg('key') + '<span id="chime"></span>', 'Last Chime · aim', 'round chime')}</div>
  <div id="chants"></div><div id="tools">${keyBtn('rites', svg('book') + '<small>Rites</small><b hidden></b>', 'Bell Rites (B)')}${keyBtn('squad', svg('squad') + '<small>Squad</small>', 'Select all troops')}${btn('mini', '▦', 'Toggle minimap')}</div>
  <div id="context"></div><div id="jobs"></div>
  <div id="edges">${btn('hero', h + '<span></span>', 'Find Knell', 'round edge portrait')}${btn('threat', '<span></span>', 'Focus incoming attack', 'round edge threat')}</div>
  ${m.state.war ? surveyShell() : ''}<div id="debug"></div>`
    this.resize()
    this.sounds.sync()
    this.a.fly(this.m.hero, this.a.combat, true)
    this.hud()
  }
  stress(count: number, crowd: boolean, detail = false, low = false) {
    const t = performance.now()
    const m = new Match(generate(256, 'lily'), 0)
    const generation = performance.now() - t
    m.stress(clamp(Math.floor(count || 2500), 1, 2500), crowd)
    this.start(m)
    this.v.detail = detail
    this.v.low = low
    this.resize()
    this.a.fly(m.crypt, crowd ? this.a.district : this.a.combat, false, false)
    this.metrics = { frames: [], ticks: [], missed: 0, generation }
  }
  resize() {
    if (!this.active) return
    const w = innerWidth,
      h = innerHeight
    this.short = h <= 540
    this.wide = w >= 930
    const cs = getComputedStyle(ui)
    const top = parseFloat(cs.paddingTop) || 0,
      bottom = parseFloat(cs.paddingBottom) || 0,
      left = parseFloat(cs.paddingLeft) || 0,
      right = parseFloat(cs.paddingRight) || 0
    const phone = !this.wide && !this.short
    const campaignPhone = phone && this.m.state.war && !this.review
    const panel = this.m.exploring
      ? this.short
        ? 111
        : phone
          ? 189
          : 166
      : this.v.scouting
        ? this.short
          ? 89
          : 133
        : this.short
          ? 68
          : campaignPhone
            ? 149
            : phone
              ? 98
              : 107
    const head = this.m.exploring
      ? this.short
        ? 56
        : phone
          ? this.m.seats > 1
            ? 157
            : 105
          : 75
      : this.v.scouting
        ? this.short
          ? 50
          : phone
            ? 117
            : 70
        : this.short
          ? 47
          : campaignPhone
            ? 158
            : phone
              ? 108
              : 78
    const side = this.short ? 52 : 0
    this.a.resize(w, h, top + head, bottom + panel, left + side, right + side)
    this.lastUI = 0
    this.audio.mix.low = this.v.low
    this.r.resize(this.v.low)
  }
  save() {
    if (!this.active || this.over || this.v.scouting || this.m.state.stress || this.review) return
    const s = this.m.state
    put(
      s.war ? conquestStorage : storage,
      JSON.stringify({
        savedAt: Date.now(),
        tips: this.field.showHints,
        wave: s.wave + (s.status === 'prep' ? 1 : 0),
        war: !!s.war,
        exploring: this.m.exploring,
        forts: s.war?.captured.filter(Boolean).length,
        keeper: this.m.owner,
        state: this.m.save(),
        ...this.a.checkpoint(),
        lesson: this.lesson,
        speed: this.speed,
      }),
    )
    this.lastSave = s.tick
  }
  private resumeSlots: string[] = []
  resume(slot = 0) {
    try {
      const key = this.resumeSlots[slot] ?? storage
      const t = JSON.parse(get(key)!)
      const m = Match.load(t.state)
      if (
        !!m.state.war !== (key === conquestStorage) ||
        m.state.stress ||
        (t.keeper && !m.selectSeat(t.keeper))
      )
        throw Error('Invalid save slot')
      this.start(m)
      this.size = m.world.n
      this.seed = m.world.seed
      this.lesson = Number.isInteger(t.lesson) ? t.lesson : 0
      this.field.showHints = t.tips ?? m.state.lesson
      this.speed = t.speed === 2 ? 2 : 1
      ui.querySelector('[data-act="speed"]')!.textContent = this.speed + '×'
      this.a.restore(t.camera, t.returnCamera)
      this.hud()
      this.pause()
    } catch {
      if (this.active) this.title()
      toast('Could not restore that checkpoint. Your saves are unchanged.')
    }
  }
  interrupt() {
    this.keys.clear()
    if (this.review) {
      this.resumeScrub = false
      this.scrubbing = false
      this.paused = true
      this.audio.mix.setPaused(true)
      this.watchHud()
      return
    }
    if (this.active && !this.v.scouting && !this.over) {
      this.save()
      if (!this.paused) this.pause()
    }
  }
  settings() {
    options.reduced = this.a.reduced
    options.low = this.v.low
    put(prefs, JSON.stringify(options))
  }
  pause() {
    if (!this.active || this.v.scouting || this.over) return
    this.paused = !this.paused
    this.audio.mix.setPaused(this.paused)
    ui.inert = this.paused
    this.pauseFrames = this.paused ? 5 : 0
    $('toast').textContent = ''
    this.keys.clear()
    if (this.paused) {
      // An order can finish just before the menu opens, between HUD
      // updates. Keep the visible hand and wallet in sync with the menu.
      this.hud()
      this.save()
      this.pausedMenu()
    } else {
      menu.innerHTML = ''
      this.last = performance.now()
    }
  }
  pausedMenu() {
    menu.innerHTML = `<div class="modal">${frame('Gravehold')}<h2>Paused</h2>
   <p>${this.eclipse ? 'Eclipse · ' : ''}${this.m.world.family} · ${this.m.exploring ? 'Survey' : 'Wave ' + Math.max(1, this.m.state.wave)}</p>${btn('copy', mapLabel(this.m.world.code), 'Copy map code', 'code')}
   ${!usesCardEconomy(this.m.state) ? '<small class="legacy-rules">Legacy rules · New games use the updated economy.</small>' : ''}
   ${btn('pause', 'Resume', '', 'primary wide')}
   <div class="row">${btn('low', this.v.low ? 'Low power' : 'High quality')}${btn('motion', this.a.reduced ? 'Reduced motion' : 'Full motion')}</div>
   <div class="row">${soundButton()}${btn('help', 'Field guide')}${btn('report', 'Report', 'Battle report')}</div>
   <div class="row">${btn('retry', 'Retry map')}${btn('debug', 'Debug ' + (this.v.debug ? 'on' : 'off'))}${btn('exit', 'Save & quit')}</div></div>`
  }
  guide(page: number, selected = -1) {
    this.pickRelic = selected
    if (!this.paused) this.pause()
    const top = selected < 0 ? 0 : (menu.querySelector('.book-content')?.scrollTop ?? 0)
    menu.innerHTML = fieldGuide(this.m, page, selected)
    menu.querySelector('.book-content')!.scrollTop = top
    if (selected >= 0) menu.querySelector('.relic.on')?.scrollIntoView({ block: 'nearest' })
  }
  end() {
    // Present the exact final health and resource balance under the results.
    this.hud()
    this.r.draw(this.m, this.v, 1)
    this.over = true
    ui.inert = true
    $('toast').textContent = ''
    if (!this.m.state.stress) {
      try {
        localStorage.removeItem(this.m.state.war ? conquestStorage : storage)
      } catch {}
      if (!this.chronicle.finish(this.m)) toast('This result is available for this session only.')
    }
    menu.innerHTML = resultCard(score(this.m), !!this.chronicle.latest && !this.m.state.stress)
  }
  openDesk(page = -1) {
    this.desk.innerHTML = page < 0 ? this.chronicle.html() : fieldGuide(undefined, page)
    if (!this.desk.open) this.desk.showModal()
    this.desk.querySelector('.book-content')?.scrollTo(0, 0)
  }
  watch() {
    const clip = this.chronicle.latest
    if (!clip) return
    if (this.desk.open) this.desk.close()
    let playback: Playback
    try {
      playback = new Playback(clip)
    } catch {
      toast('This replay cannot be opened.')
      return
    }
    this.review = playback
    this.m = playback.m
    this.reset()
    this.scrubbing = false
    this.resumeScrub = false
    document.body.classList.add('replaying')
    ui.innerHTML = `<div class="watch-top plate"><b>Last stand</b><small id="reviewWave"></small></div>${nav()}
    <div class="watch-controls plate">
     ${btn('reviewPlay', 'Pause', 'Play or pause replay')}
     ${btn('speed', '1×', 'Replay speed')}
     <input type="range" min="0" max="${playback.length}" value="0" id="timeline" aria-label="Replay time">
     <output for="timeline" id="reviewTime"></output>
     ${btn('hero', 'Knell', 'Find Knell')}${quickMute()}${btn('finishReview', 'Exit', 'Exit replay')}
    </div>`
    const timeline = $('timeline') as HTMLInputElement
    timeline.oninput = () => {
      if (!this.scrubbing) {
        this.resumeScrub = !this.paused
        this.scrubbing = true
        this.paused = true
        this.audio.mix.setPaused(true)
      }
      $('reviewTime').textContent = clockText(timeline.valueAsNumber) + ' / ' + clockText(playback.length)
    }
    timeline.onchange = () => this.seek(timeline.valueAsNumber, this.resumeScrub)
    timeline.onpointercancel = () => {
      if (this.scrubbing) this.seek(playback.position, this.resumeScrub)
    }
    this.resize()
    const end = clip.lastFort === undefined ? undefined : this.m.world.frontier?.keeps[clip.lastFort]
    this.a.fly(end ?? this.m.crypt, this.a.build, false, false)
    this.watchHud()
    this.sounds.sync()
  }
  private seek(frame: number, play: boolean) {
    const r = this.review
    if (!r) return
    try {
      r.seek(frame)
    } catch {
      this.failedReplay()
      return
    }
    this.m = r.m
    this.scrubbing = false
    this.paused = r.done || !play
    this.dt = 0
    this.last = performance.now()
    this.audio.begin(this.m)
    this.audio.mix.setPaused(this.paused)
    this.watchHud()
  }
  private failedReplay() {
    this.title()
    toast('Replay ended unexpectedly. Your active save was preserved.')
  }
  private watchHud() {
    const r = this.review
    if (!r) return
    const toggle = ui.querySelector<HTMLButtonElement>('[data-act=reviewPlay]')!
    const text = r.done ? 'Again' : this.paused ? 'Play' : 'Pause'
    if (toggle.textContent !== text) toggle.textContent = text
    html(
      'reviewWave',
      (this.m.state.war
        ? 'Forts ' + this.m.state.war.captured.filter(Boolean).length + '/4'
        : 'Wave ' + this.m.state.wave) +
        (r.done ? (this.m.state.status === 'won' ? ' · Victory' : ' · Defeat') : ''),
    )
    html('mapName', this.a.overview ? 'Return' : 'Map')
    if (!this.scrubbing) {
      const slider = $('timeline') as HTMLInputElement
      slider.value = '' + r.position
      $('reviewTime').textContent = clockText(r.position) + ' / ' + clockText(r.length)
    }
  }
  private watchAction(id: string) {
    const review = this.review!
    if (id === 'cancel' || id === 'finishReview') {
      this.title()
      this.openDesk()
      return
    }
    if (id === 'pause' || id === 'reviewPlay') {
      if (review.done) {
        this.seek(0, true)
        return
      }
      this.paused = !this.paused
      this.last = performance.now()
      this.audio.mix.setPaused(this.paused)
    }
    if (id === 'map') this.a.map()
    if (id === 'hero') this.a.fly(this.m.hero, this.a.combat, true)
    if (id === 'z+' || id === 'z−') this.a.zoom(id === 'z+' ? 1.13 : 1 / 1.13)
    if (id === 'speed') {
      this.speed = 3 - this.speed
      ui.querySelector('[data-act="speed"]')!.textContent = this.speed + '×'
    }
    this.watchHud()
  }
  frame(t: number) {
    const elapsed = Math.max(0, t - this.last)
    this.last = t
    requestAnimationFrame((n) => this.frame(n))
    if (this.sounds.open) this.sounds.update()
    this.audio.mix.ambience()
    if (!this.active || document.hidden || this.over) return
    const { a, v, m, metrics } = this,
      s = m.state
    if (this.paused && !this.review) {
      // Continue opens paused. Let completed terrain batches replace the
      // survey even when the renderer has exhausted its initial frames.
      if (this.lastUI === 0 || this.pauseFrames > 0 || this.r.terrain.changed) {
        this.pauseFrames = Math.max(0, this.pauseFrames - 1)
        this.r.draw(m, v, 1)
        this.lastUI = t
      }
      return
    }
    if (this.testing && metrics.frames.length < 36000) metrics.frames.push(elapsed)
    if (!v.scouting && !this.paused) {
      const speed = v.bell >= 0 || v.aim ? 0.22 : this.speed
      this.dt += elapsed * speed
      if (this.dt > 300) {
        metrics.missed += Math.floor((this.dt - 300) / 50)
        this.dt = 300
      }
      while (this.dt >= 50) {
        const before = s.status,
          surveying = m.exploring,
          start = performance.now()
        if (this.review) {
          try {
            this.review.step()
          } catch {
            this.failedReplay()
            return
          }
        } else m.step()
        this.audio.observe(m, a)
        if (this.testing && metrics.ticks.length < 36000) metrics.ticks.push(performance.now() - start)
        this.dt -= 50
        if (this.review) {
          if (this.review.done) {
            this.dt = 0
            this.paused = true
            this.watchHud()
            break
          }
          continue
        }
        if (s.status === 'lost' || s.status === 'won') {
          this.end()
          return
        }
        // Complete the survey-to-battle handoff before any new input can
        // arrive. A later HUD refresh must not override the player's camera.
        if (surveying && !m.exploring) this.hud()
        if (s.tick % 100 === 0 && !s.stress) this.chronicle.recorder.mark(m)
        if (s.status !== before || s.tick - this.lastSave >= 300) this.save()
      }
      if (v.preview && v.building && s.tick - this.lastJob > 6) {
        this.lastJob = s.tick
        this.preview(this.wallEnd ?? v.preview)
      }
      if (v.order && t > this.orderTime + 900) v.order = undefined
    }
    const held = (k: string) => +this.keys.has(k)
    const dx = held('a') - held('d'),
      dy = held('w') - held('s')
    if (dx || dy) a.pan(dx * elapsed * 0.66, dy * elapsed * 0.66)
    a.update(Math.min(elapsed, 80), interpolated(m.hero, this.dt / 50))
    // Keep the ghost under a stationary mouse while panning or zooming.
    // Preview pathfinding runs only when the snapped footprint changes.
    if (this.hover && v.building && !this.pinned && this.canPlaceHere && !a.goal && !this.paused) {
      const p = a.ground(this.hover)
      if (!v.preview || Math.round(p.x - v.preview.x) || Math.round(p.y - v.preview.y)) this.preview(p)
    }
    this.r.draw(m, v, this.dt / 50)
    if (t - this.lastUI > 115) {
      this.hud()
      this.lastUI = t
    }
  }
  get cards(): Kind[] {
    return [...BASIC, ...this.m.state.choices]
  }
  get unit() {
    return this.m.state.units.find((u) => u.id === this.v.selected[0] && u.hp > 0)
  }
  hud() {
    if (this.review) {
      this.watchHud()
      return
    }
    const { a, m, v } = this
    if (!this.active || this.over) return
    const s = m.state
    html('mapName', a.overview && a.back ? 'Return' : 'Map')
    document.body.classList.toggle('overview', a.overview)
    if (v.scouting) return
    if (this.field.hud()) return
    if (v.building && !permanent(s, v.building) && !availableCard(s, v.building)) this.clear()
    if (v.selected.length > 1 || (s.war && v.selected[0] !== m.hero.id)) {
      v.selected = v.selected.filter((id) => {
        const u = m.unitByID(id)
        return u && u.hp > 0 && (u.team === 1 || m.visible(u))
      })
      if (!v.selected.length) this.select([m.hero.id], false)
    }
    const u = this.unit
    document.body.classList.toggle('target', !!(v.building || v.aim || v.bell >= 0))
    mini.hidden = a.overview || (!this.wide && !this.expanded) || (this.wide && this.expanded)
    html('bone', '' + s.bone)
    const { rate, gross, limit, full, escrow } = m.economy()
    html(
      'chants',
      s.songs
        ?.map((t, i) =>
          t > 0
            ? '<span style="--tint:' +
              SONGS[i].color +
              '">' +
              sigils[i] +
              ' ' +
              SONGS[i].title +
              ' ' +
              seconds(t) +
              '</span>'
            : '',
        )
        .join('') || '',
    )
    const hint =
      'War Table (I) · +' +
      rate +
      ' Bone/s' +
      (usesCardEconomy(s)
        ? ' · ' +
          gross +
          ' produced · ' +
          limit +
          '/s limit · Passive income stops at ' +
          RESERVE +
          ' Bone' +
          (escrow ? ' including ' + escrow + ' reserved' : '')
        : '')
    const purse = $('bone').parentElement!
    if (purse.title !== hint) {
      purse.title = hint
      purse.setAttribute('aria-label', hint)
    }
    html('income', full ? 'Full' : '+' + rate + '/s')
    $('income').classList.toggle('at-limit', full || gross > limit)
    const attacked = m.crypt.hp > 0 && s.tick - (m.crypt.lastHitAt ?? -1000) < 5 * 20
    html('hp', m.crypt.hp ? Math.ceil((m.crypt.hp / m.crypt.maxHp) * 100) + '%' : 'Fallen')
    $('hp').parentElement!.classList.toggle('attacked', attacked || m.crypt.hp <= 0)
    const prep = s.status === 'prep',
      wave = m.upcoming()
    const next = s.units.filter((u) => u.hp > 0 && u.team === 2 && (!s.war || u.invading))
    html(
      'wave',
      (s.eclipse ? '<span class="eclipse-mark" title="Eclipse">◐</span> ' : '') +
        'Wave ' +
        (prep ? s.wave + 1 : s.wave) +
        (s.war ? '<small>' : '<i>/12</i><small>') +
        (prep ? (s.tutorial ? 'Lesson' : seconds(s.countdown)) : next.length + ' foes') +
        '</small>',
    )
    for (let i = 0; i < 3; i++) {
      const time = Math.max(s.lockout, s.bells[i])
      html('bell' + i, time ? seconds(time) : sigils[i] + ' ' + names[i])
      const b = $('bell' + i).parentElement!
      b.classList.toggle('cool', time > 0)
      b.classList.toggle('on', v.bell === i)
    }
    html('chime', s.chime ? seconds(s.chime) : '')
    html('ghost', s.reform ? seconds(s.reform) : '')
    const rewards = relicCount(s)
    ui.querySelector('[data-act=crypt]')!.classList.toggle('pending', rewards > 0)
    const lesson = [
      this.mouseControls ? 'Click open ground to move Knell.' : 'Tap open ground to move Knell.',
      this.mouseControls
        ? 'Choose the Rib Ballista and click a clear spot near the crypt.'
        : 'Choose the Rib Ballista, mark a spot near the crypt and press Build.',
      'Select any bell above and confirm a practice ring.',
    ][this.lesson]
    let message = '',
      action = ''
    if (s.tutorial) {
      message = lesson || ''
      action = btn('skip', 'Skip')
    } else if (prep || v.showRoutes) {
      message = waveHint(wave)
      action =
        btn('plan', 'Plan', 'Scout waves and manage your hand (I)') +
        (prep ? btn('start', 'Start wave', '', 'primary') : btn('wave', 'Close'))
    }
    if (prep && rewards && !v.showRoutes && !s.tutorial && !this.info) {
      message = 'Relic earned · ' + rewards + ' available'
      action = btn('relics', 'Choose', '', 'primary') + btn('start', 'Start wave')
    }
    if (s.war && prep && !rewards && !this.info && !v.showRoutes && this.field.firstHint()) {
      message = this.field.firstHint()
      action = btn('hideTip', 'Got it') + btn('start', 'Start wave')
    }
    const encounter = s.war ? this.field.encounter() : ''
    if (encounter) {
      message = encounter
      action = ''
    }
    if (s.war && m.crypt.hp <= 0 && !this.info) {
      message = 'Heart lost · Rebuild for 110 Bone'
      action = btn('posts', 'Bases')
    } else if (
      s.war &&
      attacked &&
      !this.info &&
      !v.showRoutes &&
      Math.hypot(a.x - m.crypt.x, a.y - m.crypt.y) > 22 &&
      (!encounter || m.crypt.hp < m.crypt.maxHp * 0.75)
    ) {
      message = 'Heart under attack'
      action = btn('crypt', 'Find Heart')
    }
    if (s.reform) {
      message = 'Knell reforms in ' + seconds(s.reform)
      action = ''
    }
    if ((v.aim || v.building || v.bell >= 0 || (a.overview && !v.showRoutes)) && !s.reform) message = ''
    if (this.field.noticeText) {
      message = this.field.noticeText
      action = btn('clearTactic', 'Cancel')
    }
    v.encounter = !!encounter && message === encounter
    html('intel', message ? '<div class="strip"><span>' + message + '</span>' + action + '</div>' : '')
    if (s.noticeUntil > s.tick && s.notice && this.statusKey !== s.notice + s.noticeUntil) {
      toast(s.notice)
      this.statusKey = s.notice + s.noticeUntil
    }
    const cards = this.cards
    const matches = new Set(s.units.filter((t) => m.owns(t) && t.hp > 0 && t.level < 5).map((t) => t.kind))
    if (this.tradingFor && (!u || u.id !== this.tradingFor || !m.price(u).saving)) this.tradingFor = 0
    const busy = cards.map((k) => cardOrder(s, k)?.kind)
    const prices = cards.map((k) => buildPrice(s, k))
    const key = [cards.join('.'), s.council!.pinned.join('.'), rank(s, 0), busy.join('.'), prices[1]].join(
      '/',
    )
    if (this.cardKey !== key) {
      this.cardKey = key
      html('kit', hand(cards, s))
    }
    cards.forEach((k, i) => {
      const card = $('kit').children[i]
      card.classList.toggle('match', i >= 2 && !busy[i] && matches.has(k))
      card.classList.toggle('poor', !busy[i] && prices[i] > s.bone)
      card.classList.toggle('on', k === v.building)
    })
    handControls(m, !this.wide && !this.short)
    let content = '',
      buttons = ''
    if (v.building) {
      const p = v.preview,
        d = DEFS[v.building],
        amount = p?.segments?.length ?? 1,
        wall = v.building === 'fence',
        quick = this.mouseControls && !this.pinned
      const item = d.name + (amount > 1 ? ' × ' + amount : '')
      content =
        '<b>' +
        item +
        ' ' +
        cost(amount * buildPrice(s, v.building)) +
        '</b> ' +
        this.placementHint(v.building, quick)
      const canRepeat = permanent(s, v.building)
      const held = s.council!.pinned.includes(v.building)
      if (!canRepeat) content = '<small class="type-tag">' + role(v.building) + '</small>' + content
      buttons =
        (wall
          ? keyBtn(
              'turnWall',
              this.wallTurn === 0 ? 'Line' : this.wallTurn === 1 ? 'Turn ↴' : 'Turn ↳',
              'Cycle straight, horizontal first or vertical first (C)',
              this.wallTurn ? 'on' : '',
            )
          : '') +
        (wall && this.wallFrom && !quick ? btn('resetLine', 'Reset', 'Reset fence start') : '') +
        (!canRepeat && matches.has(v.building)
          ? keyBtn('match', 'Upgrade…', 'Find a matching ally and preview a 35% discount', 'match-option')
          : '') +
        (canRepeat
          ? keyBtn(
              'repeat',
              svg('refresh') + '<span>Repeat</span>',
              'Keep building (R)',
              this.repeat ? 'on' : '',
            )
          : btn(
              'pin',
              svg('pin') + (held ? 'Unpin' : 'Pin'),
              held ? 'Unpin this card' : 'Keep this card through redraws',
              held ? 'on' : '',
            )) +
        (quick
          ? ''
          : keyBtn(
              'confirm',
              p?.ok && p.scout ? 'Scout + build' : d.speed ? 'Raise' : 'Build',
              'Confirm placement (Enter)',
              p?.ok ? 'primary' : 'insufficient',
            )) +
        keyBtn('cancel', 'Cancel')
    } else if (v.bell >= 0) {
      const b = m.bell(v.bell)
      content =
        '<b>' +
        names[v.bell] +
        '</b> · ' +
        b.ids.length +
        ' targets · +' +
        b.detour +
        ' tiles<br>' +
        (s.tutorial
          ? 'Practice ring · free'
          : SONGS[v.bell].effect + ' for ' + (rank(s, 2) === 3 ? '20' : '12') + 's · elites resist diversion')
      buttons = keyBtn('confirm', 'Ring', '', 'primary') + keyBtn('cancel', 'Cancel')
    } else if (v.aim) {
      content = '<b>Last Chime</b> · ' + (this.mouseControls ? 'Click' : 'Tap') + ' to aim the double sweep'
      buttons = keyBtn('confirm', 'Strike', '', 'primary') + keyBtn('cancel', 'Cancel')
    }
    const examining = !!(u && this.info && !a.overview && !content)
    document.body.classList.toggle('examining', examining)
    renderContext(
      examining
        ? inspect(m, u!, v.selected, this.nextOrder, this.inspection, this.tradingFor === u!.id)
        : content
          ? '<div class="panel target-panel"><div class="tip">' +
            content +
            '</div><div class="row">' +
            buttons +
            '</div></div>'
          : '',
    )
    this.reservePanel()
    // A fence can finish another segment between pointer-down and up.
    // Keep the order buttons and their positions while the count changes.
    html(
      'jobs',
      s.jobs.length
        ? keyBtn('queue', 'Orders · <span id="remainingJobs"></span>', 'Manage orders (J)') +
            btn('undo', '↶', 'Refund the last order or unbuilt line')
        : '',
    )
    if (s.jobs.length) html('remainingJobs', String(s.jobs.length))
    const dist = (u: Unit) => Math.hypot(u.x - m.crypt.x, u.y - m.crypt.y)
    const danger = next.reduce<Unit | undefined>(
      (best, u) => (!best || dist(u) < dist(best) ? u : best),
      undefined,
    )
    const hurt = s.units.find((u) => u.team === 1 && u.flash > 0 && !DEFS[u.kind].speed)
    this.hit = hurt || (danger && m.visible(danger) ? danger : undefined) || m.world.gates[wave.gates[0]]
    this.edge(0, m.hero)
    this.edge(1, this.hit)
    html(
      'debug',
      v.debug || s.stress
        ? esc(m.world.code) +
            ' · ' +
            (m.world.share * 100).toFixed(1) +
            '% land · ' +
            next.length +
            ' active · ' +
            this.r.visible +
            ' visible · ' +
            this.r.drawn +
            ' drawn · ' +
            this.r.groups.size +
            ' clusters · ' +
            this.r.fighting +
            ' fighting'
        : '',
    )
  }
  reservePanel() {
    const context = $('context')
    const panel = context.offsetHeight
    const bottom = panel ? Math.round(this.a.h - context.getBoundingClientRect().top) : 0
    if (document.body.style.getPropertyValue('--inspector-height') !== panel + 'px')
      document.body.style.setProperty('--inspector-height', panel + 'px')
    const grew = bottom > this.bottomLimit + 26
    this.bottomLimit = bottom
    const { a, v } = this
    if (!panel || a.overview || !this.info || v.building || v.aim || v.bell >= 0 || v.selected.length !== 1)
      return
    const focus = this.unit
    if (!focus || (!grew && !this.framing)) return
    this.framing = false
    const goal = a.goal || a.pose(),
      pos = a.screen(focus)
    const toolbar = this.wide || this.short ? 0 : 68
    const limit = a.h - bottom - toolbar - 8
    const margin = DEFS[focus.kind].size * 0.42 * goal.z + 12
    // Pan only if the new sheet would cover this selection. A second tap
    // can still cycle overlapping units on an unobstructed cell.
    const py = a.oy + (focus.y - goal.y) * goal.z * SIN
    if (py > limit - margin && py < a.h + 32 && pos.x >= 0 && pos.x < a.w) {
      const desired = Math.max(a.top + 42, limit - margin - 18)
      a.fly({ x: goal.x, y: focus.y + (a.oy - desired) / (goal.z * SIN) }, goal.z)
    }
  }
  bottomLimit = 0
  private framing = false
  edge(i: number, p: Point) {
    const a = this.a,
      q = a.screen(p),
      el = $('edges').children[i] as HTMLButtonElement
    const x = q.x - a.ox,
      y = q.y - a.oy,
      rx = (a.w - a.left - a.right) / 2 - 27,
      ry = (a.h - a.top - a.bottom) / 2 - 28
    const f = Math.max(Math.abs(x) / rx, Math.abs(y) / ry)
    el.hidden = f <= 1 || a.overview
    el.disabled = !!(this.v.building || this.v.aim || this.v.bell >= 0)
    if (!el.hidden) {
      let bx = a.ox + x / f,
        by = a.oy + y / f
      if (bx > a.w - 88 && Math.abs(by - a.h / 2) < 104) bx = a.w - 88
      if (!mini.hidden && bx > a.w - 190 && by > a.h - 190) by = a.h - 194
      if (this.wide && bx < 175 && by > a.h - 194) by = a.h - 194
      if (!this.wide && !this.short && by > a.h - 180) by = a.h - 180
      if (!this.wide && this.short && bx < 120 && by > a.h - 195) bx = 120
      if (i === 1) {
        const hero = $('edges').children[0] as HTMLElement
        if (
          !hero.hidden &&
          Math.hypot(parseFloat(hero.style.left) - bx, parseFloat(hero.style.top) - by) < 50
        )
          by += by < a.oy ? 52 : -52
      }
      if (this.bottomLimit > 0) {
        const freeY = a.h - this.bottomLimit - (!this.short && !this.wide && this.info ? 68 : 0) - 29
        if (by > freeY) by = Math.max(a.top + 28, freeY)
      }
      // Do not intercept touches aimed at navigation, wave and command UI.
      // Check the full tap target, including the edge of an instruction
      // strip. Looking only at its centre covered text on small phones.
      const rects = [
        ...ui.querySelectorAll<HTMLElement>(
          '#intel,#context,#tools,#zoom,#dock button,#jobs,.plate,.transport,#chants,#front-rail,#seat-switch',
        ),
      ]
        .filter((node) => node.offsetHeight && getComputedStyle(node).visibility !== 'hidden')
        .map((node) => node.getBoundingClientRect())
      if (!mini.hidden) rects.push(mini.getBoundingClientRect())
      if (i === 1 && !($('edges').children[0] as HTMLElement).hidden)
        rects.push($('edges').children[0].getBoundingClientRect())
      const occupied = (x: number, y: number) =>
        rects.some((r) => x > r.left - 26 && x < r.right + 26 && y > r.top - 26 && y < r.bottom + 26)
      if (occupied(bx, by)) {
        for (const [dx, dy] of [
          [-57, 0],
          [57, 0],
          [0, -57],
          [0, 57],
          [-110, 0],
          [110, 0],
          [0, -108],
          [0, 108],
          [0, 165],
          [-165, 0],
          [165, 0],
          [0, -165],
          [-54, 108],
          [54, 108],
        ]) {
          const tx = bx + dx,
            ty = by + dy
          if (tx < 26 || tx > a.w - 26 || ty < a.top + 24 || ty > a.h - a.bottom - 26 || occupied(tx, ty))
            continue
          bx = tx
          by = ty
          break
        }
      }
      if (occupied(bx, by)) {
        el.hidden = true
        return
      }
      el.style.left = bx + 'px'
      el.style.top = by + 'px'
      const pointer = el.querySelector('span')!
      pointer.textContent = i ? '➤' : '▸'
      pointer.style.transform = 'rotate(' + Math.atan2(y, x) + 'rad)'
    }
  }
  send(action: string, payload: Payload = {}) {
    if (this.review) return false
    if (payload.ids && payload.ids.length > 1) {
      const alive = new Set(this.m.state.units.filter((u) => u.hp > 0).map((u) => u.id))
      payload.ids = payload.ids.filter((id) => alive.has(id))
    }
    const e = this.m.command(action, payload)
    if (e) {
      const u = payload.id ? this.m.unitByID(payload.id) : undefined
      const price = u && this.m.price(u, action === 'upgrade' && !!payload.kind)
      const missing =
        price && e.startsWith('Need ')
          ? action === 'upgrade'
            ? shortfall(this.m, price.upgrade)
            : action === 'repair'
              ? shortfall(this.m, price.repair)
              : ''
          : ''
      toast(missing || e)
      this.audio.deny()
    } else {
      this.audio.success(action, payload)
      this.audio.observe(this.m, this.a)
    }
    if (!e && this.m.state.tutorial) {
      if (this.lesson === 0 && action === 'move') this.lesson = 1
      if (this.lesson === 1 && action === 'build' && payload.kind !== 'fence') this.lesson = 2
      if (this.lesson === 2 && action === 'bell') this.graduate()
    }
    return !e
  }
  graduate() {
    this.m.command('learned')
    options.learned = true
    this.settings()
  }
  clear() {
    const v = this.v
    v.aim = v.preview = v.building = undefined
    this.field.clearOrder()
    this.tradingFor = 0
    this.pinned = false
    this.wallFrom = this.wallEnd = undefined
    this.wallTurn = 0
    this.repeat = false
    v.bell = -1
    this.nextOrder = 'move'
    this.info = false
    this.inspection = 'stats'
    if (this.previous) {
      const b = this.previous
      this.a.fly(b, b.z, b.follow)
      this.previous = undefined
    }
  }
  preview(p: Point) {
    const v = this.v
    if (v.building === 'fence' && this.wallFrom) {
      this.wallEnd = p
      v.preview = this.m.previewLine(this.wallFrom, p, this.wallTurn)
    } else if (v.building) v.preview = this.m.preview(v.building, p.x, p.y)
    else if (v.aim) v.aim = p
  }
  private placementHint(kind: Kind, quick: boolean) {
    if (quick && !this.canPlaceHere) return 'Click the map to zoom in.'
    const p = this.v.preview
    if (!p) return 'Choose another spot'
    if (!p.ok) {
      const where = p.conflictIndex !== undefined ? 'Segment ' + (p.conflictIndex + 1) + ' · ' : ''
      return '<em>' + where + p.reason + '</em>'
    }
    const details =
      (p.scout ? 'Scout with Knell · ' : p.danger ? 'Under attack · ' : '') +
      (p.bonus ? 'Double yield · ' : '') +
      (p.deposit ? 'Rich ground · ' : '') +
      (p.high ? 'High ground · ' : '') +
      seconds(p.eta) +
      ' · '
    if (kind === 'fence') {
      if (quick)
        return (
          details + (this.wallFrom ? 'Release to build the fence.' : 'Click for one segment or drag a line.')
        )
      if (this.mouseControls)
        return (
          details + (p.segments ? 'Confirm the line or drag a new one.' : 'Click the end to build the fence.')
        )
      if (this.wallFrom)
        return details + (this.wallTurn ? 'Tap the other corner.' : 'Tap an end or drag a line.')
      return (
        details + (this.wallTurn ? 'Drag across a corner.' : 'Drag or tap both ends. Tap Line for corners.')
      )
    }
    const definition = DEFS[kind]
    const price = buildPrice(this.m.state, kind)
    let effect = definition.description
    if (price > definition.cost)
      effect = 'Extra Ballistas · +' + (price - definition.cost) + ' Bone. ' + effect
    if (usesCardEconomy(this.m.state) && (kind === 'vault' || kind === 'outpost')) {
      const { gain, potential } = this.m.siteIncome(kind, p)
      if (!potential) effect = '18 tiles of supply. Bone fields pay +2/s.'
      else if (!gain) effect = 'Income at limit. No extra Bone/s.'
      else
        effect =
          '+' +
          gain +
          ' Bone/s' +
          (potential > gain
            ? ' at current limit.'
            : kind === 'vault'
              ? ' · Pays back in ' + Math.ceil(price / gain) + 's of income.'
              : ' · 18 tiles of supply.')
    }
    const description = details + effect
    if (!quick) return description
    const verb = p.scout ? 'scout and build' : definition.speed ? 'raise' : 'build'
    return description + '<span class="mouse-tip">Click to ' + verb + ' · Shift-click to preview</span>'
  }
  get canPlaceHere() {
    return !this.a.overview && this.a.z >= Math.min(12, this.a.build)
  }
  zoomToBuild(screen: Point) {
    const p = this.a.ground(screen)
    if (p.x < 0 || p.y < 0 || p.x >= this.a.n || p.y >= this.a.n) return
    this.a.fly(p, this.a.build)
    this.hover = undefined
    this.preview(p)
    this.hud()
  }
  cancelStroke() {
    this.hover = undefined
    this.wallFrom = this.wallEnd = undefined
    this.v.preview = undefined
    this.pinned = false
    if (this.active && !this.paused) this.hud()
  }
  /** Re-sample the release so a frame-old preview cannot place the wrong cell. */
  drop(screen: Point) {
    if (!this.v.building || this.paused || this.over || this.review || !this.canPlaceHere) return
    this.hover = undefined
    this.pinned = false
    this.preview(this.a.ground(screen))
    this.commitPlacement()
    this.hud()
  }
  private commitPlacement() {
    const v = this.v,
      p = v.preview,
      s = this.m.state
    if (!p || !v.building) return
    if (!p.ok) {
      toast(p.reason)
      this.audio.deny()
      if (!this.pinned && this.wallFrom) {
        this.wallFrom = this.wallEnd = undefined
        v.preview = undefined
      }
      return
    }
    const accepted =
      this.wallFrom && this.wallEnd && v.building === 'fence'
        ? this.send('wall', {
            x: this.wallFrom.x,
            y: this.wallFrom.y,
            endX: this.wallEnd.x,
            endY: this.wallEnd.y,
            ...(this.wallTurn ? { turn: this.wallTurn } : {}),
          })
        : this.send('build', { kind: v.building, x: p.x, y: p.y })
    if (accepted) {
      if (this.repeat && permanent(s, v.building)) {
        this.pinned = false
        this.wallFrom = this.wallEnd = this.hover = v.preview = undefined
        this.lastJob = s.tick
      } else this.clear()
    }
  }
  select(ids: number[], details = true) {
    this.clear()
    this.v.selected = ids
    this.info = details
    this.framing = details
    this.inspection = 'stats'
  }
  action(id: string, keyboard = false) {
    if (id === 'quiet') {
      this.sounds.toggle()
      return
    }
    if (id === 'sound') {
      this.sounds.show()
      return
    }
    if (this.sounds.open) return
    this.audio.button(id)
    if (this.review) return this.watchAction(id)
    if (id === 'dismissDesk') {
      this.desk.close()
      return
    }
    if (id === 'report' || /^record-\d$/.test(id) || /^tabReport[0-3]$/.test(id)) {
      if (id === 'report') this.reporting = -1
      if (id.startsWith('record-')) this.reporting = Number(id.at(-1))
      const result =
        this.reporting >= 0
          ? this.chronicle.records.recent[this.reporting]
          : this.active
            ? score(this.m)
            : undefined
      if (!result?.report) return
      const i = id.startsWith('tabReport') ? Number(id.at(-1)) : 0
      this.desk.innerHTML = battleReport(result, i, this.reporting)
      if (!this.desk.open) this.desk.showModal()
      return
    }
    if (id === 'history') return this.openDesk()
    if (id === 'watch' && (!this.active || this.over)) return this.watch()
    if (!this.active && (id === 'new' || id === 'conquest' || id === 'venture')) {
      const text = ($('seed') as HTMLInputElement).value.trim()
      const parsed = parseCode(text)
      let problem = ''
      if (parsed && !!parsed.conquest !== (id !== 'new')) {
        problem =
          'This map code is for ' +
          (parsed.conquest ? 'Conquest' : 'Survival') +
          '. Choose that mode or enter just the seed.'
      } else if (!parsed && /^G[HC]1-[SG]-/i.test(text)) {
        problem = 'Incomplete map code. Paste the full code or enter just the seed.'
      } else if ((parsed?.seed ?? text).length > 120) {
        problem = 'Enter a seed of up to 120 characters.'
      } else {
        try {
          encodeURIComponent(text)
        } catch {
          problem = 'This seed contains an incomplete character.'
        }
      }
      if (problem) {
        if (this.desk.open) this.desk.close()
        toast(problem)
        return
      }
    }
    if (!this.active && (id === 'conquest' || /^seats[1-4]$/.test(id))) {
      this.count = id === 'conquest' ? 1 : Number(id.at(-1))
      this.desk.innerHTML = conquestSetup(this.count, this.resumeSlots.includes(conquestStorage))
      if (!this.desk.open) this.desk.showModal()
      return
    }
    if (!this.active && id === 'venture') {
      this.desk.close()
      const seed = ($('seed') as HTMLInputElement).value.trim(),
        code = parseCode(seed)
      this.learn = ($('learn') as HTMLInputElement).checked
      this.conquer(
        code?.n || this.size,
        code?.seed || seed || Math.random().toString(36).slice(2, 9),
        this.count,
      )
      return
    }
    if (!this.active && id === 'difficulty') return this.chooseMode()
    if (!this.active && (id === 'normalMode' || id === 'eclipseMode')) {
      this.eclipse = id === 'eclipseMode'
      this.showMode()
      this.desk.close()
      return
    }
    if (!this.active && id.startsWith('guide')) return this.openDesk(Number(id.slice(5)))
    if (!this.active && id.startsWith('revisit-')) {
      const record = this.chronicle.records.recent[Number(id.slice(8))]
      const parsed = record && parseCode(record.code)
      if (parsed) {
        this.eclipse = !!record.eclipse
        this.learn = ($('learn') as HTMLInputElement).checked
        if (parsed.conquest && this.resumeSlots.includes(conquestStorage)) {
          // Looking at a Chronicle entry must not silently replace an
          // unfinished expedition. Use the same setup as a fresh start.
          this.count = record.seats || 1
          ;($('seed') as HTMLInputElement).value = record.code
          this.pick(parsed.n)
          this.showMode()
          this.desk.innerHTML = conquestSetup(this.count, true)
          return
        }
        this.desk.close()
        if (parsed.conquest) this.conquer(parsed.n, parsed.seed, record.seats || 1)
        else this.scout(parsed.n, parsed.seed)
      }
      return
    }
    if (id === 'standard' || id === 'grand') return this.pick(id === 'standard' ? 192 : 256)
    if (id === 'random') {
      ;($('seed') as HTMLInputElement).value = Math.random().toString(36).slice(2, 9)
      return
    }
    if (id === 'new' || id === 'newmap') {
      const text = id === 'new' ? ($('seed') as HTMLInputElement).value.trim() : ''
      this.learn = id === 'new' && ($('learn') as HTMLInputElement).checked
      const code = parseCode(text)
      if (id === 'newmap' && this.m?.state.war) {
        this.conquer(this.size, Math.random().toString(36).slice(2, 9), this.count)
        return
      }
      this.scout(code?.n || this.size, code?.seed || text || Math.random().toString(36).slice(2, 9))
      return
    }
    if (id === 'continue' || id === 'resumeOther') return this.resume(id === 'continue' ? 0 : 1)
    if (id === 'exit') {
      this.save()
      this.title()
      return
    }
    if (!this.active) return
    const { a, m, v } = this,
      s = m.state,
      u = this.unit
    if (this.field.act(id)) return
    if (id === 'retry') {
      const run = new Match(m.world, s.site, false, CURRENT_RULES, m.seats)
      if (s.eclipse) run.command('eclipse')
      this.start(run)
      this.save()
      return
    }
    if (id === 'copy') {
      const fallback = () => {
        if (this.m !== m || !this.active || this.desk.open) return
        if (!this.paused && !this.over && !v.scouting) this.pause()
        this.desk.innerHTML = `<section class="modal book map-copy" aria-label="Copy map code">
          <div class="book-head"><h2>Map code</h2>${btn('dismissDesk', 'Close', '', 'primary')}</div>
          <p>Copy the selected text to share this map.</p>
          <textarea readonly aria-label="Full map code" spellcheck="false"></textarea>
        </section>`
        const code = this.desk.querySelector('textarea')!
        code.value = m.world.code
        this.desk.showModal()
        code.focus()
        code.select()
      }
      try {
        if (navigator.clipboard?.writeText)
          navigator.clipboard.writeText(m.world.code).then(() => toast('Map code copied'), fallback)
        else fallback()
      } catch {
        fallback()
      }
      return
    }
    if (this.paused && menu.querySelector('.war-table') && id === 'refresh') id = 'planRoll'
    if (
      !v.scouting &&
      !this.over &&
      (id === 'plan' || id === 'planRoll' || /^(planWave|planEnemy|planPin|takeCard)\d$/.test(id))
    ) {
      if (id === 'plan' && this.paused && menu.querySelector('.war-table')) return this.pause()
      if (!this.paused) this.pause()
      const i = Number(id.at(-1))
      const top = menu.querySelector('.war-table .book-content')?.scrollTop ?? 0
      const incomeOpen = menu.querySelector<HTMLDetailsElement>('.war-table .tithe')?.open
      if (id === 'plan') {
        this.planWave = this.planEnemy = 0
      }
      if (id.startsWith('planWave')) {
        this.planWave = i
        this.planEnemy = 0
      }
      if (id.startsWith('planEnemy')) this.planEnemy = i
      if (id.startsWith('takeCard')) {
        this.pause()
        this.action('card' + i)
        return
      }
      if (id === 'planRoll' || id.startsWith('planPin')) {
        if (
          !this.send(id === 'planRoll' ? 'refresh' : 'pin', id === 'planRoll' ? {} : { kind: this.cards[i] })
        )
          return
        if (v.building && !this.cards.includes(v.building)) this.clear()
        this.hud()
        this.save()
      }
      menu.innerHTML = warTable(m, this.planWave, this.planEnemy)
      if (incomeOpen) menu.querySelector('.war-table .tithe')?.setAttribute('open', '')
      if (!id.startsWith('planWave') && id !== 'plan') menu.querySelector('.book-content')!.scrollTop = top
      return
    }
    if (
      !v.scouting &&
      !this.over &&
      (id === 'rites' || id === 'ritesBack' || /^(learn|study)-[012]$/.test(id))
    ) {
      if (id === 'rites' && this.paused && menu.querySelector('.sanctuary')) return this.pause()
      if (!this.paused) this.pause()
      const pos = menu.querySelector('.sanctuary .book-content')?.scrollTop ?? 0
      const i = Number(id.at(-1))
      if (id.startsWith('study-') && this.choosingRite === i && this.send('rite', { index: i })) {
        this.hud()
        this.save()
        this.pauseFrames = 3
      }
      if (id.startsWith('learn-') && studyBlocked(s, i)) {
        toast(studyBlocked(s, i))
        this.audio.deny()
        return
      }
      this.choosingRite = id.startsWith('learn-') ? i : -1
      menu.innerHTML = riteMenu(m, this.choosingRite)
      menu.querySelector('.book-content')!.scrollTop = pos
      return
    }
    if (id === 'relics') return this.guide(4)
    if (id === 'queue' && !v.scouting) {
      if (!this.paused) this.pause()
      menu.innerHTML = orders(m)
      return
    }
    if (id === 'pause') return this.pause()
    if (this.paused) {
      if (keyboard) return
      if (id === 'motion') a.reduced = !a.reduced
      if (id === 'low') {
        v.low = !v.low
        this.resize()
      }
      if (id === 'debug') v.debug = !v.debug
      if (id === 'cancelJobs') {
        menu.innerHTML = orders(m, true)
        return
      }
      if (id === 'dropJobs' || id.startsWith('refund-')) {
        if (id === 'dropJobs') {
          for (const q of [...s.jobs].reverse()) this.send('cancel', { id: q.id })
        } else {
          const job = s.jobs.find((q) => q.id === Number(id.slice(7)))
          if (job?.batch) this.send('cancelBatch', { id: job.batch })
          else if (job) this.send('cancel', { id: job.id })
        }
        this.save()
        this.hud()
        if (s.jobs.length) menu.innerHTML = orders(m)
        else this.pause()
        return
      }
      if (id.startsWith('locate-')) {
        const job = s.jobs.find((q) => q.id === Number(id.slice(7)))
        if (job) a.fly(job, a.build)
        return this.pause()
      }
      if (id === 'help') return this.guide(0)
      if (id.startsWith('guide')) return this.guide(Number(id.slice(5)))
      if (id.startsWith('relic')) return this.guide(4, Number(id.slice(5)))
      if (id === 'bind' && this.pickRelic >= 0) {
        if (this.send('relic', { index: this.pickRelic })) {
          toast(RELICS[this.pickRelic].name + ' equipped')
          this.save()
          this.hud()
          this.guide(4)
        }
        return
      }
      this.settings()
      this.pausedMenu()
      return
    }
    if (id === 'map') {
      if (a.overview && !a.back && !a.goal) a.fly(v.scouting ? m.crypt : m.hero, a.combat, !v.scouting)
      else a.map()
    }
    if (id === 'z+' || id === 'z−') a.zoom(id === 'z+' ? 1.13 : 1 / 1.13)
    if (v.scouting) {
      if (id.startsWith('site')) this.site(+id.at(-1)!)
      if (id === 'begin') {
        if (this.eclipse) this.m.command('eclipse')
        this.start()
        this.save()
      }
      return
    }
    if (id === 'hero') {
      this.field.clearOrder()
      this.previous = undefined
      v.selected = [m.hero.id]
      this.info = false
      v.bell = -1
      this.nextOrder = 'move'
      this.inspection = 'stats'
      a.fly(m.hero, a.combat, true)
    }
    if (id === 'crypt') {
      if (s.war && !m.crypt.hp) {
        this.action('posts')
        return
      }
      this.select([m.crypt.id])
      a.fly(m.crypt, a.build)
    }
    if (id === 'threat' && this.hit) a.fly(this.hit, a.build)
    if (id === 'wave') v.showRoutes = !v.showRoutes
    if (id === 'speed') {
      this.speed = 3 - this.speed
      ui.querySelector('[data-act="speed"]')!.textContent = this.speed + '×'
    }
    if (id === 'skip') this.graduate()
    if (id === 'mini') this.expanded = !this.expanded
    if (id === 'squad') {
      if (a.overview) a.fly(m.crypt, a.build)
      const ids = s.units.filter((u) => m.owns(u) && isTroop(u.kind) && u.hp > 0).map((u) => u.id)
      if (ids.length) this.select(ids)
      else if (s.war) this.action('tactics')
      else toast('Raise a troop from your hand first')
    }
    if (id === 'start') this.send('start')
    if (id === 'undo') {
      const batch = s.jobs.at(-1)?.batch
      if (batch) this.send('cancelBatch', { id: batch })
      else this.send('cancel')
      if (v.preview) this.preview(this.wallEnd ?? v.preview)
    }
    if (id === 'turnWall' && v.building === 'fence') {
      this.wallTurn = (this.wallTurn + 1) % 3
      if (this.wallFrom && this.wallEnd) this.preview(this.wallEnd)
      toast(
        ['Straight fence', 'Corner · across then down or up', 'Corner · vertical then across'][this.wallTurn],
      )
    }
    if (id === 'resetLine') {
      this.wallFrom = this.wallEnd = undefined
      this.pinned = false
      v.preview = undefined
    }
    if (id === 'repeat' && v.building && permanent(s, v.building)) this.repeat = !this.repeat
    if (id === 'cancel') {
      if (this.info) this.v.selected = [m.hero.id]
      this.clear()
      v.showRoutes = false
    }
    if (id === 'match' && v.building) {
      const near = (t: Unit) => Math.hypot(t.x - a.x, t.y - a.y)
      const target = s.units
        .filter((t) => m.owns(t) && t.kind === v.building && t.hp > 0 && m.price(t).saving)
        .sort((one, two) => near(one) - near(two) || one.id - two.id)[0]
      if (target) {
        this.select([target.id])
        this.tradingFor = target.id
        a.fly(target, a.build)
      }
    }
    if (id === 'trade' && u && m.price(u).saving) this.tradingFor = this.tradingFor === u.id ? 0 : u.id
    if (id === 'pin' && v.building && this.send('pin', { kind: v.building })) {
      toast(
        DEFS[v.building].name +
          (s.council!.pinned.includes(v.building) ? ' · Pinned until used' : ' · Unpinned'),
      )
    }
    if (id === 'refresh' && this.send('refresh') && v.building && !this.cards.includes(v.building))
      this.clear()
    if (id.startsWith('priority') && u) this.send('priority', { id: u.id, index: Number(id.slice(8)) })
    const trade = u && this.tradingFor === u.id ? { kind: u.kind } : {}
    if (id === 'mastery' && u?.level === 2) this.inspection = 'mastery'
    if (id === 'temper' && u?.level === 3) this.inspection = 'temper'
    if (id === 'bond' && u?.level === 4) this.inspection = 'bond'
    if (
      u &&
      ((this.inspection === 'mastery' && /^special[01]$/.test(id)) ||
        (this.inspection === 'temper' && /^temper[01]$/.test(id)) ||
        (this.inspection === 'bond' && /^bond[012]$/.test(id)))
    ) {
      const i = Number(id.at(-1))
      if (this.send('upgrade', { id: u.id, index: i, ...trade })) {
        this.tradingFor = 0
        this.inspection = 'stats'
        const name =
          u.level === 3
            ? specialization(u)?.name
            : u.level === 4
              ? forgePaths(u.kind)[i].name
              : BELLS[i].name + ' bond'
        toast(DEFS[u.kind].name + ' · ' + name)
      }
    }
    if (id === 'unbind' && u?.level === 5) this.inspection = 'release'
    if (id === 'release' && u && this.inspection === 'release' && this.send('release', { id: u.id }))
      this.inspection = 'stats'
    if (id === 'warp' && u && this.send('warp', { id: u.id })) {
      this.select([m.hero.id], false)
      a.fly(m.hero, a.combat, true)
    }
    if (id === 'hold') {
      if (this.send(id, { ids: v.selected })) this.nextOrder = id
    }
    if (['move', 'rally', 'attack'].includes(id)) {
      this.nextOrder = id
      toast(id === 'attack' ? 'Tap a target' : 'Tap a destination')
    }
    if (id === 'details' && u) this.inspection = 'details'
    if (id === 'fold') this.inspection = this.inspection === 'fold' ? 'stats' : 'fold'
    if (id === 'backInfo') this.inspection = 'stats'
    if (id === 'salvage' && u) this.inspection = 'salvage'
    if (id === 'sell' && u && this.inspection === 'salvage' && this.send('salvage', { id: u.id }))
      this.select([m.hero.id], false)
    if (id === 'stopRepair' && u) {
      const job = s.jobs.find((j) => j.repair === u.id)
      if (job) this.send('cancel', { id: job.id })
    }
    if (id === 'repair' && u) this.send('repair', { id: u.id })
    if (id === 'upgrade' && u && this.send('upgrade', { id: u.id, ...trade })) this.tradingFor = 0
    if (id.startsWith('card')) {
      const kind = this.cards[+id.slice(4)]
      const busy = cardOrder(s, kind)
      if (busy) {
        this.action(busy.kind === 'train' ? 'recruit' + busy.id : 'queue')
        return
      }
      this.clear()
      v.building = kind
      const center = a.overview ? m.hero : a
      if (a.z < Math.min(12, a.build)) a.fly(center, a.build)
      a.follow = false
      this.preview(
        keyboard && this.hover && this.canPlaceHere ? a.ground(this.hover) : { x: center.x + 3, y: center.y },
      )
    }
    if (id.startsWith('bell')) {
      const i = +id.slice(4)
      if (s.bells[i] || s.lockout) {
        toast('Ready in ' + seconds(Math.max(s.bells[i], s.lockout)))
        return
      }
      this.clear()
      this.previous = a.goal || a.pose()
      v.bell = i
      a.fly(m.crypt, a.fit)
    }
    if (id === 'chime') {
      if (s.chime || s.reform) {
        toast('Last Chime is recharging')
        return
      }
      this.clear()
      v.aim = { x: m.hero.x + 3, y: m.hero.y }
      a.fly(m.hero, a.build)
    }
    if (id === 'confirm') {
      if (v.building && v.preview) {
        if (!this.canPlaceHere) {
          a.fly(this.wallEnd ?? v.preview, a.build)
          return
        }
        if (!this.pinned && !keyboard) {
          toast('Tap a spot on the ground first')
          return
        }
        if (keyboard && this.hover && !this.pinned) this.preview(a.ground(this.hover))
        this.commitPlacement()
      } else if (v.aim && this.send('chime', { x: v.aim.x, y: v.aim.y })) this.clear()
      else if (v.bell >= 0 && this.send('bell', { index: v.bell })) this.clear()
    }
    this.hud()
  }
  tap(screen: Point, right = false, touch = false, inspectOnly = false) {
    const { m, v, a } = this
    const p = a.ground(screen)
    if (a.overview && m.world.frontier && !v.building && !v.aim && v.bell < 0 && !this.field.noticeText) {
      const marker = v.fortPins?.find(
        (b) => Math.abs(screen.x - b.x) <= b.width / 2 + 3 && Math.abs(screen.y - b.y) <= 22,
      )
      const closest =
        marker?.fort ??
        m.world.frontier.keeps.findIndex((k) => {
          const q = a.screen(k)
          return Math.hypot(screen.x - q.x, screen.y - q.y) <= 19
        })
      if (closest >= 0) {
        a.fly(m.world.frontier.keeps[closest], a.build)
        return
      }
    }
    if (this.review) {
      if (p.x >= 0 && p.y >= 0 && p.x < a.n && p.y < a.n) a.fly(p, a.overview ? a.build : a.z)
      return
    }
    const distance = (q: Point) => {
      const b = a.screen(q)
      return Math.hypot(b.x - screen.x, b.y - screen.y)
    }
    if (v.scouting) {
      const site = m.world.sites.findIndex((q) => distance(q) < Math.max(23, a.z * 3))
      if (site >= 0) this.site(site)
      else a.fly(p, a.build)
      return
    }
    if (p.x < 0 || p.y < 0 || p.x >= m.world.n || p.y >= m.world.n) return
    if (this.field.surveyTap(p)) return
    if (
      (a.overview || a.z < 8) &&
      (this.field.noticeText || this.nextOrder === 'attack' || this.nextOrder === 'rally')
    ) {
      a.fly(p, a.build)
      return
    }
    if (this.field.settingFlag) {
      this.field.flag(p)
      return
    }
    if (v.bell >= 0) {
      if (a.overview) a.fly(p, a.district)
      return
    }
    if (a.overview || a.z < 8) {
      const group = this.r.groupAt(screen, touch)
      if (group && !v.building && !v.aim) {
        this.select(group.ids)
        a.fly(group, a.build)
      } else {
        a.fly(p, a.build)
        this.pinned = true
        this.preview(p)
      }
      return
    }
    if (v.building || v.aim) {
      this.pinned = true
      this.preview(p)
      if (v.building === 'fence' && !this.wallFrom && v.preview?.ok) {
        this.wallFrom = { x: v.preview.x, y: v.preview.y }
        this.wallEnd = this.wallFrom
      }
      this.hud()
      const margin = clamp(a.z * 1.4, 16, 42)
      const bottom = Math.max(this.bottomLimit, a.bottom)
      // Leave the first anchor in place so the second tap lands in the same frame.
      if (
        !(v.building === 'fence' && this.wallFrom && !v.preview?.segments) &&
        (screen.y > a.h - bottom - margin ||
          screen.y < a.top + margin ||
          screen.x < a.left + 24 ||
          screen.x > a.w - a.right - 24)
      ) {
        const target = v.preview?.segments?.at(-1) ?? p
        a.fly(target, Math.max(a.z, a.build))
      }
      return
    }
    const hits = m.state.units
      .map((u) => {
        const d = DEFS[u.kind],
          q = a.screen(u)
        const r = Math.max(touch ? 21 : 13, a.z * d.size * 0.5)
        const dy = screen.y - q.y
        const dist = Math.hypot(
          (screen.x - q.x) / r,
          Math.max(0, dy, -dy - a.z * d.size * (d.speed ? 1.4 : 1.05)) / r,
        )
        return { u, dist, score: Math.hypot(screen.x - q.x, dy + 0.52 * a.z) }
      })
      .filter((x) => x.dist <= 1 && x.u.hp > 0 && (x.u.team === 1 || m.visible(x.u)))
      .sort((a, b) => a.score - b.score)
    let u: Unit | undefined = hits[0]?.u
    if (!right && hits.length > 1 && performance.now() - this.lastHit < 950) {
      u = hits[(hits.findIndex((h) => h.u.id === v.selected[0]) + 1) % hits.length].u
    }
    this.lastHit = performance.now()
    const unit = this.unit
    const ids = unit && m.owns(unit) && DEFS[unit.kind].speed ? v.selected : [m.hero.id]
    if (right || inspectOnly) u = hits.find((t) => t.u.team === 2)?.u ?? u
    if (this.nextOrder === 'attack') {
      u = hits.find((t) => t.u.team === 2)?.u
      if (!u) {
        toast('Choose an enemy')
        return
      }
    }
    if (
      ['march', 'patrol'].includes(this.nextOrder) ||
      (this.field.noticeText && this.nextOrder === 'move')
    ) {
      if (this.send(this.nextOrder, { ids, ...p })) {
        this.select(ids, true)
        v.order = p
        this.orderTime = performance.now()
      }
      this.hud()
      return
    }
    if (u && u.team === 1 && !right) {
      this.audio.button('squad')
      this.select([u.id])
    } else if (u && u.team === 2) {
      if (this.nextOrder !== 'attack' && (inspectOnly || (!right && unit?.focus === u.id))) {
        this.select([u.id])
        this.hud()
        return
      }
      if (this.send('attack', { id: u.id, ids })) {
        this.select(ids, false)
        v.order = u
        this.orderTime = performance.now()
        if (DEFS[u.kind].elite) toast(DEFS[u.kind].description)
      }
    } else {
      const bell = m.world.bells.findIndex((q) => distance(q) < Math.max(20, a.z * 1.4))
      if (!right && bell >= 0) {
        this.action('bell' + bell)
        return
      }
      if (this.nextOrder === 'attack') {
        toast('Choose an enemy')
        return
      }
      if (this.send(this.nextOrder === 'rally' ? 'rally' : 'move', { ids, x: p.x, y: p.y })) {
        this.select(ids, ids[0] !== m.hero.id)
        v.order = p
        this.orderTime = performance.now()
      }
    }
    this.hud()
  }
}
new Game().init().catch((e) => {
  console.error(e)
  toast('Could not start WebGL. Enable hardware acceleration and reload.')
})
