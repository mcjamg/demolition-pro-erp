import type {
  AiEstimateDraftResult,
  ApartmentComplex,
  ApartmentSpecs,
  BuildingSpecs,
  CommercialSpecs,
  CompanySettings,
  CostGroup,
  CrewCostInput,
  DemolitionScope,
  DemolitionType,
  Estimate,
  EstimateItem,
  EstimateMode,
  SalvageCredit,
  SinkCountertop,
  SinkShape,
  Site,
  SiteTask,
  TypeSpecs,
  UnitPriceItem,
  VatMode,
  WallMeasurement,
} from '../types/erp';
import { DEMOLITION_TYPE_LABELS } from '../types/erp';
import type { EstimatePreset } from '../data/unitPricesMaster';
import {
  BLD_STRUCTURE_RATES,
  COM_PACKAGE_RATES,
  LABOR_RATES_2026,
  WASTE_RATES_2026,
} from '../data/erpRulesMaster';

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function formatKRW(value: number): string {
  const rounded = Math.round(Number.isFinite(value) ? value : 0);
  return `${rounded.toLocaleString('ko-KR')}원`;
}

export function formatNum(value: number): string {
  return Math.round(Number.isFinite(value) ? value : 0).toLocaleString('ko-KR');
}

// 0-3 & 4-7. 1평 = 3.3㎡ 기준 환산 (소수 둘째 자리)
export function pyeongToSqm(pyeong: number): number {
  return Math.round(pyeong * 3.3 * 100) / 100;
}

