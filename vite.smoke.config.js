import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
// Mount real pages against a fake Supabase client: `npm run smoke` then open dist-smoke/smoke.html?page=ai
export default defineConfig({
  plugins: [react()],
  resolve: { alias: [{ find: /^(\.\.?\/)+supabase(\.js)?$/, replacement: path.resolve('src/dev/supabase.mock.js') }] },
  build: { outDir: 'dist-smoke', rollupOptions: { input: 'smoke.html' } },
});
