import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Building2,
  Calculator,
  Check,
  Copy,
  Home,
  Layers,
  Lock,
  Plus,
  Printer,
  Save,
  Search,
  Sparkles,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ApartmentComplex,
  ApartmentSpecs,
  AreaBasis,
  AuditLog,
  BuildingSpecs,
  CommercialSpecs,
  CompanySettings,
  ComSubtype,
  CostGroup,
  CrewCostInput,
  DemolitionScope,
  DemolitionType,
  Estimate,
  EstimateItem,
  EstimateMode,
  EstimateStatus,
  FloorDepthLevel,
  RiskResolution,
  SalvageCredit,
  SinkCountertop,
  SinkShape,
  UnitPriceItem,
  VatMode,
  WallMeasurement,
  WallPipeCheck,
} from '../types/erp';
import {
  COM_SUBTYPE_LABELS,
  COST_GROUP_LABELS,
  DEMOLITION_SCOPE_LABELS,
  DEMOLITION_TYPE_LABELS,
  ESTIMATE_MODE_LABELS,
  ESTIMATE_STATUS_LABELS,
} from '../types/erp';
import { ESTIMATE_PRESETS } from '../data/unitPricesMaster';
import { COM_PACKAGE_RATES } from '../data/erpRulesMaster';
import {
  addDaysISO,
  buildItemsFromPreset,
  calcFloorDepthWasteTon,
  calculateSinkJa,
  convertWasteTon,
  estimateDefaultQtyForItem,
  formatKRW,
  formatNum,
  generateSmartItems,
  getDefaultCrewCostInput,
  getDefaultSpecs,
  pyeongToSqm,
  recalcEstimateTotals,
  sqmToPyeong,
  todayISO,
  uid,
  unitPriceToEstimateItem,
} from '../utils/calculations';
import { evaluateLegalAndRiskRules } from '../utils/rulesEngine';
import {
  createResolution,
  CrewCostPanel,
  RiskAndClausePanel,
  SalvagePanel,
  WallModulePanel,
} from './EstimateModules';

interface EstimateEditorProps {
  initialEstimate?: Estimate | null;
  defaultType?: DemolitionType;
  nextEstimateNo: string;
  unitPrices: UnitPriceItem[];
  apartmentComplexes: ApartmentComplex[];
  company: CompanySettings;
  onOpenAiModal?: () => void;
  onSave: (estimate: Estimate, newAuditLogs?: AuditLog[]) => void;
  onSaveAndPrint: (estimate: Estimate, newAuditLogs?: AuditLog[]) => void;
  onCancel: () => void;
}

