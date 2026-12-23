import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** carimba o sw.js com a data do build: o navegador percebe a versão nova e joga fora o cache da antiga */
const carimbaSw = (): Plugin => {
  let dir = '';
  return {
    name: 'carimba-sw', apply: 'build',
    configResolved(c) { dir = resolve(c.root, c.build.outDir); },
    closeBundle() { const f = resolve(dir, 'sw.js'); if (existsSync(f)) writeFileSync(f, readFileSync(f, 'utf8').replace('__BUILD__', String(Date.now()))); },
  };
};

export default defineConfig({
  plugins: [react(), carimbaSw()],
  build: { chunkSizeWarningLimit: 1500 },
});
