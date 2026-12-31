import { MASTER_UNIT_PRICES } from '../src/data/unitPricesMaster';

declare const process: { env: Record<string, string | undefined> };

const GEMINI_MODEL = 'gemini-2.5-flash';
const MAX_MEMO_LENGTH = 4000;

interface ApiRequest {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
  end: (body?: string) => void;
}

interface RawAiItem {
  code?: unknown;
  qty?: unknown;
  note?: unknown;
}

interface RawAiResponse {
  type?: unknown;
  demolitionScope?: unknown;
  siteName?: unknown;
  areaPyeong?: unknown;
  floor?: unknown;
  isNightWork?: unknown;
  hasElevator?: unknown;
  items?: unknown;
  missingInfo?: unknown;
}

export interface SanitizedAiEstimate {
  type: 'commercial' | 'apartment' | 'building';
  demolitionScope: 'FULL' | 'PARTIAL';
  siteName: string;
  areaPyeong: number;
  floor: string;
  isNightWork: boolean;
  hasElevator: 'freight' | 'passenger' | 'none';
  items: Array<{ code: string; qty: number; note: string }>;
  missingInfo: string[];
}

const VALID_CODE_MAP = new Map(MASTER_UNIT_PRICES.map((item) => [item.code, item]));

const CATALOG_PROMPT_TEXT = MASTER_UNIT_PRICES.map(
  (item) => `${item.code} | ${item.type} | ${item.category} | ${item.name} | 단위:${item.unit}`
).join('\n');

const SYSTEM_INSTRUCTION = `당신은 한국 철거 전문 회사(국토포레스 철거)의 견적 실사 보조 AI입니다.
사용자가 입력한 현장 메모나 카카오톡 문의 내용을 분석해, 아래 규칙에 따라 견적 초안 JSON을 추출하세요.

[필수 규칙]
1. items 배열의 code는 반드시 제공된 [표준 단가 코드 목록]에 존재하는 code만 정확히 그대로 사용하세요. 목록에 없는 code를 절대 지어내지 마세요.
2. 가격, 단가, 합계, 부가세를 절대 직접 계산하거나 출력하지 마세요. 수량(qty)과 짧은 근거 메모(note)만 출력하세요.
3. type 판별:
   - 상가·음식점·카페·사무실·학원·매장·원상복구 → "commercial"
   - 아파트·빌라·오피스텔·주택 세대 내부 철거 → "apartment"
   - 건물 전체 완파·해체·멸실 → "building"
4. demolitionScope 판별:
   - 전체 철거·올철거·원상복구 → "FULL"
   - 일부 구역·특정 품목만 철거(예: 주방만, 칸막이만, 욕실만) → "PARTIAL"
5. areaPyeong: 평수 숫자만 추출(㎡로 적혀 있으면 3.3으로 나눈 평수로 환산, 불명확하면 0).
6. hasElevator: 화물 승강기 언급 시 "freight", 일반 승강기/엘리베이터 있음 시 "passenger", 없음/계단만/1층 단독 시 "none".
7. isNightWork: 야간/심야/주말/영업종료 후 작업 언급 시 true, 아니면 false.
8. items 수량(qty)은 해당 코드의 단위(평, ㎡, 개소, 식, m, 자, ton 등)에 맞게 합리적으로 채우세요(최소 1).
9. missingInfo: 견적 확정 전 고객이나 현장에서 반드시 추가 확인해야 할 실무 질문을 3~6개 한국어로 작성하세요(예: 층고, 방통/덧방 여부, 도시가스 차단, 폐기물 반출 동선, 관리소 보양 규정 등).

[표준 단가 코드 목록 (code | type | category | name | unit)]
${CATALOG_PROMPT_TEXT}`;

