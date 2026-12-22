import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { tessellayoutAliases } from '../shared/vite'

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  resolve: {
    alias: tessellayoutAliases,
  },
  server: {
    port: 5173,
  },
})
