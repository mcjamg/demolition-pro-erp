import type {
  ApartmentComplex,
  ApartmentSpecs,
  BuildingSpecs,
  CommercialSpecs,
  Estimate,
  RiskFlag,
  UnitPriceItem,
} from '../types/erp';

/**
 * 2-5. 단가 마스터 산정 기준 6요소 검증 (V-03)
 */
export function validateUnitPriceSixFactors(u: Partial<UnitPriceItem>): string[] {
  const missing: string[] = [];
  if (!u.unit?.trim()) missing.push('① 측정 단위');
  if (!u.pricingBasis?.trim()) missing.push('② 산정 공식');
  if (!u.includedScope?.trim()) missing.push('③ 기본 포함 범위');
  if (!u.excludedScope?.trim()) missing.push('④ 제외·별도 정산');
  if (!u.laborWasteBasis?.trim()) missing.push('⑤ 품수·폐기물 근거');
  if (!u.adjustmentTriggers?.trim()) missing.push('⑥ 할증·최소 트리거');
  return missing;
}

/**
 * 0-2 & V-17. 단가 기준일이 180일 경과했는지 판정
 */
export function isPriceOutdated(sourceDate?: string, referenceDateISO?: string): boolean {
  if (!sourceDate) return true;
  const src = new Date(sourceDate).getTime();
  const ref = referenceDateISO ? new Date(referenceDateISO).getTime() : Date.now();
  if (!Number.isFinite(src) || !Number.isFinite(ref)) return false;
  const diffDays = (ref - src) / (1000 * 60 * 60 * 24);
  return diffDays > 180;
}

/**
 * 6장 & 8-3장. 법규·인허가·안전 위험 자동 판정 및 필수 특약 추천 엔진
 */
