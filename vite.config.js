import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/widget.js': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/static': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/llms.txt': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/llms-full.txt': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/README.md': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '^/docs/.*\\.md$': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
})
