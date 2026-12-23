import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
const p = (s: string) => fileURLToPath(new URL(s, import.meta.url))
export default defineConfig({
  root: p('.'),
  base: './',
  envDir: p('./no-env'), // never read the project's .env
  plugins: [react(), tailwindcss()],
  resolve: { alias: [{ find: '@/lib/supabase', replacement: p('./fakeSupabase.ts') }, { find: '@', replacement: p('../app/src') }] },
  build: { outDir: p('../site'), emptyOutDir: true, rollupOptions: { input: { phone: p('./phone.html'), film: p('./film.html') } } },
})
