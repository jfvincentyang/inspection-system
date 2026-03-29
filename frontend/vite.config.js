import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  base: '/inspection/',
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3006',
        changeOrigin: true
      },
      '/uploads': {
        target: 'http://localhost:3006',
        changeOrigin: true
      }
    }
  }
})