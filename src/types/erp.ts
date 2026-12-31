export type DemolitionType = 'commercial' | 'apartment' | 'building';

export type DemolitionScope = 'FULL' | 'PARTIAL';

export type ComSubtype = 'FULL_CLEAR' | 'FULL_RESTORE' | 'PARTIAL_REMODEL';

export type EstimateMode = 'PACKAGE' | 'ITEMIZED' | 'CREW_COST' | 'HYBRID';

export type AreaBasis = '실측' | '전용' | '공급' | '건축물대장';

export type FloorDepthLevel = 'L1' | 'L2' | 'L3' | 'L4';

export type EstimateStatus = 'draft' | 'sent' | 'confirmed' | 'cancelled';

export type SiteStatus = 'scheduled' | 'in_progress' | 'inspection' | 'completed' | 'on_hold';

export type VatMode = 'separate' | 'included' | 'exempt';

export type CostGroup = 'A_WORK' | 'B_SAFETY' | 'C_PERMIT' | 'D_WASTE';

export type CostBasis = '시장참고' | '공공고시' | '회사입력' | '실적평균';

export type RiskSeverity = 'INFO' | 'WARN' | 'BLOCK';

export type WallMaterial = '경량' | '조적' | '무근콘크리트' | '철근콘크리트' | '특수';

export type WallMethod =
  | '인력'
  | '소형브레이커'
  | '대형브레이커'
  | '컷팅'
  | '코어천공'
  | '무진동할암'
  | '해체분리'
  | '해당없음';

export type SinkShape = '일자' | 'ㄱ자' | 'ㄷ자' | '아일랜드' | '혼합';

export type SinkCountertop =
  | '인조대리석'
  | '엔지니어드스톤'
  | '천연대리석'
  | '세라믹'
  | '스테인리스'
  | '기타';

export type BuildingStructure =
  | 'RC'
  | 'SRC'
  | '철골조'
  | '조적조'
  | '경량철골'
  | '샌드위치패널'
  | '목조'
  | '한옥'
  | '기타';

export type OccupancyStatus = '공실' | '영업중' | '거주중' | '일부영업';

export type EquipmentAccess = '장비진입가능' | '미니장비' | '수작업만';

// =========================================================================
// 2-1. 아파트 단지 마스터 (apartment_complexes)
// =========================================================================
export interface ApartmentComplex {
  id: string;
  complexName: string;
  roadAddress: string;
  region: string;
  builtYear: number;
  buildingGrade: '구축' | '준구축' | '신축';
  structureType: '벽식' | '라멘' | '복합';
  corridorType: '계단식' | '복도식' | '홀';
  elevatorPassengerCnt: number;
  elevatorCargoYn: boolean;
  elevatorSizeNote: string;
  elevatorUsageFee: number;
  elevatorProtectRule: '없음' | '반보양' | '준보양' | '올보양';
  elevatorDeposit: number;
  ladderTruckYn: boolean;
  ladderTruckBlockReason: string;
  truckAccessNote: string;
  wasteRouteNote: string;
  noiseHours: {
    weekday: string;
    sat: string;
    sun: boolean;
  };
  mgmtOfficeRule: string;
  residentConsentRule: string;
  difficultyCoef: number; // 0.90 ~ 1.25
  avgActualCostPerPyeong?: number;
  avgActualManDaysPerPyeong?: number;
  historyCount: number;
  notes: string;
  isActive: boolean;
}

// =========================================================================
// 2-16. 벽체 측정 상세 & 매립 배관 5종 체크
// =========================================================================
export interface WallPipeCheck {
  electricityChecked: boolean;
  communicationChecked: boolean;
  waterChecked: boolean;
  gasChecked: boolean;
  fireChecked: boolean;
}

export interface WallMeasurement {
  id: string;
  wallLabel: string;
  widthM: number;
  heightM: number;
  openingDeductM2: number;
  thicknessMm: number;
  wallMaterial: WallMaterial;
  wallMethod: WallMethod;
  isLoadBearing: boolean;
  finishLayers: number; // 0: 없음, 1: 미장, 2: 타일1겹, 3: 대리석 등
  insulationYn: boolean;
  unitPriceOverride?: number;
  note: string;
}

// =========================================================================
// 2-13. 유가물 매입 공제 (salvage_credits)
// =========================================================================
export type SalvageMaterial =
  | '고철_생철'
  | '고철_중량A'
  | '고철_중량B'
  | '고철_경량'
  | '구리_A동'
  | '구리_상동'
  | '구리_파동'
  | '황동_신주'
  | '알루미늄_샤시'
  | '스텐304'
  | '스텐316'
  | '폐전선'
  | '중고주방기기'
  | '시스템에어컨'
  | '기타';

