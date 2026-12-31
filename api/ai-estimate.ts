declare const process: { env: Record<string, string | undefined> };

const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_MODEL_FALLBACKS = [GEMINI_MODEL, 'gemini-3.6-flash', 'gemini-3.8-flash'] as const;
const MAX_MEMO_LENGTH = 4000;

interface CatalogEntry {
  code: string;
  type: string;
  category: string;
  name: string;
  unit: string;
}

// src/data/unitPricesMaster.ts 의 MASTER_UNIT_PRICES 117개 항목을 외부 import 없이 직접 내장
// (Vercel Node ESM 런타임에서 ERR_MODULE_NOT_FOUND 방지)
const UNIT_PRICE_CATALOG: readonly CatalogEntry[] = [
  { code: "APT-GEN-01", type: "apartment", category: "가설·보양·양중", name: "기본 진입비 (출동·장비 하차)", unit: "식" },
  { code: "APT-GEN-02", type: "apartment", category: "가설·보양·양중", name: "승강기 보양 (올보양)", unit: "개소" },
  { code: "APT-GEN-03", type: "apartment", category: "가설·보양·양중", name: "복도·동선 보양 (기본 10장)", unit: "식" },
  { code: "APT-GEN-04", type: "apartment", category: "가설·보양·양중", name: "입주민 동의서·관리소 공사 신고 대행", unit: "식" },
  { code: "APT-GEN-05", type: "apartment", category: "가설·보양·양중", name: "계단 운반비 (무승강기)", unit: "층" },
  { code: "APT-GEN-06", type: "apartment", category: "가설·보양·양중", name: "사다리차 양중 (반나절 기준)", unit: "회" },
  { code: "APT-GEN-07", type: "apartment", category: "가설·보양·양중", name: "실내 바닥·가구 보양", unit: "장" },
  { code: "APT-GEN-09", type: "apartment", category: "가설·보양·양중", name: "분진 차단·비산방지 (살수·방진망)", unit: "식" },
  { code: "APT-CEIL-01", type: "apartment", category: "천장 철거", name: "석고보드 천장 1겹 (평천장)", unit: "평" },
  { code: "APT-CEIL-02", type: "apartment", category: "천장 철거", name: "석고보드 천장 2겹 (이중·차음)", unit: "평" },
  { code: "APT-CEIL-03", type: "apartment", category: "천장 철거", name: "텍스 천장 (M-BAR)", unit: "평" },
  { code: "APT-CEIL-04", type: "apartment", category: "천장 철거", name: "텍스 천장 (T-BAR)", unit: "평" },
  { code: "APT-CEIL-05", type: "apartment", category: "천장 철거", name: "욕실 천장 SMC·알루미늄 (클립바)", unit: "개소" },
  { code: "APT-CEIL-08", type: "apartment", category: "천장 철거", name: "우물천장·간접등박스 철거", unit: "개소" },
  { code: "APT-CEIL-09", type: "apartment", category: "천장 철거", name: "천장 몰딩 전체 철거", unit: "식" },
  { code: "APT-CEIL-10", type: "apartment", category: "천장 철거", name: "천장 등기구 전체 철거", unit: "식" },
  { code: "APT-FLR-FIN-01", type: "apartment", category: "바닥 마감 철거", name: "장판 철거 (비접착 모노륨·펫장판, 1겹)", unit: "평" },
  { code: "APT-FLR-FIN-02", type: "apartment", category: "바닥 마감 철거", name: "장판 철거 (전면 접착식·압착)", unit: "평" },
  { code: "APT-FLR-FIN-04", type: "apartment", category: "바닥 마감 철거", name: "데코타일·P타일 철거 (1겹)", unit: "평" },
  { code: "APT-FLR-FIN-06", type: "apartment", category: "바닥 마감 철거", name: "강화마루 철거 (비접착 클릭형)", unit: "평" },
  { code: "APT-FLR-FIN-07", type: "apartment", category: "바닥 마감 철거", name: "강마루 철거 (전면 본드 접착 + 샌딩)", unit: "평" },
  { code: "APT-FLR-FIN-08", type: "apartment", category: "바닥 마감 철거", name: "온돌마루·합판마루 철거 (구축 본드 접착)", unit: "평" },
  { code: "APT-FLR-FIN-09", type: "apartment", category: "바닥 마감 철거", name: "원목마루 철거 (10~12T)", unit: "평" },
  { code: "APT-FLR-FIN-10", type: "apartment", category: "바닥 마감 철거", name: "헤링본 마루 철거", unit: "평" },
  { code: "APT-FLR-FIN-12", type: "apartment", category: "바닥 마감 철거", name: "바닥 타일 철거 (압착·시멘트 부착)", unit: "평" },
  { code: "APT-FLR-FIN-13", type: "apartment", category: "바닥 마감 철거", name: "포세린·폴리싱 타일 바닥 철거", unit: "평" },
  { code: "APT-FLR-FIN-14", type: "apartment", category: "바닥 마감 철거", name: "천연 대리석 바닥 철거", unit: "평" },
  { code: "APT-FLR-FIN-16", type: "apartment", category: "바닥 마감 철거", name: "걸레받이 철거", unit: "평" },
  { code: "APT-FLR-FIN-18", type: "apartment", category: "바닥 마감 철거", name: "본드 제거·바닥 다이아 샌딩 (별도 발주)", unit: "평" },
  { code: "APT-FLR-FULL-L2", type: "apartment", category: "바닥 깊이 L1~L4", name: "L2 방통 부분 파쇄 (베란다 확장·단차·누수 구간)", unit: "㎡" },
  { code: "APT-FLR-FULL-L3", type: "apartment", category: "바닥 깊이 L1~L4", name: "L3 방통 + 보일러 배관(라인) 전체 철거", unit: "평" },
  { code: "APT-FLR-FULL-L4", type: "apartment", category: "바닥 깊이 L1~L4", name: "L4 기포콘크리트 + 단열재 + 완충재 올철거 (RC 슬래브 노출)", unit: "평" },
  { code: "APT-BATH-FULL-01", type: "apartment", category: "욕실(완전/부분)", name: "욕실 1실 올철거 세트 (완전철거)", unit: "개소" },
  { code: "APT-BATH-FULL-02", type: "apartment", category: "욕실(완전/부분)", name: "욕실 벽타일 철거 (떠붙임·압착)", unit: "㎡" },
  { code: "APT-BATH-FULL-03", type: "apartment", category: "욕실(완전/부분)", name: "욕실 바닥타일 철거 (방수층 노출)", unit: "㎡" },
  { code: "APT-BATH-FULL-05", type: "apartment", category: "욕실(완전/부분)", name: "조적욕조·젠다이 철거", unit: "개소" },
  { code: "APT-BATH-FULL-06", type: "apartment", category: "욕실(완전/부분)", name: "샤워부스·유리 파티션 철거", unit: "개소" },
  { code: "APT-BATH-PART-01", type: "apartment", category: "욕실(완전/부분)", name: "욕실 부분 — 바닥 타일만 철거", unit: "개소" },
  { code: "APT-BATH-PART-02", type: "apartment", category: "욕실(완전/부분)", name: "욕실 부분 — 들뜬 벽타일 일부 철거", unit: "개소" },
  { code: "APT-BATH-PART-03", type: "apartment", category: "욕실(완전/부분)", name: "욕실 부분 — 욕조만 철거", unit: "EA" },
  { code: "APT-BATH-PART-05", type: "apartment", category: "욕실(완전/부분)", name: "욕실 부분 — 도기류만 철거 (양변기·세면대)", unit: "개소" },
  { code: "APT-SINK-01", type: "apartment", category: "주방·싱크대(자당)", name: "싱크대 상·하부장 철거 — 자당 (1자=30cm)", unit: "자" },
  { code: "APT-SINK-02", type: "apartment", category: "주방·싱크대(자당)", name: "싱크대 상·하부장 철거 — 패키지 (4m 이하, 폐기물 포함)", unit: "식" },
  { code: "APT-SINK-05", type: "apartment", category: "주방·싱크대(자당)", name: "아일랜드·독립형 싱크대 철거", unit: "EA" },
  { code: "APT-SINK-06", type: "apartment", category: "주방·싱크대(자당)", name: "키큰장·붙박이장·냉장고장 철거", unit: "자" },
  { code: "APT-SINK-08", type: "apartment", category: "주방·싱크대(자당)", name: "빌트인 가전·후드 분리", unit: "EA" },
  { code: "APT-SINK-09", type: "apartment", category: "주방·싱크대(자당)", name: "주방 벽타일 철거", unit: "식" },
  { code: "APT-DOOR-01", type: "apartment", category: "문·창호·확장", name: "중문 철거", unit: "EA" },
  { code: "APT-DOOR-02", type: "apartment", category: "문·창호·확장", name: "방문 도어 철거 (문틀 포함)", unit: "EA" },
  { code: "APT-DOOR-04", type: "apartment", category: "문·창호·확장", name: "현관 일체 철거 (중문·신발장·디딤석·바닥타일)", unit: "식" },
  { code: "APT-SASH-01", type: "apartment", category: "문·창호·확장", name: "샷시·창호 철거", unit: "식" },
  { code: "APT-SASH-02", type: "apartment", category: "문·창호·확장", name: "베란다 확장 철거 (거실 확장부)", unit: "식" },
  { code: "APT-WST-01", type: "common", category: "폐기물 처리", name: "혼합 건설폐기물 반출·처리 (톤당 시장가)", unit: "ton" },
  { code: "APT-WST-02", type: "common", category: "폐기물 처리", name: "불연성 (타일·몰탈) 폐기물 처리", unit: "ton" },
  { code: "APT-WST-03", type: "common", category: "폐기물 처리", name: "폐석고보드·폐판넬 분리 처리", unit: "ton" },
  { code: "APT-WST-04", type: "common", category: "폐기물 처리", name: "폐콘크리트 (순수) / 건설폐재류 처리", unit: "ton" },
  { code: "WALL-LGT-01", type: "wall", category: "벽체 — 경량", name: "석고보드 가벽 1겹 (목상·경량철골 스터드)", unit: "㎡" },
  { code: "WALL-LGT-02", type: "wall", category: "벽체 — 경량", name: "석고보드 가벽 2겹 (방화·차음)", unit: "㎡" },
  { code: "WALL-LGT-05", type: "wall", category: "벽체 — 경량", name: "MDF·합판 가벽 철거", unit: "㎡" },
  { code: "WALL-LGT-06", type: "wall", category: "벽체 — 경량", name: "유리 파티션 철거 (강화유리·프레임)", unit: "장" },
  { code: "WALL-MSN-01", type: "wall", category: "벽체 — 조적", name: "시멘트 벽돌 0.5B 철거 (약 90~100mm, 인력)", unit: "㎡" },
  { code: "WALL-MSN-02", type: "wall", category: "벽체 — 조적", name: "시멘트 벽돌 1.0B 철거 (약 190mm, 인력)", unit: "㎡" },
  { code: "WALL-MSN-03", type: "wall", category: "벽체 — 조적", name: "시멘트 벽돌 1.5B 철거 (약 290mm)", unit: "㎡" },
  { code: "WALL-MSN-09", type: "wall", category: "벽체 — 조적", name: "조적벽 대형장비 철거 (굴착기 0.7㎥+브레이커)", unit: "㎥" },
  { code: "WALL-RC-01", type: "wall", category: "벽체 — 콘크리트", name: "무근콘크리트 벽체 철거 (인력·소형브레이커)", unit: "㎥" },
  { code: "WALL-RC-03", type: "wall", category: "벽체 — 콘크리트", name: "철근콘크리트(RC) 벽체 철거 (인력·소형브레이커)", unit: "㎥" },
  { code: "WALL-RC-05", type: "wall", category: "벽체 — 콘크리트", name: "철근콘크리트(RC) 대형브레이커 철거 (T≥30cm)", unit: "㎥" },
  { code: "WALL-RC-09", type: "wall", category: "벽체 — 콘크리트", name: "월쏘·다이아몬드 컷팅 (절단 면적)", unit: "㎡" },
  { code: "WALL-SPC-04", type: "wall", category: "벽체 — 특수", name: "석재·대리석 벽체 철거 (건식/습식)", unit: "㎡" },
  { code: "COM-FULL-031", type: "commercial", category: "상가 완전(패키지)", name: "사무실·일반 상가 완전철거 패키지 (철거만)", unit: "평" },
  { code: "COM-FULL-032", type: "commercial", category: "상가 완전(패키지)", name: "사무실·일반 상가 완전철거 + 원상복구 패키지", unit: "평" },
  { code: "COM-FULL-033", type: "commercial", category: "상가 완전(패키지)", name: "학원·교습소 완전철거 (철거만 / 원복 22만)", unit: "평" },
  { code: "COM-FULL-034", type: "commercial", category: "상가 완전(패키지)", name: "카페·베이커리 완전철거 (철거만 / 원복 28만)", unit: "평" },
  { code: "COM-FULL-035", type: "commercial", category: "상가 완전(패키지)", name: "음식점·식당 완전철거 + 원상복구 패키지", unit: "평" },
  { code: "COM-FULL-001", type: "commercial", category: "상가 완전(실비)", name: "상가 천장 텍스(M-BAR) 철거", unit: "평" },
  { code: "COM-FULL-006", type: "commercial", category: "상가 완전(실비)", name: "상가 바닥 데코타일·디럭스타일 철거", unit: "평" },
  { code: "COM-FULL-009", type: "commercial", category: "상가 완전(실비)", name: "상가 바닥 타일·모르타르 철거", unit: "평" },
  { code: "COM-FULL-011", type: "commercial", category: "상가 완전(실비)", name: "OA플로어 철거", unit: "평" },
  { code: "COM-FULL-012", type: "commercial", category: "상가 완전(실비)", name: "상가 주방 설비 일체 철거", unit: "개소" },
  { code: "COM-FULL-013", type: "commercial", category: "상가 완전(실비)", name: "상가 후드·덕트 철거", unit: "개소" },
  { code: "COM-FULL-017", type: "commercial", category: "상가 완전(실비)", name: "상가 전기·조명·배선 철거 및 정리", unit: "평" },
  { code: "COM-FULL-022", type: "commercial", category: "상가 완전(실비)", name: "외부 간판·어닝·파사드 철거", unit: "개소" },
  { code: "COM-FULL-025", type: "commercial", category: "상가 완전(실비)", name: "원상복구 기준층 마감 복원 (임대인 사양서)", unit: "평" },
  { code: "COM-FULL-091", type: "commercial", category: "상가 보양·양중", name: "상가 공용부(엘리베이터·복도) 보양", unit: "식" },
  { code: "COM-PART-001", type: "commercial", category: "상가 부분(보양·보호)", name: "존치 구역 비닐 보양", unit: "㎡" },
  { code: "COM-PART-003", type: "commercial", category: "상가 부분(보양·보호)", name: "먼지 차단막·지퍼도어 설치", unit: "식" },
  { code: "COM-PART-004", type: "commercial", category: "상가 부분(보양·보호)", name: "존치 설비 보호 케이스 (전기·소방·스프링클러·급배수·에어컨)", unit: "개소" },
  { code: "COM-PART-010", type: "commercial", category: "상가 부분(실비)", name: "주방만 부분 철거 (주방 + 후드·덕트)", unit: "개소" },
  { code: "COM-PART-012", type: "commercial", category: "상가 부분(실비)", name: "카운터·바 부분 철거", unit: "개소" },
  { code: "COM-PART-017", type: "commercial", category: "상가 부분(실비)", name: "경계부 컷팅·마감 (존치 마감재 절단면 정리)", unit: "m" },
  { code: "COM-PART-090", type: "commercial", category: "상가 부분(최소비용)", name: "최소 출동비 (소량 부분철거)", unit: "식" },
  { code: "COM-PART-091", type: "commercial", category: "상가 부분(최소비용)", name: "최소 폐기물비 (1톤 미만 잔량 1대 기준)", unit: "대" },
  { code: "BLD-SAFE-01", type: "building", category: "방호·가설·안전", name: "가설울타리 EGI 휀스 (H 3.5m 이하, 설치+해체)", unit: "m" },
  { code: "BLD-SAFE-02", type: "building", category: "방호·가설·안전", name: "가설울타리 EGI 휀스 (H 6.0m 이하, 설치+해체)", unit: "m" },
  { code: "BLD-SAFE-03", type: "building", category: "방호·가설·안전", name: "RPP 가설방음벽 (3m + 상부 방진망 1m 실행)", unit: "m" },
  { code: "BLD-SAFE-04", type: "building", category: "방호·가설·안전", name: "방진망 설치·해체 (재료비 제외)", unit: "㎡" },
  { code: "BLD-SAFE-05", type: "building", category: "방호·가설·안전", name: "시스템비계 설치·해체 (자재비 제외, 10m 이하)", unit: "㎡" },
  { code: "BLD-SAFE-07", type: "building", category: "방호·가설·안전", name: "낙하물 방지망 (강관, 수평 3m 이하)", unit: "㎡" },
  { code: "BLD-SAFE-09", type: "building", category: "방호·가설·안전", name: "잭서포트(동바리)·슬래브 구조보강", unit: "식" },
  { code: "BLD-SAFE-11", type: "building", category: "방호·가설·안전", name: "신호수·안전관리 인력", unit: "품" },
  { code: "BLD-SAFE-12", type: "building", category: "방호·가설·안전", name: "살수차 (비산먼지 억제, 1일)", unit: "일" },
  { code: "BLD-SAFE-15", type: "building", category: "방호·가설·안전", name: "인접 건물 사전·사후 균열 조사·기록", unit: "식" },
  { code: "BLD-FLR-RC", type: "building", category: "구조물 해체", name: "건물 본체 해체 순공사비 — RC/SRC 철근콘크리트", unit: "평" },
  { code: "BLD-FLR-MSN", type: "building", category: "구조물 해체", name: "건물 본체 해체 순공사비 — 조적조 (벽돌·블록)", unit: "평" },
  { code: "BLD-FLR-STL", type: "building", category: "구조물 해체", name: "건물 본체 해체 순공사비 — 철골조", unit: "평" },
  { code: "BLD-FLR-WOOD", type: "building", category: "구조물 해체", name: "건물 본체 해체 순공사비 — 목조 / 경량철골", unit: "평" },
  { code: "BLD-FLR-04", type: "building", category: "지하·흙막이", name: "지하층 해체 · 흙막이 · 계측 · 되메우기", unit: "㎡" },
  { code: "BLD-EQP-01", type: "building", category: "투입 장비", name: "미니굴삭기 (008~035) 일대", unit: "일" },
  { code: "BLD-EQP-03", type: "building", category: "투입 장비", name: "굴착기 06W (0.6㎥) 일대 (브레이커/크러셔)", unit: "일" },
  { code: "BLD-EQP-07", type: "building", category: "투입 장비", name: "장비 운송비 (트레일러·로우베드 관내 왕복)", unit: "회" },
  { code: "BLD-EQP-11", type: "common", category: "투입 장비", name: "스카이차 (1~3.5톤 고소작업차)", unit: "회" },
  { code: "BLD-LIC-07", type: "building", category: "인허가·석면·감리", name: "기관 석면 사전조사 (비주택 50㎡↑ / 주택 200㎡↑)", unit: "식" },
  { code: "BLD-LIC-08", type: "building", category: "인허가·석면·감리", name: "석면 해체·제거 (등록업자·노동관서 7일전 신고)", unit: "㎡" },
  { code: "BLD-WST-06", type: "building", category: "폐기물 처리", name: "지정폐기물 (석면) 전용차량 반출·처리", unit: "ton" },
  { code: "BLD-LIC-19", type: "building", category: "인허가·석면·감리", name: "해체계획서 작성·검토 및 해체 감리비", unit: "식" },
  { code: "BLD-LIC-11", type: "building", category: "인허가·석면·감리", name: "도로점용허가 수수료 및 점용료", unit: "식" },
  { code: "BLD-LIC-16", type: "building", category: "인허가·석면·감리", name: "지장물 폐전·폐관 대행 (전기·가스·수도·통신)", unit: "식" },
];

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

const VALID_CODE_MAP = new Map(UNIT_PRICE_CATALOG.map((item) => [item.code, item]));

const CATALOG_PROMPT_TEXT = UNIT_PRICE_CATALOG.map(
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
    const requestPayload = JSON.stringify({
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
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
      },
    });

    let geminiRes: Response | null = null;
    for (let i = 0; i < GEMINI_MODEL_FALLBACKS.length; i += 1) {
      const modelName = GEMINI_MODEL_FALLBACKS[i];
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`;
      const attempt = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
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
        res.status(429).json({
          ok: false,
          message: 'AI 무료 요청 한도에 잠시 도달했습니다. 1분 정도 뒤에 다시 시도해 주세요.',
        });
        return;
      }
      if (status === 401 || status === 403) {
        res.status(502).json({
          ok: false,
          message: '서버에 설정된 GEMINI_API_KEY가 올바르지 않거나 권한이 없습니다. 키를 다시 확인해 주세요.',
        });
        return;
      }
      res.status(502).json({
        ok: false,
        message: `AI 분석 서버 응답 오류(${status})가 발생했습니다. 잠시 후 다시 시도해 주세요.`,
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
