import { defineConfig } from 'vite'

// Relative addresses, because the portal serves the game under /spineless/
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  server: { port: 5220, strictPort: true },
})
