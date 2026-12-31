import React, { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Coins,
  Info,
  Layers,
  Plus,
  ShieldAlert,
  Trash2,
  Wrench,
} from 'lucide-react';
import type {
  CrewCostInput,
  EstimateItem,
  RiskFlag,
  RiskResolution,
  SalvageCredit,
  SalvageMaterial,
  WallMaterial,
  WallMeasurement,
  WallMethod,
  WallPipeCheck,
} from '../types/erp';
import {
  CONTRACT_CLAUSES,
  formatClausesText,
  LABOR_RATES_2026,
  SALVAGE_PRICES_2026,
} from '../data/erpRulesMaster';
import {
  calculateCrewCostMode,
  calculateWallDemolition,
  formatKRW,
  formatNum,
  recalcSalvageCredits,
  todayISO,
  uid,
} from '../utils/calculations';

// =========================================================================
// 1. 벽체 철거 공통 모듈 (3-8 WALL-*)
// =========================================================================
interface WallModulePanelProps {
  walls: WallMeasurement[];
  pipeCheck: WallPipeCheck;
  onChangeWalls: (next: WallMeasurement[]) => void;
  onChangePipeCheck: (next: WallPipeCheck) => void;
  onAddWallItemsToEstimate: (items: EstimateItem[]) => void;
}

