import { defineConfig } from 'vite'

// Only the browser-ready mix in public/audio is a game asset.
export default defineConfig({
  server: {
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.sound-originals/**', '**/*.dat'] },
    watch: { ignored: ['**/.sound-originals/**', '**/reports/**', '**/captures/**'] },
  },
})
