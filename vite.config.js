import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    // Em desenvolvimento, /api vai para a API local (server/, porta 3001).
    // Mesmo endereço para o site e a API: o cookie de sessão funciona sem CORS.
    proxy: { '/api': { target: 'http://127.0.0.1:3001', changeOrigin: false } },
  },
})
