import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Forward API calls to Express, so the login cookie lives on this origin
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
})
