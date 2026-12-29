// Reuse the Lab's pinned dependencies, Web Components and VGPU pipeline.
import '../lab/finish/build.mjs';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../lab/liquid/package.json', import.meta.url));
await require('esbuild').build({
  absWorkingDir: import.meta.dirname,
  entryPoints: { workspace: 'workspace/index.ts' },
  outdir: 'dist',
  bundle: true,
  format: 'iife',
  logLevel: 'info',
});
