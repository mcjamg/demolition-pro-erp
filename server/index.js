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
const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_MODEL_FALLBACKS = [GEMINI_MODEL, 'gemini-3.6-flash', 'gemini-3.8-flash'];
const MAX_AI_MEMO_LENGTH = 4000;

function loadMasterCatalogForAi() {
  try {
    const masterPath = path.join(ROOT_DIR, 'src', 'data', 'unitPricesMaster.ts');
    const source = fs.readFileSync(masterPath, 'utf-8');
    const list = [];
    const blockRegex =
      /code:\s*'([^']+)'[\s\S]*?type:\s*'([^']+)'[\s\S]*?category:\s*'([^']+)'[\s\S]*?name:\s*'([^']+)'[\s\S]*?unit:\s*'([^']+)'/g;
    let m;
    while ((m = blockRegex.exec(source)) !== null) {
      list.push({ code: m[1], type: m[2], category: m[3], name: m[4], unit: m[5] });
    }
    return list;
  } catch {
    return [];
  }
}

const AI_MASTER_CATALOG = loadMasterCatalogForAi();
const AI_VALID_CODE_SET = new Set(AI_MASTER_CATALOG.map((u) => u.code));
const AI_CATALOG_PROMPT_TEXT = AI_MASTER_CATALOG.map(
  (u) => `${u.code} | ${u.type} | ${u.category} | ${u.name} | 단위:${u.unit}`
).join('\n');

const AI_SYSTEM_INSTRUCTION = `당신은 한국 철거 전문 회사(국토포레스 철거)의 견적 실사 보조 AI입니다.
사용자가 입력한 현장 메모나 카카오톡 문의 내용을 분석해, 아래 규칙에 따라 견적 초안 JSON을 추출하세요.

[필수 규칙]
1. items 배열의 code는 반드시 제공된 [표준 단가 코드 목록]에 존재하는 code만 정확히 그대로 사용하세요. 목록에 없는 code를 절대 지어내지 마세요.
2. 가격, 단가, 합계, 부가세를 절대 직접 계산하거나 출력하지 마세요. 수량(qty)과 짧은 근거 메모(note)만 출력하세요.
3. type 판별: 상가·음식점·카페·사무실·학원·원상복구 → "commercial", 아파트·빌라·주택 세대 → "apartment", 건물 완파·해체 → "building".
4. demolitionScope 판별: 전체/올철거/원상복구 → "FULL", 일부 구역/특정 품목만 → "PARTIAL".
5. areaPyeong: 평수 숫자만 추출(㎡는 3.3으로 나눠 평 환산, 불명확하면 0).
6. hasElevator: 화물 승강기 → "freight", 일반 승강기 → "passenger", 없음/계단/1층 단독 → "none".
7. isNightWork: 야간/심야/주말 작업 언급 시 true, 아니면 false.
8. items 수량(qty)은 해당 코드의 단위에 맞게 합리적으로 채우세요(최소 1).
9. missingInfo: 견적 확정 전 추가로 확인할 핵심 질문을 3~6개 한국어로 작성하세요.

[표준 단가 코드 목록 (code | type | category | name | unit)]
${AI_CATALOG_PROMPT_TEXT}`;

const AI_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    type: { type: 'STRING', enum: ['commercial', 'apartment', 'building'] },
    demolitionScope: { type: 'STRING', enum: ['FULL', 'PARTIAL'] },
    siteName: { type: 'STRING' },
    areaPyeong: { type: 'NUMBER' },
    floor: { type: 'STRING' },
    isNightWork: { type: 'BOOLEAN' },
    hasElevator: { type: 'STRING', enum: ['freight', 'passenger', 'none'] },
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          code: { type: 'STRING' },
          qty: { type: 'NUMBER' },
          note: { type: 'STRING' },
        },
        required: ['code', 'qty', 'note'],
      },
    },
    missingInfo: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: [
    'type',
    'demolitionScope',
    'siteName',
    'areaPyeong',
    'floor',
    'isNightWork',
    'hasElevator',
    'items',
    'missingInfo',
  ],
};

