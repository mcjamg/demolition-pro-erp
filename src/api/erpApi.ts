import type { AiEstimateDraftResult, ErpDatabase, Estimate } from '../types/erp';
import {
  DEFAULT_APARTMENT_COMPLEXES,
  INITIAL_DB,
  mergeWithMasterUnitPrices,
} from '../data/seedData';
import { UNIT_PRICE_CATALOG_VERSION } from '../data/unitPricesMaster';

const LOCAL_STORAGE_KEY = 'gukto_fores_erp_db_v3';
const AUTH_TOKEN_KEY = 'demolition_pro_erp_token_v1';

export interface LoadResult {
  db: ErpDatabase;
  storageMode: 'server' | 'local';
  authRequired?: boolean;
}

export interface ServerInfo {
  ok: boolean;
  port?: number;
  authRequired?: boolean;
  lanUrls?: string[];
  dbPath?: string;
}

function getAuthHeaders(): Record<string, string> {
  const token = sessionStorage.getItem(AUTH_TOKEN_KEY) || localStorage.getItem(AUTH_TOKEN_KEY) || '';
  return token ? { 'X-ERP-Token': token } : {};
}

export function clearAuthToken(): void {
  sessionStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_TOKEN_KEY);
}

export async function loginWithPassword(
  password: string,
  remember = true
): Promise<{ ok: boolean; message?: string }> {
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const data = (await res.json()) as { ok: boolean; token?: string; message?: string };
    if (res.ok && data.ok) {
      if (data.token) {
        if (remember) localStorage.setItem(AUTH_TOKEN_KEY, data.token);
        else sessionStorage.setItem(AUTH_TOKEN_KEY, data.token);
      }
      return { ok: true };
    }
    return { ok: false, message: data.message || '로그인에 실패했습니다.' };
  } catch {
    return { ok: false, message: '서버에 연결할 수 없습니다.' };
  }
}

export async function fetchServerInfo(): Promise<ServerInfo> {
  try {
    const res = await fetch('/api/health', { method: 'GET' });
    if (res.ok) {
      return (await res.json()) as ServerInfo;
    }
  } catch {
    // ignore
  }
  return { ok: false };
}

function normalizeLegacyEstimate(est: Estimate): Estimate {
  const demolitionScope =
    est.demolitionScope ||
    ((est.specs as { workScope?: string })?.workScope === 'partial' ? 'PARTIAL' : 'FULL');
  const estimateMode =
    est.estimateMode || (demolitionScope === 'PARTIAL' ? 'ITEMIZED' : 'HYBRID');
  return {
    ...est,
    demolitionScope,
    estimateMode,
    areaBasis: est.areaBasis || '실측',
    walls: est.walls || [],
    salvageCredits: est.salvageCredits || [],
    resolvedRisks: est.resolvedRisks || [],
    selectedClauseCodes: est.selectedClauseCodes || ['CL-01', 'CL-22', 'CL-23', 'CL-24'],
  };
}

function migrateCatalogIfNeeded(rawDb: ErpDatabase): { db: ErpDatabase; migrated: boolean } {
  // 구 샘플 데이터(대한철거산업(주) v1/v2) 그대로인 경우 국토포레스 철거 v3 시드로 깔끔하게 전환
  if (
    rawDb.company?.companyName === '대한철거산업(주)' &&
    (rawDb.unitPriceCatalogVersion ?? 1) < UNIT_PRICE_CATALOG_VERSION
  ) {
    return { db: INITIAL_DB, migrated: true };
  }

  let migrated = false;
  let next: ErpDatabase = { ...rawDb };

  if ((next.unitPriceCatalogVersion ?? 1) < UNIT_PRICE_CATALOG_VERSION) {
    next = {
      ...next,
      version: 3,
      unitPriceCatalogVersion: UNIT_PRICE_CATALOG_VERSION,
      unitPrices: mergeWithMasterUnitPrices(next.unitPrices || []),
    };
    migrated = true;
  }

  if (!Array.isArray(next.apartmentComplexes) || next.apartmentComplexes.length === 0) {
    next = { ...next, apartmentComplexes: DEFAULT_APARTMENT_COMPLEXES };
    migrated = true;
  }

  if (!Array.isArray(next.auditLogs)) {
    next = { ...next, auditLogs: [] };
    migrated = true;
  }

  if (Array.isArray(next.estimates)) {
    const needsNorm = next.estimates.some((e) => !e.demolitionScope || !e.estimateMode);
    if (needsNorm) {
      next = { ...next, estimates: next.estimates.map(normalizeLegacyEstimate) };
      migrated = true;
    }
  }

  return { db: next, migrated };
}

