import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { generateIcons } from './scripts/generate-icons.mjs'

export default defineConfig({
  base: './',
  plugins: [
    tailwindcss(),
    { name: 'install-icons', closeBundle() { generateIcons('dist'); } },
  ],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    allowedHosts: true,
  }
})