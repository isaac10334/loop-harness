import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { readFile } from 'node:fs/promises';

// Reuse the Liquid study's exact lockfile. Nothing in the desk loads this adapter.
const { build } = createRequire(new URL('../liquid/package.json', import.meta.url))('esbuild');
await build({
  absWorkingDir: import.meta.dirname,
  entryPoints: ['engine.js'],
  nodePaths: [resolve(import.meta.dirname, '../liquid/node_modules')],
  outfile: 'dist/engine.js',
  banner: { js: `/*! vgpu — https://vgpu.sh\n${await readFile(new URL('../liquid/vgpu/LICENSE', import.meta.url), 'utf8')}*/` },
  format: 'iife', bundle: true, minify: true, logLevel: 'info',
});