export interface SalvageCredit {
  id: string;
  material: SalvageMaterial;
  estWeightKg: number;
  pricePerKg: number;
  priceDate: string;
  recoveryRate: number; // 0.0 ~ 1.0
  deductionCost: number; // 회수 인건비·운반비
  creditAmount: number; // 계산값
  basis: '당일시세' | '계약고정' | '회사입력';
  applied: boolean;
  note: string;
}

// =========================================================================
// 2-11. 추가공사(변경계약) 승인 (change_orders)
// =========================================================================
export type ChangeOrderReason =
  | '현장조건변경'
  | '숨은철거물발견'
  | '고객요청'
  | '법규추가'
  | '물량증감'
  | '기타';

export type ApprovalMethod = '문자' | '카카오톡' | '서명' | '이메일';

export interface ChangeOrder {
  id: string;
  coNo: string; // CO-01
  requestedBy: '현장' | '고객' | '회사';
  reason: ChangeOrderReason;
  description: string;
  beforeAmount: number;
  deltaAmount: number;
  afterAmount: number;
  approvalMethod: ApprovalMethod;
  approvalEvidence: string; // 캡처·승인 문구·일시 (필수)
  requestedAt: string;
  approvedAt: string;
  status: '작성' | '발송' | '승인' | '거절' | '작업완료';
  note: string;
}

// =========================================================================
// 위험·법규 경고 & 감사 로그 (project_risk_flags, audit_logs)
// =========================================================================
export interface RiskFlag {
  code: string;
  lawName?: string;
  procedure?: string;
  requiredDocs?: string[];
  leadDays?: string;
  agency?: string;
  severity: RiskSeverity;
  message: string;
  clauseCodes?: string[];
}

export interface RiskResolution {
  code: string;
  resolvedBy: string;
  resolvedReason: string;
  resolvedAt: string;
}

export interface AuditLog {
  id: string;
  entityType: 'estimate' | 'site' | 'unit_price' | 'complex' | 'change_order';
  entityId: string;
  action: '생성' | '수정' | '삭제' | '승인' | '예외해제';
  field: string;
  oldValue: string;
  newValue: string;
  reason: string;
  actor: string;
  createdAt: string;
}

// =========================================================================
// 유형별 현장 조건 (Commercial / Apartment / Building)
// =========================================================================
export interface CommercialSpecs {
  businessType: string; // 사무실·일반상가, 학원·교습소, 카페·베이커리, 음식점·식당, 주점·호프, 미용실·뷰티샵, 병원·의원, 공장·창고
  comSubtype: ComSubtype; // FULL_CLEAR | FULL_RESTORE | PARTIAL_REMODEL
  floor: string;
  builtYear: number;
  occupancyStatus: OccupancyStatus;
  hasElevator: 'none' | 'passenger' | 'freight';
  stairsOnly: boolean;
  workScope: 'full_restore' | 'partial'; // 하위 호환 유지
  workTime: 'day' | 'night' | 'weekend';
  equipmentAccess: EquipmentAccess;
  ceilingHeightM: number;
  kitchenDuct: boolean;
  ductLengthM: number;
  greaseTrapYn: boolean;
  gasYn: boolean;
  signboard: boolean;
  signFloorAbove1: boolean;
  floorMaterial: string;
  floorLayers: number;
  ceilingType: string;
  retainedAreaPyeong: number; // 부분철거 시 존치 구역 면적
  retainedEquipmentCount: number; // 존치 설비(전기·소방·에어컨 등) 개소
  adjacentBusinessYn: boolean; // 인접 영업점·공용부 접함
  smallBizClosureYn: boolean; // 폐업 소상공인 지원금 대상 참고 여부
  regionDistanceKm: number; // 수원·경기 외 출장 확인
}

