import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
// Full app against a fake Supabase client: catches runtime (render-time) errors that `vite build` cannot.
export default defineConfig({
  plugins: [react()],
  resolve: { alias: [{ find: /^(\.\.?\/)+supabase(\.js)?$/, replacement: path.resolve('src/dev/supabase.mock.js') }] },
  build: { outDir: 'dist-appsmoke' },
});
