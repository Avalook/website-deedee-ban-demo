import { createServer } from 'node:http';
import { open } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';

const contentTypes = {
  '.avif': 'image/avif',
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.xml': 'text/xml; charset=utf-8',
};

async function serveRequest(request, response, dist, base) {
  const url = new URL(request.url, 'http://127.0.0.1');
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  if (base && url.pathname !== base && !url.pathname.startsWith(`${base}/`)) {
    response.writeHead(404).end();
    return;
  }
  const path = resolve(dist, `.${decodeURIComponent(url.pathname.slice(base.length)) || '/'}`);
  if (path !== dist && !path.startsWith(`${dist}${sep}`)) {
    response.writeHead(404).end();
    return;
  }
  for (const candidate of [path, join(path, 'index.html')]) {
    let file;
    try {
      file = await open(candidate);
      const stat = await file.stat();
      if (!stat.isFile()) {
        await file.close();
        continue;
      }
      response.writeHead(200, {
        'Cache-Control': 'public, max-age=300',
        'Content-Length': stat.size,
        'Content-Type': contentTypes[extname(candidate)] ?? 'application/octet-stream',
      });
      if (request.method === 'HEAD') {
        await file.close();
        response.end();
      } else {
        const stream = file.createReadStream();
        stream.on('error', (error) => response.destroy(error));
        // A browser may drop a large video mid-download; close the file then, or Node aborts on the leaked handle.
        response.on('close', () => stream.destroy());
        stream.pipe(response);
      }
      return;
    } catch (error) {
      if (file) await file.close();
      if (!['ENOENT', 'ENOTDIR'].includes(error.code)) throw error;
    }
  }
  response.writeHead(404).end();
}

export async function serveDist({ dist, base }) {
  const server = createServer((request, response) => {
    serveRequest(request, response, resolve(dist), base).catch((error) => {
      if (response.headersSent) response.destroy(error);
      else response.writeHead(error instanceof URIError ? 400 : 500).end();
    });
  });
  await new Promise((ready, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', ready);
  });
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((ready, reject) => {
      server.close((error) => error ? reject(error) : ready());
      server.closeAllConnections();
    }),
  };
}