export interface ApartmentSpecs {
  complexId?: string;
  complexName: string; // 단지명 / 동·호수
  workScope: 'full' | 'partial';
  builtYear: number;
  floor: number;
  occupancyStatus: OccupancyStatus;
  accessMethod: 'elevator' | 'ladder' | 'stairs';
  elevatorProtection: boolean;
  elevatorProtectRule: '없음' | '반보양' | '준보양' | '올보양';
  residentConsent: boolean;
  // 바닥 L1~L4
  floorDepthLevel: FloorDepthLevel;
  flooringType: string; // 장판(비접착), 장판(접착식), 데코타일, 강화마루, 강마루, 온돌/합판마루, 원목마루, 헤링본마루, 바닥타일, 포세린/폴리싱, 대리석, 없음
  floorLayers: number; // 덧방 겹수 (1, 2, 3+)
  l2AreaSqm: number; // L2 방통 부분 파쇄 면적
  l2ThicknessMm: number; // 방통 두께 (기본 45mm)
  l4FoamedThicknessMm: number; // L4 기포콘크리트 두께 (기본 50mm)
  // 욕실 완전/부분
  bathroomCount: number;
  bathScope: 'full' | 'partial';
  bathLayers: number; // 욕실 타일 덧방 겹수
  bathPartialType: '바닥만' | '벽일부' | '욕조만' | '샤워부스만' | '도기만' | '천장만';
  // 주방 싱크대 자당
  kitchenYn: boolean;
  sinkShape: SinkShape;
  sinkTopLengthM: number; // 상부장 길이(m)
  sinkBottomLengthM: number; // 하부장 길이(m)
  sinkCountertop: SinkCountertop;
  sinkUsePackage: boolean; // 4m 이하 패키지 vs 자당
  builtinApplianceCount: number;
  // 천장
  ceilingType: string;
  ceilingHeightM: number;
  // 기타
  extensionRemoval: boolean;
  sashRemoval: boolean;
  // L3/L4 사전 안전 확인
  downstairsPhotoChecked: boolean;
  embeddedPipeChecked: boolean;
  boilerShutoffChecked: boolean;
}

export interface BuildingSpecs {
  structureType: 'rc' | 'masonry' | 'steel' | 'wood' | 'mixed';
  structureDetail: BuildingStructure;
  floorsAbove: number;
  floorsBelow: number;
  heightM: number;
  builtYear: number;
  isResidential: boolean; // 주택 200㎡ vs 비주택 50㎡ 석면 기준 판정
  buildingAreaPyeong: number;
  totalAreaPyeong: number;
  perimeterM: number; // 방호벽 둘레(m)
  asbestosPresent: boolean;
  asbestosAreaSqm: number;
  asbestosSurveyDone: boolean;
  permitIncluded: boolean;
  fenceRequired: boolean;
  fenceType: 'EGI_3.5' | 'EGI_6.0' | 'RPP';
  heavyEquipmentOnRoof: boolean; // 10톤 이상 장비 탑재 여부 (국토안전관리원 검토)
  roadOccupancyYn: boolean; // 보도·차도 점용 여부 (도로점용허가)
  nearTransitOrWideRoad: boolean; // 버스정류장·횡단보도·조례 도로 인접 (허가 전환)
  adjacentBuildingWithin5m: boolean; // 인접 건물 5m 이내
  excavationDepthM: number; // 굴착 깊이 (10m↑ 유해위험방지계획서)
  accessRoad: 'wide' | 'medium' | 'narrow';
  equipmentAccess: EquipmentAccess;
  equipmentType: string;
  workTime: 'day' | 'night' | 'weekend';
  durationMonths: number;
}

export type TypeSpecs = CommercialSpecs | ApartmentSpecs | BuildingSpecs;

// =========================================================================
// 견적 품목 & 견적 헤더 (estimate_items, estimate_headers)
// =========================================================================
export interface EstimateItem {
  id: string;
  code?: string; // 3장 표준 코드 (예: APT-FLR-FIN-07)
  costGroup?: CostGroup; // A_WORK | B_SAFETY | C_PERMIT | D_WASTE
  category: string;
  name: string;
  spec: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  costUnit?: number; // 내부 원가 단가 (고객용 비노출)
  costAmount?: number; // 내부 원가 합계
  isConfirmed?: boolean; // false면 "확인 필요" -> 발행 차단
  isPackage?: boolean;
  isRetained?: boolean;
  wasteType?: string;
  wasteTon?: number;
  pricingBasisSnapshot?: string;
  includedScope?: string;
  excludedScope?: string;
  sourceFlag?: CostBasis | '확인필요';
  note: string;
}

export interface CrewCostInput {
  targetMarginPct: number; // 목표 마진율 (%) 예: 25
  commonLaborDays: number; // 보통인부 (172,698원)
  specialLaborDays: number; // 특별인부 (228,717원)
  foremanDays: number; // 작업반장 (218,316원)
  welderDays: number; // 용접공 (286,330원)
  scaffoldWorkerDays: number; // 비계공 (284,440원)
  equipmentCost: number;
  wasteCost: number;
  materialCost: number;
  permitCost: number;
  applyPublicIndirect: boolean; // 공공·원가 제비율 적용 여부
}

