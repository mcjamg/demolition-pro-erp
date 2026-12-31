import type { SalvageMaterial } from '../types/erp';

// =========================================================================
// 0-3. 국토포레스 철거 기본값
// =========================================================================
export const GUKTO_COMPANY_DEFAULTS = {
  companyName: '국토포레스 철거',
  shortName: '국토철거',
  region: '수원·경기',
  businessDesc: '상가·사무실·건물 철거, 원상복구 / 건물,구축물해체공사',
  ceoName: '대표자',
  businessNumber: '사업자번호 입력',
  phone: '031-205-5444',
  mobile: '031-205-5444',
  email: '',
  address: '경기도 수원시 (수원·경기 수도권 출장 기본)',
  bankInfo: '입금 계좌 정보 입력',
  footerText: '국토포레스 철거 · 수원·경기 · 031-205-5444',
  priceBaseDate: '2026-12-30',
};

// =========================================================================
// 2026년 하반기 시중노임단가 (대한건설협회, 2026-09-01 적용, 1일 8시간)
// =========================================================================
export const LABOR_RATES_2026 = {
  보통인부: 172698,
  특별인부: 228717,
  작업반장: 218316,
  비계공: 284440,
  용접공: 286330,
  철근공: 268932,
  철골공: 255172,
  창호공: 247188,
  appliedDate: '2026-09-01',
};

// =========================================================================
// 한국건설자원협회 2025 건설폐기물 중간처리단가 (원/ton, 운반·VAT 별도)
// 및 표준품셈 재료 단위중량 (t/㎥)
// =========================================================================
export const WASTE_RATES_2026 = {
  폐콘크리트: { treatment: 29396, transportEst: 50000, density: 2.3, label: '폐콘크리트(순수)' },
  철근콘크리트: { treatment: 29396, transportEst: 50000, density: 2.4, label: '철근콘크리트' },
  건설폐재류: { treatment: 48021, transportEst: 50000, density: 1.8, looseDensity: 1.6, label: '건설폐재류(벽돌·토사)' },
  시멘트모르타르: { treatment: 68563, transportEst: 80000, density: 2.1, label: '방통·시멘트 모르타르' },
  혼합건설폐기물: { treatment: 68563, transportEst: 80000, density: 0.63, looseDensity: 0.63, label: '혼합건설폐기물' },
  불연성혼합: { treatment: 168424, transportEst: 60000, density: 2.0, label: '혼합(불연성 타일·몰탈)' },
  폐보드판넬: { treatment: 173154, transportEst: 60000, density: 0.8, label: '폐석고보드·판넬' },
  지정폐기물석면: { treatment: 520000, transportEst: 0, density: 1.5, label: '지정폐기물(석면)' },
  기포콘크리트참고: { treatment: 68563, transportEst: 80000, density: 0.6, label: '기포콘크리트(참고 비중 0.6)' },
};

// 차량 적재 규격 및 시장 최소 단가 (다다철거 등 2026 참고)
export const WASTE_VEHICLE_RATES = {
  '1톤': { capacityTon: 1.0, marketRate: 380000 },
  '2.5톤': { capacityTon: 2.5, marketRate: 620000 },
  '5톤': { capacityTon: 5.0, marketRate: 1100000 },
  '15톤': { capacityTon: 15.0, marketRate: 1485000 },
};

// =========================================================================
// 4-5. 유가물 매입 단가표 (2026-12-29/30 대량 도착도, 부가세 별도)
// =========================================================================
export const SALVAGE_PRICES_2026: Record<
  SalvageMaterial,
  { label: string; pricePerKg: number; unitHint: string; basis: '당일시세' | '회사입력' }
