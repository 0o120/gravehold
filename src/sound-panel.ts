import { Mixer, type Slider } from './mixer'
import { bells } from './game-sound'
import { SONGS } from './progression'
import { svg } from './icons'

const channels: [Slider, string][] = [
  ['master', 'Master'],
  ['music', 'Music'],
  ['effects', 'Effects'],
  ['ambience', 'Ambience'],
]
const speaker = `<svg class="speaker" width="26" height="26" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.35" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
 <path d="M4 12h6l8-7v22l-8-7H4Z" fill="#b48040" stroke="#ffdd98"/>
 <path class="audible" d="M22 11q5 5 0 10M26 7q9 9 0 18"/>
 <path class="silent" d="M22 12l7 8m0-8-7 8"/></svg>`
const levels = `<svg width="24" height="22" viewBox="0 0 24 22" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none" aria-hidden="true"><path d="M4 2v10m0 5v3M12 2v4m0 5v9M20 2v8m0 5v5M1 14h6M9 8h6m2 4h6"/></svg>`
export const quickMute = () =>
  `<button type="button" data-act="quiet" class="quick-mute" title="Mute sound (V)" aria-label="Mute sound (V)">${speaker}</button>`
export const soundButton = () =>
  `<button type="button" data-act="sound" class="mix-button" aria-haspopup="dialog">${levels}Sound</button>`
export const titleSound = () => `<div class="title-sound">${quickMute()}${soundButton()}</div>`

export class SoundPanel {
  private box = document.createElement('dialog')
  private done?: () => void
  private auditioned = false
  private preview = -1
  constructor(readonly mix: Mixer) {
    const el = this.box
    el.id = 'sound-panel'
    el.setAttribute('aria-labelledby', 'mix-title')
    el.innerHTML = `<div class="mix-head"><div><h2 id="mix-title">Sound</h2><small id="track-name"></small></div>
   <button type="button" class="mute-switch" id="mute-switch">${speaker}<span>Mute</span></button></div>
   <div class="faders">${channels
     .map(
       ([id, label]) =>
         `<label class="fader"><span>${label}</span><input id="volume-${id}" aria-label="${label} volume" type="range" min="0" max="100" step="1"><output for="volume-${id}"></output></label>`,
     )
     .join('')}</div>
   <div class="audition"><small>Test the bells</small>
   <div class="row">${SONGS.map((song, i) => `<button type="button" data-note="${i}">${svg('bell')}${song.name}</button>`).join('')}</div></div>
   <div class="row mix-actions"><button type="button" id="sound-reset">Defaults</button><button class="primary" id="sound-done">Done</button></div>`
    document.body.append(el)
    for (const [id] of channels) {
      const input = el.querySelector<HTMLInputElement>('#volume-' + id)!
      input.oninput = () => {
        const v = input.valueAsNumber
        this.mix.update(id === 'master' && v ? { master: v, muted: false } : { [id]: v })
        this.sync()
      }
      input.onchange = () => {
        if (id === 'ambience') this.mix.play('owl', { ambient: true, priority: 3, gap: 0, vol: 0.56 })
        if (id === 'effects') this.mix.play('forge', { priority: 3, gap: 0, vol: 0.6 })
      }
    }
    el.querySelector<HTMLButtonElement>('#mute-switch')!.onclick = () => this.toggle()
    el.querySelector<HTMLButtonElement>('#sound-done')!.onclick = () => el.close()
    el.querySelector<HTMLButtonElement>('#sound-reset')!.onclick = () => {
      this.mix.reset()
      this.sync()
    }
    for (const button of el.querySelectorAll<HTMLButtonElement>('[data-note]')) {
      button.onclick = () => {
        const i = Number(button.dataset.note)
        this.preview = i
        this.playPreview()
      }
    }
    el.addEventListener('click', (e) => {
      const r = el.getBoundingClientRect()
      if (
        e.target === el &&
        (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      )
        el.close()
    })
    el.onclose = () => {
      this.mix.audition(false)
      this.preview = -1
      this.done?.()
      this.done = undefined
    }
  }
  get open() {
    return this.box.open
  }
  show(onClose?: () => void) {
    if (this.open) return
    this.mix.activate()
    this.mix.audition(true)
    this.done = onClose
    this.preview = -1
    this.auditioned = false
    this.box.showModal()
    this.sync()
    this.update()
  }
  private playPreview() {
    if (this.preview < 0 || this.mix.silent || !this.mix.settings.effects) return
    if (this.mix.play(bells[this.preview], { vol: 0.84, gap: 0.16, priority: 5 })) {
      this.auditioned = true
      this.preview = -1
    }
  }
  update() {
    if (!this.open) return
    const m = this.mix
    const label = this.box.querySelector('#track-name')!
    const message =
      m.state === 'unsupported'
        ? 'Audio unavailable in this browser'
        : m.state === 'partial'
          ? 'Some sounds could not load'
          : m.silent
            ? 'Sound is muted'
            : m.state !== 'running'
              ? 'Tap to start sound'
              : !m.settings.effects
                ? 'Effects muted'
                : m.settings.music
                  ? m.title
                  : 'Music muted'
    if (label.textContent !== message) label.textContent = message
    if (this.preview >= 0 && !this.auditioned) this.playPreview()
    for (const b of this.box.querySelectorAll<HTMLButtonElement>('[data-note]'))
      b.disabled = m.silent || !m.settings.effects || m.state === 'unsupported'
  }
  toggle() {
    this.mix.toggle()
    this.sync()
    if (!this.mix.silent) this.mix.play('select', { priority: 3, vol: 0.45 })
  }
  sync() {
    document.body.classList.toggle('audio-muted', this.mix.silent)
    const label = this.mix.silent ? 'Unmute' : 'Mute'
    for (const b of document.querySelectorAll<HTMLButtonElement>('[data-act=quiet]')) {
      b.title = label + ' sound (V)'
      b.setAttribute('aria-label', b.title)
    }
    if (!this.open) return
    this.box.querySelector('#mute-switch span')!.textContent = label
    for (const [id] of channels) {
      const input = this.box.querySelector<HTMLInputElement>('#volume-' + id)!
      const v = this.mix.settings[id]
      input.value = String(v)
      input.style.setProperty('--value', v + '%')
      input.nextElementSibling!.textContent = v + '%'
      input.setAttribute('aria-valuetext', v + ' percent')
    }
    this.update()
  }
}
