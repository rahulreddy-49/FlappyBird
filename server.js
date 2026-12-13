const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8080;
const PUBLIC_ROOT = path.resolve(__dirname);

const PUBLIC_ASSETS = new Map([
  ['/index.html', { file: 'index.html', contentType: 'text/html; charset=utf-8' }],
  ['/style.css', { file: 'style.css', contentType: 'text/css; charset=utf-8' }],
  ['/game.js', { file: 'game.js', contentType: 'text/javascript; charset=utf-8' }],
  ['/audio.js', { file: 'audio.js', contentType: 'text/javascript; charset=utf-8' }],
  ['/assets/wingrush_kingfisher_spritesheet.png', {
    file: 'assets/wingrush_kingfisher_spritesheet.png',
    contentType: 'image/png'
  }],
  ['/assets/coastal/sky-landscape.webp', { file: 'assets/coastal/sky-landscape.webp', contentType: 'image/webp' }],
  ['/assets/coastal/sky-portrait.webp', { file: 'assets/coastal/sky-portrait.webp', contentType: 'image/webp' }],
  ['/assets/coastal/clouds.webp', { file: 'assets/coastal/clouds.webp', contentType: 'image/webp' }],
  ['/assets/coastal/cliffs-landscape.webp', { file: 'assets/coastal/cliffs-landscape.webp', contentType: 'image/webp' }],
  ['/assets/coastal/cliffs-portrait.webp', { file: 'assets/coastal/cliffs-portrait.webp', contentType: 'image/webp' }],
  ['/assets/coastal/lighthouse.webp', { file: 'assets/coastal/lighthouse.webp', contentType: 'image/webp' }],
  ['/assets/coastal/ocean-base.webp', { file: 'assets/coastal/ocean-base.webp', contentType: 'image/webp' }],
  ['/assets/coastal/ocean-waves.webp', { file: 'assets/coastal/ocean-waves.webp', contentType: 'image/webp' }],
  ['/assets/coastal/rocks-landscape.webp', { file: 'assets/coastal/rocks-landscape.webp', contentType: 'image/webp' }],
  ['/assets/coastal/rocks-portrait.webp', { file: 'assets/coastal/rocks-portrait.webp', contentType: 'image/webp' }],
  ['/assets/coastal/vegetation.webp', { file: 'assets/coastal/vegetation.webp', contentType: 'image/webp' }],
  ['/assets/coastal/pillar-stone-surface.webp', { file: 'assets/coastal/pillar-stone-surface.webp', contentType: 'image/webp' }],
  ['/assets/coastal/pillar-caps.webp', { file: 'assets/coastal/pillar-caps.webp', contentType: 'image/webp' }]
]);

function respond(res, method, statusCode, message) {
  res.writeHead(statusCode, {
    'Content-Type': 'text/plain; charset=utf-8',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(method === 'HEAD' ? undefined : message);
}

const server = http.createServer((req, res) => {
  const method = req.method || '';
  if (method !== 'GET' && method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    respond(res, method, 405, 'Method Not Allowed');
    return;
  }

  const requestTarget = req.url || '/';
  const rawPath = requestTarget.split('?', 1)[0];
  if (!rawPath.startsWith('/') || rawPath.startsWith('//')) {
    respond(res, method, 400, 'Bad Request');
    return;
  }

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(rawPath);
  } catch (error) {
    respond(res, method, 400, 'Bad Request');
    return;
  }

  if (decodedPath.includes('\\') || decodedPath.includes('\0')) {
    respond(res, method, 403, 'Forbidden');
    return;
  }

  if (decodedPath.split('/').some(segment => segment === '.' || segment === '..')) {
    respond(res, method, 403, 'Forbidden');
    return;
  }

  const assetPath = decodedPath === '/' ? '/index.html' : decodedPath;
  const filePath = path.resolve(PUBLIC_ROOT, `.${assetPath}`);
  const relativePath = path.relative(PUBLIC_ROOT, filePath);
  if (
    relativePath === '..' ||
    relativePath.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relativePath)
  ) {
    respond(res, method, 403, 'Forbidden');
    return;
  }

  const asset = PUBLIC_ASSETS.get(assetPath);
  if (!asset) {
    respond(res, method, 404, 'Not Found');
    return;
  }

  console.log(`${method} ${assetPath}`);
  fs.readFile(path.resolve(PUBLIC_ROOT, asset.file), (error, content) => {
    if (error) {
      if (error.code === 'ENOENT') {
        respond(res, method, 404, 'Not Found');
      } else {
        console.error(`Failed to read public asset (${error.code || 'unknown error'})`);
        respond(res, method, 500, 'Internal Server Error');
      }
      return;
    }

    res.writeHead(200, {
      'Content-Type': asset.contentType,
      'Content-Length': content.length,
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(method === 'HEAD' ? undefined : content);
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`WingRush Local Server running at http://127.0.0.1:${PORT}/`);
});