export const EstimateEditor: React.FC<EstimateEditorProps> = ({
  initialEstimate,
  defaultType = 'commercial',
  nextEstimateNo,
  unitPrices,
  apartmentComplexes,
  company,
  onOpenAiModal,
  onSave,
  onSaveAndPrint,
  onCancel,
}) => {
  const isEditing = Boolean(initialEstimate);
  const today = todayISO();

  const [type, setType] = useState<DemolitionType>(initialEstimate?.type ?? defaultType);
  const [demolitionScope, setDemolitionScope] = useState<DemolitionScope>(
    initialEstimate?.demolitionScope ?? 'FULL'
  );
  const [estimateMode, setEstimateMode] = useState<EstimateMode>(
    initialEstimate?.estimateMode ?? (defaultType === 'commercial' ? 'HYBRID' : 'ITEMIZED')
  );
  const [areaBasis, setAreaBasis] = useState<AreaBasis>(initialEstimate?.areaBasis ?? '실측');

  const [estimateNo, setEstimateNo] = useState(initialEstimate?.estimateNo ?? nextEstimateNo);
  const [status, setStatus] = useState<EstimateStatus>(initialEstimate?.status ?? 'draft');
  const [title, setTitle] = useState(initialEstimate?.title ?? '');
  const [createdAt, setCreatedAt] = useState(initialEstimate?.createdAt ?? today);
  const [validUntil, setValidUntil] = useState(initialEstimate?.validUntil ?? addDaysISO(today, 14));

  const [clientName, setClientName] = useState(initialEstimate?.clientName ?? '');
  const [clientContact, setClientContact] = useState(initialEstimate?.clientContact ?? '');
  const [clientType, setClientType] = useState<Estimate['clientType']>(initialEstimate?.clientType ?? '임차인');
  const [clientCompany, setClientCompany] = useState(initialEstimate?.clientCompany ?? '');
  const [siteAddress, setSiteAddress] = useState(initialEstimate?.siteAddress ?? '');
  const [siteDetail, setSiteDetail] = useState(initialEstimate?.siteDetail ?? '');

  const [areaPyeong, setAreaPyeong] = useState<number>(initialEstimate?.areaPyeong ?? (defaultType === 'building' ? 120 : 25));
  const [areaSqm, setAreaSqm] = useState<number>(
    initialEstimate?.areaSqm ?? pyeongToSqm(defaultType === 'building' ? 120 : 25)
  );

  const [specs, setSpecs] = useState(initialEstimate?.specs ?? getDefaultSpecs(defaultType));
  const [walls, setWalls] = useState<WallMeasurement[]>(initialEstimate?.walls ?? []);
  const [wallPipeCheck, setWallPipeCheck] = useState<WallPipeCheck>(
    initialEstimate?.wallPipeCheck ?? {
      electricityChecked: false,
      communicationChecked: false,
      waterChecked: false,
      gasChecked: false,
      fireChecked: false,
    }
  );
  const [salvageCredits, setSalvageCredits] = useState<SalvageCredit[]>(
    initialEstimate?.salvageCredits ?? []
  );
  const [crewCostInput, setCrewCostInput] = useState<CrewCostInput>(
    initialEstimate?.crewCostInput ?? getDefaultCrewCostInput()
  );

  const [items, setItems] = useState<EstimateItem[]>(() => {
    if (initialEstimate?.items?.length) return initialEstimate.items;
    return generateSmartItems(
      defaultType,
      defaultType === 'building' ? 120 : 25,
      getDefaultSpecs(defaultType),
      unitPrices
    );
  });

  const [discountAmount, setDiscountAmount] = useState<number>(initialEstimate?.discountAmount ?? 0);
  const [roundToThousand, setRoundToThousand] = useState<boolean>(
    initialEstimate?.roundToThousand ?? false
  );
  const [vatMode, setVatMode] = useState<VatMode>(initialEstimate?.vatMode ?? 'separate');
  const [resolvedRisks, setResolvedRisks] = useState<RiskResolution[]>(
    initialEstimate?.resolvedRisks ?? []
  );
  const [pendingAuditLogs, setPendingAuditLogs] = useState<AuditLog[]>([]);
  const [selectedClauseCodes, setSelectedClauseCodes] = useState<string[]>(
    initialEstimate?.selectedClauseCodes ?? ['CL-01', 'CL-22', 'CL-23', 'CL-24']
  );
  const [terms, setTerms] = useState(initialEstimate?.terms ?? company.defaultTerms);
  const [memo, setMemo] = useState(initialEstimate?.memo ?? '');

  // Catalog Picker Modal State
  const [showCatalogModal, setShowCatalogModal] = useState(false);
  const [catalogScope, setCatalogScope] = useState<'current' | 'wall' | 'common' | 'all'>('current');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Record<string, number>>({});

  // 선택된 아파트 단지 마스터
  const selectedComplex = useMemo(() => {
    if (type !== 'apartment') return null;
    const cid = (specs as ApartmentSpecs).complexId;
    return apartmentComplexes.find((c) => c.id === cid) ?? null;
  }, [type, specs, apartmentComplexes]);

  // 합계 · 섹션별(A~D) · 원가율 · 폐기물 환산 · 교차검증
  const totals = useMemo(
    () =>
      recalcEstimateTotals(items, discountAmount, vatMode, {
        salvageCredits,
        roundToThousand,
        type,
        demolitionScope,
        areaPyeong,
        specs,
      }),
    [items, discountAmount, vatMode, salvageCredits, roundToThousand, type, demolitionScope, areaPyeong, specs]
  );

  // 법규·위험 자동 판정
  const liveEstimateSnapshot = useMemo<Estimate>(
    () => ({
      id: initialEstimate?.id ?? 'preview',
      estimateNo,
      type,
      demolitionScope,
      estimateMode,
      areaBasis,
      title,
      status,
      createdAt,
      updatedAt: todayISO(),
      validUntil,
      clientName,
      clientContact,
      clientType,
      clientCompany,
      siteAddress,
      siteDetail,
      areaPyeong,
      areaSqm,
      specs,
      walls,
      wallPipeCheck,
      salvageCredits,
      crewCostInput,
      items: totals.items,
      discountAmount,
      roundToThousand,
      vatMode,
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
      resolvedRisks,
      selectedClauseCodes,
      terms,
      memo,
      linkedSiteId: initialEstimate?.linkedSiteId,
    }),
    [
      initialEstimate,
      estimateNo,
      type,
      demolitionScope,
      estimateMode,
      areaBasis,
      title,
      status,
      createdAt,
      validUntil,
      clientName,
      clientContact,
      clientType,
      clientCompany,
      siteAddress,
      siteDetail,
      areaPyeong,
      areaSqm,
      specs,
      walls,
      wallPipeCheck,
      salvageCredits,
      crewCostInput,
      totals,
      discountAmount,
      roundToThousand,
      vatMode,
      resolvedRisks,
      selectedClauseCodes,
      terms,
      memo,
    ]
  );

  const riskEval = useMemo(
    () => evaluateLegalAndRiskRules(liveEstimateSnapshot, selectedComplex),
    [liveEstimateSnapshot, selectedComplex]
  );

  const presetsForType = useMemo(
    () => ESTIMATE_PRESETS.filter((p) => p.type === type),
    [type]
  );

  // 발행/확정 차단 조건 (V-04 미확인 단가, V-08 미해결 BLOCK)
  const publishBlocked =
    riskEval.unresolvedBlockFlags.length > 0 || riskEval.unconfirmedItemCount > 0;
  const hasHardValidationError = riskEval.validationErrors.length > 0;

  // --- 핸들러 ---
  const handleTypeChange = (nextType: DemolitionType) => {
    if (nextType === type) return;
    const nextSpecs = getDefaultSpecs(nextType);
    const defaultArea = nextType === 'building' ? 120 : nextType === 'apartment' ? 26 : 25;
    setType(nextType);
    setDemolitionScope('FULL');
    setEstimateMode(nextType === 'commercial' ? 'HYBRID' : 'ITEMIZED');
    setSpecs(nextSpecs);
    if (!isEditing) {
      setAreaPyeong(defaultArea);
      setAreaSqm(pyeongToSqm(defaultArea));
      setItems(generateSmartItems(nextType, defaultArea, nextSpecs, unitPrices));
    }
  };

  const handleScopeChange = (nextScope: DemolitionScope) => {
    setDemolitionScope(nextScope);
    // V-05: PARTIAL에서는 PACKAGE/HYBRID 자동 차단 -> ITEMIZED 전환
    if (nextScope === 'PARTIAL' && (estimateMode === 'PACKAGE' || estimateMode === 'HYBRID')) {
      setEstimateMode('ITEMIZED');
    }
    if (type === 'commercial') {
      const cs = specs as CommercialSpecs;
      setSpecs({
        ...cs,
        workScope: nextScope === 'PARTIAL' ? 'partial' : 'full_restore',
        comSubtype:
          nextScope === 'PARTIAL'
            ? 'PARTIAL_REMODEL'
            : cs.comSubtype === 'PARTIAL_REMODEL'
              ? 'FULL_RESTORE'
              : cs.comSubtype,
      });
    } else if (type === 'apartment') {
      const as = specs as ApartmentSpecs;
      setSpecs({
        ...as,
        workScope: nextScope === 'PARTIAL' ? 'partial' : 'full',
      });
    }
  };

  const handleComSubtypeChange = (sub: ComSubtype) => {
    const cs = specs as CommercialSpecs;
    const nextScope: DemolitionScope = sub === 'PARTIAL_REMODEL' ? 'PARTIAL' : 'FULL';
    setDemolitionScope(nextScope);
    if (nextScope === 'PARTIAL' && (estimateMode === 'PACKAGE' || estimateMode === 'HYBRID')) {
      setEstimateMode('ITEMIZED');
    }
    setSpecs({
      ...cs,
      comSubtype: sub,
      workScope: sub === 'PARTIAL_REMODEL' ? 'partial' : 'full_restore',
    });
  };

  const handleSelectComplex = (complexId: string) => {
    const as = specs as ApartmentSpecs;
    const cpx = apartmentComplexes.find((c) => c.id === complexId);
    if (!cpx) {
      setSpecs({ ...as, complexId: undefined });
      return;
    }
    setSpecs({
      ...as,
      complexId: cpx.id,
      complexName: cpx.complexName,
      builtYear: cpx.builtYear,
      elevatorProtectRule: cpx.elevatorProtectRule,
      elevatorProtection: cpx.elevatorProtectRule !== '없음',
      accessMethod: cpx.ladderTruckYn ? as.accessMethod : 'elevator',
    });
    if (!siteAddress && cpx.roadAddress) {
      setSiteAddress(cpx.roadAddress);
    }
  };

  const handlePyeongChange = (val: number) => {
    const safe = Math.max(0, val);
    setAreaPyeong(safe);
    setAreaSqm(pyeongToSqm(safe));
    if (type === 'building') {
      setSpecs((prev) => ({ ...(prev as BuildingSpecs), totalAreaPyeong: safe }));
    }
  };

  const handleSqmChange = (val: number) => {
    const safe = Math.max(0, val);
    setAreaSqm(safe);
    const p = sqmToPyeong(safe);
    setAreaPyeong(p);
    if (type === 'building') {
      setSpecs((prev) => ({ ...(prev as BuildingSpecs), totalAreaPyeong: p }));
    }
  };

  const handleAutoGenerate = () => {
    const generated = generateSmartItems(type, areaPyeong, specs, unitPrices, selectedComplex);
    setItems(generated);
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = ESTIMATE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    handleScopeChange(preset.scope);
    const built = buildItemsFromPreset(preset, areaPyeong, specs, unitPrices);
    setItems(built);
  };

  const handleUpdateItem = (id: string, patch: Partial<EstimateItem>) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const next = { ...item, ...patch };
        next.amount = Math.round((Number(next.quantity) || 0) * (Number(next.unitPrice) || 0));
        return next;
      })
    );
  };

  const handleConfirmItemPrice = (id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id && item.unitPrice > 0
          ? { ...item, isConfirmed: true, sourceFlag: '회사입력', note: item.note.replace(/확인 필요.*/, '').trim() }
          : item
      )
    );
  };

  const handleMoveItem = (index: number, direction: -1 | 1) => {
    setItems((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const handleAddBlankRow = () => {
    setItems((prev) => [
      ...prev,
      {
        id: uid('item'),
        code: 'CUSTOM',
        costGroup: 'A_WORK',
        category: '추가철거',
        name: '',
        spec: '',
        unit: '식',
        quantity: 1,
        unitPrice: 0,
        amount: 0,
        isConfirmed: true,
        sourceFlag: '회사입력',
        note: '',
      },
    ]);
  };

  const handleAddSingleFromCatalog = (u: UnitPriceItem) => {
    const qty = selectedIds[u.id] ?? estimateDefaultQtyForItem(u, areaPyeong, specs);
    setItems((prev) => [...prev, unitPriceToEstimateItem(u, qty)]);
  };

  const handleBulkAddSelected = () => {
    const entries = Object.entries(selectedIds);
    if (entries.length === 0) return;
    const byId = new Map(unitPrices.map((u) => [u.id, u]));
    const added: EstimateItem[] = [];
    for (const [id, qty] of entries) {
      const u = byId.get(id);
      if (!u) continue;
      added.push(unitPriceToEstimateItem(u, qty));
    }
    setItems((prev) => [...prev, ...added]);
    setSelectedIds({});
    setShowCatalogModal(false);
  };

  const handleResolveRisk = (code: string, reason: string) => {
    const res = createResolution(code, reason);
    setResolvedRisks((prev) => [...prev.filter((r) => r.code !== code), res]);
    setPendingAuditLogs((prev) => [
      ...prev,
      {
        id: uid('aud'),
        entityType: 'estimate',
        entityId: initialEstimate?.id || estimateNo,
        action: '예외해제',
        field: code,
        oldValue: 'BLOCK',
        newValue: 'RESOLVED',
        reason,
        actor: '담당자',
        createdAt: todayISO(),
      },
    ]);
  };

  const buildEstimateObject = (forceDraftIfBlocked = false): Estimate => {
    const fallbackTitle = `${siteAddress ? siteAddress.split(' ').slice(0, 2).join(' ') + ' ' : ''}${areaPyeong}평 ${DEMOLITION_TYPE_LABELS[type]} (${demolitionScope === 'FULL' ? '완전' : '부분'})`;
    const finalStatus: EstimateStatus =
      forceDraftIfBlocked && publishBlocked && (status === 'sent' || status === 'confirmed')
        ? 'draft'
        : status;

    return {
      ...liveEstimateSnapshot,
      id: initialEstimate?.id ?? uid('est'),
      estimateNo: estimateNo.trim() || nextEstimateNo,
      title: title.trim() || fallbackTitle,
      status: finalStatus,
    };
  };

  const attemptSave = (openPrint: boolean) => {
    if (hasHardValidationError) {
      alert(`저장할 수 없습니다:\n${riskEval.validationErrors.join('\n')}`);
      return;
    }
    if (publishBlocked && (status === 'sent' || status === 'confirmed')) {
      alert(
        'BLOCK 경고 미해결 또는 [확인 필요] 단가가 남아 있어 발행/확정 상태로 저장할 수 없습니다.\n[초안] 상태로 저장하거나, 미확인 단가를 확정·BLOCK 경고를 해결해 주세요.'
      );
      return;
    }
    if (openPrint && publishBlocked) {
      if (
        !window.confirm(
          '미확인 단가 또는 BLOCK 경고가 남아 있습니다. 고객용 정식 발행은 제한되며 [초안] 미리보기로만 저장·열람하시겠습니까?'
        )
      ) {
        return;
      }
    }
    const built = buildEstimateObject(true);
    if (openPrint) onSaveAndPrint(built, pendingAuditLogs);
    else onSave(built, pendingAuditLogs);
  };

  // 아파트 계산 미리보기 (싱크대 자당 & 바닥 깊이 L1~L4)
  const commercialSpecs = specs as CommercialSpecs;
  const apartmentSpecs = specs as ApartmentSpecs;
  const buildingSpecs = specs as BuildingSpecs;

  const sinkCalc = useMemo(() => {
    if (type !== 'apartment') return null;
    return calculateSinkJa(
      apartmentSpecs.sinkTopLengthM,
      apartmentSpecs.sinkBottomLengthM,
      apartmentSpecs.sinkShape,
      apartmentSpecs.sinkCountertop
    );
  }, [type, apartmentSpecs]);

  const floorDepthPreview = useMemo(() => {
    if (type !== 'apartment') return null;
    const ton = calcFloorDepthWasteTon(
      areaSqm,
      apartmentSpecs.floorDepthLevel,
      apartmentSpecs.l2AreaSqm,
      apartmentSpecs.l2ThicknessMm,
      apartmentSpecs.l4FoamedThicknessMm
    );
    return convertWasteTon(ton);
  }, [type, areaSqm, apartmentSpecs]);

  // 카탈로그 필터링
  const catalogBase = useMemo(() => {
    if (catalogScope === 'current') return unitPrices.filter((u) => u.type === type);
    if (catalogScope === 'wall') return unitPrices.filter((u) => u.type === 'wall');
    if (catalogScope === 'common') return unitPrices.filter((u) => u.type === 'common');
    return unitPrices;
  }, [unitPrices, catalogScope, type]);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return catalogBase.filter((u) => {
      if (!q) return true;
      return `${u.code} ${u.category} ${u.name} ${u.spec} ${u.pricingBasis}`.toLowerCase().includes(q);
    });
  }, [catalogBase, catalogSearch]);

  const selectedCount = Object.keys(selectedIds).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* 상단 액션 바 */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <button className="btn btn-secondary" onClick={onCancel}>
            <ArrowLeft size={15} /> 견적서 목록으로
          </button>
          {onOpenAiModal && (
            <button type="button" className="btn btn-ai" onClick={onOpenAiModal}>
              <Sparkles size={15} /> 내용으로 자동 작성
            </button>
          )}
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {publishBlocked && (
            <span className="badge badge-status-cancelled" style={{ padding: '5px 10px' }}>
              <Lock size={12} /> 발행 차단 중 (미확인 {riskEval.unconfirmedItemCount} · BLOCK {riskEval.unresolvedBlockFlags.length})
            </span>
          )}
          <button
            className="btn btn-dark"
            disabled={hasHardValidationError}
            onClick={() => attemptSave(true)}
          >
            <Printer size={15} /> 저장 및 공식 견적서 미리보기
          </button>
          <button
            className="btn btn-primary"
            disabled={hasHardValidationError}
            onClick={() => attemptSave(false)}
          >
            <Save size={15} /> {publishBlocked ? '초안으로 저장' : '견적서 저장'}
          </button>
        </div>
      </div>

      {/* 1. 철거 유형 · 완전/부분 분기 · 견적 모드 */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">1. 철거 유형 · 완전/부분 분기 (`demolition_scope`) · 견적 모드</h3>
          <span style={{ fontSize: 12, color: '#64748b' }}>
            1평 = 3.3㎡ · 모든 금액 부가세 별도 · 부분철거(PARTIAL)는 평당 계산 자동 차단
          </span>
        </div>

        <div className="type-selector-grid" style={{ marginBottom: 14 }}>
          <button
            type="button"
            className={`type-card commercial ${type === 'commercial' ? 'active' : ''}`}
            onClick={() => handleTypeChange('commercial')}
          >
            <span className="badge badge-commercial"><Store size={13} /> 상가·사무실 (COM)</span>
            <strong style={{ fontSize: 15 }}>상가 완전철거 / 원상복구 / 부분철거</strong>
            <span style={{ fontSize: 12, color: '#64748b' }}>업종별 평당 패키지 + 실비 교차검증 · 부분철거 존치 보양</span>
          </button>
          <button
            type="button"
            className={`type-card apartment ${type === 'apartment' ? 'active' : ''}`}
            onClick={() => handleTypeChange('apartment')}
          >
            <span className="badge badge-apartment"><Home size={13} /> 아파트·주거 (APT)</span>
            <strong style={{ fontSize: 15 }}>아파트 올철거 / 부분철거 (L1~L4)</strong>
            <span style={{ fontSize: 12, color: '#64748b' }}>단지 마스터 보정 · 바닥 L1~L4 · 욕실 완전/부분 · 싱크대 자당</span>
          </button>
          <button
            type="button"
            className={`type-card building ${type === 'building' ? 'active' : ''}`}
            onClick={() => handleTypeChange('building')}
          >
            <span className="badge badge-building"><Building2 size={13} /> 건물 전체 해체 (BLD)</span>
            <strong style={{ fontSize: 15 }}>건물 완파 · 멸실 · 방호벽 · 인허가</strong>
            <span style={{ fontSize: 12, color: '#64748b' }}>A공사비 / B방호·가설 / C인허가·감리 / D폐기물 분리</span>
          </button>
        </div>

        <div className="form-grid">
          <div className="field">
            <label>철거 범위 분기 (필수)</label>
            <div className="chip-group" style={{ width: '100%' }}>
              {(['FULL', 'PARTIAL'] as DemolitionScope[]).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  className={`chip-btn ${demolitionScope === sc ? 'active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => handleScopeChange(sc)}
                >
                  {DEMOLITION_SCOPE_LABELS[sc]}
                </button>
              ))}
            </div>
          </div>

          <div className="field" style={{ gridColumn: 'span 2' }}>
            <label>견적 산출 모드 (4가지 모드)</label>
            <div className="chip-group" style={{ width: '100%', flexWrap: 'wrap' }}>
              {(['HYBRID', 'PACKAGE', 'ITEMIZED', 'CREW_COST'] as EstimateMode[]).map((m) => {
                const disabled = demolitionScope === 'PARTIAL' && (m === 'PACKAGE' || m === 'HYBRID');
                return (
                  <button
                    key={m}
                    type="button"
                    disabled={disabled}
                    className={`chip-btn ${estimateMode === m ? 'active' : ''}`}
                    style={{ flex: 1, opacity: disabled ? 0.4 : 1 }}
                    title={disabled ? '부분철거(PARTIAL)에서는 평당 패키지 계산 금지(V-05)' : ''}
                    onClick={() => setEstimateMode(m)}
                  >
                    {ESTIMATE_MODE_LABELS[m]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {demolitionScope === 'PARTIAL' && (
          <div style={{ marginTop: 10, padding: '8px 12px', borderRadius: 8, background: '#fff7ed', border: '1px solid #fed7aa', fontSize: 12.5, color: '#9a3412' }}>
            <strong>부분철거(PARTIAL) 원칙:</strong> 평당 패키지 계산은 자동 차단되며, <strong>품목·물량 실비 + 존치 보양 + 최소 출동비(15~30만) + 최소 폐기물비(1톤 38만)</strong> 합계로만 산출합니다.
          </div>
        )}
      </div>

      {/* 2. 기본 정보 · 발주처 · 면적(1평=3.3㎡) */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">2. 기본 정보 및 현장 실측 면적</h3>
        </div>
        <div className="form-grid">
          <div className="field" style={{ gridColumn: 'span 2' }}>
            <label>견적서 제목 (현장명)</label>
            <input
              className="input"
              placeholder="예: 수원 영통 벽적골 8단지 32평 올철거 (L3 방통 포함)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="field">
            <label>견적 상태 {publishBlocked && '(BLOCK/미확인 해소 전 초안만 가능)'}</label>
            <select
              className="select"
              value={status}
              onChange={(e) => setStatus(e.target.value as EstimateStatus)}
            >
              {(Object.keys(ESTIMATE_STATUS_LABELS) as EstimateStatus[]).map((st) => (
                <option
                  key={st}
                  value={st}
                  disabled={publishBlocked && (st === 'sent' || st === 'confirmed')}
                >
                  {ESTIMATE_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label>견적번호 (GT-YYYY-XXXX-01)</label>
            <input className="input num" value={estimateNo} onChange={(e) => setEstimateNo(e.target.value)} />
          </div>
          <div className="field">
            <label>발행일 / 유효기간 (기본 14일)</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <input className="input" type="date" value={createdAt} onChange={(e) => setCreatedAt(e.target.value)} />
              <input className="input" type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
            </div>
          </div>
          <div className="field">
            <label>고객 유형 / 고객명</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <select
                className="select"
                style={{ width: 105 }}
                value={clientType}
                onChange={(e) => setClientType(e.target.value as Estimate['clientType'])}
              >
                {(['임차인', '임대인', '중개사', '법인', '관리사무소'] as const).map((ct) => (
                  <option key={ct} value={ct}>{ct}</option>
                ))}
              </select>
              <input className="input" placeholder="고객명" value={clientName} onChange={(e) => setClientName(e.target.value)} />
            </div>
          </div>

          <div className="field">
            <label>연락처 (공유 시 자동 마스킹 지원)</label>
            <input className="input" placeholder="010-0000-0000" value={clientContact} onChange={(e) => setClientContact(e.target.value)} />
          </div>
          <div className="field">
            <label>발주처 상호/업체명</label>
            <input className="input" placeholder="개인일 경우 공란" value={clientCompany} onChange={(e) => setClientCompany(e.target.value)} />
          </div>
          <div className="field">
            <label>면적 기준 (`area_basis`) & 실측 (1평=3.3㎡)</label>
            <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
              <select
                className="select"
                style={{ width: 88, padding: '8px 6px' }}
                value={areaBasis}
                onChange={(e) => setAreaBasis(e.target.value as AreaBasis)}
              >
                {(['실측', '전용', '공급', '건축물대장'] as AreaBasis[]).map((ab) => (
                  <option key={ab} value={ab}>{ab}</option>
                ))}
              </select>
              <input className="input num" type="number" step="0.5" value={areaPyeong} onChange={(e) => handlePyeongChange(Number(e.target.value))} />
              <span style={{ fontSize: 12, color: '#64748b' }}>평</span>
              <input className="input num" type="number" step="0.1" value={areaSqm} onChange={(e) => handleSqmChange(Number(e.target.value))} />
              <span style={{ fontSize: 12, color: '#64748b' }}>㎡</span>
            </div>
          </div>

          <div className="field" style={{ gridColumn: 'span 2' }}>
            <label>현장 주소</label>
            <input className="input" placeholder="경기도 수원시 ..." value={siteAddress} onChange={(e) => setSiteAddress(e.target.value)} />
          </div>
          <div className="field">
            <label>동·호수 / 상가 호실</label>
            <input className="input" placeholder="예: 101동 1203호 / 302호" value={siteDetail} onChange={(e) => setSiteDetail(e.target.value)} />
          </div>
        </div>
      </div>

      {/* 3. 유형별 정밀 실사 조건 & 전용 계산기 */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            <Calculator size={17} color="#ea580c" /> 3. {DEMOLITION_TYPE_LABELS[type]} 현장 조건 · 전용 계산기 · 프리셋
          </h3>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleAutoGenerate}>
            <Sparkles size={14} /> 현재 조건으로 표준 내역 자동 생성
          </button>
        </div>

        {/* 프리셋 바 */}
        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '10px 14px', marginBottom: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 6 }}>
            <Layers size={13} color="#ea580c" style={{ verticalAlign: 'middle', marginRight: 4 }} />
            상황별 원클릭 프리셋 ({areaPyeong}평 기준 자동 산출):
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {presetsForType.map((p) => (
              <button key={p.id} type="button" className="btn btn-secondary btn-sm" title={p.description} onClick={() => handleApplyPreset(p.id)}>
                <Sparkles size={12} color="#ea580c" /> {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* 3-A. 상가 전용 조건 */}
        {type === 'commercial' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-grid-4">
              <div className="field">
                <label>상가 세부유형 (`com_subtype` 필수)</label>
                <select
                  className="select"
                  value={commercialSpecs.comSubtype}
                  onChange={(e) => handleComSubtypeChange(e.target.value as ComSubtype)}
                >
                  {(Object.keys(COM_SUBTYPE_LABELS) as ComSubtype[]).map((k) => (
                    <option key={k} value={k}>{COM_SUBTYPE_LABELS[k]}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>업종 (평당 패키지 기준)</label>
                <select
                  className="select"
                  value={commercialSpecs.businessType}
                  onChange={(e) => setSpecs({ ...commercialSpecs, businessType: e.target.value })}
                >
                  {Object.keys(COM_PACKAGE_RATES).map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>층수 / 준공연도</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input className="input" value={commercialSpecs.floor} onChange={(e) => setSpecs({ ...commercialSpecs, floor: e.target.value })} placeholder="예: 3층" />
                  <input className="input num" type="number" value={commercialSpecs.builtYear} onChange={(e) => setSpecs({ ...commercialSpecs, builtYear: Number(e.target.value) })} placeholder="준공년" />
                </div>
              </div>
              <div className="field">
                <label>영업 상태 / 작업 시간</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <select className="select" value={commercialSpecs.occupancyStatus} onChange={(e) => setSpecs({ ...commercialSpecs, occupancyStatus: e.target.value as CommercialSpecs['occupancyStatus'] })}>
                    {(['공실', '영업중', '일부영업'] as const).map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                  <select className="select" value={commercialSpecs.workTime} onChange={(e) => setSpecs({ ...commercialSpecs, workTime: e.target.value as CommercialSpecs['workTime'] })}>
                    <option value="day">주간</option>
                    <option value="night">야간(+20%)</option>
                    <option value="weekend">주말(+20%)</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label>승강기 / 천장재</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <select className="select" value={commercialSpecs.hasElevator} onChange={(e) => setSpecs({ ...commercialSpecs, hasElevator: e.target.value as CommercialSpecs['hasElevator'] })}>
                    <option value="freight">화물용</option>
                    <option value="passenger">승객용</option>
                    <option value="none">없음</option>
                  </select>
                  <input className="input" value={commercialSpecs.ceilingType} onChange={(e) => setSpecs({ ...commercialSpecs, ceilingType: e.target.value })} placeholder="텍스(M-BAR)" />
                </div>
              </div>
              <div className="field">
                <label>후드·덕트 길이(m)</label>
                <input className="input num" type="number" value={commercialSpecs.ductLengthM} onChange={(e) => setSpecs({ ...commercialSpecs, ductLengthM: Number(e.target.value) })} />
              </div>
              {demolitionScope === 'PARTIAL' && (
                <>
                  <div className="field">
                    <label>존치 구역 면적 (평)</label>
                    <input className="input num" type="number" value={commercialSpecs.retainedAreaPyeong} onChange={(e) => setSpecs({ ...commercialSpecs, retainedAreaPyeong: Number(e.target.value) })} />
                  </div>
                  <div className="field">
                    <label>존치 설비 보호 개소</label>
                    <input className="input num" type="number" value={commercialSpecs.retainedEquipmentCount} onChange={(e) => setSpecs({ ...commercialSpecs, retainedEquipmentCount: Number(e.target.value) })} />
                  </div>
                </>
              )}
            </div>

            <div className="checkbox-row">
              <label className={`checkbox-pill ${commercialSpecs.kitchenDuct ? 'checked' : ''}`}>
                <input type="checkbox" checked={commercialSpecs.kitchenDuct} onChange={(e) => setSpecs({ ...commercialSpecs, kitchenDuct: e.target.checked })} />
                주방 후드·덕트 포함
              </label>
              <label className={`checkbox-pill ${commercialSpecs.gasYn ? 'checked' : ''}`}>
                <input type="checkbox" checked={commercialSpecs.gasYn} onChange={(e) => setSpecs({ ...commercialSpecs, gasYn: e.target.checked })} />
                도시가스 사용
              </label>
              <label className={`checkbox-pill ${commercialSpecs.signboard ? 'checked' : ''}`}>
                <input type="checkbox" checked={commercialSpecs.signboard} onChange={(e) => setSpecs({ ...commercialSpecs, signboard: e.target.checked })} />
                외부 간판·어닝
              </label>
              {commercialSpecs.signboard && (
                <label className={`checkbox-pill ${commercialSpecs.signFloorAbove1 ? 'checked' : ''}`}>
                  <input type="checkbox" checked={commercialSpecs.signFloorAbove1} onChange={(e) => setSpecs({ ...commercialSpecs, signFloorAbove1: e.target.checked })} />
                  2층↑ 간판 (스카이차 별도)
                </label>
              )}
              <label className={`checkbox-pill ${commercialSpecs.adjacentBusinessYn ? 'checked' : ''}`}>
                <input type="checkbox" checked={commercialSpecs.adjacentBusinessYn} onChange={(e) => setSpecs({ ...commercialSpecs, adjacentBusinessYn: e.target.checked })} />
                인접 영업점·공용부 접함
              </label>
              <label className={`checkbox-pill ${commercialSpecs.smallBizClosureYn ? 'checked' : ''}`}>
                <input type="checkbox" checked={commercialSpecs.smallBizClosureYn} onChange={(e) => setSpecs({ ...commercialSpecs, smallBizClosureYn: e.target.checked })} />
                폐업 소상공인 지원금 참고 (예상 {formatKRW(totals.smallBizSupportEst)})
              </label>
            </div>
          </div>
        )}

        {/* 3-B. 아파트 전용 조건 (단지 마스터 + 바닥 L1~L4 + 욕실 + 싱크대 자당 계산기) */}
        {type === 'apartment' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-grid-4">
              <div className="field" style={{ gridColumn: 'span 2' }}>
                <label>아파트 단지 마스터 연결 (보양·난이도계수·구축 자동 보정)</label>
                <select
                  className="select"
                  value={apartmentSpecs.complexId || ''}
                  onChange={(e) => handleSelectComplex(e.target.value)}
                >
                  <option value="">-- 단지 마스터 선택 (미등록 시 직접 입력) --</option>
                  {apartmentComplexes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.complexName} [{c.buildingGrade} {c.builtYear}년 · {c.elevatorProtectRule} · 계수×{c.difficultyCoef}]
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>층수 / 준공연도</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input className="input num" type="number" value={apartmentSpecs.floor} onChange={(e) => setSpecs({ ...apartmentSpecs, floor: Number(e.target.value) })} />
                  <input className="input num" type="number" value={apartmentSpecs.builtYear} onChange={(e) => setSpecs({ ...apartmentSpecs, builtYear: Number(e.target.value) })} />
                </div>
              </div>
              <div className="field">
                <label>양중 방식 / 보양 규정</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <select className="select" value={apartmentSpecs.accessMethod} onChange={(e) => setSpecs({ ...apartmentSpecs, accessMethod: e.target.value as ApartmentSpecs['accessMethod'] })}>
                    <option value="elevator">엘리베이터</option>
                    <option value="ladder">사다리차</option>
                    <option value="stairs">계단(5만/층)</option>
                  </select>
                  <select className="select" value={apartmentSpecs.elevatorProtectRule} onChange={(e) => setSpecs({ ...apartmentSpecs, elevatorProtectRule: e.target.value as ApartmentSpecs['elevatorProtectRule'] })}>
                    <option value="올보양">올보양</option>
                    <option value="준보양">준보양</option>
                    <option value="반보양">반보양</option>
                    <option value="없음">보양없음</option>
                  </select>
                </div>
              </div>
            </div>

            {/* 바닥 마감재 + 깊이 L1~L4 */}
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: 14 }}>
              <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8, color: '#0f172a' }}>
                ① 바닥 마감재 및 철거 깊이 (L1 표면마감 ~ L4 기포콘크리트·슬래브 노출)
              </div>
              <div className="form-grid-4">
                <div className="field">
                  <label>바닥 마감재 (장판~대리석)</label>
                  <select className="select" value={apartmentSpecs.flooringType} onChange={(e) => setSpecs({ ...apartmentSpecs, flooringType: e.target.value })}>
                    {['장판(비접착)', '장판(접착식)', '데코타일', '강화마루', '강마루', '온돌/합판마루', '원목마루', '헤링본마루', '바닥타일', '포세린/폴리싱', '대리석', '없음'].map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>바닥 덧방 겹수</label>
                  <select className="select" value={apartmentSpecs.floorLayers} onChange={(e) => setSpecs({ ...apartmentSpecs, floorLayers: Number(e.target.value) })}>
                    <option value={1}>1겹 (기본 ×1.0)</option>
                    <option value={2}>2겹 덧방 (×1.3)</option>
                    <option value={3}>3겹 이상 (×1.6~2.0)</option>
                  </select>
                </div>
                <div className="field">
                  <label>바닥 철거 깊이 (L1~L4)</label>
                  <select
                    className="select"
                    value={apartmentSpecs.floorDepthLevel}
                    onChange={(e) => setSpecs({ ...apartmentSpecs, floorDepthLevel: e.target.value as FloorDepthLevel })}
                  >
                    <option value="L1">L1 — 표면 마감+본드 샌딩만</option>
                    <option value="L2">L2 — 방통 부분 파쇄 (베란다·단차)</option>
                    <option value="L3">L3 — 방통+보일러 배관 전체 철거</option>
                    <option value="L4">L4 — 기포콘크리트+단열재 올철거</option>
                  </select>
                </div>
                <div className="field">
                  <label>방통 두께(mm) {apartmentSpecs.floorDepthLevel === 'L2' ? '/ 부분면적(㎡)' : ''}</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input className="input num" type="number" value={apartmentSpecs.l2ThicknessMm} onChange={(e) => setSpecs({ ...apartmentSpecs, l2ThicknessMm: Number(e.target.value) })} />
                    {apartmentSpecs.floorDepthLevel === 'L2' && (
                      <input className="input num" type="number" value={apartmentSpecs.l2AreaSqm} onChange={(e) => setSpecs({ ...apartmentSpecs, l2AreaSqm: Number(e.target.value) })} placeholder="㎡" />
                    )}
                  </div>
                </div>
              </div>

              {floorDepthPreview && (
                <div style={{ fontSize: 12, color: '#475569', marginTop: 8 }}>
                  <strong>바닥 {apartmentSpecs.floorDepthLevel} 예상 폐기물:</strong>{' '}
                  <span className="num" style={{ fontWeight: 700, color: floorDepthPreview.needsAllbaro ? '#dc2626' : '#0f172a' }}>
                    {floorDepthPreview.ton}톤
                  </span>{' '}
                  (20kg PP마대 약 {floorDepthPreview.ppBags20kg}포 · 소운반 {floorDepthPreview.carryManDays}품 · 5톤 차량 {floorDepthPreview.trucks5t}대)
                </div>
              )}

              {(apartmentSpecs.floorDepthLevel === 'L3' || apartmentSpecs.floorDepthLevel === 'L4') && (
                <div className="checkbox-row" style={{ marginTop: 8, padding: '8px 10px', background: '#fef2f2', borderRadius: 8 }}>
                  <label className={`checkbox-pill ${apartmentSpecs.downstairsPhotoChecked ? 'checked' : ''}`}>
                    <input type="checkbox" checked={apartmentSpecs.downstairsPhotoChecked} onChange={(e) => setSpecs({ ...apartmentSpecs, downstairsPhotoChecked: e.target.checked })} />
                    [필수 BLOCK] 아랫집 천장 착공 전 사진 확인 (V-12)
                  </label>
                  <label className={`checkbox-pill ${apartmentSpecs.embeddedPipeChecked ? 'checked' : ''}`}>
                    <input type="checkbox" checked={apartmentSpecs.embeddedPipeChecked} onChange={(e) => setSpecs({ ...apartmentSpecs, embeddedPipeChecked: e.target.checked })} />
                    [필수 BLOCK] 바닥 매립 배관(전기CD·수도·오수) 확인
                  </label>
                  <label className={`checkbox-pill ${apartmentSpecs.boilerShutoffChecked ? 'checked' : ''}`}>
                    <input type="checkbox" checked={apartmentSpecs.boilerShutoffChecked} onChange={(e) => setSpecs({ ...apartmentSpecs, boilerShutoffChecked: e.target.checked })} />
                    난방수 차단·배수·분배기 잠금 확인
                  </label>
                </div>
              )}
            </div>

            {/* 욕실 완전/부분 & 싱크대 자당 계산기 */}
            <div className="grid-2">
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: 14 }}>
                <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>
                  ② 욕실 타일 완전철거 vs 부분철거 (`APT-BATH-FULL/PART`)
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label>욕실 개수 / 방식</label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <select className="select" value={apartmentSpecs.bathroomCount} onChange={(e) => setSpecs({ ...apartmentSpecs, bathroomCount: Number(e.target.value) })}>
                        <option value={0}>0개소</option>
                        <option value={1}>1개소</option>
                        <option value={2}>2개소</option>
                        <option value={3}>3개소</option>
                      </select>
                      <select className="select" value={apartmentSpecs.bathScope} onChange={(e) => setSpecs({ ...apartmentSpecs, bathScope: e.target.value as 'full' | 'partial' })}>
                        <option value="full">완전철거 (방수노출)</option>
                        <option value="partial">부분철거 (덧방전제)</option>
                      </select>
                    </div>
                  </div>
                  <div className="field">
                    <label>{apartmentSpecs.bathScope === 'full' ? '욕실 타일 덧방 겹수' : '부분 철거 부위'}</label>
                    {apartmentSpecs.bathScope === 'full' ? (
                      <select className="select" value={apartmentSpecs.bathLayers} onChange={(e) => setSpecs({ ...apartmentSpecs, bathLayers: Number(e.target.value) })}>
                        <option value={1}>1겹 (기본 ×1.0)</option>
                        <option value={2}>2겹 덧방 (×1.3)</option>
                        <option value={3}>3겹 이상 (×1.6)</option>
                      </select>
                    ) : (
                      <select className="select" value={apartmentSpecs.bathPartialType} onChange={(e) => setSpecs({ ...apartmentSpecs, bathPartialType: e.target.value as ApartmentSpecs['bathPartialType'] })}>
                        {(['바닥만', '벽일부', '욕조만', '샤워부스만', '도기만', '천장만'] as const).map((bp) => (
                          <option key={bp} value={bp}>{bp}</option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              </div>

              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <strong style={{ fontSize: 13 }}>③ 싱크대 자당 계산기 (1자=30cm · 코너 차감)</strong>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>
                    <input type="checkbox" checked={apartmentSpecs.kitchenYn} onChange={(e) => setSpecs({ ...apartmentSpecs, kitchenYn: e.target.checked })} /> 포함
                  </label>
                </div>
                {apartmentSpecs.kitchenYn && sinkCalc && (
                  <>
                    <div className="form-grid-2" style={{ gap: 8 }}>
                      <div className="field">
                        <label>상부장(m) / 하부장(m)</label>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <input className="input num" type="number" step="0.1" value={apartmentSpecs.sinkTopLengthM} onChange={(e) => setSpecs({ ...apartmentSpecs, sinkTopLengthM: Number(e.target.value) })} />
                          <input className="input num" type="number" step="0.1" value={apartmentSpecs.sinkBottomLengthM} onChange={(e) => setSpecs({ ...apartmentSpecs, sinkBottomLengthM: Number(e.target.value) })} />
                        </div>
                      </div>
                      <div className="field">
                        <label>모양 / 상판 재질</label>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <select className="select" value={apartmentSpecs.sinkShape} onChange={(e) => setSpecs({ ...apartmentSpecs, sinkShape: e.target.value as SinkShape })}>
                            {(['일자', 'ㄱ자', 'ㄷ자', '아일랜드'] as SinkShape[]).map((sh) => <option key={sh} value={sh}>{sh}</option>)}
                          </select>
                          <select className="select" value={apartmentSpecs.sinkCountertop} onChange={(e) => setSpecs({ ...apartmentSpecs, sinkCountertop: e.target.value as SinkCountertop })}>
                            {(['인조대리석', '엔지니어드스톤', '세라믹', '천연대리석', '스테인리스'] as SinkCountertop[]).map((ct) => <option key={ct} value={ct}>{ct}</option>)}
                          </select>
                        </div>
                      </div>
                    </div>
                    <div style={{ fontSize: 11.5, marginTop: 8, color: sinkCalc.error ? '#dc2626' : '#334155' }}>
                      {sinkCalc.error ? (
                        <strong>{sinkCalc.error}</strong>
                      ) : (
                        <>
                          상부 {sinkCalc.topJa}자 · 하부 {sinkCalc.bottomJa}자 − 코너 {sinkCalc.cornerDeduct}자 ={' '}
                          <strong>{sinkCalc.netJa}자</strong> (상판 ×{sinkCalc.countertopCoef}) → 자당{' '}
                          <strong>{formatKRW(sinkCalc.perJaAmount)}</strong> vs 패키지{' '}
                          <strong>{formatKRW(sinkCalc.packageAmount)}</strong>
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="checkbox-row">
              <label className={`checkbox-pill ${apartmentSpecs.residentConsent ? 'checked' : ''}`}>
                <input type="checkbox" checked={apartmentSpecs.residentConsent} onChange={(e) => setSpecs({ ...apartmentSpecs, residentConsent: e.target.checked })} />
                입주민 동의서·관리소 신고 대행
              </label>
              <label className={`checkbox-pill ${apartmentSpecs.sashRemoval ? 'checked' : ''}`}>
                <input type="checkbox" checked={apartmentSpecs.sashRemoval} onChange={(e) => setSpecs({ ...apartmentSpecs, sashRemoval: e.target.checked })} />
                샷시·창호 철거 포함
              </label>
              <label className={`checkbox-pill ${apartmentSpecs.extensionRemoval ? 'checked' : ''}`}>
                <input type="checkbox" checked={apartmentSpecs.extensionRemoval} onChange={(e) => setSpecs({ ...apartmentSpecs, extensionRemoval: e.target.checked })} />
                베란다 확장 철거 포함
              </label>
            </div>
          </div>
        )}

        {/* 3-C. 건물 전체 해체 전용 조건 (방호벽·층수·구청 인허가 판정) */}
        {type === 'building' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-grid-4">
              <div className="field">
                <label>건물 구조</label>
                <select
                  className="select"
                  value={buildingSpecs.structureType}
                  onChange={(e) => {
                    const st = e.target.value as BuildingSpecs['structureType'];
                    const detailMap = { rc: 'RC', masonry: '조적조', steel: '철골조', wood: '목조', mixed: '기타' } as const;
                    setSpecs({ ...buildingSpecs, structureType: st, structureDetail: detailMap[st] });
                  }}
                >
                  <option value="rc">철근콘크리트 (RC/SRC · 22만/평)</option>
                  <option value="masonry">조적조 (벽돌·블록 · 15만/평)</option>
                  <option value="steel">철골조 (19만/평)</option>
                  <option value="wood">목조·경량철골 (11~13만/평)</option>
                  <option value="mixed">복합 구조</option>
                </select>
              </div>
              <div className="field">
                <label>지상층 / 지하층</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input className="input num" type="number" min={1} value={buildingSpecs.floorsAbove} onChange={(e) => setSpecs({ ...buildingSpecs, floorsAbove: Number(e.target.value) })} />
                  <input className="input num" type="number" min={0} value={buildingSpecs.floorsBelow} onChange={(e) => setSpecs({ ...buildingSpecs, floorsBelow: Number(e.target.value) })} />
                </div>
              </div>
              <div className="field">
                <label>건물 높이(m) / 준공연도</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input className="input num" type="number" step="0.5" value={buildingSpecs.heightM} onChange={(e) => setSpecs({ ...buildingSpecs, heightM: Number(e.target.value) })} />
                  <input className="input num" type="number" value={buildingSpecs.builtYear} onChange={(e) => setSpecs({ ...buildingSpecs, builtYear: Number(e.target.value) })} />
                </div>
              </div>
              <div className="field">
                <label>방호벽 둘레(m) / 종류</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input className="input num" type="number" value={buildingSpecs.perimeterM} onChange={(e) => setSpecs({ ...buildingSpecs, perimeterM: Number(e.target.value) })} />
                  <select className="select" value={buildingSpecs.fenceType} onChange={(e) => setSpecs({ ...buildingSpecs, fenceType: e.target.value as BuildingSpecs['fenceType'] })}>
                    <option value="RPP">RPP 방음벽</option>
                    <option value="EGI_3.5">EGI 3.5m</option>
                    <option value="EGI_6.0">EGI 6.0m</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label>건축물 용도 (석면 기준)</label>
                <select className="select" value={buildingSpecs.isResidential ? 'res' : 'nonres'} onChange={(e) => setSpecs({ ...buildingSpecs, isResidential: e.target.value === 'res' })}>
                  <option value="nonres">비주택 (50㎡↑ 기관석면조사)</option>
                  <option value="res">단독·공동주택 (200㎡↑ 기관조사)</option>
                </select>
              </div>
              <div className="field">
                <label>진입도로 / 장비 접근</label>
                <select className="select" value={buildingSpecs.accessRoad} onChange={(e) => setSpecs({ ...buildingSpecs, accessRoad: e.target.value as BuildingSpecs['accessRoad'], equipmentAccess: e.target.value === 'narrow' ? '미니장비' : '장비진입가능' })}>
                  <option value="wide">대로변 (대형장비)</option>
                  <option value="medium">일반도로 (06W/10W)</option>
                  <option value="narrow">협소 골목 2.5m↓ (미니장비 +30%)</option>
                </select>
              </div>
              <div className="field">
                <label>지하 굴착 깊이 (m)</label>
                <input className="input num" type="number" min={0} step="0.5" value={buildingSpecs.excavationDepthM} onChange={(e) => setSpecs({ ...buildingSpecs, excavationDepthM: Number(e.target.value) })} />
              </div>
              <div className="field">
                <label>석면 의심 면적 (㎡)</label>
                <input className="input num" type="number" min={0} value={buildingSpecs.asbestosAreaSqm} onChange={(e) => setSpecs({ ...buildingSpecs, asbestosAreaSqm: Number(e.target.value) })} />
              </div>
            </div>

            <div className="checkbox-row">
              <label className={`checkbox-pill ${buildingSpecs.asbestosPresent ? 'checked' : ''}`}>
                <input type="checkbox" checked={buildingSpecs.asbestosPresent} onChange={(e) => setSpecs({ ...buildingSpecs, asbestosPresent: e.target.checked })} />
                석면(슬레이트·텍스) 함유 확인
              </label>
              <label className={`checkbox-pill ${buildingSpecs.asbestosSurveyDone ? 'checked' : ''}`}>
                <input type="checkbox" checked={buildingSpecs.asbestosSurveyDone} onChange={(e) => setSpecs({ ...buildingSpecs, asbestosSurveyDone: e.target.checked })} />
                석면 사전조사 완료
              </label>
              <label className={`checkbox-pill ${buildingSpecs.heavyEquipmentOnRoof ? 'checked' : ''}`}>
                <input type="checkbox" checked={buildingSpecs.heavyEquipmentOnRoof} onChange={(e) => setSpecs({ ...buildingSpecs, heavyEquipmentOnRoof: e.target.checked })} />
                10톤↑ 장비 탑재 (국토안전관리원 검토)
              </label>
              <label className={`checkbox-pill ${buildingSpecs.roadOccupancyYn ? 'checked' : ''}`}>
                <input type="checkbox" checked={buildingSpecs.roadOccupancyYn} onChange={(e) => setSpecs({ ...buildingSpecs, roadOccupancyYn: e.target.checked })} />
                보도·차도 점용 (도로점용허가)
              </label>
              <label className={`checkbox-pill ${buildingSpecs.nearTransitOrWideRoad ? 'checked' : ''}`}>
                <input type="checkbox" checked={buildingSpecs.nearTransitOrWideRoad} onChange={(e) => setSpecs({ ...buildingSpecs, nearTransitOrWideRoad: e.target.checked })} />
                버스정류장·횡단보도·조례도로 인접 (허가전환)
              </label>
              <label className={`checkbox-pill ${buildingSpecs.adjacentBuildingWithin5m ? 'checked' : ''}`}>
                <input type="checkbox" checked={buildingSpecs.adjacentBuildingWithin5m} onChange={(e) => setSpecs({ ...buildingSpecs, adjacentBuildingWithin5m: e.target.checked })} />
                인접 건물 5m 이내 (균열 사전조사)
              </label>
            </div>
          </div>
        )}
      </div>

      {/* 투입 품수 원가 기반 (CREW_COST) 전용 패널 */}
      {estimateMode === 'CREW_COST' && (
        <CrewCostPanel
          value={crewCostInput}
          onChange={setCrewCostInput}
          onApplyToItems={(built) => setItems(built)}
        />
      )}

      {/* 벽체 철거 공통 모듈 (WALL-*) */}
      <WallModulePanel
        walls={walls}
        pipeCheck={wallPipeCheck}
        onChangeWalls={setWalls}
        onChangePipeCheck={setWallPipeCheck}
        onAddWallItemsToEstimate={(added) => setItems((prev) => [...prev, ...added])}
      />

      {/* 4. 상세 견적 내역 (섹션 A/B/C/D 구분 + 확인 필요 빨간 하이라이트) */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">4. 상세 견적 내역 ({items.length}개 항목 · A/B/C/D 자동 분리)</h3>
            <div style={{ fontSize: 12, color: '#64748b' }}>
              빨간 행은 [확인 필요] 미확정 단가입니다. 단가를 입력하고 [확정]을 눌러야 발행이 가능합니다.
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setCatalogScope('current');
                setCatalogSearch('');
                setSelectedIds({});
                setShowCatalogModal(true);
              }}
            >
              <BookOpen size={14} /> v1.0 표준 단가표에서 담기 ({unitPrices.length}개)
            </button>
            <button type="button" className="btn btn-dark btn-sm" onClick={handleAddBlankRow}>
              <Plus size={14} /> 빈 행 추가
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: 52 }} className="text-center">순서</th>
                <th style={{ width: 124 }}>섹션 / 코드</th>
                <th style={{ minWidth: 200 }}>품명 / 작업내용</th>
                <th style={{ minWidth: 160 }}>규격 / 산정근거</th>
                <th style={{ width: 72, minWidth: 72 }} className="text-center">단위</th>
                <th style={{ width: 100, minWidth: 100 }} className="text-right">수량</th>
                <th style={{ width: 112 }} className="text-right">단가(원)</th>
                <th style={{ width: 118 }} className="text-right">금액(원)</th>
                <th style={{ width: 110 }}>비고/확정</th>
                <th style={{ width: 62 }}></th>
              </tr>
            </thead>
            <tbody>
              {totals.items.map((item, idx) => {
                const unconfirmed = item.isConfirmed === false;
                return (
                  <tr key={item.id} style={unconfirmed ? { background: '#fef2f2' } : undefined}>
                    <td className="text-center" style={{ whiteSpace: 'nowrap' }}>
                      <button type="button" className="btn btn-secondary btn-sm" style={{ padding: '2px 4px', marginRight: 2 }} disabled={idx === 0} onClick={() => handleMoveItem(idx, -1)}><ArrowUp size={11} /></button>
                      <button type="button" className="btn btn-secondary btn-sm" style={{ padding: '2px 4px' }} disabled={idx === totals.items.length - 1} onClick={() => handleMoveItem(idx, 1)}><ArrowDown size={11} /></button>
                    </td>
                    <td>
                      <select
                        className="table-input"
                        style={{ fontSize: 11.5, padding: '4px 6px', marginBottom: 3 }}
                        value={item.costGroup || 'A_WORK'}
                        onChange={(e) => handleUpdateItem(item.id, { costGroup: e.target.value as CostGroup })}
                      >
                        {(Object.keys(COST_GROUP_LABELS) as CostGroup[]).map((g) => (
                          <option key={g} value={g}>{COST_GROUP_LABELS[g].slice(0, 6)}</option>
                        ))}
                      </select>
                      <div className="num" style={{ fontSize: 10.5, color: '#64748b' }}>
                        {item.code || item.category}
                      </div>
                    </td>
                    <td>
                      <input
                        className="table-input"
                        style={{ fontWeight: 600 }}
                        value={item.name}
                        onChange={(e) => handleUpdateItem(item.id, { name: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        className="table-input"
                        value={item.spec}
                        onChange={(e) => handleUpdateItem(item.id, { spec: e.target.value })}
                      />
                    </td>
                    <td>
                      <input className="table-input text-center" style={{ minWidth: 48, padding: '6px 4px' }} value={item.unit} onChange={(e) => handleUpdateItem(item.id, { unit: e.target.value })} />
                    </td>
                    <td>
                      <input className="table-input num text-right" style={{ minWidth: 76, padding: '6px 6px' }} type="number" step="0.1" value={item.quantity} onChange={(e) => handleUpdateItem(item.id, { quantity: Number(e.target.value) })} />
                    </td>
                    <td>
                      <input
                        className="table-input num text-right"
                        style={unconfirmed ? { borderColor: '#f87171', fontWeight: 700 } : undefined}
                        type="number"
                        step="1000"
                        value={item.unitPrice}
                        onChange={(e) => handleUpdateItem(item.id, { unitPrice: Number(e.target.value) })}
                      />
                    </td>
                    <td className="text-right num" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {formatKRW(item.amount)}
                    </td>
                    <td>
                      {unconfirmed ? (
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          style={{ width: '100%' }}
                          disabled={item.unitPrice <= 0}
                          onClick={() => handleConfirmItemPrice(item.id)}
                        >
                          <Check size={12} /> 단가 확정
                        </button>
                      ) : (
                        <input className="table-input" value={item.note} onChange={(e) => handleUpdateItem(item.id, { note: e.target.value })} />
                      )}
                    </td>
                    <td className="text-center" style={{ whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '4px 5px', marginRight: 2 }}
                        onClick={() => setItems((prev) => [...prev, { ...item, id: uid('item') }])}
                      >
                        <Copy size={12} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
                        style={{ padding: '4px 5px' }}
                        onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 유가물 매입 공제 (salvage_credits) */}
      <SalvagePanel credits={salvageCredits} onChange={setSalvageCredits} />

      {/* 5. 법규·위험 자동 경고 & 특약 추천 (S5) */}
      <RiskAndClausePanel
        flags={riskEval.flags}
        resolvedRisks={resolvedRisks}
        recommendedClauseCodes={riskEval.recommendedClauseCodes}
        validationErrors={riskEval.validationErrors}
        crossCheckWarnings={totals.crossCheckWarnings}
        onResolveRisk={handleResolveRisk}
        onApplyRecommendedClauses={(codes, text) => {
          setSelectedClauseCodes(codes);
          setTerms(text);
        }}
      />

      {/* 6. 특약사항 + 섹션별 합계(A~D)·내부 원가율·폐기물 환산 */}
      <div className="grid-2">
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h3 className="card-title">6. 견적서 특약사항 및 내부 메모</h3>
          <div className="field">
            <label>고객용 특약사항 (인쇄/PDF 출력)</label>
            <textarea className="textarea" rows={7} value={terms} onChange={(e) => setTerms(e.target.value)} />
          </div>
          <div className="field">
            <label>내부 전용 메모 (원가·협의·주의사항 — 고객용 절대 비노출)</label>
            <textarea className="textarea" rows={3} value={memo} onChange={(e) => setMemo(e.target.value)} />
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card">
            <h3 className="card-title" style={{ marginBottom: 12 }}>부가세 · 반올림 · 할인 설정</h3>
            <div className="form-grid-2">
              <div className="field">
                <label>부가세 (기본 별도 · 원단위 절사)</label>
                <select className="select" value={vatMode} onChange={(e) => setVatMode(e.target.value as VatMode)}>
                  <option value="separate">부가세 별도 (+10%, 원단위 절사)</option>
                  <option value="included">부가세 포함</option>
                  <option value="exempt">면세/미적용</option>
                </select>
              </div>
              <div className="field">
                <label>추가 할인 / 단수 절사 (원)</label>
                <input className="input num" type="number" step="10000" min={0} value={discountAmount} onChange={(e) => setDiscountAmount(Number(e.target.value))} />
              </div>
            </div>
            <div style={{ marginTop: 10 }}>
              <label className={`checkbox-pill ${roundToThousand ? 'checked' : ''}`}>
                <input type="checkbox" checked={roundToThousand} onChange={(e) => setRoundToThousand(e.target.checked)} />
                최종 총액 1,000원 단위 반올림
              </label>
            </div>
          </div>

          <div className="summary-box">
            <div className="summary-row">
              <span>A. 철거 공사비</span>
              <span className="num">{formatKRW(totals.sectionAWork)}</span>
            </div>
            <div className="summary-row">
              <span>B. 방호·가설·안전비</span>
              <span className="num">{formatKRW(totals.sectionBSafety)}</span>
            </div>
            <div className="summary-row">
              <span>C. 인허가·계획서·감리비</span>
              <span className="num">{formatKRW(totals.sectionCPermit)}</span>
            </div>
            <div className="summary-row">
              <span>D. 폐기물 처리비 (약 {totals.estimatedWasteTon}톤)</span>
              <span className="num">{formatKRW(totals.sectionDWaste)}</span>
            </div>
            {totals.salvageCreditTotal > 0 && (
              <div className="summary-row" style={{ color: '#6ee7b7' }}>
                <span>− 유가물 매입 공제 (계근 정산)</span>
                <span className="num">-{formatKRW(totals.salvageCreditTotal)}</span>
              </div>
            )}
            {discountAmount > 0 && (
              <div className="summary-row" style={{ color: '#fca5a5' }}>
                <span>− 할인 / 단수 절사</span>
                <span className="num">-{formatKRW(discountAmount)}</span>
              </div>
            )}
            <div className="summary-row" style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 8 }}>
              <span>E. 공급가액 (부가세 별도)</span>
              <span className="num" style={{ fontWeight: 700, color: '#ffffff' }}>{formatKRW(totals.supplyTotal)}</span>
            </div>
            <div className="summary-row">
              <span>F. 부가세 (10%, 원단위 절사)</span>
              <span className="num">{formatKRW(totals.vatAmount)}</span>
            </div>
            <div className="summary-row total">
              <span>G. 총 견적금액</span>
              <span className="amount num">{formatKRW(totals.grandTotal)}</span>
            </div>

            <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 8, fontSize: 12, color: '#cbd5e1', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>{demolitionScope === 'PARTIAL' ? '참고 환산 평당 (저장 안 됨)' : '공급가 평당 단가'}</span>
                <strong className="num">{areaPyeong > 0 ? formatKRW(totals.supplyTotal / areaPyeong) : '0원'}/평</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>[내부전용] 추정 원가율 / 예상 마진</span>
                <strong className="num" style={{ color: totals.costRatePct > 92 ? '#f87171' : '#86efac' }}>
                  {totals.costRatePct}% · {formatKRW(totals.marginAmount)}
                </strong>
              </div>
              {totals.estimatedWasteTon > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>폐기물 환산 (20kg 마대 / 5톤차)</span>
                  <strong className="num">
                    {totals.wasteConversion.ppBags20kg}포 / 5톤 {totals.wasteConversion.trucks5t}대
                  </strong>
                </div>
              )}
              {totals.packageRefAmount && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>HYBRID 교차검증 (패키지 참고액)</span>
                  <strong className="num">
                    {formatKRW(totals.packageRefAmount)} ({totals.hybridDiffPct !== null && totals.hybridDiffPct > 0 ? '+' : ''}{totals.hybridDiffPct}%)
                  </strong>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 표준 단가표 모달 */}
      {showCatalogModal && (
        <div className="modal-backdrop" onClick={() => setShowCatalogModal(false)}>
          <div className="modal-panel" style={{ maxWidth: 1080 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <strong style={{ fontSize: 15.5 }}>국토포레스 철거 v1.0 표준 단가표 품목 담기</strong>
                <div style={{ fontSize: 12, color: '#64748b' }}>
                  산정 기준 6요소가 포함된 표준 코드 항목을 선택해 견적서에 추가합니다.
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                {selectedCount > 0 && (
                  <button type="button" className="btn btn-primary btn-sm" onClick={handleBulkAddSelected}>
                    <Check size={14} /> 선택 {selectedCount}개 일괄 담기
                  </button>
                )}
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowCatalogModal(false)}>
                  <X size={14} /> 닫기
                </button>
              </div>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <div className="chip-group">
                  <button type="button" className={`chip-btn ${catalogScope === 'current' ? 'active' : ''}`} onClick={() => setCatalogScope('current')}>
                    {DEMOLITION_TYPE_LABELS[type]}
                  </button>
                  <button type="button" className={`chip-btn ${catalogScope === 'wall' ? 'active' : ''}`} onClick={() => setCatalogScope('wall')}>
                    벽체 공통 (WALL)
                  </button>
                  <button type="button" className={`chip-btn ${catalogScope === 'common' ? 'active' : ''}`} onClick={() => setCatalogScope('common')}>
                    폐기물·공통
                  </button>
                  <button type="button" className={`chip-btn ${catalogScope === 'all' ? 'active' : ''}`} onClick={() => setCatalogScope('all')}>
                    전체 ({unitPrices.length})
                  </button>
                </div>
                <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
                  <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }} />
                  <input className="input" style={{ paddingLeft: 32 }} placeholder="코드, 품명, 산정공식 검색..." value={catalogSearch} onChange={(e) => setCatalogSearch(e.target.value)} autoFocus />
                </div>
              </div>

              <div className="table-wrap" style={{ maxHeight: '56vh', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 8 }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th style={{ width: 36 }} className="text-center">선택</th>
                      <th style={{ width: 112 }}>코드</th>
                      <th>품목명 / 산정공식 / 포함·제외</th>
                      <th style={{ width: 48 }} className="text-center">단위</th>
                      <th style={{ width: 76 }} className="text-right">수량</th>
                      <th style={{ width: 106 }} className="text-right">기준단가</th>
                      <th style={{ width: 68 }} className="text-center">담기</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCatalog.map((u) => {
                      const isChecked = selectedIds[u.id] !== undefined;
                      const qtyVal = isChecked ? selectedIds[u.id] : estimateDefaultQtyForItem(u, areaPyeong, specs);
                      return (
                        <tr key={u.id} style={{ background: !u.isConfirmed ? '#fef2f2' : isChecked ? '#fff7ed' : undefined }}>
                          <td className="text-center">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() =>
                                setSelectedIds((prev) => {
                                  const n = { ...prev };
                                  if (n[u.id] !== undefined) delete n[u.id];
                                  else n[u.id] = qtyVal;
                                  return n;
                                })
                              }
                            />
                          </td>
                          <td>
                            <div className="num" style={{ fontWeight: 700, fontSize: 11.5 }}>{u.code}</div>
                            {!u.isConfirmed && <span className="badge badge-status-cancelled"><AlertTriangle size={10} /> 확인필요</span>}
                          </td>
                          <td>
                            <div style={{ fontWeight: 700 }}>{u.name}</div>
                            <div style={{ fontSize: 11.5, color: '#64748b' }}>
                              공식: {u.pricingBasis} · 포함: {u.includedScope}
                            </div>
                          </td>
                          <td className="text-center">{u.unit}</td>
                          <td>
                            <input
                              className="table-input num text-right"
                              type="number"
                              step="0.5"
                              value={qtyVal}
                              onChange={(e) => setSelectedIds((p) => ({ ...p, [u.id]: Number(e.target.value) }))}
                            />
                          </td>
                          <td className="text-right num" style={{ fontWeight: 700 }}>{formatKRW(u.defaultUnitPrice)}</td>
                          <td className="text-center">
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleAddSingleFromCatalog(u)}>
                              <Plus size={12} /> 담기
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