export const WallModulePanel: React.FC<WallModulePanelProps> = ({
  walls,
  pipeCheck,
  onChangeWalls,
  onChangePipeCheck,
  onAddWallItemsToEstimate,
}) => {
  const [label, setLabel] = useState('거실-주방 가벽');
  const [widthM, setWidthM] = useState(5);
  const [heightM, setHeightM] = useState(2.4);
  const [openingM2, setOpeningM2] = useState(0);
  const [thicknessMm, setThicknessMm] = useState(90);
  const [material, setMaterial] = useState<WallMaterial>('경량');
  const [method, setMethod] = useState<WallMethod>('인력');
  const [finishLayers, setFinishLayers] = useState(0);
  const [insulationYn, setInsulationYn] = useState(false);
  const [isLoadBearing, setIsLoadBearing] = useState(false);

  const handleAddWall = () => {
    if (widthM <= 0 || heightM <= 0) return;
    const w: WallMeasurement = {
      id: uid('wall'),
      wallLabel: label.trim() || `벽체 ${walls.length + 1}`,
      widthM,
      heightM,
      openingDeductM2: openingM2,
      thicknessMm,
      wallMaterial: material,
      wallMethod: method,
      isLoadBearing,
      finishLayers,
      insulationYn,
      note: '',
    };
    onChangeWalls([...walls, w]);
  };

  const handleApplyWallsToItems = () => {
    const generated: EstimateItem[] = walls.map((w) => {
      const calc = calculateWallDemolition(w);
      return {
        id: uid('item'),
        code: calc.code,
        costGroup: 'A_WORK',
        category: `벽체(${w.wallMaterial})`,
        name: `${w.wallLabel} — ${w.wallMaterial} 벽체 철거 (${w.thicknessMm}mm · ${w.wallMethod})`,
        spec: calc.formulaSummary,
        unit: calc.minApplied ? '식' : calc.unit,
        quantity: calc.minApplied ? 1 : calc.unit === '㎥' ? calc.volumeM3 : calc.netAreaM2,
        unitPrice: calc.minApplied ? calc.finalAmount : Math.round(calc.finalAmount / Math.max(0.01, calc.unit === '㎥' ? calc.volumeM3 : calc.netAreaM2)),
        amount: calc.finalAmount,
        isConfirmed: true,
        wasteType: w.wallMaterial === '경량' ? '폐보드판넬' : w.wallMaterial === '조적' ? '건설폐재류' : '철근콘크리트',
        wasteTon: calc.wasteTon,
        pricingBasisSnapshot: calc.formulaSummary,
        sourceFlag: '공공고시',
        note: w.isLoadBearing ? '내력벽 주의 — 구조검토·행위허가 필수' : `예상 폐기물 ${calc.wasteTon}톤`,
      };
    });
    if (generated.length > 0) onAddWallItemsToEstimate(generated);
  };

  const allPipesOk =
    pipeCheck.electricityChecked &&
    pipeCheck.communicationChecked &&
    pipeCheck.waterChecked &&
    pipeCheck.gasChecked &&
    pipeCheck.fireChecked;

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h3 className="card-title">
            <Layers size={17} color="#7c3aed" /> 벽체 철거 공통 모듈 (경량·조적·RC·특수 — 체적·공법 자동 산정)
          </h3>
          <div style={{ fontSize: 12, color: '#64748b' }}>
            순면적=(가로×높이)−개구부(20%↑ 공제) · 체적=순면적×두께(m) · 층고계수(2.7/3.5/5m) · 최소금액(경량 25만·조적 30만·무근 35만) 자동 적용
          </div>
        </div>
        {walls.length > 0 && (
          <button type="button" className="btn btn-primary btn-sm" onClick={handleApplyWallsToItems}>
            <Plus size={14} /> 벽체 {walls.length}구간 내역에 추가
          </button>
        )}
      </div>

      {/* 매립 배관 5종 체크 (WARN-WALL-03 BLOCK) */}
      {walls.length > 0 && (
        <div
          style={{
            background: allPipesOk ? '#ecfdf5' : '#fef2f2',
            border: `1px solid ${allPipesOk ? '#a7f3d0' : '#fecaca'}`,
            borderRadius: 10,
            padding: '10px 14px',
            marginBottom: 14,
          }}
        >
          <div style={{ fontSize: 12.5, fontWeight: 700, color: allPipesOk ? '#065f46' : '#b91c1c', marginBottom: 6 }}>
            {allPipesOk
              ? '✓ 벽체 내부 매립 배관 5종 사전 확인 완료 (착공 차단 해제)'
              : '⚠ BLOCK 경고 (WARN-WALL-03): 벽체 철거 시 내부 매립 배관 5종 확인 전 착공·발행이 차단됩니다.'}
          </div>
          <div className="checkbox-row" style={{ paddingTop: 2 }}>
            {(
              [
                ['electricityChecked', '전기 배선'],
                ['communicationChecked', '통신선'],
                ['waterChecked', '수도 배관'],
                ['gasChecked', '가스 배관'],
                ['fireChecked', '소방 배관'],
              ] as const
            ).map(([key, txt]) => (
              <label key={key} className={`checkbox-pill ${pipeCheck[key] ? 'checked' : ''}`} style={{ padding: '4px 10px', fontSize: 12 }}>
                <input
                  type="checkbox"
                  checked={pipeCheck[key]}
                  onChange={(e) => onChangePipeCheck({ ...pipeCheck, [key]: e.target.checked })}
                />
                {txt} 확인
              </label>
            ))}
          </div>
        </div>
      )}

      {/* 벽체 구간 입력 */}
      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: 14, marginBottom: 14 }}>
        <div className="form-grid-4" style={{ marginBottom: 10 }}>
          <div className="field">
            <label>벽체 위치/명칭</label>
            <input className="input" value={label} onChange={(e) => setLabel(e.target.value)} />
          </div>
          <div className="field">
            <label>재질 (WALL-*)</label>
            <select
              className="select"
              value={material}
              onChange={(e) => {
                const m = e.target.value as WallMaterial;
                setMaterial(m);
                if (m === '경량') setThicknessMm(90);
                if (m === '조적') setThicknessMm(90);
                if (m === '철근콘크리트' || m === '무근콘크리트') setThicknessMm(150);
              }}
            >
              <option value="경량">경량 (석고보드·스터드)</option>
              <option value="조적">조적 (벽돌 0.5B/1.0B/1.5B·블록)</option>
              <option value="무근콘크리트">무근 콘크리트</option>
              <option value="철근콘크리트">철근 콘크리트 (RC)</option>
              <option value="특수">특수 (석재·대리석·방화·옹벽)</option>
            </select>
          </div>
          <div className="field">
            <label>공법</label>
            <select className="select" value={method} onChange={(e) => setMethod(e.target.value as WallMethod)}>
              <option value="인력">인력·소형브레이커</option>
              <option value="대형브레이커">대형브레이커 (굴착기)</option>
              <option value="컷팅">월쏘·다이아몬드 컷팅</option>
              <option value="코어천공">코어 천공</option>
              <option value="무진동할암">무진동 할암·크러셔</option>
            </select>
          </div>
          <div className="field">
            <label>가로(m) × 높이(m)</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <input className="input num" type="number" step="0.1" value={widthM} onChange={(e) => setWidthM(Number(e.target.value))} placeholder="가로m" />
              <input className="input num" type="number" step="0.1" value={heightM} onChange={(e) => setHeightM(Number(e.target.value))} placeholder="높이m" />
            </div>
          </div>
          <div className="field">
            <label>개구부(문·창) 면적(㎡)</label>
            <input className="input num" type="number" step="0.1" min={0} value={openingM2} onChange={(e) => setOpeningM2(Number(e.target.value))} />
          </div>
          <div className="field">
            <label>두께 (mm) — 0.5B=90 / 1.0B=190</label>
            <input className="input num" type="number" step="10" value={thicknessMm} onChange={(e) => setThicknessMm(Number(e.target.value))} />
          </div>
          <div className="field">
            <label>표면 마감 가산</label>
            <select className="select" value={finishLayers} onChange={(e) => setFinishLayers(Number(e.target.value))}>
              <option value={0}>없음 (×1.00)</option>
              <option value={1}>미장 마감 (+15%)</option>
              <option value={2}>타일 1겹 (+25%)</option>
              <option value={3}>대리석·석재 (+40%)</option>
            </select>
          </div>
          <div className="field" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-dark" onClick={handleAddWall}>
              <Plus size={14} /> 벽체 구간 추가
            </button>
          </div>
        </div>
        <div className="checkbox-row">
          <label className={`checkbox-pill ${insulationYn ? 'checked' : ''}`}>
            <input type="checkbox" checked={insulationYn} onChange={(e) => setInsulationYn(e.target.checked)} />
            단열재·흡음재 포함 (+20%)
          </label>
          <label
            className={`checkbox-pill ${isLoadBearing ? 'checked' : ''}`}
            style={isLoadBearing ? { borderColor: '#dc2626', background: '#fef2f2', color: '#b91c1c' } : undefined}
          >
            <input type="checkbox" checked={isLoadBearing} onChange={(e) => setIsLoadBearing(e.target.checked)} />
            내력벽·기둥·보(구조부) 의심 (체크 시 BLOCK 차단)
          </label>
        </div>
      </div>

      {walls.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>구간명 / 코드</th>
                <th>재질·두께·공법</th>
                <th className="text-right">순면적 / 체적</th>
                <th className="text-right">예상 폐기물</th>
                <th className="text-right">산출 철거비</th>
                <th style={{ width: 42 }}></th>
              </tr>
            </thead>
            <tbody>
              {walls.map((w) => {
                const c = calculateWallDemolition(w);
                return (
                  <tr key={w.id} style={w.isLoadBearing ? { background: '#fef2f2' } : undefined}>
                    <td>
                      <strong>{w.wallLabel}</strong>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>
                        {c.code} {w.isLoadBearing && <span className="badge badge-status-cancelled">내력벽 BLOCK</span>}
                      </div>
                    </td>
                    <td style={{ fontSize: 12 }}>
                      {w.wallMaterial} · {w.thicknessMm}mm · {w.wallMethod}
                      <div style={{ fontSize: 11, color: '#64748b' }}>층고×{c.heightCoef} · 마감×{c.finishCoef}</div>
                    </td>
                    <td className="text-right num">
                      <strong>{c.netAreaM2}㎡</strong>
                      <div style={{ fontSize: 11, color: '#64748b' }}>{c.volumeM3}㎥</div>
                    </td>
                    <td className="text-right num">{c.wasteTon}톤</td>
                    <td className="text-right num" style={{ fontWeight: 800 }}>
                      {formatKRW(c.finalAmount)}
                      {c.minApplied && <div style={{ fontSize: 10.5, color: '#ea580c' }}>최소금액 적용</div>}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
                        onClick={() => onChangeWalls(walls.filter((x) => x.id !== w.id))}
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
      )}
    </div>
  );
};

// =========================================================================
// 2. 유가물 매입 공제 패널 (4-5 salvage_credits)
// =========================================================================
interface SalvagePanelProps {
  credits: SalvageCredit[];
  onChange: (next: SalvageCredit[]) => void;
}

export const SalvagePanel: React.FC<SalvagePanelProps> = ({ credits, onChange }) => {
  const [mat, setMat] = useState<SalvageMaterial>('고철_중량B');
  const [weightKg, setWeightKg] = useState(1000);
  const [recoveryRate, setRecoveryRate] = useState(0.8);
  const [deductionCost, setDeductionCost] = useState(0);

  const handleAdd = () => {
    const meta = SALVAGE_PRICES_2026[mat];
    const item: SalvageCredit = {
      id: uid('salv'),
      material: mat,
      estWeightKg: weightKg,
      pricePerKg: meta.pricePerKg,
      priceDate: '2026-12-30',
      recoveryRate,
      deductionCost,
      creditAmount: Math.max(0, Math.round(weightKg * meta.pricePerKg * recoveryRate) - deductionCost),
      basis: meta.basis,
      applied: true,
      note: '계근표 기준 정산',
    };
    const { credits: next } = recalcSalvageCredits([...credits, item]);
    onChange(next);
  };

  const handleUpdate = (id: string, patch: Partial<SalvageCredit>) => {
    const { credits: next } = recalcSalvageCredits(
      credits.map((c) => (c.id === id ? { ...c, ...patch } : c))
    );
    onChange(next);
  };

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h3 className="card-title">
            <Coins size={17} color="#059669" /> 유가물 매입 공제 (2026-12-30 시세 · 계근표 정산)
          </h3>
          <div style={{ fontSize: 12, color: '#64748b' }}>
            공제액 = Σ(중량kg × 시세 × 회수율) − 회수운반비 · 공제 전 공급가액의 50% 초과 시 오류 차단(V-02)
          </div>
        </div>
      </div>

      <div className="form-grid-4" style={{ marginBottom: 12 }}>
        <div className="field">
          <label>품목 (2026-12-30 시세)</label>
          <select className="select" value={mat} onChange={(e) => setMat(e.target.value as SalvageMaterial)}>
            {(Object.keys(SALVAGE_PRICES_2026) as SalvageMaterial[]).map((k) => (
              <option key={k} value={k}>
                {SALVAGE_PRICES_2026[k].label} ({SALVAGE_PRICES_2026[k].unitHint})
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>예상 중량 (kg)</label>
          <input className="input num" type="number" step="50" min={0} value={weightKg} onChange={(e) => setWeightKg(Number(e.target.value))} />
        </div>
        <div className="field">
          <label>회수율 (0.1~1.0) / 회수비(원)</label>
          <div style={{ display: 'flex', gap: 6 }}>
            <input className="input num" style={{ width: 72 }} type="number" step="0.1" min={0.1} max={1} value={recoveryRate} onChange={(e) => setRecoveryRate(Number(e.target.value))} />
            <input className="input num" type="number" step="50000" min={0} value={deductionCost} onChange={(e) => setDeductionCost(Number(e.target.value))} placeholder="운반비" />
          </div>
        </div>
        <div className="field" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-success" onClick={handleAdd}>
            <Plus size={14} /> 유가물 공제 추가
          </button>
        </div>
      </div>

      {credits.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: 46 }} className="text-center">적용</th>
                <th>품목</th>
                <th className="text-right">중량(kg)</th>
                <th className="text-right">단가(원/kg)</th>
                <th className="text-right">회수율</th>
                <th className="text-right">회수비(원)</th>
                <th className="text-right">공제액</th>
                <th style={{ width: 40 }}></th>
              </tr>
            </thead>
            <tbody>
              {credits.map((c) => (
                <tr key={c.id}>
                  <td className="text-center">
                    <input
                      type="checkbox"
                      checked={c.applied}
                      onChange={(e) => handleUpdate(c.id, { applied: e.target.checked })}
                    />
                  </td>
                  <td style={{ fontWeight: 600 }}>{SALVAGE_PRICES_2026[c.material]?.label || c.material}</td>
                  <td>
                    <input className="table-input num text-right" type="number" value={c.estWeightKg} onChange={(e) => handleUpdate(c.id, { estWeightKg: Number(e.target.value) })} />
                  </td>
                  <td>
                    <input className="table-input num text-right" type="number" value={c.pricePerKg} onChange={(e) => handleUpdate(c.id, { pricePerKg: Number(e.target.value) })} />
                  </td>
                  <td>
                    <input className="table-input num text-right" type="number" step="0.1" value={c.recoveryRate} onChange={(e) => handleUpdate(c.id, { recoveryRate: Number(e.target.value) })} />
                  </td>
                  <td>
                    <input className="table-input num text-right" type="number" step="10000" value={c.deductionCost} onChange={(e) => handleUpdate(c.id, { deductionCost: Number(e.target.value) })} />
                  </td>
                  <td className="text-right num" style={{ fontWeight: 800, color: '#059669' }}>
                    -{formatKRW(c.creditAmount)}
                  </td>
                  <td>
                    <button type="button" className="btn btn-danger-ghost btn-sm" onClick={() => onChange(credits.filter((x) => x.id !== c.id))}>
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// =========================================================================
// 3. 투입 품수 원가 기반 (CREW_COST) 계산기 (4-1 & 4-6)
// =========================================================================
interface CrewCostPanelProps {
  value: CrewCostInput;
  onChange: (next: CrewCostInput) => void;
  onApplyToItems: (items: EstimateItem[]) => void;
}

export const CrewCostPanel: React.FC<CrewCostPanelProps> = ({
  value,
  onChange,
  onApplyToItems,
}) => {
  const res = calculateCrewCostMode(value);

  const handleApply = () => {
    const items: EstimateItem[] = [];
    if (res.directLabor > 0) {
      items.push({
        id: uid('item'),
        code: 'CREW-LAB-01',
        costGroup: 'A_WORK',
        category: '노무비(품수)',
        name: `철거 투입 노무비 (보통 ${value.commonLaborDays}·특별 ${value.specialLaborDays}·반장 ${value.foremanDays}·용접 ${value.welderDays}·비계 ${value.scaffoldWorkerDays}품)`,
        spec: `2026-09-01 시중노임 기준 · 목표마진 ${value.targetMarginPct}% 반영`,
        unit: '식',
        quantity: 1,
        unitPrice: Math.round(res.directLabor / (1 - value.targetMarginPct / 100)),
        amount: Math.round(res.directLabor / (1 - value.targetMarginPct / 100)),
        costUnit: res.directLabor,
        costAmount: res.directLabor,
        isConfirmed: true,
        sourceFlag: '공공고시',
        note: '투입 품수 원가 기반',
      });
    }
    if (value.equipmentCost > 0) {
      const p = Math.round(value.equipmentCost / (1 - value.targetMarginPct / 100));
      items.push({
        id: uid('item'),
        code: 'CREW-EQP-01',
        costGroup: 'A_WORK',
        category: '장비대',
        name: '투입 장비 및 운송비',
        spec: '원가 기반 산출',
        unit: '식',
        quantity: 1,
        unitPrice: p,
        amount: p,
        costUnit: value.equipmentCost,
        costAmount: value.equipmentCost,
        isConfirmed: true,
        sourceFlag: '회사입력',
        note: '',
      });
    }
    if (value.wasteCost > 0) {
      const p = Math.round(value.wasteCost / (1 - value.targetMarginPct / 100));
      items.push({
        id: uid('item'),
        code: 'CREW-WST-01',
        costGroup: 'D_WASTE',
        category: '폐기물 처리',
        name: '폐기물 반출·처리비 (원가 기반)',
        spec: '실투입 예상 폐기물',
        unit: '식',
        quantity: 1,
        unitPrice: p,
        amount: p,
        costUnit: value.wasteCost,
        costAmount: value.wasteCost,
        isConfirmed: true,
        sourceFlag: '회사입력',
        note: '',
      });
    }
    if (value.materialCost > 0) {
      const p = Math.round(value.materialCost / (1 - value.targetMarginPct / 100));
      items.push({
        id: uid('item'),
        code: 'CREW-MAT-01',
        costGroup: 'B_SAFETY',
        category: '보양·자재',
        name: '보양재 및 소모자재비',
        spec: '원가 기반',
        unit: '식',
        quantity: 1,
        unitPrice: p,
        amount: p,
        costUnit: value.materialCost,
        costAmount: value.materialCost,
        isConfirmed: true,
        sourceFlag: '회사입력',
        note: '',
      });
    }
    if (value.permitCost > 0) {
      items.push({
        id: uid('item'),
        code: 'CREW-PER-01',
        costGroup: 'C_PERMIT',
        category: '인허가·신고',
        name: '인허가·감리·신고 실비',
        spec: '별도 정산',
        unit: '식',
        quantity: 1,
        unitPrice: value.permitCost,
        amount: value.permitCost,
        costUnit: value.permitCost,
        costAmount: value.permitCost,
        isConfirmed: true,
        sourceFlag: '회사입력',
        note: '',
      });
    }
    if (res.indirectCost > 0) {
      items.push({
        id: uid('item'),
        code: 'CREW-IND-01',
        costGroup: 'B_SAFETY',
        category: '간접비(제비율)',
        name: '조달청 2026 제비율 간접공사비 (안전·보험·환경·일반관리)',
        spec: '안전 3.11% · 산재 3.56% · 건강 3.595% · 연금 4.75% · 환경 0.4% · 일반관리 6.5%',
        unit: '식',
        quantity: 1,
        unitPrice: res.indirectCost,
        amount: res.indirectCost,
        costUnit: res.indirectCost,
        costAmount: res.indirectCost,
        isConfirmed: true,
        sourceFlag: '공공고시',
        note: '공공·원가 발주 제비율',
      });
    }
    onApplyToItems(items);
  };

  return (
    <div className="card" style={{ borderColor: '#cbd5e1', background: '#fafcff' }}>
      <div className="card-header">
        <div>
          <h3 className="card-title">
            <Wrench size={17} color="#0f172a" /> 투입 품수(원가 기반 · CREW_COST) 계산기 — 2026.9.1 시중노임 적용
          </h3>
          <div style={{ fontSize: 12, color: '#64748b' }}>
            공급가액 = 총 원가 ÷ (1 − 목표마진율) · 보통인부 {formatNum(LABOR_RATES_2026.보통인부)}원 / 특별 {formatNum(LABOR_RATES_2026.특별인부)}원 / 반장 {formatNum(LABOR_RATES_2026.작업반장)}원
          </div>
        </div>
        <button type="button" className="btn btn-dark btn-sm" onClick={handleApply}>
          원가 계산 결과로 내역 생성
        </button>
      </div>

      <div className="form-grid-4" style={{ marginBottom: 12 }}>
        <div className="field">
          <label>보통인부 (품)</label>
          <input className="input num" type="number" step="0.5" min={0} value={value.commonLaborDays} onChange={(e) => onChange({ ...value, commonLaborDays: Number(e.target.value) })} />
        </div>
        <div className="field">
          <label>특별인부 (품)</label>
          <input className="input num" type="number" step="0.5" min={0} value={value.specialLaborDays} onChange={(e) => onChange({ ...value, specialLaborDays: Number(e.target.value) })} />
        </div>
        <div className="field">
          <label>작업반장 (품)</label>
          <input className="input num" type="number" step="0.5" min={0} value={value.foremanDays} onChange={(e) => onChange({ ...value, foremanDays: Number(e.target.value) })} />
        </div>
        <div className="field">
          <label>용접공 / 비계공 (품)</label>
          <div style={{ display: 'flex', gap: 6 }}>
            <input className="input num" type="number" step="0.5" min={0} value={value.welderDays} onChange={(e) => onChange({ ...value, welderDays: Number(e.target.value) })} placeholder="용접" />
            <input className="input num" type="number" step="0.5" min={0} value={value.scaffoldWorkerDays} onChange={(e) => onChange({ ...value, scaffoldWorkerDays: Number(e.target.value) })} placeholder="비계" />
          </div>
        </div>
        <div className="field">
          <label>장비 투입 원가 (원)</label>
          <input className="input num" type="number" step="50000" value={value.equipmentCost} onChange={(e) => onChange({ ...value, equipmentCost: Number(e.target.value) })} />
        </div>
        <div className="field">
          <label>폐기물 처리 원가 (원)</label>
          <input className="input num" type="number" step="50000" value={value.wasteCost} onChange={(e) => onChange({ ...value, wasteCost: Number(e.target.value) })} />
        </div>
        <div className="field">
          <label>자재·보양 / 인허가 원가 (원)</label>
          <div style={{ display: 'flex', gap: 6 }}>
            <input className="input num" type="number" step="50000" value={value.materialCost} onChange={(e) => onChange({ ...value, materialCost: Number(e.target.value) })} placeholder="자재" />
            <input className="input num" type="number" step="50000" value={value.permitCost} onChange={(e) => onChange({ ...value, permitCost: Number(e.target.value) })} placeholder="허가" />
          </div>
        </div>
        <div className="field">
          <label>목표 마진율 (%)</label>
          <input className="input num" type="number" min={5} max={50} value={value.targetMarginPct} onChange={(e) => onChange({ ...value, targetMarginPct: Number(e.target.value) })} />
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, paddingTop: 8, borderTop: '1px solid #e2e8f0' }}>
        <label className={`checkbox-pill ${value.applyPublicIndirect ? 'checked' : ''}`}>
          <input
            type="checkbox"
            checked={value.applyPublicIndirect}
            onChange={(e) => onChange({ ...value, applyPublicIndirect: e.target.checked })}
          />
          조달청 2026 공공 제비율(안전·4대보험·환경·일반관리) 별도 가산
        </label>
        <div style={{ fontSize: 13, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          <span>직접노무 <strong className="num">{formatKRW(res.directLabor)}</strong></span>
          <span>총 원가 <strong className="num">{formatKRW(res.totalCost)}</strong></span>
          <span style={{ color: '#ea580c' }}>권장 공급가액 <strong className="num">{formatKRW(res.recommendedSupply)}</strong> (원가율 {res.costRatePct}%)</span>
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// 4. 법규·인허가·위험 경고 & 표준 특약 자동 추천 패널 (S5)
// =========================================================================
interface RiskAndClausePanelProps {
  flags: RiskFlag[];
  resolvedRisks: RiskResolution[];
  recommendedClauseCodes: string[];
  validationErrors: string[];
  crossCheckWarnings: string[];
  onResolveRisk: (code: string, reason: string) => void;
  onApplyRecommendedClauses: (codes: string[], text: string) => void;
}

export const RiskAndClausePanel: React.FC<RiskAndClausePanelProps> = ({
  flags,
  resolvedRisks,
  recommendedClauseCodes,
  validationErrors,
  crossCheckWarnings,
  onResolveRisk,
  onApplyRecommendedClauses,
}) => {
  const [reasonMap, setReasonMap] = useState<Record<string, string>>({});
  const resolvedMap = new Map(resolvedRisks.map((r) => [r.code, r]));

  const blockFlags = flags.filter((f) => f.severity === 'BLOCK');
  const warnFlags = flags.filter((f) => f.severity === 'WARN');
  const infoFlags = flags.filter((f) => f.severity === 'INFO');

  return (
    <div className="card" style={{ borderColor: blockFlags.some((f) => !resolvedMap.has(f.code)) ? '#fca5a5' : undefined }}>
      <div className="card-header">
        <div>
          <h3 className="card-title">
            <ShieldAlert size={17} color="#dc2626" /> 법규·인허가·안전 자동 체크 엔진 (S5 · 2026 현행 법령 기준)
          </h3>
          <div style={{ fontSize: 12, color: '#64748b' }}>
            BLOCK 경고가 미해결이면 견적서 발행·계약확정이 잠깁니다(초안만 저장 가능). 예외 해제 시 사유가 감사 로그에 기록됩니다.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <span className="badge badge-status-cancelled">BLOCK {blockFlags.length}</span>
          <span className="badge badge-building">WARN {warnFlags.length}</span>
          <span className="badge badge-commercial">INFO {infoFlags.length}</span>
        </div>
      </div>

      {/* 검증 오류 (V-01, V-02, V-05 등) */}
      {validationErrors.length > 0 && (
        <div style={{ background: '#fef2f2', border: '1px solid #f87171', borderRadius: 10, padding: '10px 14px', marginBottom: 12 }}>
          <div style={{ fontWeight: 800, color: '#b91c1c', marginBottom: 4, fontSize: 13 }}>저장 불가 검증 오류</div>
          {validationErrors.map((err, i) => (
            <div key={i} style={{ fontSize: 12.5, color: '#991b1b' }}>• {err}</div>
          ))}
        </div>
      )}

      {/* 교차검증 경고 (4-8) */}
      {crossCheckWarnings.length > 0 && (
        <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, padding: '10px 14px', marginBottom: 12 }}>
          <div style={{ fontWeight: 700, color: '#92400e', marginBottom: 4, fontSize: 12.5 }}>교차검증 알림 (내부용 · 고객 비노출)</div>
          {crossCheckWarnings.map((w, i) => (
            <div key={i} style={{ fontSize: 12, color: '#78350f' }}>• {w}</div>
          ))}
        </div>
      )}

      {/* 법규/위험 플래그 목록 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
        {flags.map((flag) => {
          const resolved = resolvedMap.get(flag.code);
          const isBlock = flag.severity === 'BLOCK';
          const bg = resolved
            ? '#f8fafc'
            : isBlock
              ? '#fef2f2'
              : flag.severity === 'WARN'
                ? '#fffbeb'
                : '#eff6ff';
          const border = resolved
            ? '#e2e8f0'
            : isBlock
              ? '#fecaca'
              : flag.severity === 'WARN'
                ? '#fde68a'
                : '#bfdbfe';

          return (
            <div key={flag.code} style={{ background: bg, border: `1px solid ${border}`, borderRadius: 10, padding: '10px 14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  {isBlock ? (
                    <AlertOctagon size={15} color={resolved ? '#059669' : '#dc2626'} />
                  ) : flag.severity === 'WARN' ? (
                    <AlertTriangle size={15} color="#d97706" />
                  ) : (
                    <Info size={15} color="#2563eb" />
                  )}
                  <strong className="num" style={{ fontSize: 12.5 }}>{flag.code}</strong>
                  {flag.procedure && <strong style={{ fontSize: 13 }}>{flag.procedure}</strong>}
                  {flag.lawName && <span className="badge badge-common">{flag.lawName}</span>}
                  {flag.leadDays && <span className="badge badge-commercial">소요: {flag.leadDays}</span>}
                  {resolved && <span className="badge badge-status-confirmed">해제됨</span>}
                </div>
                {flag.agency && <span style={{ fontSize: 11.5, color: '#64748b' }}>담당: {flag.agency}</span>}
              </div>

              <div style={{ fontSize: 12.5, color: '#1e293b', marginTop: 4 }}>{flag.message}</div>

              {flag.requiredDocs && flag.requiredDocs.length > 0 && (
                <div style={{ fontSize: 11.5, color: '#475569', marginTop: 3 }}>
                  필요 서류: {flag.requiredDocs.join(' · ')}
                </div>
              )}

              {isBlock && !resolved && flag.code !== 'V-04' && (
                <div style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    className="input"
                    style={{ flex: 1, minWidth: 220, padding: '5px 9px', fontSize: 12 }}
                    placeholder="예외 해제 / 증빙 확인 사유 입력 (예: 구조검토서 확보, 사전사진 완료)"
                    value={reasonMap[flag.code] || ''}
                    onChange={(e) => setReasonMap((p) => ({ ...p, [flag.code]: e.target.value }))}
                  />
                  <button
                    type="button"
                    className="btn btn-dark btn-sm"
                    disabled={!(reasonMap[flag.code] || '').trim()}
                    onClick={() => {
                      onResolveRisk(flag.code, (reasonMap[flag.code] || '').trim());
                      setReasonMap((p) => ({ ...p, [flag.code]: '' }));
                    }}
                  >
                    <CheckCircle2 size={12} /> 확인·해제 기록
                  </button>
                </div>
              )}

              {resolved && (
                <div style={{ fontSize: 11.5, color: '#059669', marginTop: 4 }}>
                  ✓ 해제 사유: {resolved.resolvedReason} ({resolved.resolvedAt})
                </div>
              )}
            </div>
          );
        })}
        {flags.length === 0 && (
          <div style={{ fontSize: 12.5, color: '#059669', padding: '6px 0' }}>
            ✓ 현재 입력된 현장 조건에서 감지된 법규 차단(BLOCK) 항목이 없습니다.
          </div>
        )}
      </div>

      {/* 표준 특약 28종 자동 추천 */}
      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '10px 14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <strong style={{ fontSize: 12.5 }}>현장 조건 맞춤 필수 특약 자동 추천 ({recommendedClauseCodes.length}종)</strong>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 6 }}>
              {recommendedClauseCodes.map((code) => {
                const cl = CONTRACT_CLAUSES.find((x) => x.code === code);
                return (
                  <span key={code} className="badge badge-common" title={cl?.text}>
                    {code} {cl?.title}
                  </span>
                );
              })}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() =>
              onApplyRecommendedClauses(
                recommendedClauseCodes,
                formatClausesText(recommendedClauseCodes)
              )
            }
          >
            추천 특약 견적서에 자동 반영
          </button>
        </div>
      </div>
    </div>
  );
};

export function createResolution(code: string, reason: string): RiskResolution {
  return {
    code,
    resolvedBy: '담당자',
    resolvedReason: reason,
    resolvedAt: todayISO(),
  };
}