export interface Estimate {
  id: string;
  estimateNo: string; // GT-YYYY-XXXX-01
  version?: number;
  type: DemolitionType;
  demolitionScope: DemolitionScope;
  estimateMode: EstimateMode;
  areaBasis: AreaBasis;
  title: string;
  status: EstimateStatus;
  createdAt: string;
  updatedAt: string;
  validUntil: string;
  clientName: string;
  clientContact: string;
  clientType?: '임대인' | '임차인' | '중개사' | '법인' | '관리사무소';
  clientCompany: string;
  siteAddress: string;
  siteDetail?: string;
  areaPyeong: number;
  areaSqm: number;
  specs: TypeSpecs;
  walls?: WallMeasurement[];
  wallPipeCheck?: WallPipeCheck;
  salvageCredits?: SalvageCredit[];
  crewCostInput?: CrewCostInput;
  items: EstimateItem[];
  discountAmount: number;
  roundToThousand?: boolean; // 최종 총액 1,000원 단위 반올림
  vatMode: VatMode;
  // 섹션별 합계 (A~D)
  sectionAWork?: number;
  sectionBSafety?: number;
  sectionCPermit?: number;
  sectionDWaste?: number;
  salvageCreditTotal?: number;
  subtotal: number;
  supplyTotal: number;
  vatAmount: number;
  grandTotal: number;
  // 내부 원가/손익 (고객용 비노출)
  costTotal?: number;
  costRatePct?: number;
  marginAmount?: number;
  estimatedWasteTon?: number;
  // 경고 해결 이력 & 선택 특약 코드
  resolvedRisks?: RiskResolution[];
  selectedClauseCodes?: string[];
  terms: string;
  memo: string;
  linkedSiteId?: string;
}

// =========================================================================
// 현장 관리 (Site)
// =========================================================================
export interface SiteTask {
  id: string;
  phase: string;
  title: string;
  done: boolean;
  dueDate: string;
  note: string;
}

export interface DailyLog {
  id: string;
  date: string;
  weather: string;
  workersCount: number;
  equipment: string;
  wasteTonsOut?: number;
  workSummary: string;
  issues: string;
}

export type WasteCategory =
  | '혼합건설폐기물'
  | '건설폐재류(벽돌·토사)'
  | '폐콘크리트(순수)'
  | '불연성(타일·몰탈)'
  | '폐석고보드·판넬'
  | '폐목재'
  | '고철/비철(유가물)'
  | '지정폐기물(석면)'
  | '사업장생활폐기물';

export interface WasteRecord {
  id: string;
  date: string;
  category: WasteCategory | string;
  truckSize: string; // 1톤, 2.5톤, 5톤, 15톤, 25톤
  truckCount: number;
  tonnage: number;
  disposalSite: string;
  cost: number;
  allbaroNo: string;
  confirmAttached?: boolean;
  note: string;
}

export type ExpenseCategory =
  | '인건비'
  | '장비대'
  | '폐기물처리'
  | '자재/보양'
  | '식대/유류'
  | '인허가/민원'
  | '외주/기타';

export interface ExpenseRecord {
  id: string;
  date: string;
  category: ExpenseCategory;
  description: string;
  vendor: string;
  amount: number;
  paid: boolean;
  note: string;
}

export type PaymentStage = '계약금' | '중도금' | '잔금' | '추가공사' | '기타';

export interface PaymentRecord {
  id: string;
  date: string;
  stage: PaymentStage;
  amount: number;
  status: 'scheduled' | 'received';
  method: string;
  taxInvoiceNo?: string;
  note: string;
}

