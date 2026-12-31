import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, RefreshCw, RotateCcw, Search, Trash2 } from 'lucide-react';
import type { CostBasis, CostGroup, DemolitionType, UnitPriceItem } from '../types/erp';
import { COST_GROUP_LABELS } from '../types/erp';
import { DEFAULT_UNIT_PRICES, mergeWithMasterUnitPrices } from '../data/seedData';
import { todayISO, uid } from '../utils/calculations';
import { isPriceOutdated, validateUnitPriceSixFactors } from '../utils/rulesEngine';

interface UnitPriceManagerProps {
  unitPrices: UnitPriceItem[];
  onChange: (next: UnitPriceItem[]) => void;
  onNotify: (msg: string) => void;
}

const TYPE_LABELS: Record<DemolitionType | 'common' | 'wall', string> = {
  commercial: '상가',
  apartment: '아파트',
  building: '건물해체',
  wall: '벽체공통',
  common: '공통·폐기물',
};

export const UnitPriceManager: React.FC<UnitPriceManagerProps> = ({
  unitPrices,
  onChange,
  onNotify,
}) => {
  const [typeFilter, setTypeFilter] = useState<'all' | DemolitionType | 'wall' | 'common'>('all');
  const [onlyUnconfirmed, setOnlyUnconfirmed] = useState(false);
  const [search, setSearch] = useState('');

  // 신규 등록 폼 (6요소 필수 강제)
  const [newCode, setNewCode] = useState('');
  const [newType, setNewType] = useState<DemolitionType | 'wall' | 'common'>('apartment');
  const [newCostGroup, setNewCostGroup] = useState<CostGroup>('A_WORK');
  const [newCategory, setNewCategory] = useState('');
  const [newName, setNewName] = useState('');
  const [newSpec, setNewSpec] = useState('');
  const [newUnit, setNewUnit] = useState('평');
  const [newPrice, setNewPrice] = useState(0);
  const [newPricingBasis, setNewPricingBasis] = useState('');
  const [newIncluded, setNewIncluded] = useState('');
  const [newExcluded, setNewExcluded] = useState('');
  const [newLaborWaste, setNewLaborWaste] = useState('');
  const [newTriggers, setNewTriggers] = useState('');
  const [newSourceName, setNewSourceName] = useState('회사 실측 단가');
  const [newCostBasis, setNewCostBasis] = useState<CostBasis>('회사입력');
  const [newConfirmed, setNewConfirmed] = useState(true);
  const [formError, setFormError] = useState('');

  const unconfirmedCount = useMemo(
    () => unitPrices.filter((u) => !u.isConfirmed).length,
    [unitPrices]
  );

  const outdatedCount = useMemo(
    () => unitPrices.filter((u) => isPriceOutdated(u.sourceDate, todayISO())).length,
    [unitPrices]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unitPrices.filter((u) => {
      if (typeFilter !== 'all' && u.type !== typeFilter) return false;
      if (onlyUnconfirmed && u.isConfirmed) return false;
      if (q) {
        const hay = `${u.code} ${u.category} ${u.name} ${u.spec} ${u.pricingBasis} ${u.includedScope} ${u.excludedScope} ${u.adjustmentTriggers}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [unitPrices, typeFilter, onlyUnconfirmed, search]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const candidate: Partial<UnitPriceItem> = {
      unit: newUnit,
      pricingBasis: newPricingBasis,
      includedScope: newIncluded,
      excludedScope: newExcluded,
      laborWasteBasis: newLaborWaste,
      adjustmentTriggers: newTriggers,
    };
    const missing = validateUnitPriceSixFactors(candidate);
    if (missing.length > 0) {
      setFormError(`V-03 단가 등록 차단 — 산정 기준 6요소 누락: ${missing.join(', ')}`);
      return;
    }
    if (!newName.trim() || !newCode.trim()) {
      setFormError('표준 코드와 품목명을 입력하세요.');
      return;
    }

    const item: UnitPriceItem = {
      id: uid('up_custom'),
      code: newCode.trim().toUpperCase(),
      type: newType,
      costGroup: newCostGroup,
      category: newCategory.trim() || '기타',
      name: newName.trim(),
      spec: newSpec.trim(),
      unit: newUnit.trim(),
      pricingBasis: newPricingBasis.trim(),
      includedScope: newIncluded.trim(),
      excludedScope: newExcluded.trim(),
      laborWasteBasis: newLaborWaste.trim(),
      adjustmentTriggers: newTriggers.trim(),
      defaultUnitPrice: Number(newPrice) || 0,
      costBasis: newCostBasis,
      sourceName: newSourceName.trim() || '회사입력',
      sourceDate: todayISO(),
      isConfirmed: newConfirmed && Number(newPrice) > 0,
    };

    onChange([item, ...unitPrices]);
    setNewCode('');
    setNewName('');
    setNewSpec('');
    setNewPricingBasis('');
    setNewIncluded('');
    setNewExcluded('');
    setNewLaborWaste('');
    setNewTriggers('');
    onNotify(`단가 [${item.code}]가 6요소 검증을 통과해 등록되었습니다.`);
  };

  const handleUpdate = (id: string, patch: Partial<UnitPriceItem>) => {
    onChange(
      unitPrices.map((u) => {
        if (u.id !== id) return u;
        const next = { ...u, ...patch };
        if (patch.defaultUnitPrice !== undefined && patch.defaultUnitPrice > 0 && !u.isConfirmed) {
          next.sourceDate = todayISO();
        }
        return next;
      })
    );
  };

  const handleConfirmPrice = (u: UnitPriceItem) => {
    if (u.defaultUnitPrice <= 0) {
      onNotify('확정하려면 기준 단가(원)를 0원 초과로 먼저 입력해 주세요.');
      return;
    }
    handleUpdate(u.id, {
      isConfirmed: true,
      costBasis: '회사입력',
      sourceDate: todayISO(),
    });
    onNotify(`[${u.code}] 단가가 확정되었습니다. 이제 견적서 발행이 가능합니다.`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Banners: 180일 경과(V-17) & 확인 필요(V-04) */}
      {(outdatedCount > 0 || unconfirmedCount > 0) && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            background: '#fff7ed',
            border: '1px solid #fed7aa',
            borderRadius: 12,
            padding: '12px 16px',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: '#9a3412' }}>
            <AlertTriangle size={18} color="#ea580c" />
            <div>
              {unconfirmedCount > 0 && (
                <div>
                  <strong>확인 필요 항목 {unconfirmedCount}건:</strong> 미확인 단가(빨간 표시)가 포함된 견적은 <strong>초안만 허용</strong>되며 발행이 차단됩니다. 협력사 단가를 입력 후 [확정]하세요.
                </div>
              )}
              {outdatedCount > 0 && (
                <div>
                  <strong>기준일 180일 경과 단가 {outdatedCount}건 (V-17):</strong> 최신 시중노임·시장단가 재확인이 필요합니다.
                </div>
              )}
            </div>
          </div>
          {unconfirmedCount > 0 && (
            <button
              type="button"
              className={`btn btn-sm ${onlyUnconfirmed ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setOnlyUnconfirmed((v) => !v)}
            >
              {onlyUnconfirmed ? '전체 단가 보기' : `확인 필요 ${unconfirmedCount}건만 보기`}
            </button>
          )}
        </div>
      )}

      {/* 6요소 필수 신규 단가 등록 */}
      <form className="card" onSubmit={handleAdd}>
        <div className="card-header">
          <div>
            <h3 className="card-title">새 표준 단가 등록 (산정 기준 6요소 필수 — V-03)</h3>
            <div style={{ fontSize: 12, color: '#64748b' }}>
              단가만 있는 항목은 등록 불가: ①단위 ②산정공식 ③포함범위 ④제외범위 ⑤품수·폐기물근거 ⑥할증·최소트리거를 모두 입력하세요.
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-dark btn-sm"
              onClick={() => {
                const merged = mergeWithMasterUnitPrices(unitPrices);
                onChange(merged);
                onNotify(`국토포레스 철거 v1.0 마스터 단가표(${merged.length}건)가 병합되었습니다.`);
              }}
            >
              <RefreshCw size={13} /> v1.0 마스터 병합
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                if (window.confirm('모든 단가를 국토포레스 철거 v1.0 기본표로 초기화하시겠습니까?')) {
                  onChange(DEFAULT_UNIT_PRICES);
                  onNotify('기본 표준 단가표로 초기화되었습니다.');
                }
              }}
            >
              <RotateCcw size={13} /> 기본 초기화
            </button>
          </div>
        </div>

        {formError && (
          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '9px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, marginBottom: 12 }}>
            {formError}
          </div>
        )}

        <div className="form-grid-4" style={{ marginBottom: 10 }}>
          <div className="field">
            <label>표준 코드 *</label>
            <input className="input" placeholder="예: APT-FLR-FIN-99" value={newCode} onChange={(e) => setNewCode(e.target.value)} />
          </div>
          <div className="field">
            <label>대분류 / 비용그룹</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <select className="select" value={newType} onChange={(e) => setNewType(e.target.value as UnitPriceItem['type'])}>
                <option value="apartment">아파트</option>
                <option value="commercial">상가</option>
                <option value="building">건물해체</option>
                <option value="wall">벽체공통</option>
                <option value="common">공통·폐기물</option>
              </select>
              <select className="select" value={newCostGroup} onChange={(e) => setNewCostGroup(e.target.value as CostGroup)}>
                {(Object.keys(COST_GROUP_LABELS) as CostGroup[]).map((g) => (
                  <option key={g} value={g}>{COST_GROUP_LABELS[g]}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="field">
            <label>세부 공정명</label>
            <input className="input" placeholder="예: 바닥 마감 철거" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} />
          </div>
          <div className="field">
            <label>① 측정 단위 * / 기준 단가(원)</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <input className="input" style={{ width: 68 }} value={newUnit} onChange={(e) => setNewUnit(e.target.value)} />
              <input className="input num" type="number" step="1000" value={newPrice} onChange={(e) => setNewPrice(Number(e.target.value))} />
            </div>
          </div>
        </div>

        <div className="form-grid-2" style={{ marginBottom: 10 }}>
          <div className="field">
            <label>품목명 *</label>
            <input className="input" placeholder="예: 특수 바닥재 철거" value={newName} onChange={(e) => setNewName(e.target.value)} />
          </div>
          <div className="field">
            <label>규격 / 출처</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <input className="input" placeholder="규격 상세" value={newSpec} onChange={(e) => setNewSpec(e.target.value)} />
              <input className="input" style={{ width: 140 }} placeholder="출처" value={newSourceName} onChange={(e) => setNewSourceName(e.target.value)} />
              <select className="select" style={{ width: 110 }} value={newCostBasis} onChange={(e) => setNewCostBasis(e.target.value as CostBasis)}>
                <option value="회사입력">회사입력</option>
                <option value="시장참고">시장참고</option>
                <option value="공공고시">공공고시</option>
                <option value="실적평균">실적평균</option>
              </select>
            </div>
          </div>
        </div>

        <div className="form-grid-2" style={{ marginBottom: 10 }}>
          <div className="field">
            <label>② 산정 공식 *</label>
            <input className="input" placeholder="예: 면적(평) × 기준단가 × 덧방계수" value={newPricingBasis} onChange={(e) => setNewPricingBasis(e.target.value)} />
          </div>
          <div className="field">
            <label>③ 기본 포함 범위 *</label>
            <input className="input" placeholder="예: 철거·본드 샌딩·반출" value={newIncluded} onChange={(e) => setNewIncluded(e.target.value)} />
          </div>
          <div className="field">
            <label>④ 제외·별도 정산 *</label>
            <input className="input" placeholder="예: 방통 파쇄, 보양, 양중" value={newExcluded} onChange={(e) => setNewExcluded(e.target.value)} />
          </div>
          <div className="field">
            <label>⑤ 품수·폐기물 근거 *</label>
            <input className="input" placeholder="예: 0.03t/평, 내장공 0.016인/㎡" value={newLaborWaste} onChange={(e) => setNewLaborWaste(e.target.value)} />
          </div>
          <div className="field" style={{ gridColumn: 'span 2' }}>
            <label>⑥ 할증·할인·최소금액 트리거 *</label>
            <input className="input" placeholder="예: 최소 250,000원, 덧방 2겹 ×1.3, 층고 3m↑ +10%" value={newTriggers} onChange={(e) => setNewTriggers(e.target.value)} />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600 }}>
            <input type="checkbox" checked={newConfirmed} onChange={(e) => setNewConfirmed(e.target.checked)} />
            단가 확정 상태로 등록 (미체크 시 '확인 필요'로 표시)
          </label>
          <button type="submit" className="btn btn-primary">
            <Plus size={15} /> 6요소 검증 후 등록
          </button>
        </div>
      </form>

      {/* 단가 테이블 */}
      <div className="card">
        <div className="filter-bar">
          <div className="chip-group">
            {(['all', 'apartment', 'commercial', 'wall', 'building', 'common'] as const).map((t) => (
              <button
                key={t}
                className={`chip-btn ${typeFilter === t ? 'active' : ''}`}
                onClick={() => setTypeFilter(t)}
              >
                {t === 'all' ? `전체 (${unitPrices.length})` : TYPE_LABELS[t]}
              </button>
            ))}
          </div>

          <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
            <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }} />
            <input
              className="input"
              style={{ paddingLeft: 32 }}
              placeholder="코드(APT-, WALL-, COM-, BLD-), 품목명, 산정공식 검색..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: 120 }}>코드 / 상태</th>
                <th style={{ minWidth: 210 }}>품목명 / 규격</th>
                <th style={{ width: 58 }} className="text-center">①단위</th>
                <th style={{ width: 120 }} className="text-right">기준단가(VAT별도)</th>
                <th style={{ minWidth: 280 }}>②~⑥ 산정 기준 6요소 요약</th>
                <th style={{ width: 118 }}>출처 / 기준일</th>
                <th style={{ width: 84 }} className="text-center">확정/삭제</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => {
                const outdated = isPriceOutdated(item.sourceDate, todayISO());
                return (
                  <tr
                    key={item.id}
                    style={{
                      background: !item.isConfirmed ? '#fef2f2' : undefined,
                    }}
                  >
                    <td>
                      <div className="num" style={{ fontWeight: 800, fontSize: 12, color: '#0f172a' }}>
                        {item.code}
                      </div>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 3 }}>
                        <span className={`badge badge-${item.type === 'wall' ? 'common' : item.type}`}>
                          {TYPE_LABELS[item.type]}
                        </span>
                        {!item.isConfirmed && (
                          <span className="badge badge-status-cancelled">확인 필요</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{item.name}</div>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>{item.spec}</div>
                      <div style={{ fontSize: 11, color: '#94a3b8' }}>
                        {COST_GROUP_LABELS[item.costGroup]} · {item.priceRange || ''}
                      </div>
                    </td>
                    <td className="text-center" style={{ fontWeight: 700 }}>{item.unit}</td>
                    <td>
                      <input
                        className="table-input num text-right"
                        style={{
                          fontWeight: 800,
                          borderColor: !item.isConfirmed ? '#f87171' : undefined,
                        }}
                        type="number"
                        step="1000"
                        value={item.defaultUnitPrice}
                        onChange={(e) => handleUpdate(item.id, { defaultUnitPrice: Number(e.target.value) })}
                      />
                    </td>
                    <td style={{ fontSize: 11.5, lineHeight: 1.45, color: '#334155' }}>
                      <div><strong>②공식:</strong> {item.pricingBasis}</div>
                      <div><strong>③포함:</strong> {item.includedScope} / <strong>④제외:</strong> {item.excludedScope}</div>
                      <div><strong>⑤근거:</strong> {item.laborWasteBasis}</div>
                      <div style={{ color: '#c2410c' }}><strong>⑥트리거:</strong> {item.adjustmentTriggers}</div>
                    </td>
                    <td style={{ fontSize: 11.5 }}>
                      <span className="badge badge-common">{item.costBasis}</span>
                      <div style={{ color: '#475569', marginTop: 3 }}>{item.sourceName}</div>
                      <div className="num" style={{ color: outdated ? '#dc2626' : '#64748b', fontWeight: outdated ? 700 : 400 }}>
                        {item.sourceDate} {outdated ? '(재확인)' : ''}
                      </div>
                    </td>
                    <td className="text-center" style={{ whiteSpace: 'nowrap' }}>
                      {!item.isConfirmed ? (
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          style={{ marginBottom: 4 }}
                          onClick={() => handleConfirmPrice(item)}
                        >
                          <CheckCircle2 size={12} /> 확정
                        </button>
                      ) : (
                        <div style={{ fontSize: 11, color: '#059669', fontWeight: 700, marginBottom: 4 }}>
                          확정됨
                        </div>
                      )}
                      <div>
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-sm"
                          onClick={() => onChange(unitPrices.filter((u) => u.id !== item.id))}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
