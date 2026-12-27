import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { transformWgsl } from '@vgpu/wgsl/loader-vite';

// Classic script: file:// needs neither a module loader nor runtime shader fetches.
await build({
  absWorkingDir: import.meta.dirname,
  entryPoints: ['glass.js'],
  outfile: 'dist/glass.js',
  format: 'iife',
  bundle: true,
  minify: true,
  logLevel: 'info',
  banner: { js: `/*! VGPU Liquid Layout — https://vgpu.sh/examples/liquid-layout\n${await readFile(new URL('./vgpu/LICENSE', import.meta.url), 'utf8')}*/` },
  plugins: [{
    name: 'vgpu',
    setup(builder) {
      builder.onLoad({ filter: /\.wgsl$/ }, async ({ path }) => {
        const { code } = await transformWgsl(await readFile(path, 'utf8'), path, { minify: true });
        return { contents: code };
      });
    },
  }],
});