export function evaluateLegalAndRiskRules(
  estimate: Estimate,
  complex?: ApartmentComplex | null
): {
  flags: RiskFlag[];
  recommendedClauseCodes: string[];
  validationErrors: string[];
  unconfirmedItemCount: number;
  unresolvedBlockFlags: RiskFlag[];
} {
  const flags: RiskFlag[] = [];
  const clauses = new Set<string>(['CL-01', 'CL-22', 'CL-23', 'CL-24', 'CL-25']);
  const validationErrors: string[] = [];

  const pushFlag = (f: RiskFlag) => {
    if (!flags.some((x) => x.code === f.code)) {
      flags.push(f);
    }
    f.clauseCodes?.forEach((c) => clauses.add(c));
  };

  // --- V-01: 수량 <= 0 체크 ---
  const invalidQtyItems = estimate.items.filter((i) => !i.isRetained && Number(i.quantity) <= 0);
  if (invalidQtyItems.length > 0) {
    validationErrors.push(`V-01: 수량이 0 이하인 품목이 ${invalidQtyItems.length}건 있습니다.`);
  }

  // --- V-04: 확인 필요(isConfirmed=false) 단가 포함 여부 ---
  const unconfirmedItems = estimate.items.filter((i) => i.isConfirmed === false);
  if (unconfirmedItems.length > 0) {
    pushFlag({
      code: 'V-04',
      severity: 'BLOCK',
      procedure: '단가 확정',
      message: `확인 필요 단가 ${unconfirmedItems.length}건 포함(${unconfirmedItems
        .map((i) => i.code || i.name)
        .slice(0, 3)
        .join(', ')}). 관리자 확인·단가 입력 전까지 견적서 '초안'만 허용되며 발행이 차단됩니다.`,
      clauseCodes: ['CL-21'],
    });
  }

  // --- V-05: PARTIAL에서 평당 패키지 모드 차단 ---
  if (
    estimate.demolitionScope === 'PARTIAL' &&
    (estimate.estimateMode === 'PACKAGE' || estimate.estimateMode === 'HYBRID')
  ) {
    validationErrors.push(
      'V-05: 부분철거(PARTIAL)에서는 평당 패키지(PACKAGE/HYBRID) 계산을 사용할 수 없습니다. 품목·물량 실비(ITEMIZED) 모드로 전환하세요.'
    );
  }

  // --- V-02: 유가물 공제 50% 초과 오류 ---
  const salvageTotal = (estimate.salvageCredits || [])
    .filter((s) => s.applied)
    .reduce((sum, s) => sum + (s.creditAmount || 0), 0);
  const preCreditSupply = (estimate.supplyTotal || 0) + salvageTotal;
  if (salvageTotal > 0) {
    clauses.add('CL-07');
    if (preCreditSupply > 0 && salvageTotal > preCreditSupply * 0.5) {
      validationErrors.push(
        'V-02: 유가물 매입 공제액이 공제 전 공급가액의 50%를 초과했습니다. 예상 중량·단가를 재확인하세요.'
      );
    }
  }

  // --- 벽체 공통 모듈 경고 (WARN-WALL-01 ~ 06) ---
  const walls = estimate.walls || [];
  if (walls.length > 0) {
    const hasLoadBearing = walls.some((w) => w.isLoadBearing);
    if (hasLoadBearing) {
      pushFlag({
        code: 'WARN-WALL-01',
        lawName: '건축물관리법·공동주택관리법',
        procedure: '구조검토 + 행위허가',
        requiredDocs: ['구조기술사 구조검토서', '관할 구청 행위허가서'],
        severity: 'BLOCK',
        message:
          '내력벽·구조부 철거 표시됨: 구조기술사 구조검토 및 구청·관리사무소 행위허가 확인 전 견적 확정·착공이 차단됩니다.',
        clauseCodes: ['CL-18'],
      });
    }

    const pipe = estimate.wallPipeCheck;
    const allPipesChecked = Boolean(
      pipe &&
        pipe.electricityChecked &&
        pipe.communicationChecked &&
        pipe.waterChecked &&
        pipe.gasChecked &&
        pipe.fireChecked
    );
    if (!allPipesChecked) {
      pushFlag({
        code: 'WARN-WALL-03',
        procedure: '매립 배관 5종 사전 확인',
        requiredDocs: ['전기·통신·수도·가스·소방 5종 확인 체크'],
        severity: 'BLOCK',
        message:
          '벽체 내부 매립 배관 5종(전기·통신·수도·가스·소방) 확인이 미완료 상태입니다. 5종 모두 확인 체크 전 착공 불가.',
        clauseCodes: ['CL-05'],
      });
    }

    if (walls.some((w) => w.wallMethod === '컷팅' || w.wallMaterial === '철근콘크리트')) {
      pushFlag({
        code: 'WARN-WALL-02',
        procedure: '습식 슬러리 수거 · 인접벽 크랙 사진',
        severity: 'WARN',
        message:
          '조적·RC 습식/컷팅 공법 포함: 슬러리(오수) 수거·처리 및 분진·진동 대비 인접벽 크랙 사전·사후 사진 촬영이 필수입니다.',
        clauseCodes: ['CL-12', 'CL-16'],
      });
    }

    if (walls.some((w) => w.wallMaterial === '특수')) {
      pushFlag({
        code: 'WARN-WALL-05',
        procedure: '특수 벽체(옹벽·방화구획) 협의',
        severity: 'WARN',
        message:
          '특수 벽체(방화구획·옹벽 등): 방화구획은 소방서 협의·복구, 옹벽·지하외벽은 토압·방수 보강 및 구조검토가 필수입니다.',
        clauseCodes: ['CL-18'],
      });
    }
  }

  // --- 폐기물 10톤 이상 올바로 전자인계서 (LEG-019) ---
  if ((estimate.estimatedWasteTon || 0) >= 10) {
    pushFlag({
      code: 'LEG-019',
      lawName: '건설폐기물법 제18·32조',
      procedure: '올바로시스템 전자인계서·실적보고',
      requiredDocs: ['올바로 전자인계서', '폐기물 처리확인서', '대장 2년 보존'],
      agency: '환경부 올바로',
      severity: 'WARN',
      message: `예상 폐기물 ${(estimate.estimatedWasteTon || 0).toFixed(1)}톤(10톤 이상): 올바로 전자인계서 작성 및 준공 후 15일 내 실적보고 필수(미이행 300만원 과태료).`,
      clauseCodes: ['CL-26'],
    });
  }

  // =========================================================================
  // 1) 아파트 (APT) 전용 규칙
  // =========================================================================
  if (estimate.type === 'apartment') {
    const s = estimate.specs as ApartmentSpecs;
    clauses.add('CL-09');
    clauses.add('CL-16');

    if (estimate.demolitionScope === 'PARTIAL') {
      clauses.add('CL-02');
      if (s.bathroomCount > 0 && s.bathScope === 'partial') {
        pushFlag({
          code: 'WARN-PART-BATH-01',
          procedure: '욕실 부분철거 방수·경계부 주의',
          severity: 'WARN',
          message:
            '욕실 부분철거: 기존 방수층 파손 시 재시공 별도 정산, 경계부 타일 깨짐 보수 별도, 최소 출동비·최소 폐기물비 적용 특약 필수.',
          clauseCodes: ['CL-02'],
        });
      }
    }

    // V-07: 단지 마스터 미연결 안내
    if (!s.complexId) {
      pushFlag({
        code: 'V-07',
        procedure: '아파트 단지 마스터 연결',
        severity: 'WARN',
        message:
          '아파트 단지 마스터가 연결되지 않았습니다. 단지를 선택(또는 신규 등록)하면 보양 규정·예치금·소음시간·난이도 계수가 자동 반영됩니다.',
        clauseCodes: ['CL-09', 'CL-15'],
      });
    }

    // 관리사무소 공사신고·동의서 (LEG-028)
    pushFlag({
      code: 'LEG-028',
      lawName: '단지 관리규약',
      procedure: '관리사무소 공사신고·입주민 동의서·보양',
      requiredDocs: ['공사신고서', '입주민 동의서', '보양 완료 사진'],
      agency: '아파트 관리사무소',
      severity: 'WARN',
      message: complex
        ? `[${complex.complexName}] 보양 규정: ${complex.elevatorProtectRule}, 예치금: ${(complex.elevatorDeposit || 0).toLocaleString()}원, 소음 허용: 평일 ${complex.noiseHours.weekday}.`
        : '아파트 인테리어 철거는 관리사무소 공사신고·입주민 동의서·승강기 보양 규정을 사전 확인하세요.',
      clauseCodes: ['CL-09', 'CL-15'],
    });

    // 구축(2000년 이전) 경고
    const builtYear = complex?.builtYear || s.builtYear || 2005;
    if (builtYear <= 2000) {
      pushFlag({
        code: 'WARN-APT-OLD',
        procedure: '구축 아파트 덧방·배관 확인',
        severity: 'WARN',
        message: `구축(${builtYear}년 준공): 바닥 마루·타일 덧방 2겹 이상 및 노후 동관/XL 배관 가능성 높음. 단면 실사 사진 및 L3·L4 검토 필요.`,
        clauseCodes: ['CL-16', 'CL-17'],
      });
    }

    if (builtYear < 2009 && (s.flooringType.includes('데코') || s.ceilingType.includes('텍스'))) {
      pushFlag({
        code: 'WARN-L4-02',
        lawName: '산업안전보건법 제119조',
        procedure: '2009년 이전 비닐타일·텍스 석면 확인',
        severity: 'WARN',
        message: '2009년 이전 건물의 비닐계 바닥타일(아스타일)·텍스는 석면 함유 여부를 착공 전 확인해야 합니다.',
        clauseCodes: ['CL-08'],
      });
    }

    // 무승강기 계단 운반
    if (s.accessMethod === 'stairs') {
      pushFlag({
        code: 'ADJ-004',
        procedure: '무승강기 계단 운반',
        severity: 'WARN',
        message: `엘리베이터 미사용(${s.floor}층): 계단 운반비 층당 50,000원((층수-1)×5만) 적용 및 반출 인력 증가.`,
        clauseCodes: ['CL-09', 'CL-10'],
      });
    }

    // 거주 중
    if (s.occupancyStatus === '거주중') {
      clauses.add('CL-13');
    }

    // 바닥 깊이 L3 / L4 전용 경고
    if (s.floorDepthLevel === 'L3' || s.floorDepthLevel === 'L4') {
      clauses.add('CL-17');
      if (!s.downstairsPhotoChecked) {
        pushFlag({
          code: 'WARN-L3-01',
          procedure: '아랫집 천장 사전 사진 촬영 (V-12)',
          requiredDocs: ['아랫집 천장 착공 전 사진'],
          severity: 'BLOCK',
          message:
            'L3·L4(방통·보일러배관·기포) 철거는 아랫집 누수·진동·천장 균열 분쟁 방지를 위해 착공 전 아랫집 천장 사진 확인이 필수입니다.',
          clauseCodes: ['CL-17'],
        });
      }
      if (!s.embeddedPipeChecked) {
        pushFlag({
          code: 'WARN-L3-03',
          procedure: '매립 배관·전선 위치 확인',
          severity: 'BLOCK',
          message:
            'L3·L4 철거 전 바닥 매립 전기 CD관·통신·급수·오수 배관 위치 확인 체크가 필요합니다(슬래브·배관 손상 금지).',
          clauseCodes: ['CL-17'],
        });
      }
      if (!s.boilerShutoffChecked) {
        pushFlag({
          code: 'WARN-L3-04',
          procedure: '난방수 차단·배수·분배기 잠금',
          severity: 'WARN',
          message: '보일러 정지, 난방수 배수 완료 및 분배기 밸브 잠금 사진 보관이 필요합니다.',
          clauseCodes: ['CL-17'],
        });
      }
      pushFlag({
        code: 'LEG-023',
        lawName: '공동주택관리법',
        procedure: '관리주체 동의·행위신고 확인',
        severity: 'WARN',
        message:
          '바닥 방통·난방배관 변경은 관리주체 동의·행위신고 대상 여부를 관리사무소에 사전 확인해야 합니다.',
        clauseCodes: ['CL-17', 'CL-18'],
      });
    }

    if (s.floorLayers >= 3) {
      pushFlag({
        code: 'V-15',
        procedure: '바닥 덧방 3겹 이상 계수 확인',
        severity: 'WARN',
        message: '바닥 덧방 3겹 이상 감지: 단면 사진 증빙 및 덧방 계수(×1.6~2.0) 반영 여부를 확인하세요.',
        clauseCodes: ['CL-16'],
      });
    }
  }

  // =========================================================================
  // 2) 상가·사무실 (COM) 전용 규칙
  // =========================================================================
  if (estimate.type === 'commercial') {
    const s = estimate.specs as CommercialSpecs;

    if (s.comSubtype === 'FULL_RESTORE') {
      clauses.add('CL-03');
      clauses.add('CL-04');
    } else if (s.comSubtype === 'FULL_CLEAR') {
      clauses.add('CL-03');
    }

    if (estimate.demolitionScope === 'PARTIAL' || s.comSubtype === 'PARTIAL_REMODEL') {
      clauses.add('CL-02');
      clauses.add('CL-05');
      if (s.adjacentBusinessYn) {
        pushFlag({
          code: 'WARN-COM-PART-01',
          procedure: '인접 영업점·공용부 소음·분진 대응',
          severity: 'WARN',
          message:
            '인접 영업점·공용부 접함: 작업시간 사전 협의, 먼지 차단막·지퍼도어 보양, 사전 안내문 부착 필수.',
          clauseCodes: ['CL-14'],
        });
      }
      if ((s.retainedEquipmentCount || 0) > 0) {
        pushFlag({
          code: 'WARN-COM-PART-02',
          procedure: '존치 설비 보호·배상 한도 특약',
          severity: 'WARN',
          message: `존치 설비 ${s.retainedEquipmentCount}개소(전기·소방·스프링클러·급배수·에어컨): 보호 케이스·차단 태그·사진 보관 및 CL-05 손상 한도 특약 필수.`,
          clauseCodes: ['CL-05'],
        });
      }
      pushFlag({
        code: 'WARN-COM-PART-03',
        procedure: '경계면 재마감 별도 정산',
        severity: 'WARN',
        message: '존치 마감재 경계부 컷팅·타일 깨짐·재마감은 별도 정산(CL-02) 조건을 견적서에 명시하세요.',
        clauseCodes: ['CL-02'],
      });
    }

    if (s.occupancyStatus === '영업중' || s.occupancyStatus === '일부영업') {
      pushFlag({
        code: 'WARN-COM-PART-05',
        procedure: '영업 중 작업·소음·동선 협의',
        severity: 'WARN',
        message: '영업 중(일부영업) 현장: 야간·주말 할증, 소음 허용 시간 및 양중 동선 제한 확인 필수.',
        clauseCodes: ['CL-14', 'CL-15'],
      });
    }

    if (s.workTime === 'night' || s.workTime === 'weekend') {
      clauses.add('CL-15');
    }

    if (s.gasYn) {
      pushFlag({
        code: 'WARN-COM-GAS',
        procedure: '도시가스 차단·폐관 확인',
        severity: 'WARN',
        message: '가스 사용 매장: 도시가스사 사전 차단·폐관 확인 후 주방 설비 철거를 진행하세요.',
        clauseCodes: ['CL-05'],
      });
    }

    if (s.builtYear > 0 && s.builtYear < 2009 && estimate.areaSqm >= 50 && s.ceilingType.includes('텍스')) {
      pushFlag({
        code: 'LEG-011',
        lawName: '산업안전보건법 제119조·시행령 제89조',
        procedure: '기관 석면 사전조사 (비주택 50㎡ 이상)',
        requiredDocs: ['지정 석면조사기관 조사결과서'],
        leadDays: '3~7일',
        agency: '지정 석면조사기관',
        severity: 'BLOCK',
        message:
          '2009년 이전 비주택 상가(50㎡ 이상) + 텍스 천장: 지정 기관 석면 사전조사(3~7일) 완료 전 착공이 법적으로 금지됩니다(미조사 시 500만원 이하 과태료).',
        clauseCodes: ['CL-08'],
      });
    }

    if (s.smallBizClosureYn) {
      clauses.add('CL-28');
      pushFlag({
        code: 'ADJ-018',
        procedure: '소상공인 희망리턴패키지 폐업 철거비 지원 참고',
        severity: 'INFO',
        message: `폐업 소상공인 점포철거비 지원 참고: 3.3㎡당 20만원·최대 600만원(부가세 제외). 철거 전·후 사진 및 세금계산서·이체확인증 필수!`,
        clauseCodes: ['CL-28'],
      });
    }

    if ((s.regionDistanceKm || 0) > 30) {
      clauses.add('CL-20');
    }
  }

  // =========================================================================
  // 3) 건물 전체 해체 (BLD) 전용 규칙 — 건축물관리법·산안법·환경법·도로법
  // =========================================================================
  if (estimate.type === 'building') {
    const s = estimate.specs as BuildingSpecs;
    clauses.add('CL-06');
    const totalFloors = (s.floorsAbove || 0) + (s.floorsBelow || 0);
    const totalSqm = estimate.areaSqm || (s.totalAreaPyeong || estimate.areaPyeong) * 3.3;

    // LEG-001 ~ LEG-003: 해체신고 vs 해체허가
    const meetsReportCriteria = totalSqm < 500 && (s.heightM || 0) < 12 && totalFloors <= 3;
    const isPermitRequired = !meetsReportCriteria || s.nearTransitOrWideRoad;

    if (isPermitRequired) {
      pushFlag({
        code: s.nearTransitOrWideRoad && meetsReportCriteria ? 'LEG-003' : 'LEG-002',
        lawName: '건축물관리법 제30조①②',
        procedure: '해체허가 + 건축위원회 심의 + 감리자 지정',
        requiredDocs: ['해체허가신청서', '해체계획서(건축사·기술사 작성)', '감리계약서', '착공신고서'],
        leadDays: '15~30일+ (심의 회차별)',
        agency: '관할 시·군·구청 건축과',
        severity: 'BLOCK',
        message: s.nearTransitOrWideRoad && meetsReportCriteria
          ? '규모는 신고 대상이나 주변 버스정류장·횡단보도·조례 도로 인접으로 해체허가 전환 대상입니다. 구청 조례 확인 및 해체허가·감리 지정 전 착공 불가.'
          : `연면적 ${totalSqm.toFixed(0)}㎡ / 높이 ${s.heightM}m / 총 ${totalFloors}개 층 → 해체허가 대상(500㎡↑·12m↑·4층↑ 중 해당). 해체계획서 작성·건축위원회 심의·감리자 지정 전 착공 차단.`,
        clauseCodes: ['CL-06'],
      });

      pushFlag({
        code: 'LEG-006',
        lawName: '건축물관리법 시행령 제22조',
        procedure: `해체공사 감리자 지정 (${totalSqm >= 3000 ? '2명' : '1명'})`,
        requiredDocs: ['구청 지정 감리계약서'],
        agency: '관할 시·군·구청',
        severity: 'WARN',
        message: `해체허가 대상: 구청 지정 해체감리원(${totalSqm >= 3000 ? '3,000㎡↑ 2명' : '3,000㎡ 미만 1명'}) 계약 및 감리비 별도 섹션(C) 계상 필수.`,
        clauseCodes: ['CL-06'],
      });
    } else {
      pushFlag({
        code: 'LEG-001',
        lawName: '건축물관리법 제30조①',
        procedure: '해체신고 (허가로 갈음)',
        requiredDocs: ['해체신고서', '해체계획서(건축사·기술사 검토·서명)', '가시설 구조검토서'],
        leadDays: '7~14일',
        agency: '관할 시·군·구청 건축과',
        severity: 'WARN',
        message: `연면적 ${totalSqm.toFixed(0)}㎡(<500㎡)·높이 ${s.heightM}m(<12m)·${totalFloors}개 층(≤3층) → 해체신고 대상. 단, 구청 조례(도로·유동인구)에 따라 허가 전환 여부를 반드시 확인하세요.`,
        clauseCodes: ['CL-06'],
      });
    }

    // LEG-005: 10톤 이상 장비 탑재
    if (s.heavyEquipmentOnRoof) {
      pushFlag({
        code: 'LEG-005',
        lawName: '건축물관리법 시행령 제21조⑥',
        procedure: '국토안전관리원 해체계획서 검토 + 잭서포트 보강',
        requiredDocs: ['해체계획서', '슬래브 구조검토서'],
        leadDays: '14~30일',
        agency: '국토안전관리원',
        severity: 'BLOCK',
        message: '10톤 이상 장비 건축물 탑재: 국토안전관리원 해체계획서 검토(14~30일) 및 하부 층 잭서포트 구조보강이 필수입니다.',
        clauseCodes: ['CL-06'],
      });
    }

    // LEG-011 / LEG-012 / LEG-013: 석면 사전조사 및 해체 신고
    const asbestosThreshold = s.isResidential ? 200 : 50;
    const needsAgencyAsbestosSurvey = totalSqm >= asbestosThreshold;
    if (needsAgencyAsbestosSurvey && !s.asbestosSurveyDone) {
      pushFlag({
        code: 'LEG-011',
        lawName: '산업안전보건법 제119조·시행령 제89조',
        procedure: '기관 석면 사전조사',
        requiredDocs: ['석면조사결과서'],
        leadDays: '3~7일',
        agency: '지정 석면조사기관',
        severity: 'BLOCK',
        message: `${s.isResidential ? '주택 200㎡ 이상' : '비주택 50㎡ 이상'}(${totalSqm.toFixed(0)}㎡): 지정 기관 석면 사전조사 완료 전 착공이 금지됩니다.`,
        clauseCodes: ['CL-08'],
      });
    }
    if (s.asbestosPresent) {
      pushFlag({
        code: 'LEG-012',
        lawName: '산업안전보건법 제122조·시행령 제94조',
        procedure: '등록 석면해체업자 해체 + 작업 7일 전 노동관서 신고',
        requiredDocs: ['석면해체·제거 신고서', '작업계획서', '석면조사결과서', '공기농도(0.01개/㎤↓) 측정보고서'],
        leadDays: '작업 시작 7일 전 신고',
        agency: '지방고용노동관서',
        severity: 'BLOCK',
        message:
          '석면 함유 자재 확인됨: 등록 석면해체·제거업자 시공, 작업 7일 전 노동관서 신고, 지정폐기물 전용처리, 완료 후 공기농도 0.01개/㎤ 이하 측정 필수.',
        clauseCodes: ['CL-08'],
      });
    }

    // LEG-015 / LEG-016: 비산먼지 & 특정공사 (연면적 3,000㎡ 이상)
    if (totalSqm >= 3000) {
      pushFlag({
        code: 'LEG-015',
        lawName: '대기환경보전법 별표 13 · 소음진동관리법 제22조',
        procedure: '비산먼지 발생사업 신고 + 특정공사 사전신고',
        requiredDocs: ['비산먼지 신고서', '특정공사 사전신고서', '방음·방진시설 도면'],
        leadDays: '착공 전',
        agency: '구청 환경부서',
        severity: 'WARN',
        message: '해체 연면적 3,000㎡ 이상: 비산먼지 발생사업 신고 및 별표 9 장비 5일 이상 사용 시 특정공사 사전신고 대상입니다.',
        clauseCodes: ['CL-06'],
      });
    }

    // LEG-017: 도로점용허가
    if (s.roadOccupancyYn) {
      pushFlag({
        code: 'LEG-017',
        lawName: '도로법 제61조',
        procedure: '도로점용허가 (구청 도로관리청)',
        requiredDocs: ['도로점용허가 신청서', '점용 설계도면'],
        leadDays: '일시 3일 · 일반 5~7일',
        agency: '구청 도로관리청',
        severity: 'WARN',
        message: '가설울타리·장비의 보도·차도 점용: 도로점용허가(수수료 1,000원·점용료 400원/㎡/일) 및 보행자 안전통로·신호수 배치 필수.',
        clauseCodes: ['CL-11'],
      });
    }

    // LEG-021 / WARN-BLD-03: 지하층·굴착 10m 이상 / 높이 31m 이상
    if (s.floorsBelow > 0 || (s.excavationDepthM || 0) >= 10 || (s.heightM || 0) >= 31 || totalSqm >= 30000) {
      const isHazardousPlan = (s.excavationDepthM || 0) >= 10 || (s.heightM || 0) >= 31 || totalSqm >= 30000;
      pushFlag({
        code: isHazardousPlan ? 'LEG-021' : 'WARN-BLD-03',
        lawName: '산업안전보건법 제42조',
        procedure: isHazardousPlan ? '유해위험방지계획서 + 흙막이 설계·계측' : '지하층 흙막이·양수·되메우기 검토',
        requiredDocs: ['흙막이 구조계산서', '지반조사·계측계획', ...(isHazardousPlan ? ['유해위험방지계획서'] : [])],
        agency: isHazardousPlan ? '한국산업안전보건공단' : '구조기술사',
        severity: isHazardousPlan ? 'BLOCK' : 'WARN',
        message: isHazardousPlan
          ? '굴착 깊이 10m↑ 또는 높이 31m↑: 착공 전일까지 안전보건공단 유해위험방지계획서 제출 및 흙막이·계측 필수.'
          : `지하 ${s.floorsBelow}층 포함: 흙막이(CIP/H파일)·지하수 양수·계측·되메우기 비용을 별도 검토하세요.`,
        clauseCodes: ['CL-06', 'CL-12'],
      });
    }

    // WARN-BLD-07: 인접 건물 5m 이내
    if (s.adjacentBuildingWithin5m) {
      pushFlag({
        code: 'WARN-BLD-07',
        procedure: '인접 건물 균열 사전·사후 조사',
        severity: 'WARN',
        message: '인접 건물 5m 이내 밀집 현장: 착공 전 인접 건물 균열 사진·조사 보고서 및 RPP 방음벽·방진망 강화 필수.',
        clauseCodes: ['CL-12'],
      });
    }

    // 지장물 폐전 및 완료·멸실 신고 안내
    pushFlag({
      code: 'LEG-008',
      lawName: '건축물관리법 시행규칙 제16·17조',
      procedure: '지장물 폐전 → 착공신고 → 해체완료신고 → 멸실신고',
      requiredDocs: ['한전·가스·수도·통신 폐전 확인', '감리완료보고서', '건설폐기물 처리확인서'],
      leadDays: '폐전 3~14일 / 완료·멸실 4일',
      agency: '관할 구청 · 세움터',
      severity: 'INFO',
      message: '착공 전 지장물(전기·가스·수도·통신) 차단 및 완료 후 폐기물 처리확인서 첨부하여 해체완료·멸실신고(4일)를 진행합니다.',
      clauseCodes: ['CL-06', 'CL-26'],
    });
  }

  const resolvedSet = new Set((estimate.resolvedRisks || []).map((r) => r.code));
  const unresolvedBlockFlags = flags.filter(
    (f) => f.severity === 'BLOCK' && !resolvedSet.has(f.code)
  );

  return {
    flags,
    recommendedClauseCodes: Array.from(clauses),
    validationErrors,
    unconfirmedItemCount: unconfirmedItems.length,
    unresolvedBlockFlags,
  };
}
