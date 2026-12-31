// The standalone HTML contains the exact same release MP3s as Vite.
// Only the requested track is materialized. Object URLs live for this page.
const urls = new Map<string, string>()
export function audioUrl(id: string, mediaElement = false) {
  if (import.meta.env.MODE !== 'standalone') return import.meta.env.BASE_URL + 'audio/' + id + '.mp3'
  // Some older media-element-only ports can't play blob or data sources.
  // They can play files from the companion folder in the compatibility ZIP.
  if (mediaElement) return new URL('audio/' + id + '.mp3', document.baseURI).href
  const saved = urls.get(id)
  if (saved) return saved
  const el = document.getElementById('mp3-' + id)
  if (!el?.textContent) throw Error('Missing audio in the standalone file')
  const raw = atob(el.textContent)
  const data = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) data[i] = raw.charCodeAt(i)
  const url = URL.createObjectURL(new Blob([data], { type: 'audio/mpeg' }))
  urls.set(id, url)
  el.remove()
  return url
}
