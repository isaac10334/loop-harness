import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { readFile } from 'node:fs/promises';

// Share Liquid Layout's lockfile and original shaders, not its running instance.
const require = createRequire(new URL('../liquid/package.json', import.meta.url));
const { build } = require('esbuild');
const { transformWgsl } = require('@vgpu/wgsl/loader-vite');
await build({
  absWorkingDir: import.meta.dirname,
  entryPoints: { engine: 'engine.js', dock: '../dock/meniscus.js', primitives: '../dock/primitives.ts' },
  nodePaths: [resolve(import.meta.dirname, '../liquid/node_modules')],
  outdir: 'dist',
  banner: { js: `/*! vgpu — https://vgpu.sh/examples/liquid-layout\n${await readFile(new URL('../liquid/vgpu/LICENSE', import.meta.url), 'utf8')}*/` },
  format: 'iife', bundle: true, minify: true, logLevel: 'info',
  plugins: [{
    name: 'vgpu',
    setup(builder) {
      // The SDK entries register custom elements even though they export only types.
      builder.onResolve({filter:/^@ui-sdk\/web\/(button|scroll-area|toolbar)$/}, ({path})=>({path:require.resolve(path),sideEffects:true}));
      // Only this bundle gets the Dock field. The independent cue rack
      // still builds against its original field, with no runtime branching.
      builder.onResolve({ filter: /^\.\/field\.wgsl$/ }, () => ({path:resolve(import.meta.dirname,'../dock/field.wgsl')}));
      builder.onLoad({ filter: /\.wgsl$/ }, async ({ path }) => {
        let source=await readFile(path,'utf8');
        if (path===resolve(import.meta.dirname,'../liquid/vgpu/shade.wgsl')) {
          // Keep the original optical functions, but use the Dock's material
          // dispatch instead of the cue rack's separate floating grid layer.
          const main=source.indexOf('@fragment fn fs_main(');
          if (main<0) throw Error('Liquid Layout shade entry point changed');
          source=source.slice(0,main)+await readFile(new URL('../dock/materials.wgsl',import.meta.url),'utf8');
        }
        const { code } = await transformWgsl(source, path, { minify: true });
        return { contents: code };
      });
    },
  }],
});
