import React, { useMemo, useState } from 'react';
import { Building, CheckCircle2, Plus, Search, Trash2, X } from 'lucide-react';
import type { ApartmentComplex } from '../types/erp';
import { formatKRW, uid } from '../utils/calculations';

interface ComplexManagerProps {
  complexes: ApartmentComplex[];
  onChange: (next: ApartmentComplex[]) => void;
  onNotify: (msg: string) => void;
}

export const ComplexManager: React.FC<ComplexManagerProps> = ({
  complexes,
  onChange,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState<'all' | '구축' | '준구축' | '신축'>('all');
  const [showAdd, setShowAdd] = useState(false);

  const [complexName, setComplexName] = useState('');
  const [region, setRegion] = useState('수원시 영통구');
  const [roadAddress, setRoadAddress] = useState('');
  const [builtYear, setBuiltYear] = useState(1998);
  const [structureType, setStructureType] = useState<'벽식' | '라멘' | '복합'>('벽식');
  const [corridorType, setCorridorType] = useState<'계단식' | '복도식' | '홀'>('계단식');
  const [elevatorCargoYn, setElevatorCargoYn] = useState(false);
  const [elevatorSizeNote, setElevatorSizeNote] = useState('13인승');
  const [elevatorProtectRule, setElevatorProtectRule] = useState<'없음' | '반보양' | '준보양' | '올보양'>('올보양');
  const [elevatorDeposit, setElevatorDeposit] = useState(300000);
  const [ladderTruckYn, setLadderTruckYn] = useState(true);
  const [weekdayNoise, setWeekdayNoise] = useState('09:00-17:00');
  const [difficultyCoef, setDifficultyCoef] = useState(1.05);
  const [mgmtOfficeRule, setMgmtOfficeRule] = useState('');
  const [notes, setNotes] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return complexes.filter((c) => {
      if (gradeFilter !== 'all' && c.buildingGrade !== gradeFilter) return false;
      if (q) {
        const hay = `${c.complexName} ${c.region} ${c.roadAddress} ${c.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [complexes, gradeFilter, search]);

  const inferGrade = (year: number): '구축' | '준구축' | '신축' => {
    if (year <= 2000) return '구축';
    if (year <= 2008) return '준구축';
    return '신축';
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!complexName.trim()) return;
    if (complexes.some((c) => c.complexName.trim() === complexName.trim())) {
      onNotify('이미 동일한 단지명이 등록되어 있습니다.');
      return;
    }
    const grade = inferGrade(builtYear);
    const nextItem: ApartmentComplex = {
      id: uid('cpx'),
      complexName: complexName.trim(),
      roadAddress: roadAddress.trim(),
      region: region.trim() || '수원시',
      builtYear,
      buildingGrade: grade,
      structureType,
      corridorType,
      elevatorPassengerCnt: 1,
      elevatorCargoYn,
      elevatorSizeNote: elevatorSizeNote.trim(),
      elevatorUsageFee: 0,
      elevatorProtectRule,
      elevatorDeposit,
      ladderTruckYn,
      ladderTruckBlockReason: ladderTruckYn ? '' : '단지 진입 제한',
      truckAccessNote: '',
      wasteRouteNote: '',
      noiseHours: { weekday: weekdayNoise, sat: '10:00-15:00', sun: false },
      mgmtOfficeRule: mgmtOfficeRule.trim(),
      residentConsentRule: '직상하·인접 세대 동의서',
      difficultyCoef: Math.max(0.9, Math.min(1.25, difficultyCoef)),
      historyCount: 0,
      notes: notes.trim(),
      isActive: true,
    };
    onChange([nextItem, ...complexes]);
    setComplexName('');
    setRoadAddress('');
    setNotes('');
    setShowAdd(false);
    onNotify(`아파트 단지 [${nextItem.complexName}]이(가) 마스터에 등록되었습니다.`);
  };

  const handleUpdateCoef = (id: string, coef: number) => {
    const safe = Math.max(0.9, Math.min(1.25, coef));
    onChange(complexes.map((c) => (c.id === id ? { ...c, difficultyCoef: safe } : c)));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">
              <Building size={17} color="#059669" /> 아파트 단지 마스터 (단지별 보정계수 · 보양 · 소음시간)
            </h3>
            <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2 }}>
              아파트 견적 작성 시 단지를 연결하면 구축/신축 판정, 올보양·예치금, 사다리차 가능 여부, 난이도 계수(0.90~1.25)가 자동 반영됩니다.
            </div>
          </div>
          <button className="btn btn-primary" onClick={() => setShowAdd((v) => !v)}>
            {showAdd ? <X size={15} /> : <Plus size={15} />} {showAdd ? '입력 닫기' : '새 단지 등록'}
          </button>
        </div>

        {showAdd && (
          <form
            onSubmit={handleAdd}
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 10,
              padding: 16,
              marginBottom: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div className="form-grid-4">
              <div className="field" style={{ gridColumn: 'span 2' }}>
                <label>단지명 *</label>
                <input
                  className="input"
                  required
                  placeholder="예: 수원 매탄 위브하늘채"
                  value={complexName}
                  onChange={(e) => setComplexName(e.target.value)}
                />
              </div>
              <div className="field">
                <label>지역 (시·구)</label>
                <input
                  className="input"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                />
              </div>
              <div className="field">
                <label>준공연도 (구축/신축 자동)</label>
                <input
                  className="input num"
                  type="number"
                  value={builtYear}
                  onChange={(e) => {
                    const y = Number(e.target.value);
                    setBuiltYear(y);
                    setDifficultyCoef(y <= 2000 ? 1.1 : 1.0);
                  }}
                />
              </div>
              <div className="field" style={{ gridColumn: 'span 2' }}>
                <label>도로명 주소</label>
                <input
                  className="input"
                  placeholder="경기도 수원시 ..."
                  value={roadAddress}
                  onChange={(e) => setRoadAddress(e.target.value)}
                />
              </div>
              <div className="field">
                <label>구조 / 복도형태</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <select
                    className="select"
                    value={structureType}
                    onChange={(e) => setStructureType(e.target.value as '벽식' | '라멘' | '복합')}
                  >
                    <option value="벽식">벽식</option>
                    <option value="라멘">라멘</option>
                    <option value="복합">복합</option>
                  </select>
                  <select
                    className="select"
                    value={corridorType}
                    onChange={(e) => setCorridorType(e.target.value as '계단식' | '복도식' | '홀')}
                  >
                    <option value="계단식">계단식</option>
                    <option value="복도식">복도식</option>
                    <option value="홀">홀</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label>보양 규정</label>
                <select
                  className="select"
                  value={elevatorProtectRule}
                  onChange={(e) =>
                    setElevatorProtectRule(e.target.value as ApartmentComplex['elevatorProtectRule'])
                  }
                >
                  <option value="올보양">올보양 (12만원)</option>
                  <option value="준보양">준보양 (10만원)</option>
                  <option value="반보양">반보양 (8만원)</option>
                  <option value="없음">없음</option>
                </select>
              </div>
              <div className="field">
                <label>관리소 예치금 (원)</label>
                <input
                  className="input num"
                  type="number"
                  step="50000"
                  value={elevatorDeposit}
                  onChange={(e) => setElevatorDeposit(Number(e.target.value))}
                />
              </div>
              <div className="field">
                <label>소음 허용시간 (평일)</label>
                <input
                  className="input"
                  value={weekdayNoise}
                  onChange={(e) => setWeekdayNoise(e.target.value)}
                />
              </div>
              <div className="field">
                <label>난이도 보정계수 (0.90~1.25)</label>
                <input
                  className="input num"
                  type="number"
                  step="0.05"
                  min={0.9}
                  max={1.25}
                  value={difficultyCoef}
                  onChange={(e) => setDifficultyCoef(Number(e.target.value))}
                />
              </div>
              <div className="field">
                <label>승강기 규격</label>
                <input
                  className="input"
                  value={elevatorSizeNote}
                  onChange={(e) => setElevatorSizeNote(e.target.value)}
                />
              </div>
            </div>
            <div className="checkbox-row">
              <label className={`checkbox-pill ${elevatorCargoYn ? 'checked' : ''}`}>
                <input
                  type="checkbox"
                  checked={elevatorCargoYn}
                  onChange={(e) => setElevatorCargoYn(e.target.checked)}
                />
                화물용 엘리베이터 있음
              </label>
              <label className={`checkbox-pill ${ladderTruckYn ? 'checked' : ''}`}>
                <input
                  type="checkbox"
                  checked={ladderTruckYn}
                  onChange={(e) => setLadderTruckYn(e.target.checked)}
                />
                사다리차 진입·전개 가능
              </label>
            </div>
            <div className="form-grid-2">
              <div className="field">
                <label>관리사무소 규정 요약</label>
                <input
                  className="input"
                  placeholder="예: 주말 작업 금지, 착공 3일 전 신고"
                  value={mgmtOfficeRule}
                  onChange={(e) => setMgmtOfficeRule(e.target.value)}
                />
              </div>
              <div className="field">
                <label>특이사항 메모 (덧방·배관·지하높이 등)</label>
                <input
                  className="input"
                  placeholder="예: 지하주차장 2.3m 제한, 덧방 많음"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <button type="submit" className="btn btn-primary">
                <CheckCircle2 size={15} /> 단지 마스터 저장
              </button>
            </div>
          </form>
        )}

        <div className="filter-bar">
          <div className="chip-group">
            {(['all', '구축', '준구축', '신축'] as const).map((g) => (
              <button
                key={g}
                className={`chip-btn ${gradeFilter === g ? 'active' : ''}`}
                onClick={() => setGradeFilter(g)}
              >
                {g === 'all' ? `전체 (${complexes.length})` : g}
              </button>
            ))}
          </div>
          <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
            <Search
              size={15}
              color="#94a3b8"
              style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              className="input"
              style={{ paddingLeft: 32 }}
              placeholder="단지명, 지역, 주소, 특이사항 검색..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="grid-2">
          {filtered.map((c) => (
            <div
              key={c.id}
              style={{
                border: '1px solid #e2e8f0',
                borderRadius: 12,
                padding: 16,
                background: '#ffffff',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                    <span className={`badge ${c.buildingGrade === '구축' ? 'badge-building' : 'badge-apartment'}`}>
                      {c.buildingGrade} ({c.builtYear}년)
                    </span>
                    <span className="badge badge-common">{c.region}</span>
                    <span className="badge badge-commercial">{c.elevatorProtectRule}</span>
                  </div>
                  <strong style={{ fontSize: 15.5, color: '#0f172a' }}>{c.complexName}</strong>
                  <div style={{ fontSize: 12, color: '#64748b' }}>{c.roadAddress || '주소 미등록'}</div>
                </div>
                <button
                  className="btn btn-danger-ghost btn-sm"
                  onClick={() => {
                    if (window.confirm(`[${c.complexName}] 단지를 삭제하시겠습니까?`)) {
                      onChange(complexes.filter((x) => x.id !== c.id));
                    }
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, fontSize: 12, background: '#f8fafc', padding: 10, borderRadius: 8 }}>
                <div>
                  <div style={{ color: '#64748b' }}>승강기 / 사다리차</div>
                  <strong>
                    {c.elevatorCargoYn ? '화물용O' : '승객용만'} · {c.ladderTruckYn ? '사다리O' : '사다리X'}
                  </strong>
                </div>
                <div>
                  <div style={{ color: '#64748b' }}>예치금 / 소음시간</div>
                  <strong className="num">
                    {formatKRW(c.elevatorDeposit)} · {c.noiseHours.weekday}
                  </strong>
                </div>
                <div>
                  <div style={{ color: '#64748b' }}>난이도 계수</div>
                  <input
                    className="table-input num"
                    style={{ width: 72, padding: '2px 6px', fontWeight: 700 }}
                    type="number"
                    step="0.05"
                    min={0.9}
                    max={1.25}
                    value={c.difficultyCoef}
                    onChange={(e) => handleUpdateCoef(c.id, Number(e.target.value))}
                  />
                </div>
              </div>

              <div style={{ fontSize: 12, color: '#475569' }}>
                <div>• 관리규정: {c.mgmtOfficeRule || '-'}</div>
                {c.notes && <div>• 실무메모: {c.notes}</div>}
                {c.historyCount > 0 && (
                  <div style={{ color: '#059669', fontWeight: 600, marginTop: 2 }}>
                    • 누적 시공 {c.historyCount}건
                    {c.avgActualCostPerPyeong
                      ? ` · 실적 평균 원가 ${formatKRW(c.avgActualCostPerPyeong)}/평`
                      : ''}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
