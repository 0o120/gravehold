// Bake the local game and only its runtime assets into an offline HTML file.
// Original Sound takes, saves and test fixtures never enter the bundle.
import { build } from 'vite'
import { readdirSync, readFileSync, mkdirSync, writeFileSync, copyFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const generated = await build({
  mode: 'standalone',
  base: './',
  build: {
    write: false,
    assetsInlineLimit: 1024 * 1024,
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: { output: { codeSplitting: false } },
  },
  logLevel: 'error',
})
const files = (Array.isArray(generated) ? generated : [generated]).flatMap((a) => a.output)
const scripts = files.filter((file) => file.type === 'chunk')
assert.equal(scripts.length, 1, 'Unexpected split JS in offline bundle')
const script = scripts[0].code.replace(/<\/script/gi, '<\\/script')
const assets = files.filter((f) => f.type === 'asset')
const style = assets
  .filter((f) => f.fileName.endsWith('.css'))
  .map((f) => String(f.source))
  .join('\n')
const css = style.replace(/url\(['"]?(?:\.\.\/|\.\/|\/)?title\.png['"]?\)/g, 'var(--illustration)')
assert(css.includes('var(--illustration)'))
assert(!/url\((?!['"]?data:)/.test(css), 'Stylesheet needs an external file')
const art = readFileSync('public/title.png').toString('base64')
const tracks = readdirSync('public/audio', { recursive: true }).filter((f) => f.endsWith('.mp3'))
mkdirSync('release/audio/individual', { recursive: true })
for (const f of tracks) if (f !== 'cues.mp3') copyFileSync('public/audio/' + f, 'release/audio/' + f)
const sounds = tracks
  .filter((f) => !f.includes('individual'))
  .map((f) => {
    const id = f.replaceAll('\\', '/').slice(0, -4)
    assert(/^[\w\/-]+$/.test(id))
    return (
      '<script type="application/octet-stream" id="mp3-' +
      id +
      '">' +
      readFileSync('public/audio/' + f).toString('base64') +
      '</script>'
    )
  })
  .join('\n')
const html = readFileSync('index.html', 'utf8')
  .replace(
    '</head>',
    () => '<style>:root{--illustration:url("data:image/png;base64,' + art + '")}' + css + '</style></head>',
  )
  .replace(
    /<script type="module" src="\/src\/main.ts"><\/script>/,
    () => sounds + '\n<script type="module">' + script + '</script>',
  )
assert(!html.includes('src="/src/'))
assert(!html.includes('atlas.worker-'))
assert(!html.includes('sediment:') && !html.includes('downloadUrl'))
mkdirSync('release', { recursive: true })
copyFileSync('public/third-party-licenses.txt', 'release/third-party-licenses.txt')
writeFileSync('release/Gravehold.html', html)
console.log(
  'Offline game created in release/Gravehold.html (' +
    Math.round((Buffer.byteLength(html) / 1048576) * 10) / 10 +
    ' MiB).',
)
