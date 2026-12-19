import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Use '/' in dev server so public/assets/* serve with 200 OK, and './' in production build for offline/desktop portability
export default defineConfig(({ command }) => ({
  base: command === 'build' ? './' : '/',
  plugins: [react()],
}))
