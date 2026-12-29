import { build, type BuildOptions, type Plugin } from 'esbuild';
import { transformWgsl } from '@vgpu/wgsl/loader-vite';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';

export const root = resolve(import.meta.dirname, '..');
const require = createRequire(import.meta.url);

const webComponents: Plugin = {
  name: 'ui-sdk',
  setup(builder) {
    // Web component entry points register elements even when only their types are exported.
    builder.onResolve({ filter: /^@ui-sdk\/web\// }, ({ path }) => ({
      path: require.resolve(path),
      sideEffects: true,
    }));
  },
};

function shaders(dock: boolean): Plugin {
  return {
    name: 'vgpu',
    setup(builder) {
      if (dock) {
        builder.onResolve({ filter: /^\.\/field\.wgsl$/ }, () => ({
          path: resolve(root, 'lab/dock/field.wgsl'),
        }));
      }
      builder.onLoad({ filter: /\.wgsl$/ }, async ({ path }) => {
        let source = await readFile(path, 'utf8');
        if (dock && path === resolve(root, 'lab/liquid/vgpu/shade.wgsl')) {
          const main = source.indexOf('@fragment fn fs_main(');
          if (main < 0) throw Error('Liquid Layout shade entry point changed');
          source =
            source.slice(0, main) +
            (await readFile(resolve(root, 'lab/dock/materials.wgsl'), 'utf8'));
        }
        const { code } = await transformWgsl(source, path, { minify: true });
        return { contents: code };
      });
    },
  };
}

export async function buildStudio(dev = false) {
  const license = await readFile(resolve(root, 'lab/liquid/vgpu/LICENSE'), 'utf8');
  const options = {
    write: false,
    absWorkingDir: root,
    outdir: root,
    bundle: true,
    format: 'iife',
    // Older checkouts may have a second kernel under lab/liquid/node_modules.
    alias: { vgpu: require.resolve('vgpu') },
    target: 'es2022',
    sourcemap: dev ? 'linked' : false,
    minify: !dev,
    logLevel: dev ? 'warning' : 'info',
  } satisfies BuildOptions;
  const banner = {
    js: '/*! VGPU Liquid Layout — https://vgpu.sh/examples/liquid-layout\n' + license + '*/',
  };
  const results = await Promise.allSettled([
    build({
      ...options,
      plugins: [webComponents],
      entryPoints: {
        'lab/dist/bench': 'lab/bench.ts',
        'lab/finish/dist/runtime': 'lab/dock/runtime.js',
        'lab/finish/dist/sound': 'lab/dock/sound.js',
        'orbit/dist/workspace': 'orbit/workspace/index.ts',
      },
    }),
    build({
      ...options,
      banner,
      plugins: [shaders(true)],
      entryPoints: {
        'lab/finish/dist/dock': 'lab/dock/meniscus.js',
        'lab/finish/dist/engine': 'lab/finish/engine.ts',
      },
    }),
    build({
      ...options,
      banner,
      plugins: [shaders(false)],
      entryPoints: {
        'lab/liquid/dist/glass': 'lab/liquid/glass.ts',
      },
    }),
  ]);

  // Never publish a partial set of bundles after a failed edit.
  const files = results.flatMap((result) => {
    if (result.status === 'rejected') throw result.reason;
    return result.value.outputFiles;
  });
  for (const directory of new Set(files.map((file) => dirname(file.path)))) {
    await mkdir(directory, { recursive: true });
  }
  for (const file of files) await writeFile(file.path, file.contents);
}

if (import.meta.main) await buildStudio();