export function sqmToPyeong(sqm: number): number {
  return Math.round((sqm / 3.3) * 100) / 100;
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(baseISO: string, days: number): string {
  const date = new Date(baseISO);
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// =========================================================================
// 0-4. 개인정보 마스킹 유틸 (공유용·고객용 출력 시 이름·연락처·동호수 보호)
// =========================================================================
export function maskName(name: string): string {
  const t = (name || '').trim();
  if (!t) return '고객';
  if (t.length <= 1) return '*';
  if (t.length === 2) return `${t[0]}*`;
  return `${t[0]}${'*'.repeat(t.length - 2)}${t[t.length - 1]}`;
}

export function maskPhone(phone: string): string {
  const t = (phone || '').trim();
  if (!t) return '-';
  return t.replace(/(\d{2,3})[-.\s]?(\d{3,4})[-.\s]?(\d{4})/, '$1-****-$3');
}

// =========================================================================
// 3-6. 싱크대 자당 계산기 (1자=30cm, 상·하부 분리, 코너 차감, 자수 올림)
// =========================================================================
export interface SinkCalcResult {
  topJa: number;
  bottomJa: number;
  cornerDeduct: number;
  netJa: number;
  countertopCoef: number;
  recommendedMode: 'package' | 'per_ja';
  perJaAmount: number; // 자당 단가×자수×상판계수 + 기본 출동비
  packageAmount: number;
  error?: string;
}

export const SINK_COUNTERTOP_COEFS: Record<SinkCountertop, number> = {
  인조대리석: 1.0,
  엔지니어드스톤: 1.25,
  세라믹: 1.25,
  천연대리석: 1.4,
  스테인리스: 0.9,
  기타: 1.0,
};

export function calculateSinkJa(
  topLengthM: number,
  bottomLengthM: number,
  shape: SinkShape,
  countertop: SinkCountertop,
  ratePerJa = 10000,
  baseDispatchFee = 120000
): SinkCalcResult {
  const cornerDeduct = shape === 'ㄱ자' ? 1 : shape === 'ㄷ자' ? 2 : 0;
  const topRaw = topLengthM > 0 ? Math.ceil(topLengthM / 0.3) : 0;
  const bottomRaw = bottomLengthM > 0 ? Math.ceil(bottomLengthM / 0.3) : 0;

  // 상·하부 길이가 같으면 세트 자수(외측 기준 - 코너), 다르면 분리 평균/합산 기준
  const maxJa = Math.max(topRaw, bottomRaw);
  const netJa = Math.max(0, maxJa - cornerDeduct);
  const countertopCoef = SINK_COUNTERTOP_COEFS[countertop] ?? 1.0;

  let error: string | undefined;
  if (maxJa > 0 && maxJa - cornerDeduct <= 0) {
    error = 'V-14: 코너 차감이 측정 자수보다 크거나 같습니다. 실측 길이를 다시 확인하세요.';
  }

  const sameLength = Math.abs(topLengthM - bottomLengthM) < 0.05;
  const recommendedMode: 'package' | 'per_ja' =
    sameLength && Math.max(topLengthM, bottomLengthM) <= 4.0 && shape === '일자'
      ? 'package'
      : 'per_ja';

  // 상·하부 분리일 때 각각 절반 단가(또는 하부 60%/상부 40%) 반영
  let baseWork = 0;
  if (sameLength) {
    baseWork = Math.round(netJa * ratePerJa * countertopCoef);
  } else {
    const netTop = Math.max(0, topRaw - (topRaw > 0 ? cornerDeduct : 0));
    const netBottom = Math.max(0, bottomRaw - (bottomRaw > 0 ? cornerDeduct : 0));
    baseWork = Math.round(
      netTop * (ratePerJa * 0.45) + netBottom * (ratePerJa * 0.55) * countertopCoef
    );
  }

  const perJaAmount = baseWork > 0 ? baseWork + baseDispatchFee : 0;
  const packageAmount = Math.round(400000 * countertopCoef);

  return {
    topJa: topRaw,
    bottomJa: bottomRaw,
    cornerDeduct,
    netJa,
    countertopCoef,
    recommendedMode,
    perJaAmount,
    packageAmount,
    error,
  };
}

// =========================================================================
// 3-8. 벽체 철거 공통 모듈 계산기 (면적·개구부·체적·층고·마감·폐기물)
// =========================================================================
export interface WallCalcResult {
  grossAreaM2: number;
  appliedOpeningDeductM2: number;
  netAreaM2: number;
  volumeM3: number;
  heightCoef: number;
  finishCoef: number;
  unitPrice: number;
  unit: '㎡' | '㎥';
  rawAmount: number;
  finalAmount: number;
  minApplied: boolean;
  wasteTon: number;
  code: string;
  formulaSummary: string;
}

export function calculateWallDemolition(w: WallMeasurement): WallCalcResult {
  const grossAreaM2 = Math.round(Math.max(0, w.widthM * w.heightM) * 100) / 100;
  const openRatio = grossAreaM2 > 0 ? w.openingDeductM2 / grossAreaM2 : 0;
  // 개구부 면적 합계가 벽면적 20% 이하이면 공제 생략, 20% 초과 시 전액 공제
  const appliedOpeningDeductM2 = openRatio > 0.2 ? Math.min(grossAreaM2, w.openingDeductM2) : 0;
  const netAreaM2 = Math.max(0, Math.round((grossAreaM2 - appliedOpeningDeductM2) * 100) / 100);
  const volumeM3 = Math.round(netAreaM2 * (Math.max(0, w.thicknessMm) / 1000) * 1000) / 1000;

  // 층고 계수: 2.7m↓ 1.00 / 2.7~3.5m 1.10 / 3.5~5.0m 1.25 / 5m↑ 1.50
  const heightCoef =
    w.heightM > 5.0 ? 1.5 : w.heightM > 3.5 ? 1.25 : w.heightM > 2.7 ? 1.1 : 1.0;

  // 마감 겹수·단열 계수: 1=미장(+15%), 2=타일(+25%), 3=대리석(+40%) + 단열재(+20%)
  const finishBase = w.finishLayers === 1 ? 0.15 : w.finishLayers === 2 ? 0.25 : w.finishLayers >= 3 ? 0.4 : 0;
  const finishCoef = Math.round((1 + finishBase + (w.insulationYn ? 0.2 : 0)) * 100) / 100;

  let code = 'WALL-LGT-01';
  let unit: '㎡' | '㎥' = '㎡';
  let basePrice = 17000;
  let minFloor = 250000;
  let wasteTon = 0;

  if (w.wallMaterial === '경량') {
    code = w.thicknessMm >= 120 ? 'WALL-LGT-02' : 'WALL-LGT-01';
    basePrice = w.unitPriceOverride ?? (w.thicknessMm >= 120 ? 24000 : 17000);
    minFloor = 250000;
    wasteTon = Math.round(netAreaM2 * (w.thicknessMm >= 120 ? 0.035 : 0.015) * 100) / 100;
  } else if (w.wallMaterial === '조적') {
    if (w.wallMethod === '대형브레이커') {
      code = 'WALL-MSN-09';
      unit = '㎥';
      basePrice = w.unitPriceOverride ?? 15234;
      minFloor = 300000;
    } else if (w.thicknessMm >= 250) {
      code = 'WALL-MSN-03';
      basePrice = w.unitPriceOverride ?? 43600;
      minFloor = 300000;
    } else if (w.thicknessMm >= 150) {
      code = 'WALL-MSN-02';
      basePrice = w.unitPriceOverride ?? 28734;
      minFloor = 300000;
    } else {
      code = 'WALL-MSN-01';
      basePrice = w.unitPriceOverride ?? 13214;
      minFloor = 300000;
    }
    wasteTon = Math.round(volumeM3 * 1.8 * 100) / 100;
  } else if (w.wallMaterial === '무근콘크리트') {
    unit = '㎥';
    code = w.wallMethod === '대형브레이커' ? 'WALL-RC-08' : 'WALL-RC-01';
    basePrice = w.unitPriceOverride ?? (w.wallMethod === '대형브레이커' ? 29850 : 231229);
    minFloor = 350000;
    wasteTon = Math.round(volumeM3 * 2.3 * 100) / 100;
  } else if (w.wallMaterial === '철근콘크리트') {
    if (w.wallMethod === '컷팅') {
      code = 'WALL-RC-09';
      unit = '㎡';
      basePrice = w.unitPriceOverride ?? 33797;
      minFloor = 0; // 컷팅은 절단면적 기준 + 슬러리 별도
    } else if (w.wallMethod === '대형브레이커') {
      code = 'WALL-RC-05';
      unit = '㎥';
      basePrice = w.unitPriceOverride ?? 91297;
      minFloor = 350000;
    } else {
      code = 'WALL-RC-03';
      unit = '㎥';
      basePrice = w.unitPriceOverride ?? 272861;
      minFloor = 0;
    }
    wasteTon = Math.round(volumeM3 * 2.4 * 100) / 100;
  } else {
    code = 'WALL-SPC-04';
    basePrice = w.unitPriceOverride ?? 47621;
    minFloor = 300000;
    wasteTon = Math.round(netAreaM2 * 0.08 * 100) / 100;
  }

  const baseQty = unit === '㎥' ? volumeM3 : netAreaM2;
  const rawAmount = Math.round(baseQty * basePrice * heightCoef * finishCoef);
  const minApplied = minFloor > 0 && rawAmount > 0 && rawAmount < minFloor;
  const finalAmount = minApplied ? minFloor : rawAmount;

  const formulaSummary = `${w.widthM}×${w.heightM}m${appliedOpeningDeductM2 > 0 ? `−개구부${appliedOpeningDeductM2}㎡` : ''} = ${netAreaM2}㎡ (${w.thicknessMm}mm, ${volumeM3}㎥) · ${w.wallMaterial}/${w.wallMethod} · 층고×${heightCoef} · 마감×${finishCoef}${minApplied ? ` · 최소 ${formatNum(minFloor)}원 적용` : ''}`;

  return {
    grossAreaM2,
    appliedOpeningDeductM2,
    netAreaM2,
    volumeM3,
    heightCoef,
    finishCoef,
    unitPrice: basePrice,
    unit,
    rawAmount,
    finalAmount,
    minApplied,
    wasteTon,
    code,
    formulaSummary,
  };
}

// =========================================================================
// 4-3. 폐기물 톤수 → PP마대(20kg)·트럭 대수 자동 환산
// =========================================================================
export interface WasteConversion {
  ton: number;
  ppBags20kg: number;
  carryManDays: number; // 1인 1일 150~200포 기준 (175포)
  trucks1t: number;
  trucks2_5t: number;
  trucks5t: number;
  trucks15t: number;
  needsAllbaro: boolean;
}

export function convertWasteTon(ton: number): WasteConversion {
  const safeTon = Math.max(0, Math.round(ton * 100) / 100);
  const ppBags20kg = Math.ceil((safeTon * 1000) / 20);
  return {
    ton: safeTon,
    ppBags20kg,
    carryManDays: Math.round((ppBags20kg / 175) * 10) / 10,
    trucks1t: safeTon > 0 ? Math.ceil(safeTon / 1.0) : 0,
    trucks2_5t: safeTon > 0 ? Math.ceil(safeTon / 2.5) : 0,
    trucks5t: safeTon > 0 ? Math.ceil(safeTon / 5.0) : 0,
    trucks15t: safeTon > 0 ? Math.ceil(safeTon / 15.0) : 0,
    needsAllbaro: safeTon >= 10,
  };
}

// =========================================================================
// 3-4. 아파트 바닥 깊이(L1~L4) 예상 폐기물 자동 산출
// =========================================================================
export function calcFloorDepthWasteTon(
  areaSqm: number,
  depthLevel: 'L1' | 'L2' | 'L3' | 'L4',
  l2AreaSqm = 20,
  thicknessMm = 45,
  foamedThicknessMm = 50
): number {
  if (depthLevel === 'L1') {
    return Math.round(areaSqm * 0.012 * 0.6 * 100) / 100;
  }
  if (depthLevel === 'L2') {
    return Math.round(l2AreaSqm * (thicknessMm / 1000) * WASTE_RATES_2026.시멘트모르타르.density * 100) / 100;
  }
  if (depthLevel === 'L3') {
    return Math.round(areaSqm * (thicknessMm / 1000) * WASTE_RATES_2026.시멘트모르타르.density * 100) / 100;
  }
  // L4: 방통 + 기포(참고 0.6) + 단열재(0.02)
  const screed = areaSqm * (thicknessMm / 1000) * 2.1;
  const foamed = areaSqm * (foamedThicknessMm / 1000) * 0.6;
  const insulation = areaSqm * 0.03 * 0.02;
  return Math.round((screed + foamed + insulation) * 100) / 100;
}

// =========================================================================
// 4-1 & 4-6. 투입 품수 원가 기반 (CREW_COST) 계산기
// =========================================================================
export function calculateCrewCostMode(input: CrewCostInput): {
  directLabor: number;
  directTotal: number;
  indirectCost: number;
  totalCost: number;
  recommendedSupply: number;
  costRatePct: number;
} {
  const directLabor = Math.round(
    (input.commonLaborDays || 0) * LABOR_RATES_2026.보통인부 +
      (input.specialLaborDays || 0) * LABOR_RATES_2026.특별인부 +
      (input.foremanDays || 0) * LABOR_RATES_2026.작업반장 +
      (input.welderDays || 0) * LABOR_RATES_2026.용접공 +
      (input.scaffoldWorkerDays || 0) * LABOR_RATES_2026.비계공
  );

  const material = Math.round(input.materialCost || 0);
  const directExp = Math.round((input.equipmentCost || 0) + (input.wasteCost || 0) + (input.permitCost || 0));
  const directTotal = directLabor + material + directExp;

  let indirectCost = 0;
  if (input.applyPublicIndirect) {
    // 4-6 조달청 2026 제비율 적용
    const safetyCost = Math.round((material + directLabor) * 0.0311);
    const indAccident = Math.round(directLabor * 0.0356);
    const healthIns = Math.round(directLabor * 0.03595);
    const longTermCare = Math.round(healthIns * 0.1314);
    const pension = Math.round(directLabor * 0.0475);
    const envCost = Math.round(directTotal * 0.004);
    const generalAdmin = Math.round(directTotal * 0.065);
    indirectCost = safetyCost + indAccident + healthIns + longTermCare + pension + envCost + generalAdmin;
  }

  const totalCost = directTotal + indirectCost;
  const marginRatio = Math.min(0.6, Math.max(0.05, (input.targetMarginPct || 20) / 100));
  const recommendedSupply = Math.round(totalCost / (1 - marginRatio));
  const costRatePct = recommendedSupply > 0 ? Math.round((totalCost / recommendedSupply) * 1000) / 10 : 0;

  return {
    directLabor,
    directTotal,
    indirectCost,
    totalCost,
    recommendedSupply,
    costRatePct,
  };
}

// =========================================================================
// 4-5. 유가물 공제 계산
// =========================================================================
export function recalcSalvageCredits(credits: SalvageCredit[]): {
  credits: SalvageCredit[];
  totalCredit: number;
} {
  const normalized = credits.map((c) => {
    const gross = Math.round((c.estWeightKg || 0) * (c.pricePerKg || 0) * (c.recoveryRate ?? 1));
    const net = Math.max(0, gross - Math.round(c.deductionCost || 0));
    return { ...c, creditAmount: net };
  });
  const totalCredit = normalized
    .filter((c) => c.applied)
    .reduce((sum, c) => sum + c.creditAmount, 0);
  return { credits: normalized, totalCredit };
}

// =========================================================================
// 품목 섹션(A~D) 자동 추론
// =========================================================================
export function inferCostGroup(item: Pick<EstimateItem, 'costGroup' | 'code' | 'category' | 'name'>): CostGroup {
  if (item.costGroup) return item.costGroup;
  const code = (item.code || '').toUpperCase();
  const text = `${item.category} ${item.name}`;
  if (code.includes('-WST-') || code.includes('PART-091') || text.includes('폐기물') || text.includes('반출')) {
    return 'D_WASTE';
  }
  if (
    code.includes('-LIC-') ||
    code.includes('GEN-04') ||
    text.includes('인허가') ||
    text.includes('감리') ||
    text.includes('석면') ||
    text.includes('신고') ||
    text.includes('동의서') ||
    text.includes('도로점용')
  ) {
    return 'C_PERMIT';
  }
  if (
    code.includes('-SAFE-') ||
    code.includes('-GEN-') ||
    code.includes('PART-001') ||
    code.includes('PART-002') ||
    code.includes('PART-003') ||
    code.includes('PART-004') ||
    code.includes('FULL-091') ||
    text.includes('보양') ||
    text.includes('방호') ||
    text.includes('휀스') ||
    text.includes('비계') ||
    text.includes('방진') ||
    text.includes('살수') ||
    text.includes('사다리차') ||
    text.includes('스카이차') ||
    text.includes('계단 운반')
  ) {
    return 'B_SAFETY';
  }
  return 'A_WORK';
}

// =========================================================================
// 4-2 & 4-7. 견적 합계·섹션별 집계·부가세 절사·반올림·교차검증 계산
// =========================================================================
export interface EstimateCalculationSummary {
  items: EstimateItem[];
  sectionAWork: number;
  sectionBSafety: number;
  sectionCPermit: number;
  sectionDWaste: number;
  salvageCreditTotal: number;
  subtotal: number;
  supplyTotal: number;
  vatAmount: number;
  grandTotal: number;
  costTotal: number;
  costRatePct: number;
  marginAmount: number;
  estimatedWasteTon: number;
  wasteConversion: WasteConversion;
  // 교차검증
  packageRefAmount: number | null;
  hybridDiffPct: number | null;
  crossCheckWarnings: string[];
  smallBizSupportEst: number; // 소상공인 폐업 지원금 참고 (3.3㎡당 20만, 최대 600만)
}

export function recalcEstimateTotals(
  items: EstimateItem[],
  discountAmount: number,
  vatMode: VatMode,
  options?: {
    salvageCredits?: SalvageCredit[];
    roundToThousand?: boolean;
    type?: DemolitionType;
    demolitionScope?: DemolitionScope;
    areaPyeong?: number;
    specs?: TypeSpecs;
  }
): EstimateCalculationSummary {
  const normalizedItems = items.map((item) => {
    const qty = Number(item.quantity) || 0;
    const price = Number(item.unitPrice) || 0;
    const amount = Math.round(qty * price);
    const costGroup = inferCostGroup(item);
    const costUnit = item.costUnit !== undefined ? item.costUnit : Math.round(price * 0.78);
    const costAmount = Math.round(qty * costUnit);
    return {
      ...item,
      costGroup,
      quantity: qty,
      unitPrice: price,
      amount,
      costUnit,
      costAmount,
    };
  });

  let sectionAWork = 0;
  let sectionBSafety = 0;
  let sectionCPermit = 0;
  let sectionDWaste = 0;
  let costTotal = 0;
  let estimatedWasteTon = 0;

  for (const item of normalizedItems) {
    if (item.costGroup === 'B_SAFETY') sectionBSafety += item.amount;
    else if (item.costGroup === 'C_PERMIT') sectionCPermit += item.amount;
    else if (item.costGroup === 'D_WASTE') sectionDWaste += item.amount;
    else sectionAWork += item.amount;

    costTotal += item.costAmount || 0;
    if (item.wasteTon && item.wasteTon > 0) {
      estimatedWasteTon += item.wasteTon;
    } else if (item.unit === 'ton' && item.costGroup === 'D_WASTE') {
      estimatedWasteTon += item.quantity;
    }
  }

  const subtotal = sectionAWork + sectionBSafety + sectionCPermit + sectionDWaste;
  const salvageCreditTotal = (options?.salvageCredits || [])
    .filter((s) => s.applied)
    .reduce((sum, s) => sum + (s.creditAmount || 0), 0);

  const safeDiscount = Math.max(0, Math.round(discountAmount || 0));
  const net = Math.max(0, subtotal - salvageCreditTotal - safeDiscount);

  let supplyTotal = net;
  let vatAmount = 0;
  let grandTotal = net;

  if (vatMode === 'separate') {
    supplyTotal = net;
    // 4-7. 부가세 원 단위 절사 (FLOOR)
    vatAmount = Math.floor(supplyTotal * 0.1);
    grandTotal = supplyTotal + vatAmount;
  } else if (vatMode === 'included') {
    supplyTotal = Math.round(net / 1.1);
    vatAmount = net - supplyTotal;
    grandTotal = net;
  }

  // 4-7. 옵션: 최종 총액 1,000원 단위 반올림
  if (options?.roundToThousand && grandTotal > 0) {
    grandTotal = Math.round(grandTotal / 1000) * 1000;
    if (vatMode === 'separate') {
      supplyTotal = Math.round(grandTotal / 1.1);
      vatAmount = grandTotal - supplyTotal;
    }
  }

  const marginAmount = supplyTotal - costTotal;
  const costRatePct = supplyTotal > 0 ? Math.round((costTotal / supplyTotal) * 1000) / 10 : 0;

  // --- 4-8. 교차검증 ---
  const crossCheckWarnings: string[] = [];
  if (supplyTotal > 0) {
    if (costRatePct > 92) {
      crossCheckWarnings.push(`원가율 ${costRatePct}% (92% 초과): 손익 위험! 단가·투입 품수를 재점검하세요.`);
    } else if (costRatePct > 0 && costRatePct < 70) {
      crossCheckWarnings.push(`원가율 ${costRatePct}% (70% 미만): 마진 과다 또는 원가 항목 누락 의심.`);
    }
  }

  // 폐기물 비중 체크
  if (subtotal > 0 && sectionDWaste > 0) {
    const wasteRatio = (sectionDWaste / subtotal) * 100;
    if (options?.type === 'building' && (wasteRatio < 20 || wasteRatio > 65)) {
      crossCheckWarnings.push(
        `폐기물 비중 ${wasteRatio.toFixed(1)}% (건물 해체 참고 40~50%): 폐기물 체적·톤수 산출을 재확인하세요.`
      );
    }
  }

  // 패키지 vs 실비 교차검증 (상가 완전철거 / 아파트 올철거)
  let packageRefAmount: number | null = null;
  let hybridDiffPct: number | null = null;
  const area = options?.areaPyeong || 0;
  if (options?.demolitionScope === 'FULL' && area > 0) {
    if (options.type === 'commercial' && options.specs) {
      const cs = options.specs as CommercialSpecs;
      const pkg = COM_PACKAGE_RATES[cs.businessType] || COM_PACKAGE_RATES['사무실·일반 상가'];
      if (pkg.confirmed) {
        const unitRate = cs.comSubtype === 'FULL_RESTORE' ? pkg.restoreTypical : pkg.clearTypical;
        packageRefAmount = Math.round(area * unitRate);
      }
    } else if (options.type === 'apartment') {
      // 아파트 내부 올철거 참고 중심 12만원/평 (L1 기준)
      const as = options.specs as ApartmentSpecs | undefined;
      const basePerPyeong = as?.floorDepthLevel === 'L3' ? 250000 : 130000;
      packageRefAmount = Math.round(area * basePerPyeong);
    } else if (options.type === 'building' && options.specs) {
      const bs = options.specs as BuildingSpecs;
      const st = BLD_STRUCTURE_RATES[bs.structureType] || BLD_STRUCTURE_RATES.rc;
      const floorCoef = bs.floorsAbove >= 5 ? 1.3 : bs.floorsAbove >= 3 ? 1.15 : 1.0;
      packageRefAmount = Math.round(area * st.ratePerPyeong * floorCoef * 1.9); // 폐기물·가설 포함 대략 all-in 참고
    }

    if (packageRefAmount && packageRefAmount > 0 && supplyTotal > 0) {
      hybridDiffPct = Math.round(((supplyTotal - packageRefAmount) / packageRefAmount) * 1000) / 10;
      if (Math.abs(hybridDiffPct) > 15) {
        crossCheckWarnings.push(
          `패키지 참고액(${formatKRW(packageRefAmount)}) 대비 ${hybridDiffPct > 0 ? '+' : ''}${hybridDiffPct}% 차이: 항목 누락·중복 또는 할증 사유를 확인하세요.`
        );
      }
    }
  }

  // 소상공인 폐업 점포철거비 지원금 참고 (3.3㎡당 20만원, 최대 600만원, 부가세 제외)
  const smallBizSupportEst =
    options?.type === 'commercial' && area > 0
      ? Math.min(6000000, Math.min(supplyTotal, Math.ceil(area) * 200000))
      : 0;

  return {
    items: normalizedItems,
    sectionAWork,
    sectionBSafety,
    sectionCPermit,
    sectionDWaste,
    salvageCreditTotal,
    subtotal,
    supplyTotal,
    vatAmount,
    grandTotal,
    costTotal,
    costRatePct,
    marginAmount,
    estimatedWasteTon: Math.round(estimatedWasteTon * 100) / 100,
    wasteConversion: convertWasteTon(estimatedWasteTon),
    packageRefAmount,
    hybridDiffPct,
    crossCheckWarnings,
    smallBizSupportEst,
  };
}

// =========================================================================
// 유형별 기본 현장 조건 생성
// =========================================================================
export function getDefaultSpecs(type: DemolitionType): TypeSpecs {
  if (type === 'commercial') {
    return {
      businessType: '음식점·식당',
      comSubtype: 'FULL_RESTORE',
      floor: '1층',
      builtYear: 2012,
      occupancyStatus: '공실',
      hasElevator: 'passenger',
      stairsOnly: false,
      workScope: 'full_restore',
      workTime: 'day',
      equipmentAccess: '장비진입가능',
      ceilingHeightM: 2.7,
      kitchenDuct: true,
      ductLengthM: 4,
      greaseTrapYn: false,
      gasYn: true,
      signboard: true,
      signFloorAbove1: false,
      floorMaterial: '바닥 타일',
      floorLayers: 1,
      ceilingType: '텍스(M-BAR)',
      retainedAreaPyeong: 0,
      retainedEquipmentCount: 0,
      adjacentBusinessYn: true,
      smallBizClosureYn: false,
      regionDistanceKm: 15,
    } satisfies CommercialSpecs;
  }
  if (type === 'apartment') {
    return {
      complexId: undefined,
      complexName: '',
      workScope: 'full',
      builtYear: 2004,
      floor: 10,
      occupancyStatus: '공실',
      accessMethod: 'elevator',
      elevatorProtection: true,
      elevatorProtectRule: '올보양',
      residentConsent: true,
      floorDepthLevel: 'L1',
      flooringType: '강마루',
      floorLayers: 1,
      l2AreaSqm: 15,
      l2ThicknessMm: 45,
      l4FoamedThicknessMm: 50,
      bathroomCount: 1,
      bathScope: 'full',
      bathLayers: 1,
      bathPartialType: '바닥만',
      kitchenYn: true,
      sinkShape: '일자',
      sinkTopLengthM: 4.14,
      sinkBottomLengthM: 4.14,
      sinkCountertop: '인조대리석',
      sinkUsePackage: false,
      builtinApplianceCount: 0,
      ceilingType: '석고보드 1겹',
      ceilingHeightM: 2.4,
      extensionRemoval: false,
      sashRemoval: false,
      downstairsPhotoChecked: false,
      embeddedPipeChecked: false,
      boilerShutoffChecked: false,
    } satisfies ApartmentSpecs;
  }
  return {
    structureType: 'rc',
    structureDetail: 'RC',
    floorsAbove: 3,
    floorsBelow: 0,
    heightM: 10.5,
    builtYear: 1998,
    isResidential: false,
    buildingAreaPyeong: 40,
    totalAreaPyeong: 120,
    perimeterM: 80,
    asbestosPresent: false,
    asbestosAreaSqm: 0,
    asbestosSurveyDone: false,
    permitIncluded: true,
    fenceRequired: true,
    fenceType: 'RPP',
    heavyEquipmentOnRoof: false,
    roadOccupancyYn: true,
    nearTransitOrWideRoad: false,
    adjacentBuildingWithin5m: true,
    excavationDepthM: 0,
    accessRoad: 'medium',
    equipmentAccess: '장비진입가능',
    equipmentType: '06W 굴착기 + 크러셔',
    workTime: 'day',
    durationMonths: 2,
  } satisfies BuildingSpecs;
}

export function getDefaultCrewCostInput(): CrewCostInput {
  return {
    targetMarginPct: 22,
    commonLaborDays: 4,
    specialLaborDays: 2,
    foremanDays: 2,
    welderDays: 0,
    scaffoldWorkerDays: 0,
    equipmentCost: 800000,
    wasteCost: 1100000,
    materialCost: 200000,
    permitCost: 0,
    applyPublicIndirect: false,
  };
}

// =========================================================================
// 표준 단가 항목 → 현장 수량 자동 제안 및 EstimateItem 변환
// =========================================================================
export function estimateDefaultQtyForItem(
  u: UnitPriceItem,
  areaPyeong: number,
  specs: TypeSpecs
): number {
  const area = Math.max(1, areaPyeong || 20);
  const sqm = Math.round(pyeongToSqm(area));

  if (u.unit === '평') return area;
  if (u.unit === '㎡') {
    if (u.code === 'BLD-SAFE-04' || u.code === 'BLD-SAFE-05') {
      const b = specs as BuildingSpecs;
      const perim = b.perimeterM || Math.max(24, Math.round(Math.sqrt((b.buildingAreaPyeong || 40) * 3.3) * 4));
      return Math.round(perim * Math.max(3, b.heightM || (b.floorsAbove || 2) * 3.3));
    }
    if (u.code === 'BLD-SAFE-07') {
      const b = specs as BuildingSpecs;
      const perim = b.perimeterM || 60;
      return Math.round(perim * 3);
    }
    if (u.code === 'COM-PART-001') {
      const c = specs as CommercialSpecs;
      return Math.max(20, Math.round(pyeongToSqm(c.retainedAreaPyeong || 15)));
    }
    if (u.code === 'BLD-LIC-08') {
      const b = specs as BuildingSpecs;
      return Math.max(50, b.asbestosAreaSqm || Math.round(pyeongToSqm(b.buildingAreaPyeong || 40)));
    }
    if (u.code === 'APT-FLR-FULL-L2') {
      const a = specs as ApartmentSpecs;
      return Math.max(5, a.l2AreaSqm || 15);
    }
    return sqm;
  }
  if (u.unit === 'm') {
    if (u.code.startsWith('BLD-SAFE-')) {
      const b = specs as BuildingSpecs;
      return b.perimeterM || Math.max(24, Math.round(Math.sqrt((b.buildingAreaPyeong || 40) * 3.3) * 4));
    }
    return u.defaultQty ?? 5;
  }
  if (u.unit === '층' && u.code === 'APT-GEN-05') {
    const a = specs as ApartmentSpecs;
    return Math.max(1, (a.floor || 3) - 1);
  }
  if (u.unit === '개소' && u.code.startsWith('APT-BATH-')) {
    const a = specs as ApartmentSpecs;
    return Math.max(1, a.bathroomCount || 1);
  }
  if (u.unit === '자' && u.code === 'APT-SINK-01') {
    const a = specs as ApartmentSpecs;
    const calc = calculateSinkJa(a.sinkTopLengthM, a.sinkBottomLengthM, a.sinkShape, a.sinkCountertop);
    return Math.max(6, calc.netJa || 14);
  }
  if (u.unit === 'ton' && u.costGroup === 'D_WASTE') {
    if (u.code === 'APT-WST-04') {
      const b = specs as BuildingSpecs;
      const st = BLD_STRUCTURE_RATES[b.structureType] || BLD_STRUCTURE_RATES.rc;
      return Math.max(5, Math.round((b.totalAreaPyeong || area) * st.wasteTonPerPyeong));
    }
    return Math.max(1, Math.round(area * 0.15 * 10) / 10);
  }
  return u.defaultQty ?? 1;
}

export function unitPriceToEstimateItem(
  u: UnitPriceItem,
  qty: number,
  overrides?: Partial<EstimateItem>
): EstimateItem {
  const unitPrice = overrides?.unitPrice ?? u.defaultUnitPrice;
  const quantity = Math.round(qty * 100) / 100;
  return {
    id: uid('item'),
    code: u.code,
    costGroup: u.costGroup,
    category: u.category,
    name: overrides?.name ?? u.name,
    spec: overrides?.spec ?? u.spec,
    unit: u.unit,
    quantity,
    unitPrice,
    amount: Math.round(quantity * unitPrice),
    isConfirmed: u.isConfirmed,
    wasteType: u.wasteType,
    wasteTon: u.wasteTonPerUnit ? Math.round(quantity * u.wasteTonPerUnit * 100) / 100 : undefined,
    pricingBasisSnapshot: overrides?.pricingBasisSnapshot ?? u.pricingBasis,
    includedScope: u.includedScope,
    excludedScope: u.excludedScope,
    sourceFlag: u.isConfirmed ? u.costBasis : '확인필요',
    note: overrides?.note ?? (u.isConfirmed ? '' : '확인 필요 (단가 입력 후 발행 가능)'),
    ...overrides,
  };
}

export function buildItemsFromPreset(
  preset: EstimatePreset,
  areaPyeong: number,
  specs: TypeSpecs,
  unitPrices: UnitPriceItem[]
): EstimateItem[] {
  const byCode = new Map(unitPrices.map((u) => [u.code, u]));
  const items: EstimateItem[] = [];
  for (const code of preset.itemCodes) {
    const u = byCode.get(code);
    if (!u) continue;
    const qty = estimateDefaultQtyForItem(u, areaPyeong, specs);
    items.push(unitPriceToEstimateItem(u, qty));
  }
  return items;
}

// =========================================================================
// 현장 조건 기반 스마트 내역 자동 생성 (3장·4장·9장 시나리오 반영)
// =========================================================================
export function generateSmartItems(
  type: DemolitionType,
  areaPyeong: number,
  specs: TypeSpecs,
  unitPrices: UnitPriceItem[],
  complex?: ApartmentComplex | null
): EstimateItem[] {
  const area = Math.max(1, areaPyeong || 20);
  const sqm = pyeongToSqm(area);
  const byCode = new Map(unitPrices.map((u) => [u.code, u]));
  const items: EstimateItem[] = [];

  const pick = (code: string, qty?: number, overrides?: Partial<EstimateItem>) => {
    const u = byCode.get(code);
    if (!u) return;
    const q = qty ?? estimateDefaultQtyForItem(u, area, specs);
    items.push(unitPriceToEstimateItem(u, q, overrides));
  };

  // --- 1. 상가 (완전 vs 부분 명확 분리) ---
  if (type === 'commercial') {
    const s = specs as CommercialSpecs;

    if (s.comSubtype === 'PARTIAL_REMODEL' || s.workScope === 'partial') {
      // 부분철거: 평당 계산 금지! 존치 보양 + 품목 실비 + 최소 폐기물비
      if (s.kitchenDuct) {
        pick('COM-PART-010', 1);
      } else {
        pick('WALL-LGT-01', Math.max(12, Math.round(area * 0.5)));
      }
      if (s.signboard) pick('COM-FULL-022', 1);
      if ((s.retainedAreaPyeong || 0) > 0) {
        pick('COM-PART-001', Math.round(pyeongToSqm(s.retainedAreaPyeong)));
      }
      if (s.adjacentBusinessYn || s.occupancyStatus !== '공실') {
        pick('COM-PART-003', 1);
      }
      if ((s.retainedEquipmentCount || 0) > 0) {
        pick('COM-PART-004', s.retainedEquipmentCount);
      }
      pick('COM-PART-091', 1);
      return items;
    }

    // 완전철거: 업종별 평당 패키지 + 별도(주방덕트·간판·야간할증·보양)
    const pkgCodeMap: Record<string, string> = {
      '사무실·일반 상가': s.comSubtype === 'FULL_RESTORE' ? 'COM-FULL-032' : 'COM-FULL-031',
      '학원·교습소': 'COM-FULL-033',
      '카페·베이커리': 'COM-FULL-034',
      '음식점·식당': 'COM-FULL-035',
    };
    const pkgCode = pkgCodeMap[s.businessType] || (s.comSubtype === 'FULL_RESTORE' ? 'COM-FULL-032' : 'COM-FULL-031');
    const pkgMeta = COM_PACKAGE_RATES[s.businessType] || COM_PACKAGE_RATES['사무실·일반 상가'];
    const pkgUnitPrice =
      s.comSubtype === 'FULL_RESTORE' ? pkgMeta.restoreTypical : pkgMeta.clearTypical;

    pick(pkgCode, area, {
      isPackage: true,
      unitPrice: pkgUnitPrice || 130000,
      isConfirmed: pkgMeta.confirmed,
      spec: `${s.businessType} · ${s.comSubtype === 'FULL_RESTORE' ? '완전철거+원상복구' : '완전철거(철거만)'}`,
      pricingBasisSnapshot: `${area}평 × ${formatNum(pkgUnitPrice)}원/평 (${s.businessType})`,
    });

    if (s.kitchenDuct) {
      pick('COM-FULL-013', 1, {
        spec: `주방 후드·덕트 ${s.ductLengthM || 4}m 해체`,
      });
    }
    if (s.signboard) {
      pick('COM-FULL-022', 1, {
        unitPrice: s.signFloorAbove1 ? 500000 : 140000,
        spec: s.signFloorAbove1 ? '2층 이상 간판·어닝 (스카이차 별도)' : '1층 간판·어닝 (스카이차 불필요)',
      });
      if (s.signFloorAbove1) {
        pick('BLD-EQP-11', 1, { spec: '간판 철거 스카이차 (반나절)' });
      }
    }
    if (s.hasElevator !== 'none') {
      pick('COM-FULL-091', 1);
    }
    if (s.workTime === 'night' || s.workTime === 'weekend') {
      const baseSum = items.reduce((sum, x) => sum + x.amount, 0);
      items.push({
        id: uid('item'),
        code: 'ADJ-007',
        costGroup: 'A_WORK',
        category: '할증·조정',
        name: s.workTime === 'night' ? '야간 작업 할증 (20%)' : '주말·공휴일 작업 할증 (20%)',
        spec: '소음·영업 제한 야간/주말 작업 (ADJ-007)',
        unit: '식',
        quantity: 1,
        unitPrice: Math.round(baseSum * 0.2),
        amount: Math.round(baseSum * 0.2),
        isConfirmed: true,
        pricingBasisSnapshot: `직접공사비 × 20% (${s.workTime === 'night' ? '야간' : '주말'} 할증)`,
        sourceFlag: '시장참고',
        note: '야간 반출 20~30% 참고',
      });
    }
    return items;
  }

  // --- 2. 아파트 (단지 보정 + 바닥 L1~L4 + 욕실 완전/부분 + 싱크대 자당 + 천장) ---
  if (type === 'apartment') {
    const s = specs as ApartmentSpecs;
    const diffCoef = complex?.difficultyCoef ?? 1.0;

    // 바닥 마감재 (L1)
    if (s.flooringType && s.flooringType !== '없음') {
      const flrCodeMap: Record<string, string> = {
        '장판(비접착)': 'APT-FLR-FIN-01',
        '장판(접착식)': 'APT-FLR-FIN-02',
        데코타일: 'APT-FLR-FIN-04',
        강화마루: 'APT-FLR-FIN-06',
        강마루: 'APT-FLR-FIN-07',
        '온돌/합판마루': 'APT-FLR-FIN-08',
        원목마루: 'APT-FLR-FIN-09',
        헤링본마루: 'APT-FLR-FIN-10',
        바닥타일: 'APT-FLR-FIN-12',
        '포세린/폴리싱': 'APT-FLR-FIN-13',
        대리석: 'APT-FLR-FIN-14',
      };
      const flrCode = flrCodeMap[s.flooringType] || 'APT-FLR-FIN-07';
      const layerCoef = s.floorLayers >= 3 ? 1.6 : s.floorLayers === 2 ? 1.3 : 1.0;
      const u = byCode.get(flrCode);
      if (u) {
        const adjPrice = Math.round(u.defaultUnitPrice * layerCoef * diffCoef);
        pick(flrCode, area, {
          unitPrice: adjPrice,
          spec: `${s.flooringType} · 덧방 ${s.floorLayers}겹${diffCoef !== 1 ? ` · 단지계수 ×${diffCoef}` : ''}`,
          pricingBasisSnapshot: `${area}평 × ${formatNum(u.defaultUnitPrice)}원 × 덧방×${layerCoef} × 단지×${diffCoef}`,
        });
      }
    }

    // 바닥 깊이 L2 / L3 / L4
    if (s.floorDepthLevel === 'L2') {
      const l2Qty = Math.max(5, s.l2AreaSqm || 15);
      const l2Rate = Math.round((s.l2ThicknessMm / 1000) * 231229 * 1.2);
      pick('APT-FLR-FULL-L2', l2Qty, {
        unitPrice: l2Rate,
        spec: `L2 방통 부분 파쇄 (${s.l2ThicknessMm}mm, 배관 보존 ×1.2)`,
        pricingBasisSnapshot: `${l2Qty}㎡ × (${s.l2ThicknessMm}/1000) × 231,229원/㎥ × 1.2`,
      });
    } else if (s.floorDepthLevel === 'L3' || s.floorDepthLevel === 'L4') {
      pick('APT-FLR-FULL-L3', area, {
        spec: `L3 방통(${s.l2ThicknessMm}mm) + 보일러 난방배관 전면 철거`,
      });
      const l3Ton = calcFloorDepthWasteTon(sqm, 'L3', 0, s.l2ThicknessMm);
      pick('APT-WST-01', l3Ton, {
        name: 'L3 방통 폐기물 반출·처리 (모르타르 2.1 t/㎥)',
        spec: `${sqm}㎡ × ${s.l2ThicknessMm}mm × 2.1 t/㎥ = ${l3Ton}톤`,
        pricingBasisSnapshot: `${sqm}㎡ × ${(s.l2ThicknessMm / 1000).toFixed(3)}m × 2.1 t/㎥ × 150,000원`,
        wasteTon: l3Ton,
      });

      if (s.floorDepthLevel === 'L4') {
        pick('APT-FLR-FULL-L4', area, {
          spec: `L4 기포콘크리트(${s.l4FoamedThicknessMm}mm)+단열재 올철거 (확인 필요)`,
        });
      }
    }

    // 욕실 (완전 vs 부분)
    if (s.bathroomCount > 0) {
      if (s.bathScope === 'full') {
        const bathLayerCoef = s.bathLayers >= 3 ? 1.6 : s.bathLayers === 2 ? 1.3 : 1.0;
        const u = byCode.get('APT-BATH-FULL-01');
        if (u) {
          pick('APT-BATH-FULL-01', s.bathroomCount, {
            unitPrice: Math.round(u.defaultUnitPrice * bathLayerCoef),
            spec: `욕실 완전철거 (덧방 ${s.bathLayers}겹 · 방수층 노출)`,
            pricingBasisSnapshot: `${s.bathroomCount}개소 × 800,000원 × 덧방×${bathLayerCoef}`,
          });
        }
      } else {
        const partMap: Record<ApartmentSpecs['bathPartialType'], string> = {
          바닥만: 'APT-BATH-PART-01',
          벽일부: 'APT-BATH-PART-02',
          욕조만: 'APT-BATH-PART-03',
          샤워부스만: 'APT-BATH-FULL-06',
          도기만: 'APT-BATH-PART-05',
          천장만: 'APT-CEIL-05',
        };
        pick(partMap[s.bathPartialType] || 'APT-BATH-PART-01', s.bathroomCount);
      }
    }

    // 주방 싱크대 (자당 vs 패키지)
    if (s.kitchenYn) {
      const sinkCalc = calculateSinkJa(
        s.sinkTopLengthM,
        s.sinkBottomLengthM,
        s.sinkShape,
        s.sinkCountertop
      );
      if (s.sinkUsePackage) {
        pick('APT-SINK-02', 1, {
          unitPrice: sinkCalc.packageAmount,
          spec: `싱크대 패키지 (${s.sinkShape} · 상판: ${s.sinkCountertop})`,
        });
      } else {
        pick('APT-SINK-01', Math.max(1, sinkCalc.netJa), {
          unitPrice: Math.round(10000 * sinkCalc.countertopCoef),
          spec: `상부 ${sinkCalc.topJa}자/하부 ${sinkCalc.bottomJa}자 − 코너 ${sinkCalc.cornerDeduct}자 = ${sinkCalc.netJa}자 (${s.sinkShape}, ${s.sinkCountertop})`,
          pricingBasisSnapshot: `자수 ${sinkCalc.netJa}자 × 10,000원 × 상판×${sinkCalc.countertopCoef}`,
        });
      }
      if (s.builtinApplianceCount > 0) {
        pick('APT-SINK-08', s.builtinApplianceCount);
      }
    }

    // 천장·몰딩·등기구 (전체 철거 시)
    if (s.workScope === 'full') {
      const ceilCode = s.ceilingType.includes('2겹')
        ? 'APT-CEIL-02'
        : s.ceilingType.includes('텍스')
          ? 'APT-CEIL-03'
          : 'APT-CEIL-01';
      const ceilHeightCoef = s.ceilingHeightM > 3.5 ? 1.2 : s.ceilingHeightM > 2.7 ? 1.1 : 1.0;
      const cu = byCode.get(ceilCode);
      if (cu) {
        pick(ceilCode, area, {
          unitPrice: Math.round(cu.defaultUnitPrice * ceilHeightCoef),
          spec: `${s.ceilingType} · 층고 ${s.ceilingHeightM}m (×${ceilHeightCoef})`,
        });
      }
      pick('APT-CEIL-09', 1);
      pick('APT-CEIL-10', 1, {
        unitPrice: area >= 50 ? 200000 : area >= 30 ? 150000 : 100000,
      });
      pick('APT-DOOR-02', 5);
      pick('APT-DOOR-01', 1);
    }

    if (s.sashRemoval) pick('APT-SASH-01', 1);
    if (s.extensionRemoval) pick('APT-SASH-02', 1);

    // 보양·동의서·양중 (단지 마스터 연동)
    const protectRule = complex?.elevatorProtectRule ?? s.elevatorProtectRule;
    if (s.elevatorProtection && protectRule !== '없음') {
      const protectPrice =
        protectRule === '올보양' ? 120000 : protectRule === '준보양' ? 100000 : 80000;
      pick('APT-GEN-02', 1, {
        unitPrice: protectPrice,
        name: `승강기 보양 (${protectRule})`,
      });
    }
    if (s.residentConsent) {
      pick('APT-GEN-04', 1);
    }
    if (s.accessMethod === 'stairs') {
      pick('APT-GEN-05', Math.max(1, (s.floor || 3) - 1));
    } else if (s.accessMethod === 'ladder') {
      const ladPrice = s.floor <= 5 ? 350000 : s.floor <= 11 ? 450000 : 500000;
      pick('APT-GEN-06', 1, {
        unitPrice: ladPrice,
        spec: `${s.floor}층 사다리차 반나절 기준`,
      });
    }

    // 마감 폐기물 (L1/부분 시)
    if (s.floorDepthLevel === 'L1' || s.floorDepthLevel === 'L2') {
      const baseWasteTon = Math.max(1, Math.round(area * 0.12 * 10) / 10);
      pick('APT-WST-01', baseWasteTon);
    }

    return items;
  }

  // --- 3. 건물 전체 해체 (A 공사비 / B 방호·가설 / C 인허가·석면 / D 폐기물 분리) ---
  const s = specs as BuildingSpecs;
  const totalPyeong = Math.max(10, s.totalAreaPyeong || area);
  const floorCoef = s.floorsAbove >= 5 ? 1.3 : s.floorsAbove >= 3 ? 1.15 : 1.0;
  const accessCoef = s.equipmentAccess === '수작업만' || s.accessRoad === 'narrow' ? 1.3 : 1.0;

  // A. 구조별 본체 해체 순공사비
  const structCodeMap: Record<BuildingSpecs['structureType'], string> = {
    rc: 'BLD-FLR-RC',
    masonry: 'BLD-FLR-MSN',
    steel: 'BLD-FLR-STL',
    wood: 'BLD-FLR-WOOD',
    mixed: 'BLD-FLR-RC',
  };
  const sc = structCodeMap[s.structureType] || 'BLD-FLR-RC';
  const su = byCode.get(sc);
  if (su) {
    const adjUnit = Math.round(su.defaultUnitPrice * floorCoef * accessCoef);
    pick(sc, totalPyeong, {
      isPackage: true,
      unitPrice: adjUnit,
      spec: `${s.structureDetail} · 지상 ${s.floorsAbove}층/지하 ${s.floorsBelow}층 · 층수×${floorCoef}${accessCoef > 1 ? ` · 협소×${accessCoef}` : ''}`,
      pricingBasisSnapshot: `${totalPyeong}평 × ${formatNum(su.defaultUnitPrice)}원 × 층수×${floorCoef} × 진입×${accessCoef}`,
    });
  }

  if (s.accessRoad === 'narrow' || s.equipmentAccess === '미니장비') {
    pick('BLD-EQP-01', Math.max(2, Math.ceil(totalPyeong / 15)));
    pick('BLD-EQP-07', 1);
  }

  if (s.floorsBelow > 0) {
    const wallArea = Math.round((s.perimeterM || 50) * Math.max(3.5, s.excavationDepthM || s.floorsBelow * 3.5));
    pick('BLD-FLR-04', wallArea);
  }

  // B. 철거 전 방호·가설·안전 (BLD-SAFE)
  const perim = s.perimeterM || Math.max(24, Math.round(Math.sqrt((s.buildingAreaPyeong || 40) * 3.3) * 4));
  const outerWallSqm = Math.round(perim * Math.max(3, s.heightM || s.floorsAbove * 3.3));
  if (s.fenceRequired) {
    if (s.fenceType === 'RPP') {
      pick('BLD-SAFE-03', perim);
    } else if (s.fenceType === 'EGI_6.0') {
      pick('BLD-SAFE-02', perim);
    } else {
      pick('BLD-SAFE-01', perim);
    }
    pick('BLD-SAFE-04', outerWallSqm);
    if (s.floorsAbove >= 3) {
      pick('BLD-SAFE-05', outerWallSqm);
      pick('BLD-SAFE-07', perim * 3);
    }
  }
  if (s.heavyEquipmentOnRoof) pick('BLD-SAFE-09', 1);
  if (s.roadOccupancyYn) pick('BLD-SAFE-11', Math.max(3, Math.ceil(totalPyeong / 20)));
  pick('BLD-SAFE-12', Math.max(1, Math.ceil(totalPyeong / 40)));
  if (s.adjacentBuildingWithin5m) pick('BLD-SAFE-15', 1);

  // C. 인허가·계획서·감리·석면 (BLD-LIC)
  if (s.permitIncluded) {
    pick('BLD-LIC-19', 1);
    pick('BLD-LIC-16', 1);
  }
  if (s.roadOccupancyYn) pick('BLD-LIC-11', 1);

  const totalSqm = pyeongToSqm(totalPyeong);
  const needsAsbSurvey = totalSqm >= (s.isResidential ? 200 : 50);
  if (needsAsbSurvey && !s.asbestosSurveyDone) {
    pick('BLD-LIC-07', 1);
  }
  if (s.asbestosPresent) {
    const asbSqm = Math.max(50, s.asbestosAreaSqm || Math.round(pyeongToSqm(s.buildingAreaPyeong || 40)));
    pick('BLD-LIC-08', asbSqm);
    pick('BLD-WST-06', Math.max(1, Math.round(asbSqm * 0.02 * 10) / 10));
  }

  // D. 건설폐기물 (체적·구조별 톤수)
  const stRate = BLD_STRUCTURE_RATES[s.structureType] || BLD_STRUCTURE_RATES.rc;
  const estTon = Math.max(10, Math.round(totalPyeong * stRate.wasteTonPerPyeong));
  pick('APT-WST-04', estTon, {
    name: `건물 해체 건설폐기물 반출·처리 (${s.structureDetail})`,
    spec: `${totalPyeong}평 × ${stRate.wasteTonPerPyeong} t/평 = ${estTon}톤 (중간처리+운반)`,
    wasteTon: estTon,
  });

  return items;
}

export function getDefaultTasksForSite(type: DemolitionType, startDate: string): SiteTask[] {
  const mk = (phase: string, title: string, offsetDays: number): SiteTask => ({
    id: uid('task'),
    phase,
    title,
    done: false,
    dueDate: addDaysISO(startDate, offsetDays),
    note: '',
  });

  if (type === 'commercial') {
    return [
      mk('착공준비', '임대차 특약·자산구분표 확인 및 단전·단수·도시가스 차단', 0),
      mk('보양작업', '공용부·승강기·존치 구역 보양 및 먼지 차단막 설치', 0),
      mk('본철거', '천장·가벽·주방 설비·후드덕트·간판 철거 (배관 5종 확인)', 1),
      mk('바닥/원복', '바닥재 철거·샌딩 및 임대인 기준층 마감(해당 시)', 2),
      mk('폐기물', '폐기물 반출(계근표/올바로 확인) 및 현장 최종 청소', 2),
      mk('준공검수', '임대인 인수검수, 완료확인서 서명 및 잔금·세금계산서 정산', 3),
    ];
  }

  if (type === 'apartment') {
    return [
      mk('착공준비', '관리사무소 공사신고·입주민 동의서·예치금·소음시간 확인', -2),
      mk('사전증빙', '아랫집 천장 사진(L3/L4)·난방수 차단·벽체 배관 5종 체크', 0),
      mk('보양작업', '승강기 올보양·복도 보양 시공', 0),
      mk('본철거', '바닥(L1~L4)·욕실(완전/부분)·싱크대·천장·도어 철거', 1),
      mk('폐기물', '폐기물 반출·보양 해체 및 세대 정리', 2),
      mk('준공검수', '고객 확인, 완료확인서 발행 및 잔금 정산', 2),
    ];
  }

  return [
    mk('인허가', '해체신고/허가·해체계획서·감리 지정·석면조사·지장물 폐전', -14),
    mk('사전조사', '인접 건물 균열 사전 조사·도로점용허가·착공신고', -3),
    mk('가설방호', 'EGI/RPP 방호벽·시스템비계·방진망·낙하물 방지망 설치', 0),
    mk('석면/내부', '등록업자 석면 해체·공기농도 측정(해당 시) 및 내부 선철거', 2),
    mk('구조해체', '층수별 장비 본체 해체·살수·지하/기초 철거', 6),
    mk('폐기물/멸실', '올바로 전자인계서·처리확인서 첨부 해체완료신고 및 멸실신고(4일)', 12),
  ];
}

export interface SiteFinancialSummary {
  contractSupply: number;
  contractTotal: number;
  changeOrderDelta: number;
  revisedSupply: number;
  revisedTotal: number;
  totalReceived: number;
  totalReceivable: number;
  totalExpenses: number;
  paidExpenses: number;
  unpaidExpenses: number;
  wasteCostTotal: number;
  costRatePct: number;
  estimatedProfit: number;
  profitMarginPct: number;
}

export function calcSiteFinancials(site: Site): SiteFinancialSummary {
  const contractSupply = site.contractSupplyAmount || 0;
  const contractTotal = site.contractTotalAmount || contractSupply;

  const approvedCoDelta = (site.changeOrders || [])
    .filter((co) => co.status === '승인' || co.status === '작업완료')
    .reduce((sum, co) => sum + (co.deltaAmount || 0), 0);

  const revisedSupply = contractSupply + approvedCoDelta;
  const revisedTotal = contractTotal + approvedCoDelta + Math.floor(approvedCoDelta * 0.1);

  const totalReceived = site.payments
    .filter((p) => p.status === 'received')
    .reduce((sum, p) => sum + (p.amount || 0), 0);

  const totalReceivable = Math.max(0, revisedTotal - totalReceived);

  const expenseSum = site.expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  const paidExpenses = site.expenses
    .filter((e) => e.paid)
    .reduce((sum, e) => sum + (e.amount || 0), 0);
  const unpaidExpenses = expenseSum - paidExpenses;

  const wasteCostTotal = site.wastes.reduce((sum, w) => sum + (w.cost || 0), 0);
  const totalExpenses = expenseSum;
  const estimatedProfit = revisedSupply - totalExpenses;
  const costRatePct =
    revisedSupply > 0 ? Math.round((totalExpenses / revisedSupply) * 1000) / 10 : 0;
  const profitMarginPct =
    revisedSupply > 0 ? Math.round((estimatedProfit / revisedSupply) * 1000) / 10 : 0;

  return {
    contractSupply,
    contractTotal,
    changeOrderDelta: approvedCoDelta,
    revisedSupply,
    revisedTotal,
    totalReceived,
    totalReceivable,
    totalExpenses,
    paidExpenses,
    unpaidExpenses,
    wasteCostTotal,
    costRatePct,
    estimatedProfit,
    profitMarginPct,
  };
}

export function buildEstimateSmsSummary(estimate: Estimate, company: CompanySettings): string {
  const vatText =
    estimate.vatMode === 'separate'
      ? `부가세 별도 (총액: ${formatKRW(estimate.grandTotal)})`
      : estimate.vatMode === 'included'
        ? '부가세 포함'
        : '부가세 미적용';

  const lines: string[] = [
    `[${company.companyName} 철거 견적 안내]`,
    `■ 견적번호: ${estimate.estimateNo}`,
    `■ 구분: ${DEMOLITION_TYPE_LABELS[estimate.type]} (${estimate.demolitionScope === 'FULL' ? '완전철거' : '부분철거'})`,
    `■ 현장명: ${estimate.title}`,
    estimate.siteAddress ? `■ 현장주소: ${estimate.siteAddress}` : '',
    `■ 면적: ${estimate.areaPyeong}평 (${estimate.areaSqm}㎡ · ${estimate.areaBasis || '실측'})`,
    '',
    '[주요 견적 내역]',
    ...estimate.items.map(
      (item, idx) =>
        `${idx + 1}. ${item.name} (${item.quantity}${item.unit}) : ${formatKRW(item.amount)}`
    ),
    '',
    (estimate.salvageCreditTotal || 0) > 0
      ? `• 유가물 매입 공제: -${formatKRW(estimate.salvageCreditTotal || 0)}`
      : '',
    estimate.discountAmount > 0 ? `• 할인/절사: -${formatKRW(estimate.discountAmount)}` : '',
    `▶ 공급가액: ${formatKRW(estimate.supplyTotal)}`,
    `▶ 최종 견적금액: ${formatKRW(estimate.grandTotal)} (${vatText})`,
    `• 유효기간: ${estimate.validUntil}까지 (14일 유효)`,
    '',
    `${company.footerText || `${company.companyName} · ${company.region || '수원·경기'} · ${company.phone}`}`,
  ];

  return lines.filter((line) => line !== '').join('\n');
}

// =========================================================================
// AI 추출 초안 → 기존 단가표·계산 공식(recalcEstimateTotals) 기반 Estimate 생성
// =========================================================================
export function buildEstimateFromAiDraft(params: {
  draft: AiEstimateDraftResult;
  sourceMemo: string;
  unitPrices: UnitPriceItem[];
  nextEstimateNo: string;
  company: CompanySettings;
}): Estimate {
  const { draft, sourceMemo, unitPrices, nextEstimateNo, company } = params;
  const today = todayISO();
  const type = draft.type;
  const demolitionScope = draft.demolitionScope;
  const areaPyeong =
    draft.areaPyeong > 0 ? draft.areaPyeong : type === 'building' ? 100 : type === 'apartment' ? 25 : 20;
  const areaSqm = pyeongToSqm(areaPyeong);

  // V-05 준수: PARTIAL에서는 PACKAGE/HYBRID 금지 -> ITEMIZED
  const estimateMode: EstimateMode =
    demolitionScope === 'PARTIAL' ? 'ITEMIZED' : type === 'commercial' ? 'HYBRID' : 'ITEMIZED';

  const baseSpecs = getDefaultSpecs(type);
  let specs: TypeSpecs = baseSpecs;

  if (type === 'commercial') {
    const cs = baseSpecs as CommercialSpecs;
    specs = {
      ...cs,
      floor: draft.floor || cs.floor,
      hasElevator: draft.hasElevator,
      stairsOnly: draft.hasElevator === 'none',
      workTime: draft.isNightWork ? 'night' : 'day',
      workScope: demolitionScope === 'PARTIAL' ? 'partial' : 'full_restore',
      comSubtype: demolitionScope === 'PARTIAL' ? 'PARTIAL_REMODEL' : 'FULL_RESTORE',
    };
  } else if (type === 'apartment') {
    const as = baseSpecs as ApartmentSpecs;
    const floorNum = Number(String(draft.floor || '').replace(/[^0-9]/g, ''));
    specs = {
      ...as,
      complexName: draft.siteName || as.complexName,
      floor: floorNum > 0 ? floorNum : as.floor,
      workScope: demolitionScope === 'PARTIAL' ? 'partial' : 'full',
      accessMethod: draft.hasElevator === 'none' ? 'stairs' : 'elevator',
      elevatorProtection: draft.hasElevator !== 'none',
    };
  } else {
    const bs = baseSpecs as BuildingSpecs;
    const floorNum = Number(String(draft.floor || '').replace(/[^0-9]/g, ''));
    specs = {
      ...bs,
      floorsAbove: floorNum > 0 ? floorNum : bs.floorsAbove,
      totalAreaPyeong: areaPyeong,
      workTime: draft.isNightWork ? 'night' : 'day',
    };
  }

  const priceMap = new Map(unitPrices.map((u) => [u.code, u]));
  const items: EstimateItem[] = [];

  for (const rawItem of draft.items) {
    const up = priceMap.get(rawItem.code);
    if (!up) continue;
    const qty = rawItem.qty > 0 ? rawItem.qty : estimateDefaultQtyForItem(up, areaPyeong, specs);
    const defaultNote = up.isConfirmed ? '' : '확인 필요 (단가 입력 후 발행 가능)';
    const combinedNote = rawItem.note
      ? up.isConfirmed
        ? rawItem.note
        : `${rawItem.note} · 확인 필요`
      : defaultNote;
    items.push(unitPriceToEstimateItem(up, qty, { note: combinedNote }));
  }

  const totals = recalcEstimateTotals(items, 0, 'separate', {
    type,
    demolitionScope,
    areaPyeong,
    specs,
  });

  const memoParts: string[] = [];
  if (draft.missingInfo.length > 0) {
    memoParts.push(
      `[AI 추가 확인 필요 사항]\n${draft.missingInfo.map((q, i) => `${i + 1}. ${q}`).join('\n')}`
    );
  }
  if (sourceMemo.trim()) {
    memoParts.push(`[원본 현장 메모 / 카톡 내용]\n${sourceMemo.trim()}`);
  }

  const title =
    draft.siteName ||
    `${DEMOLITION_TYPE_LABELS[type]} ${areaPyeong}평 (${demolitionScope === 'PARTIAL' ? '부분철거' : '완전철거'})`;

  return {
    id: uid('est'),
    estimateNo: nextEstimateNo,
    type,
    demolitionScope,
    estimateMode,
    areaBasis: '실측',
    title,
    status: 'draft',
    createdAt: today,
    updatedAt: today,
    validUntil: addDaysISO(today, 14),
    clientName: '',
    clientContact: '',
    clientType: '임차인',
    clientCompany: '',
    siteAddress: draft.siteName || '',
    siteDetail: draft.floor || '',
    areaPyeong,
    areaSqm,
    specs,
    walls: [],
    wallPipeCheck: {
      electricityChecked: false,
      communicationChecked: false,
      waterChecked: false,
      gasChecked: false,
      fireChecked: false,
    },
    salvageCredits: [],
    crewCostInput: getDefaultCrewCostInput(),
    items: totals.items,
    discountAmount: 0,
    roundToThousand: false,
    vatMode: 'separate',
    sectionAWork: totals.sectionAWork,
    sectionBSafety: totals.sectionBSafety,
    sectionCPermit: totals.sectionCPermit,
    sectionDWaste: totals.sectionDWaste,
    salvageCreditTotal: totals.salvageCreditTotal,
    subtotal: totals.subtotal,
    supplyTotal: totals.supplyTotal,
    vatAmount: totals.vatAmount,
    grandTotal: totals.grandTotal,
    costTotal: totals.costTotal,
    costRatePct: totals.costRatePct,
    marginAmount: totals.marginAmount,
    estimatedWasteTon: totals.estimatedWasteTon,
    resolvedRisks: [],
    selectedClauseCodes: ['CL-01', 'CL-22', 'CL-23', 'CL-24'],
    terms: company.defaultTerms,
    memo: memoParts.join('\n\n'),
  };
}