export async function loadDatabase(): Promise<LoadResult> {
  try {
    const res = await fetch('/api/db', {
      method: 'GET',
      headers: getAuthHeaders(),
    });
    if (res.status === 401) {
      return { db: INITIAL_DB, storageMode: 'server', authRequired: true };
    }
    if (res.ok) {
      const payload = (await res.json()) as { exists: boolean; data: ErpDatabase | null };
      if (payload.exists && payload.data) {
        const { db, migrated } = migrateCatalogIfNeeded(payload.data);
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(db));
        if (migrated) {
          await saveDatabase(db);
        }
        return { db, storageMode: 'server' };
      }
      const localRaw = localStorage.getItem(LOCAL_STORAGE_KEY);
      const rawSeed = localRaw ? (JSON.parse(localRaw) as ErpDatabase) : INITIAL_DB;
      const { db: seed } = migrateCatalogIfNeeded(rawSeed);
      await saveDatabase(seed);
      return { db: seed, storageMode: 'server' };
    }
  } catch {
    // 정적 호스팅/오프라인 폴백
  }

  const localRaw = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (localRaw) {
    try {
      const parsed = JSON.parse(localRaw) as ErpDatabase;
      const { db, migrated } = migrateCatalogIfNeeded(parsed);
      if (migrated) {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(db));
      }
      return { db, storageMode: 'local' };
    } catch {
      // ignore
    }
  }
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(INITIAL_DB));
  return { db: INITIAL_DB, storageMode: 'local' };
}

export async function saveDatabase(db: ErpDatabase): Promise<'server' | 'local'> {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(db));
  try {
    const res = await fetch('/api/db', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(db),
    });
    if (res.ok) {
      return 'server';
    }
  } catch {
    // 오프라인 폴백
  }
  return 'local';
}

export async function createServerBackup(
  db: ErpDatabase
): Promise<{ ok: boolean; filename?: string; message?: string }> {
  try {
    const res = await fetch('/api/backup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(db),
    });
    return (await res.json()) as { ok: boolean; filename?: string; message?: string };
  } catch {
    return { ok: false, message: '서버에 연결할 수 없어 PC 다운로드 백업을 이용해 주세요.' };
  }
}

export async function requestAiEstimateDraft(
  memo: string
): Promise<{ ok: boolean; draft?: AiEstimateDraftResult; message?: string }> {
  try {
    const res = await fetch('/api/ai-estimate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ memo }),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        message: 'AI 분석 API 응답을 받을 수 없습니다. 서버가 실행 중인지 확인해 주세요.',
      };
    }
    const data = (await res.json()) as {
      ok?: boolean;
      draft?: AiEstimateDraftResult;
      message?: string;
    };
    if (!res.ok || !data.ok || !data.draft) {
      return {
        ok: false,
        message: data.message || 'AI 견적 초안 생성에 실패했습니다. 잠시 후 다시 시도해 주세요.',
      };
    }
    return { ok: true, draft: data.draft };
  } catch {
    return {
      ok: false,
      message: 'AI 서버에 연결할 수 없습니다. 인터넷 연결 또는 서버 실행 상태를 확인해 주세요.',
    };
  }
}
