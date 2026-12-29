import { watch } from 'node:fs';
import { readFile, realpath } from 'node:fs/promises';
import { createServer, type ServerResponse } from 'node:http';
import { extname, relative, resolve, sep } from 'node:path';
import { buildStudio, root } from './build.ts';

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.map': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
};
const ignored = /(^|[\\/])(node_modules|exports|\.[^\\/]*)([\\/]|$)/i;
const reload = `<script>if (top === window) {
  const changes = new EventSource('/_changes');
  changes.onmessage = () => location.reload();
  addEventListener('pagehide', () => changes.close(), { once: true });
}</script>`;

export async function serve(port: number, live = true) {
  const clients = new Set<ServerResponse>();
  const base = await realpath(root);
  const server = createServer(async (request, response) => {
    const host = '127.0.0.1:' + request.socket.localPort;
    if (request.headers.host !== host || request.method !== 'GET') {
      return response.writeHead(403).end();
    }
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    try {
      const path = decodeURIComponent(new URL(request.url!, 'http://' + host).pathname);
      if (path === '/')
        return response.writeHead(302, { Location: '/orbit/console.html#studio' }).end();
      if (live && path === '/_changes') {
        response.writeHead(200, { 'Content-Type': 'text/event-stream' });
        response.write(': ready\n\n');
        clients.add(response);
        response.on('close', () => clients.delete(response));
        return;
      }
      const name = path.endsWith('/') ? path + 'index.html' : path;
      if (ignored.test(name) || /[:\\]/.test(name)) return response.writeHead(404).end();
      const file = await realpath(resolve(base, '.' + name));
      const type = types[extname(file)];
      if (!type || !file.startsWith(base + sep) || ignored.test(relative(base, file))) {
        return response.writeHead(404).end();
      }
      const body = await readFile(file);
      response.writeHead(200, { 'Content-Type': type });
      response.end(
        live && file.endsWith('.html')
          ? body.toString().replace('</body>', reload + '</body>')
          : body,
      );
    } catch {
      response.writeHead(404).end();
    }
  });

  await new Promise<void>((ready, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', ready);
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('Expected a loopback port');
  const url = 'http://127.0.0.1:' + address.port;
  const watcher = live
    ? watch(root, { recursive: true }, (_, path) => {
        if (!path || ignored.test(path) || path.split(sep).includes('dist')) return;
        if (!/\.(html|css|js|ts|wgsl|svg|png|webp)$/.test(path)) return;
        clearTimeout(timer);
        timer = setTimeout(() => {
          // Serialize saves during a build. A broken edit leaves the current page intact.
          builds = builds
            .then(async () => {
              await buildStudio(true);
              for (const client of clients) client.write('data: reload\n\n');
              console.log('Rebuilt after', path);
            })
            .catch((error) => console.error(error.message));
        }, 100);
      })
    : undefined;
  let timer: NodeJS.Timeout;
  let builds = Promise.resolve();
  return {
    url,
    close() {
      clearTimeout(timer);
      watcher?.close();
      for (const client of clients) client.end();
      server.close();
    },
  };
}

if (import.meta.main) {
  await buildStudio(true);
  const studio = await serve(Number(process.env.PORT ?? 4173));
  console.log(
    'Loop Harness   ' + studio.url + '/\nCompare        ' + studio.url + '/lab/#dock+pixels',
  );
  process.once('SIGINT', studio.close);
  process.once('SIGTERM', studio.close);
}