export interface Site {
  id: string;
  siteCode: string;
  estimateId?: string;
  complexId?: string;
  type: DemolitionType;
  demolitionScope?: DemolitionScope;
  name: string;
  address: string;
  clientName: string;
  clientContact: string;
  clientCompany: string;
  managerName: string;
  status: SiteStatus;
  startDate: string;
  endDate: string;
  areaPyeong: number;
  contractSupplyAmount: number;
  contractVatAmount: number;
  contractTotalAmount: number;
  tasks: SiteTask[];
  dailyLogs: DailyLog[];
  wastes: WasteRecord[];
  expenses: ExpenseRecord[];
  payments: PaymentRecord[];
  changeOrders?: ChangeOrder[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

// =========================================================================
// 2-5. 단가 마스터 — 산정 기준 6요소 필수 (unit_price_master)
// =========================================================================
export interface UnitPriceItem {
  id: string;
  code: string; // 예: APT-FLR-FIN-07, WALL-MSN-01, COM-FULL-035, BLD-SAFE-01
  type: DemolitionType | 'common' | 'wall';
  scopeGroup?: 'FULL' | 'PARTIAL' | 'NA';
  costGroup: CostGroup;
  category: string;
  name: string;
  spec: string;
  // ①~⑥ 산정 기준 6요소 필수
  unit: string; // ① 측정 단위
  pricingBasis: string; // ② 산정 공식
  includedScope: string; // ③ 기본 포함 범위
  excludedScope: string; // ④ 제외·별도 정산
  laborWasteBasis: string; // ⑤ 품수·폐기물 근거
  adjustmentTriggers: string; // ⑥ 할증·할인·최소금액 발동 조건
  // 단가·출처·확인 여부
  minPrice?: number;
  defaultUnitPrice: number; // typical
  maxPrice?: number;
  priceRange?: string;
  costBasis: CostBasis;
  sourceName: string;
  sourceDate: string; // YYYY-MM-DD (180일 경과 시 재확인 배너)
  isConfirmed: boolean; // false면 "확인 필요" 빨간 하이라이트 + 발행 차단
  includesWaste?: boolean;
  wasteType?: string;
  wasteTonPerUnit?: number;
  defaultQty?: number;
  note?: string;
}

export interface CompanySettings {
  companyName: string;
  shortName?: string;
  region?: string;
  businessDesc?: string;
  ceoName: string;
  businessNumber: string;
  phone: string;
  mobile: string;
  email: string;
  address: string;
  bankInfo: string;
  footerText?: string;
  defaultTerms: string;
}

export interface ErpDatabase {
  version: number;
  unitPriceCatalogVersion?: number;
  company: CompanySettings;
  apartmentComplexes: ApartmentComplex[];
  unitPrices: UnitPriceItem[];
  estimates: Estimate[];
  sites: Site[];
  auditLogs: AuditLog[];
}

export const DEMOLITION_TYPE_LABELS: Record<DemolitionType, string> = {
  commercial: '상가 철거',
  apartment: '아파트 세대 철거',
  building: '건물 전체 해체',
};

export const DEMOLITION_SCOPE_LABELS: Record<DemolitionScope, string> = {
  FULL: '완전철거 (올철거)',
  PARTIAL: '부분철거 (지정구역)',
};

export const COM_SUBTYPE_LABELS: Record<ComSubtype, string> = {
  FULL_CLEAR: '완전철거 (철거만)',
  FULL_RESTORE: '완전철거 + 원상복구 마감',
  PARTIAL_REMODEL: '부분철거 (리모델링·일부구역)',
};

export const ESTIMATE_MODE_LABELS: Record<EstimateMode, string> = {
  PACKAGE: '평당 패키지',
  ITEMIZED: '품목·물량 실비',
  CREW_COST: '투입 품수(원가 기반)',
  HYBRID: '혼합 (패키지+실비 교차검증)',
};

export const COST_GROUP_LABELS: Record<CostGroup, string> = {
  A_WORK: 'A. 철거 공사비',
  B_SAFETY: 'B. 방호·가설·안전비',
  C_PERMIT: 'C. 인허가·계획서·감리비',
  D_WASTE: 'D. 폐기물 처리비',
};

export const ESTIMATE_STATUS_LABELS: Record<EstimateStatus, string> = {
  draft: '초안(작성중)',
  sent: '발행완료',
  confirmed: '수락(계약확정)',
  cancelled: '보류/무효',
};

export const SITE_STATUS_LABELS: Record<SiteStatus, string> = {
  scheduled: '착공예정',
  in_progress: '시공중',
  inspection: '검수/마감',
  completed: '준공완료',
  on_hold: '보류',
};

// =========================================================================
// AI 현장 메모/카톡 자동 견적 초안 응답 타입
// =========================================================================
export interface AiEstimateItemDraft {
  code: string;
  qty: number;
  note: string;
}

export interface AiEstimateDraftResult {
  type: DemolitionType;
  demolitionScope: DemolitionScope;
  siteName: string;
  areaPyeong: number;
  floor: string;
  isNightWork: boolean;
  hasElevator: 'freight' | 'passenger' | 'none';
  items: AiEstimateItemDraft[];
  missingInfo: string[];
}
