import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 4173);

function normalizeBasePath(value) {
  let base = String(value || '/').trim();
  if (!base.startsWith('/')) {
    base = `/${base}`;
  }
  if (!base.endsWith('/')) {
    base = `${base}/`;
  }
  return base.replace(/\/{2,}/g, '/');
}

// Optional subpath for verifying static-host deployment, e.g. BASE_PATH=/trade-command.
const BASE_PATH = normalizeBasePath(process.env.BASE_PATH);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

function sendText(response, statusCode, message, extraHeaders = {}) {
  response.writeHead(statusCode, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  });
  response.end(message);
}

function resolveRequestPath(requestUrl) {
  let pathname;
  try {
    pathname = decodeURIComponent(requestUrl.pathname);
  } catch {
    return { error: 400 };
  }

  if (pathname.includes('\0')) {
    return { error: 400 };
  }

  if (BASE_PATH !== '/') {
    if (!pathname.startsWith(BASE_PATH)) {
      return { error: 404 };
    }
    pathname = `/${pathname.slice(BASE_PATH.length)}`;
  }

  let filePath = resolve(ROOT, `.${pathname}`);
  if (filePath !== ROOT && !filePath.startsWith(`${ROOT}${sep}`)) {
    return { error: 403 };
  }

  let stats;
  try {
    stats = statSync(filePath);
    if (stats.isDirectory()) {
      filePath = resolve(filePath, 'index.html');
      stats = statSync(filePath);
    }
  } catch {
    return { error: 404 };
  }

  if (!stats.isFile()) {
    return { error: 404 };
  }

  return { filePath, stats };
}

const server = createServer((request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    sendText(response, 405, 'Method Not Allowed', { Allow: 'GET, HEAD' });
    return;
  }

  let requestUrl;
  try {
    requestUrl = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);
  } catch {
    sendText(response, 400, 'Bad Request');
    return;
  }

  if (BASE_PATH !== '/' && requestUrl.pathname === BASE_PATH.slice(0, -1)) {
    response.writeHead(308, {
      Location: `${BASE_PATH}${requestUrl.search}`,
      'Cache-Control': 'no-store',
    });
    response.end();
    return;
  }

  const resolved = resolveRequestPath(requestUrl);
  if (resolved.error) {
    const message =
      resolved.error === 400
        ? 'Bad Request'
        : resolved.error === 403
          ? 'Forbidden'
          : 'Not Found';
    sendText(response, resolved.error, message);
    return;
  }

  const { filePath, stats } = resolved;
  const contentType =
    MIME_TYPES[extname(filePath).toLowerCase()] ??
    'application/octet-stream';

  response.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': stats.size,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  });

  if (request.method === 'HEAD') {
    response.end();
    return;
  }

  const stream = createReadStream(filePath);
  stream.on('error', () => {
    if (!response.headersSent) {
      sendText(response, 500, 'Internal Server Error');
    } else {
      response.destroy();
    }
  });
  stream.pipe(response);
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(
      `Port ${PORT} is already in use. Try: $env:PORT=4174; node scripts/serve.mjs`,
    );
  } else {
    console.error('TRADE COMMAND server error:', error);
  }
  process.exitCode = 1;
});

server.listen(PORT, HOST, () => {
  console.log(`TRADE COMMAND is running at http://localhost:${PORT}${BASE_PATH}`);
  console.log(`Serving ${ROOT} (base path ${BASE_PATH})`);
  console.log('Press Ctrl+C to stop.');
});