const RESPONSE_SCHEMA = {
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
    missingInfo: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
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

function sanitizeAiResult(raw: RawAiResponse): SanitizedAiEstimate {
  const type: SanitizedAiEstimate['type'] =
    raw.type === 'apartment' || raw.type === 'building' || raw.type === 'commercial'
      ? raw.type
      : 'commercial';

  const demolitionScope: SanitizedAiEstimate['demolitionScope'] =
    raw.demolitionScope === 'PARTIAL' ? 'PARTIAL' : 'FULL';

  const siteName = typeof raw.siteName === 'string' ? raw.siteName.trim().slice(0, 120) : '';

  const areaNum = Number(raw.areaPyeong);
  const areaPyeong =
    Number.isFinite(areaNum) && areaNum > 0 ? Math.round(Math.min(areaNum, 50000) * 10) / 10 : 0;

  const floor = typeof raw.floor === 'string' ? raw.floor.trim().slice(0, 40) : '';
  const isNightWork = Boolean(raw.isNightWork);

  let hasElevator: SanitizedAiEstimate['hasElevator'] = 'passenger';
  if (raw.hasElevator === 'freight' || raw.hasElevator === 'passenger' || raw.hasElevator === 'none') {
    hasElevator = raw.hasElevator;
  } else if (raw.hasElevator === false) {
    hasElevator = 'none';
  }

  // MASTER_UNIT_PRICES에 실제로 존재하는 code만 엄격히 통과
  const seenCodes = new Set<string>();
  const items: Array<{ code: string; qty: number; note: string }> = [];
  if (Array.isArray(raw.items)) {
    for (const entry of raw.items as RawAiItem[]) {
      const code = typeof entry?.code === 'string' ? entry.code.trim().toUpperCase() : '';
      if (!code || !VALID_CODE_MAP.has(code) || seenCodes.has(code)) continue;
      seenCodes.add(code);

      const qNum = Number(entry?.qty);
      const qty =
        Number.isFinite(qNum) && qNum > 0 ? Math.round(Math.min(qNum, 100000) * 100) / 100 : 1;
      const note = typeof entry?.note === 'string' ? entry.note.trim().slice(0, 120) : '';
      items.push({ code, qty, note });
    }
  }

  const missingInfo: string[] = [];
  if (Array.isArray(raw.missingInfo)) {
    for (const q of raw.missingInfo) {
      if (typeof q === 'string' && q.trim()) {
        missingInfo.push(q.trim().slice(0, 200));
      }
      if (missingInfo.length >= 10) break;
    }
  }

  return {
    type,
    demolitionScope,
    siteName,
    areaPyeong,
    floor,
    isNightWork,
    hasElevator,
    items,
    missingInfo,
  };
}

function parseRequestBody(body: unknown): { memo?: unknown } {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body) as { memo?: unknown };
    } catch {
      return {};
    }
  }
  if (typeof body === 'object') {
    return body as { memo?: unknown };
  }
  return {};
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-ERP-Token');
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, message: 'POST 요청만 지원합니다.' });
    return;
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    res.status(503).json({
      ok: false,
      message:
        'AI 자동 작성 기능을 사용하려면 서버 환경변수(Vercel Settings → Environment Variables)에 GEMINI_API_KEY를 설정해 주세요.',
    });
    return;
  }

  const { memo } = parseRequestBody(req.body);
  if (typeof memo !== 'string' || !memo.trim()) {
    res.status(400).json({ ok: false, message: '현장 메모나 카카오톡 문의 내용을 입력해 주세요.' });
    return;
  }

  const trimmedMemo = memo.trim();
  if (trimmedMemo.length > MAX_MEMO_LENGTH) {
    res.status(400).json({
      ok: false,
      message: `입력 내용은 최대 ${MAX_MEMO_LENGTH.toLocaleString('ko-KR')}자까지 지원합니다. (현재 ${trimmedMemo.length.toLocaleString('ko-KR')}자)`,
    });
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
    const geminiRes = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_INSTRUCTION }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: `[현장 메모 / 카톡 문의 원문]\n${trimmedMemo}` }],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
        },
      }),
      signal: controller.signal,
    });

    if (!geminiRes.ok) {
      if (geminiRes.status === 429) {
        res.status(429).json({
          ok: false,
          message: 'AI 무료 요청 한도에 잠시 도달했습니다. 1분 정도 뒤에 다시 시도해 주세요.',
        });
        return;
      }
      if (geminiRes.status === 401 || geminiRes.status === 403) {
        res.status(502).json({
          ok: false,
          message: '서버에 설정된 GEMINI_API_KEY가 올바르지 않거나 권한이 없습니다. 키를 다시 확인해 주세요.',
        });
        return;
      }
      res.status(502).json({
        ok: false,
        message: `AI 분석 서버 응답 오류(${geminiRes.status})가 발생했습니다. 잠시 후 다시 시도해 주세요.`,
      });
      return;
    }

    const geminiJson = (await geminiRes.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = geminiJson.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!rawText) {
      res.status(502).json({
        ok: false,
        message: 'AI 응답에서 견적 초안을 추출하지 못했습니다. 내용을 조금 더 구체적으로 입력해 주세요.',
      });
      return;
    }

    let parsed: RawAiResponse;
    try {
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      parsed = JSON.parse(cleaned) as RawAiResponse;
    } catch {
      res.status(502).json({
        ok: false,
        message: 'AI 응답 형식을 해석하지 못했습니다. 다시 한 번 시도해 주세요.',
      });
      return;
    }

    const draft = sanitizeAiResult(parsed);
    res.status(200).json({ ok: true, draft });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    res.status(isAbort ? 504 : 500).json({
      ok: false,
      message: isAbort
        ? 'AI 분석 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.'
        : 'AI 견적 초안 생성 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
    });
  } finally {
    clearTimeout(timer);
  }
}