> = {
  고철_생철: { label: '고철 (생철)', pricePerKg: 385, unitHint: '385원/kg', basis: '당일시세' },
  고철_중량A: { label: '고철 (중량A)', pricePerKg: 340, unitHint: '340원/kg', basis: '당일시세' },
  고철_중량B: { label: '고철 (중량B·철근)', pricePerKg: 330, unitHint: '330원/kg', basis: '당일시세' },
  고철_경량: { label: '고철 (경량A)', pricePerKg: 300, unitHint: '300원/kg', basis: '당일시세' },
  구리_A동: { label: '구리 (A동/꽈배기)', pricePerKg: 15200, unitHint: '15,200원/kg', basis: '당일시세' },
  구리_상동: { label: '구리 (상동)', pricePerKg: 14200, unitHint: '14,200원/kg', basis: '당일시세' },
  구리_파동: { label: '구리 (파동)', pricePerKg: 12700, unitHint: '12,700원/kg', basis: '당일시세' },
  황동_신주: { label: '황동 (신주 절봉)', pricePerKg: 9100, unitHint: '9,100원/kg', basis: '당일시세' },
  알루미늄_샤시: { label: '알루미늄 샤시', pricePerKg: 2500, unitHint: '2,500원/kg', basis: '당일시세' },
  스텐304: { label: '스테인리스 (304)', pricePerKg: 1520, unitHint: '1,520원/kg', basis: '당일시세' },
  스텐316: { label: '스테인리스 (316)', pricePerKg: 3300, unitHint: '3,300원/kg', basis: '당일시세' },
  폐전선: { label: '폐전선 (잡선)', pricePerKg: 3000, unitHint: '2,700~3,400원/kg', basis: '당일시세' },
  중고주방기기: { label: '중고 주방기기 (직접입력)', pricePerKg: 0, unitHint: '회사입력', basis: '회사입력' },
  시스템에어컨: { label: '시스템에어컨 (직접입력)', pricePerKg: 0, unitHint: '회사입력', basis: '회사입력' },
  기타: { label: '기타 유가물', pricePerKg: 0, unitHint: '회사입력', basis: '회사입력' },
};

// =========================================================================
// 3-9-1. 상가 완전철거 업종별 평당 패키지 기준표 (부가세 별도)
// =========================================================================
export const COM_PACKAGE_RATES: Record<
  string,
  {
    clearMin: number;
    clearTypical: number;
    clearMax: number;
    restoreMin: number;
    restoreTypical: number;
    restoreMax: number;
    confirmed: boolean;
  }
> = {
  '사무실·일반 상가': {
    clearMin: 100000,
    clearTypical: 130000,
    clearMax: 200000,
    restoreMin: 150000,
    restoreTypical: 200000,
    restoreMax: 350000,
    confirmed: true,
  },
  '학원·교습소': {
    clearMin: 120000,
    clearTypical: 140000,
    clearMax: 200000,
    restoreMin: 180000,
    restoreTypical: 220000,
    restoreMax: 300000,
    confirmed: true,
  },
  '카페·베이커리': {
    clearMin: 150000,
    clearTypical: 180000,
    clearMax: 250000,
    restoreMin: 250000,
    restoreTypical: 280000,
    restoreMax: 400000,
    confirmed: true,
  },
  '음식점·식당': {
    clearMin: 180000,
    clearTypical: 220000,
    clearMax: 300000,
    restoreMin: 300000,
    restoreTypical: 330000,
    restoreMax: 500000,
    confirmed: true,
  },
  '주점·호프·포차': {
    clearMin: 190000,
    clearTypical: 220000,
    clearMax: 300000,
    restoreMin: 250000,
    restoreTypical: 320000,
    restoreMax: 400000,
    confirmed: true,
  },
  '미용실·뷰티샵': {
    clearMin: 150000,
    clearTypical: 170000,
    clearMax: 220000,
    restoreMin: 200000,
    restoreTypical: 250000,
    restoreMax: 300000,
    confirmed: true,
  },
  '병원·의원': {
    clearMin: 0,
    clearTypical: 0,
    clearMax: 0,
    restoreMin: 0,
    restoreTypical: 0,
    restoreMax: 0,
    confirmed: false,
  },
  '공장·창고': {
    clearMin: 0,
    clearTypical: 0,
    clearMax: 0,
    restoreMin: 0,
    restoreTypical: 0,
    restoreMax: 0,
    confirmed: false,
  },
};

