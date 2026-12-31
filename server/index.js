import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT_DIR, 'data');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const DB_FILE = path.join(DATA_DIR, 'erp-data.json');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PORT = Number(process.env.PORT || 3100);
const HOST = process.env.HOST || '0.0.0.0';
const ERP_PASSWORD = (process.env.ERP_PASSWORD || '').trim();

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(BACKUP_DIR, { recursive: true });

// 간단한 세션 토큰 저장소 (ERP_PASSWORD 설정 시에만 활성화)
const activeTokens = new Set();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function getLanAddresses() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-ERP-Token',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > 20 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')));
    req.on('error', reject);
  });
}

function isAuthorized(req) {
  if (!ERP_PASSWORD) return true;
  const token = req.headers['x-erp-token'];
  return typeof token === 'string' && activeTokens.has(token);
}

function writeDbAtomic(data) {
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

function createBackupSnapshot(data) {
  const now = new Date();
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
    '-',
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
    String(now.getSeconds()).padStart(2, '0'),
  ].join('');
  const filename = `erp-backup-${stamp}.json`;
  const target = path.join(BACKUP_DIR, filename);
  fs.writeFileSync(target, JSON.stringify(data, null, 2), 'utf-8');
  return filename;
}

function serveStatic(req, res, pathname) {
  if (!fs.existsSync(DIST_DIR)) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(
      '<h2>철거PRO ERP 웹 서버가 실행 중입니다.</h2><p>프론트엔드 빌드(dist)가 아직 생성되지 않았습니다. <code>npm run build</code> 후 다시 접속해 주세요.</p>'
    );
    return;
  }

  let safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  if (safePath === '/' || safePath === '\\' || safePath === '') {
    safePath = 'index.html';
  }
  let filePath = path.join(DIST_DIR, safePath);

  if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheHeader = ext === '.html' ? 'no-cache' : 'public, max-age=86400';
  res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': cacheHeader });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-ERP-Token',
      });
      res.end();
      return;
    }

    const parsedUrl = new URL(req.url || '/', `http://localhost:${PORT}`);
    const pathname = parsedUrl.pathname;

    if (pathname === '/api/health' && req.method === 'GET') {
      const lanIps = getLanAddresses();
      sendJson(res, 200, {
        ok: true,
        dbExists: fs.existsSync(DB_FILE),
        dbPath: DB_FILE,
        port: PORT,
        authRequired: Boolean(ERP_PASSWORD),
        lanUrls: lanIps.map((ip) => `http://${ip}:${PORT}`),
      });
      return;
    }

    if (pathname === '/api/auth/status' && req.method === 'GET') {
      sendJson(res, 200, {
        authRequired: Boolean(ERP_PASSWORD),
        authenticated: isAuthorized(req),
      });
      return;
    }

    if (pathname === '/api/auth/login' && req.method === 'POST') {
      if (!ERP_PASSWORD) {
        sendJson(res, 200, { ok: true, token: '' });
        return;
      }
      const rawBody = await readBody(req);
      const { password } = JSON.parse(rawBody || '{}');
      if (password === ERP_PASSWORD) {
        const token = crypto.randomBytes(24).toString('hex');
        activeTokens.add(token);
        sendJson(res, 200, { ok: true, token });
      } else {
        sendJson(res, 401, { ok: false, message: '비밀번호가 일치하지 않습니다.' });
      }
      return;
    }

    if (pathname.startsWith('/api/') && !isAuthorized(req)) {
      sendJson(res, 401, { ok: false, authRequired: true, message: '로그인이 필요합니다.' });
      return;
    }

    if (pathname === '/api/db' && req.method === 'GET') {
      if (!fs.existsSync(DB_FILE)) {
        sendJson(res, 200, { exists: false, data: null });
        return;
      }
      const stat = fs.statSync(DB_FILE);
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      sendJson(res, 200, { exists: true, updatedAt: stat.mtime.toISOString(), data: JSON.parse(raw) });
      return;
    }

    if (pathname === '/api/db' && req.method === 'PUT') {
      const rawBody = await readBody(req);
      const parsed = JSON.parse(rawBody);
      writeDbAtomic(parsed);
      sendJson(res, 200, { ok: true, savedAt: new Date().toISOString() });
      return;
    }

    if (pathname === '/api/backup' && req.method === 'POST') {
      let dataToSave = null;
      const rawBody = await readBody(req);
      if (rawBody.trim()) {
        dataToSave = JSON.parse(rawBody);
      } else if (fs.existsSync(DB_FILE)) {
        dataToSave = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
      }
      if (!dataToSave) {
        sendJson(res, 400, { ok: false, message: '백업할 데이터가 없습니다.' });
        return;
      }
      const filename = createBackupSnapshot(dataToSave);
      sendJson(res, 200, { ok: true, filename, backupDir: BACKUP_DIR });
      return;
    }

    if (pathname === '/api/backups' && req.method === 'GET') {
      const files = fs
        .readdirSync(BACKUP_DIR)
        .filter((f) => f.endsWith('.json'))
        .sort()
        .reverse()
        .slice(0, 20);
      sendJson(res, 200, { ok: true, files, backupDir: BACKUP_DIR });
      return;
    }

    if (pathname.startsWith('/api/')) {
      sendJson(res, 404, { ok: false, message: 'Not Found' });
      return;
    }

    serveStatic(req, res, pathname);
  } catch (err) {
    console.error('[ERP Server Error]', err);
    sendJson(res, 500, { ok: false, message: err instanceof Error ? err.message : 'Internal Server Error' });
  }
});

server.listen(PORT, HOST, () => {
  const lanIps = getLanAddresses();
  console.log(`\n========================================================`);
  console.log(`  국토포레스 철거 ERP 웹 서버 실행 완료! (031-205-5444)`);
  console.log(`  • 내 PC 접속      : http://localhost:${PORT}`);
  if (lanIps.length > 0) {
    lanIps.forEach((ip) => {
      console.log(`  • 같은 Wi-Fi 접속 : http://${ip}:${PORT}  (스마트폰/태블릿/다른PC)`);
    });
  }
  console.log(`  • 비밀번호 보호   : ${ERP_PASSWORD ? '사용중 (ERP_PASSWORD 설정됨)' : '미사용 (자유 접속)'}`);
  console.log(`  • 데이터 저장경로 : ${DB_FILE}`);
  console.log(`========================================================\n`);
});
