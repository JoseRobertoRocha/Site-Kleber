// Servidor local que imita a Vercel: arquivos estaticos + functions em /api.
// Uso: npm run dev  (le variaveis do arquivo .env, se existir — veja .env.example)
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 3000;

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.pdf': 'application/pdf', '.woff': 'font/woff', '.woff2': 'font/woff2', '.mp4': 'video/mp4',
};

// Nunca servir codigo do servidor, dependencias, segredos ou arquivos ocultos.
const BLOCKED_TOP = new Set(['api', 'node_modules', 'scripts', 'supabase']);

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => {
      data += chunk;
      if (data.length > 1e6) { reject(new Error('Body muito grande')); req.destroy(); }
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

async function handleApi(req, res, pathname) {
  const name = pathname.slice('/api/'.length).replace(/\/$/, '');
  if (!/^[a-z0-9-]+$/i.test(name)) return sendJson(res, 404, { error: 'Not found' });
  const file = path.join(ROOT, 'api', `${name}.js`);
  if (!fs.existsSync(file)) return sendJson(res, 404, { error: 'Not found' });

  const raw = await readBody(req);
  let body = raw;
  if ((req.headers['content-type'] || '').includes('application/json') && raw) {
    try { body = JSON.parse(raw); } catch { return sendJson(res, 400, { error: 'JSON inválido' }); }
  }
  req.body = body;

  // Helpers que a Vercel injeta em res.
  res.status = code => { res.statusCode = code; return res; };
  res.json = obj => { if (!res.headersSent) res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(obj)); return res; };
  res.send = data => { res.end(typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data)); return res; };

  const handler = require(file);
  await handler(req, res);
}

function handleStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/') rel = '/index.html';
  const parts = rel.split('/').filter(Boolean);
  if (parts.some(p => p.startsWith('.')) || BLOCKED_TOP.has(parts[0])) {
    res.writeHead(404); return res.end('Not found');
  }
  const file = path.resolve(ROOT, ...parts);
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(404); return res.end('Not found'); }

  fs.stat(file, (err, stat) => {
    if (err || !stat.isFile()) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
}

http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (pathname.startsWith('/api/')) await handleApi(req, res, pathname);
    else handleStatic(req, res, pathname);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) sendJson(res, 500, { error: err.message });
  }
  console.log(`${req.method} ${pathname} -> ${res.statusCode}`);
}).listen(PORT, () => {
  const missing = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET_NAME', 'R2_PUBLIC_BASE_URL']
    .filter(n => !process.env[n]);
  console.log(`Site rodando em http://localhost:${PORT}/principal.html  (admin: /admin.html)`);
  if (missing.length) console.log(`Aviso: variáveis ausentes no .env: ${missing.join(', ')}`);
});