// =========================================================================
// 3-10-2. 건물 해체 구조별 순공사비 (평당, 폐기물·방호·인허가 별도)
// =========================================================================
export const BLD_STRUCTURE_RATES: Record<string, { label: string; ratePerPyeong: number; wasteTonPerPyeong: number }> = {
  wood: { label: '목조 주택', ratePerPyeong: 110000, wasteTonPerPyeong: 0.6 },
  light_steel: { label: '경량철골·패널', ratePerPyeong: 130000, wasteTonPerPyeong: 0.7 },
  masonry: { label: '조적조 (벽돌·블록)', ratePerPyeong: 150000, wasteTonPerPyeong: 1.3 },
  steel: { label: '철골조', ratePerPyeong: 190000, wasteTonPerPyeong: 0.9 },
  rc: { label: '철근콘크리트 (RC/SRC)', ratePerPyeong: 220000, wasteTonPerPyeong: 1.3 },
  mixed: { label: '복합 구조', ratePerPyeong: 190000, wasteTonPerPyeong: 1.2 },
};

// =========================================================================
// 7-3. 표준 특약·면책 문구 28종 (CL-01 ~ CL-28)
// =========================================================================
export interface ContractClause {
  code: string;
  title: string;
  text: string;
}

export const CONTRACT_CLAUSES: ContractClause[] = [
  { code: 'CL-01', title: '견적 범위·유효', text: '본 견적은 위 현장·위 범위에 한하며, 발행일로부터 14일간 유효합니다. 도면·실사 후 수량이 달라지면 조정될 수 있습니다.' },
  { code: 'CL-02', title: '부분 철거·경계부', text: '부분 철거는 지정 구역만 시행하며, 기존 마감재와 맞닿은 경계부의 타일·마감재 깨짐, 방수층 손상은 보수·재시공이 별도 정산됩니다.' },
  { code: 'CL-03', title: '원상복구 범위', text: '원상복구 범위는 임대차계약서 특약과 입주 당시 상태를 기준으로 하며, 기준층 사양서가 없으면 입주 사진을 기준으로 합니다.' },
  { code: 'CL-04', title: '기준층 사양서', text: '임대인 기준층 사양서가 제출되지 않으면 표준 마감을 기준으로 견적하며, 사양 상향 시 차액이 발생합니다.' },
  { code: 'CL-05', title: '존치·설비·손상', text: '존치 구역·설비(전기·소방·스프링클러·급배수·에어컨)는 보양·차단 후 시공하며, 시공 중 훼손 시 원상 복구는 실비 정산하되 고의·중과실이 아닌 경우 보상 한도는 해당 설비 복구 실비로 한정합니다.' },
  { code: 'CL-06', title: '해체·멸실', text: '건물 해체는 해체허가·신고·감리·석면조사 등 인허가 절차 완료 후 착공하며, 인허가·감리 비용은 공사비와 별도입니다.' },
  { code: 'CL-07', title: '유가물 공제', text: '현장에서 발생하는 고철·구리·알루미늄 등 유가물은 당일 시세와 계근표(계량증명서)에 따라 매입 공제하고 정산합니다.' },
  { code: 'CL-08', title: '석면', text: '석면 함유 자재가 확인되면 등록된 석면해체·제거업자가 작업하며, 석면조사·해체·지정폐기물 처리비는 별도 정산됩니다.' },
  { code: 'CL-09', title: '승강기·양중·예치금', text: '승강기 보양·사용료·관리사무소 예치금은 관리규약에 따르며, 엘리베이터 미사용 시 계단 운반비가 층별로 추가됩니다.' },
  { code: 'CL-10', title: '수작업', text: '장비 진입이 불가한 구간은 인력·소형장비로 시공하며 작업 시간과 비용이 증가합니다.' },
  { code: 'CL-11', title: '도로점용', text: '도로·보도 점용이 필요한 경우 구청 도로점용허가와 점용료는 발주자·시공자 협의로 처리합니다.' },
  { code: 'CL-12', title: '인접 건물', text: '인접 건물·구조물의 균열은 착공 전·후 사진으로 기록하며, 사전 조사되지 않은 균열은 책임 범위에서 제외됩니다.' },
  { code: 'CL-13', title: '거주 중', text: '거주 중 작업은 가구 이동·보양이 추가되며, 작업 공간 확보와 일정 협조가 필요합니다.' },
  { code: 'CL-14', title: '영업 중', text: '영업 중 작업은 영업에 지장이 없는 시간대로 제한하며, 분진·소음 차단을 위한 보양·안내를 시행합니다.' },
  { code: 'CL-15', title: '작업 시간·일정', text: '작업 시간은 관리사무소·건물 규정에 따르며, 야간·주말 작업 및 긴급 착공·분할 시공은 할증됩니다. 우천·동절기에는 일정이 연장될 수 있습니다.' },
  { code: 'CL-16', title: '숨은 철거물', text: '마감재 아래 덧방·방통·배관·누수·곰팡이 등 사전에 보이지 않던 철거물이 발견되면 사진·금액을 회신하고 승인 후 진행하며 별도 정산합니다.' },
  { code: 'CL-17', title: '방통·배관', text: '바닥 방통·난방배관 철거는 난방수 차단·배수 후 시행하며, 아랫집 천장 사진을 착공 전·후 촬영합니다. 슬래브·배관 손상 시 배관 보수는 별도입니다.' },
  { code: 'CL-18', title: '구조부 금지', text: '내력벽·기둥·보 등 구조부는 구조검토와 행위허가 없이 철거하지 않습니다.' },
  { code: 'CL-19', title: '존치물', text: '고객이 남긴 물건·폐기물의 처리 책임은 고객에게 있으며, 지정 존치물 외에는 반출합니다.' },
  { code: 'CL-20', title: '출장·거리', text: '수원·경기 외 지역은 출장비와 거리 운반비가 추가됩니다.' },
  { code: 'CL-21', title: '가견적', text: '가견적은 현장 실사·확인 전 참고 금액이며, 확정 견적은 실측 후 발행됩니다.' },
  { code: 'CL-22', title: '대금', text: '계약금·중도금·잔금은 계약 시 정한 비율과 일정에 따라 지급합니다.' },
  { code: 'CL-23', title: '세금계산서', text: '모든 금액은 부가세 별도이며, 세금계산서는 공급가액과 부가세를 분리해 발행합니다.' },
  { code: 'CL-24', title: '변경계약', text: '추가 철거·변경 사항은 사진·금액을 서면(문자·카카오톡)으로 회신하고 승인 후 진행합니다. 구두 지시만으로는 작업하지 않습니다.' },
  { code: 'CL-25', title: '물량 정산', text: '폐기물·자재 물량은 실제 반출량·계근표 기준으로 정산합니다.' },
  { code: 'CL-26', title: '폐기물·인계서', text: '폐기물은 올바로시스템 전자인계서와 처리 확인서로 증빙하며, 지정폐기물은 등록업자가 처리합니다.' },
  { code: 'CL-27', title: '하자', text: '시공 하자의 보증 기간은 별도 약정에 따르며, 기존 구조·설비의 노후에서 비롯된 하자는 제외합니다.' },
  { code: 'CL-28', title: '지원금', text: '소상공인 점포철거비 지원금은 신청·심사 결과에 따르며, 철거 전 사진이 필요합니다.' },
];

export const CLAUSE_BY_CODE = new Map(CONTRACT_CLAUSES.map((c) => [c.code, c]));

export function formatClausesText(codes: string[]): string {
  const unique = Array.from(new Set(codes));
  return unique
    .map((code, i) => {
      const c = CLAUSE_BY_CODE.get(code);
      return c ? `${i + 1}. [${c.code} ${c.title}] ${c.text}` : '';
    })
    .filter(Boolean)
    .join('\n');
}