function sanitizeAiDraftLocal(raw) {
  const type =
    raw?.type === 'apartment' || raw?.type === 'building' || raw?.type === 'commercial'
      ? raw.type
      : 'commercial';
  const demolitionScope = raw?.demolitionScope === 'PARTIAL' ? 'PARTIAL' : 'FULL';
  const siteName = typeof raw?.siteName === 'string' ? raw.siteName.trim().slice(0, 120) : '';
  const areaNum = Number(raw?.areaPyeong);
  const areaPyeong =
    Number.isFinite(areaNum) && areaNum > 0 ? Math.round(Math.min(areaNum, 50000) * 10) / 10 : 0;
  const floor = typeof raw?.floor === 'string' ? raw.floor.trim().slice(0, 40) : '';
  const isNightWork = Boolean(raw?.isNightWork);
  const hasElevator =
    raw?.hasElevator === 'freight' || raw?.hasElevator === 'passenger' || raw?.hasElevator === 'none'
      ? raw.hasElevator
      : raw?.hasElevator === false
        ? 'none'
        : 'passenger';

  const seen = new Set();
  const items = [];
  if (Array.isArray(raw?.items)) {
    for (const entry of raw.items) {
      const code = typeof entry?.code === 'string' ? entry.code.trim().toUpperCase() : '';
      if (!code || !AI_VALID_CODE_SET.has(code) || seen.has(code)) continue;
      seen.add(code);
      const qNum = Number(entry?.qty);
      const qty = Number.isFinite(qNum) && qNum > 0 ? Math.round(Math.min(qNum, 100000) * 100) / 100 : 1;
      const note = typeof entry?.note === 'string' ? entry.note.trim().slice(0, 120) : '';
      items.push({ code, qty, note });
    }
  }

  const missingInfo = Array.isArray(raw?.missingInfo)
    ? raw.missingInfo
        .filter((q) => typeof q === 'string' && q.trim())
        .slice(0, 10)
        .map((q) => q.trim().slice(0, 200))
    : [];

  return { type, demolitionScope, siteName, areaPyeong, floor, isNightWork, hasElevator, items, missingInfo };
}

async function handleLocalAiEstimate(req, res) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    sendJson(res, 503, {
      ok: false,
      message:
        '로컬 서버에 GEMINI_API_KEY 환경변수가 설정되어 있지 않습니다. Vercel 배포 환경 또는 로컬 실행 시 GEMINI_API_KEY를 설정한 뒤 이용해 주세요.',
    });
    return;
  }

  const rawBody = await readBody(req);
  let memo = '';
  try {
    const parsed = JSON.parse(rawBody || '{}');
    memo = typeof parsed.memo === 'string' ? parsed.memo.trim() : '';
  } catch {
    sendJson(res, 400, { ok: false, message: '요청 형식이 올바르지 않습니다.' });
    return;
  }

  if (!memo) {
    sendJson(res, 400, { ok: false, message: '현장 메모나 카카오톡 문의 내용을 입력해 주세요.' });
    return;
  }
  if (memo.length > MAX_AI_MEMO_LENGTH) {
    sendJson(res, 400, {
      ok: false,
      message: `입력 내용은 최대 ${MAX_AI_MEMO_LENGTH.toLocaleString('ko-KR')}자까지 지원합니다. (현재 ${memo.length.toLocaleString('ko-KR')}자)`,
    });
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const requestPayload = JSON.stringify({
      systemInstruction: { parts: [{ text: AI_SYSTEM_INSTRUCTION }] },
      contents: [{ role: 'user', parts: [{ text: `[현장 메모 / 카톡 문의 원문]\n${memo}` }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: AI_RESPONSE_SCHEMA,
      },
    });

    let geminiRes = null;
    for (let i = 0; i < GEMINI_MODEL_FALLBACKS.length; i += 1) {
      const modelName = GEMINI_MODEL_FALLBACKS[i];
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`;
      const attempt = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: requestPayload,
        signal: controller.signal,
      });

      geminiRes = attempt;
      if (attempt.status === 404 && i < GEMINI_MODEL_FALLBACKS.length - 1) {
        continue;
      }
      break;
    }

    if (!geminiRes || !geminiRes.ok) {
      const status = geminiRes?.status ?? 502;
      if (status === 429) {
        sendJson(res, 429, {
          ok: false,
          message: 'AI 무료 요청 한도에 잠시 도달했습니다. 1분 정도 뒤에 다시 시도해 주세요.',
        });
        return;
      }
      if (status === 401 || status === 403) {
        sendJson(res, 502, {
          ok: false,
          message: 'GEMINI_API_KEY가 올바르지 않거나 권한이 없습니다. 키를 다시 확인해 주세요.',
        });
        return;
      }
      sendJson(res, 502, {
        ok: false,
        message: `AI 분석 서버 응답 오류(${status})가 발생했습니다. 잠시 후 다시 시도해 주세요.`,
      });
      return;
    }

    const geminiJson = await geminiRes.json();
    const rawText = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      sendJson(res, 502, {
        ok: false,
        message: 'AI 응답에서 견적 초안을 추출하지 못했습니다. 내용을 조금 더 구체적으로 입력해 주세요.',
      });
      return;
    }
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
    const parsed = JSON.parse(cleaned);
    const draft = sanitizeAiDraftLocal(parsed);
    sendJson(res, 200, { ok: true, draft });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    sendJson(res, isAbort ? 504 : 500, {
      ok: false,
      message: isAbort
        ? 'AI 분석 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.'
        : 'AI 견적 초안 생성 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
    });
  } finally {
    clearTimeout(timer);
  }
}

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

    if (pathname === '/api/ai-estimate' && req.method === 'POST') {
      await handleLocalAiEstimate(req, res);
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
