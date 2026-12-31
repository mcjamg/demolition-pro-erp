import React, { useMemo, useState } from 'react';
import {
  Calendar,
  HardHat,
  MapPin,
  Plus,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type { DemolitionType, Site, SiteStatus } from '../types/erp';
import { DEMOLITION_TYPE_LABELS, SITE_STATUS_LABELS } from '../types/erp';
import {
  addDaysISO,
  calcSiteFinancials,
  formatKRW,
  getDefaultTasksForSite,
  todayISO,
  uid,
} from '../utils/calculations';

interface SiteListProps {
  sites: Site[];
  nextSiteCode: string;
  onSelectSite: (site: Site) => void;
  onCreateSite: (site: Site) => void;
  onDeleteSite: (id: string) => void;
}

export const SiteList: React.FC<SiteListProps> = ({
  sites,
  nextSiteCode,
  onSelectSite,
  onCreateSite,
  onDeleteSite,
}) => {
  const [typeFilter, setTypeFilter] = useState<'all' | DemolitionType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | SiteStatus>('all');
  const [search, setSearch] = useState('');
  const [showNewModal, setShowNewModal] = useState(false);

  // Quick New Site Form State
  const today = todayISO();
  const [newType, setNewType] = useState<DemolitionType>('commercial');
  const [newName, setNewName] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newClientName, setNewClientName] = useState('');
  const [newClientContact, setNewClientContact] = useState('');
  const [newManager, setNewManager] = useState('');
  const [newArea, setNewArea] = useState(30);
  const [newStart, setNewStart] = useState(today);
  const [newEnd, setNewEnd] = useState(addDaysISO(today, 5));
  const [newSupply, setNewSupply] = useState(5000000);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sites.filter((s) => {
      if (typeFilter !== 'all' && s.type !== typeFilter) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (q) {
        const hay = `${s.siteCode} ${s.name} ${s.address} ${s.clientName} ${s.managerName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sites, typeFilter, statusFilter, search]);

  const summary = useMemo(() => {
    return filtered.reduce(
      (acc, s) => {
        const fin = calcSiteFinancials(s);
        acc.contract += fin.contractTotal;
        acc.expenses += fin.totalExpenses;
        acc.profit += fin.estimatedProfit;
        acc.receivable += fin.totalReceivable;
        return acc;
      },
      { contract: 0, expenses: 0, profit: 0, receivable: 0 }
    );
  }, [filtered]);

  const handleSubmitNew = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const vat = Math.round(newSupply * 0.1);
    const total = newSupply + vat;
    const site: Site = {
      id: uid('site'),
      siteCode: nextSiteCode,
      type: newType,
      name: newName.trim(),
      address: newAddress.trim(),
      clientName: newClientName.trim(),
      clientContact: newClientContact.trim(),
      clientCompany: '',
      managerName: newManager.trim(),
      status: 'scheduled',
      startDate: newStart,
      endDate: newEnd,
      areaPyeong: newArea,
      contractSupplyAmount: newSupply,
      contractVatAmount: vat,
      contractTotalAmount: total,
      tasks: getDefaultTasksForSite(newType, newStart),
      dailyLogs: [],
      wastes: [],
      expenses: [],
      payments: [
        {
          id: uid('pay'),
          date: newStart,
          stage: '계약금',
          amount: Math.round(total * 0.3),
          status: 'scheduled',
          method: '계좌이체',
          note: '',
        },
        {
          id: uid('pay'),
          date: newEnd,
          stage: '잔금',
          amount: total - Math.round(total * 0.3),
          status: 'scheduled',
          method: '계좌이체',
          note: '',
        },
      ],
      notes: '',
      createdAt: todayISO(),
      updatedAt: todayISO(),
    };
    onCreateSite(site);
    setShowNewModal(false);
    setNewName('');
    setNewAddress('');
    setNewClientName('');
    setNewClientContact('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Financial Summary Strip */}
      <div className="kpi-grid" style={{ marginBottom: 0 }}>
        <div className="kpi-card">
          <div className="kpi-top">조회 현장 계약 총액</div>
          <div className="kpi-value num">{formatKRW(summary.contract)}</div>
          <div className="kpi-sub">총 {filtered.length}개 현장</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">누적 현장 지출 원가</div>
          <div className="kpi-value num">{formatKRW(summary.expenses)}</div>
          <div className="kpi-sub">인건비·장비·폐기물·경비</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">예상 순이익 (공급가 기준)</div>
          <div
            className="kpi-value num"
            style={{ color: summary.profit >= 0 ? '#059669' : '#dc2626' }}
          >
            {formatKRW(summary.profit)}
          </div>
          <div className="kpi-sub">현장별 손익 합산</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">잔여 미수금</div>
          <div
            className="kpi-value num"
            style={{ color: summary.receivable > 0 ? '#ea580c' : '#059669' }}
          >
            {formatKRW(summary.receivable)}
          </div>
          <div className="kpi-sub">계약총액 대비 미입금액</div>
        </div>
      </div>

      {/* Filters & Action */}
      <div className="card">
        <div className="filter-bar">
          <div className="chip-group">
            <button
              className={`chip-btn ${typeFilter === 'all' ? 'active' : ''}`}
              onClick={() => setTypeFilter('all')}
            >
              전체 유형
            </button>
            <button
              className={`chip-btn ${typeFilter === 'commercial' ? 'active' : ''}`}
              onClick={() => setTypeFilter('commercial')}
            >
              상가
            </button>
            <button
              className={`chip-btn ${typeFilter === 'apartment' ? 'active' : ''}`}
              onClick={() => setTypeFilter('apartment')}
            >
              아파트 세대
            </button>
            <button
              className={`chip-btn ${typeFilter === 'building' ? 'active' : ''}`}
              onClick={() => setTypeFilter('building')}
            >
              건물
            </button>
          </div>

          <select
            className="select"
            style={{ width: 140 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | SiteStatus)}
          >
            <option value="all">전체 공정상태</option>
            {(Object.keys(SITE_STATUS_LABELS) as SiteStatus[]).map((st) => (
              <option key={st} value={st}>
                {SITE_STATUS_LABELS[st]}
              </option>
            ))}
          </select>

          <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
            <Search
              size={15}
              color="#94a3b8"
              style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              className="input"
              style={{ paddingLeft: 32 }}
              placeholder="현장명, 코드, 주소, 담당자, 고객명 검색..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <button className="btn btn-primary" onClick={() => setShowNewModal(true)}>
            <Plus size={15} /> 신규 현장 직접 등록
          </button>
        </div>

        {filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '44px 16px', color: '#94a3b8' }}>
            조건에 맞는 현장이 없습니다. 견적서에서 [현장 생성]을 누르거나 신규 현장을 등록해 주세요.
          </div>
        ) : (
          <div className="grid-2">
            {filtered.map((site) => {
              const fin = calcSiteFinancials(site);
              const doneCount = site.tasks.filter((t) => t.done).length;
              const progress =
                site.tasks.length > 0 ? Math.round((doneCount / site.tasks.length) * 100) : 0;

              return (
                <div
                  key={site.id}
                  onClick={() => onSelectSite(site)}
                  style={{
                    border: '1px solid #e2e8f0',
                    borderRadius: 12,
                    padding: 18,
                    background: '#ffffff',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                    transition: 'box-shadow 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                        <span className="num" style={{ fontSize: 11.5, fontWeight: 700, color: '#64748b' }}>
                          {site.siteCode}
                        </span>
                        <span className={`badge badge-${site.type}`}>
                          {DEMOLITION_TYPE_LABELS[site.type]}
                        </span>
                        <span className={`badge badge-status-${site.status}`}>
                          {SITE_STATUS_LABELS[site.status]}
                        </span>
                      </div>
                      <div style={{ fontSize: 16, fontWeight: 800, color: '#0f172a' }}>{site.name}</div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-sm"
                      title="현장 삭제"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (window.confirm(`현장 [${site.name}]을(를) 삭제하시겠습니까?`)) {
                          onDeleteSite(site.id);
                        }
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12.5, color: '#475569' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <MapPin size={13} color="#94a3b8" /> {site.address || '주소 미입력'} ({site.areaPyeong}평)
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Calendar size={13} color="#94a3b8" /> {site.startDate} ~ {site.endDate}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <User size={13} color="#94a3b8" /> 담당: {site.managerName || '미배정'} · 발주: {site.clientName || '-'}
                      </span>
                    </div>
                  </div>

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5 }}>
                      <span style={{ color: '#64748b' }}>
                        공정 진행률 ({doneCount}/{site.tasks.length}) · 일지 {site.dailyLogs.length}건 · 폐기물 {site.wastes.length}건
                      </span>
                      <strong className="num">{progress}%</strong>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${progress}%` }} />
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, 1fr)',
                      gap: 8,
                      paddingTop: 10,
                      borderTop: '1px solid #f1f5f9',
                      fontSize: 12,
                    }}
                  >
                    <div>
                      <div style={{ color: '#64748b' }}>계약총액</div>
                      <div className="num" style={{ fontWeight: 800, color: '#0f172a', fontSize: 13.5 }}>
                        {formatKRW(fin.contractTotal)}
                      </div>
                    </div>
                    <div>
                      <div style={{ color: '#64748b' }}>누적 지출원가</div>
                      <div className="num" style={{ fontWeight: 700, color: '#475569', fontSize: 13.5 }}>
                        {formatKRW(fin.totalExpenses)}
                      </div>
                    </div>
                    <div>
                      <div style={{ color: '#64748b' }}>예상 순익 ({fin.profitMarginPct}%)</div>
                      <div
                        className="num"
                        style={{
                          fontWeight: 800,
                          color: fin.estimatedProfit >= 0 ? '#059669' : '#dc2626',
                          fontSize: 13.5,
                        }}
                      >
                        {formatKRW(fin.estimatedProfit)}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Direct Site Creation Modal */}
      {showNewModal && (
        <div className="modal-backdrop" onClick={() => setShowNewModal(false)}>
          <div className="modal-panel" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <strong style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <HardHat size={17} color="#ea580c" /> 신규 현장 직접 등록 ({nextSiteCode})
              </strong>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowNewModal(false)}>
                <X size={14} />
              </button>
            </div>
            <form className="modal-body" onSubmit={handleSubmitNew} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-grid-2">
                <div className="field">
                  <label>철거 유형</label>
                  <select
                    className="select"
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as DemolitionType)}
                  >
                    <option value="commercial">상가 철거</option>
                    <option value="apartment">아파트 세대 철거</option>
                    <option value="building">건물 철거</option>
                  </select>
                </div>
                <div className="field">
                  <label>면적 (평)</label>
                  <input
                    className="input num"
                    type="number"
                    value={newArea}
                    onChange={(e) => setNewArea(Number(e.target.value))}
                  />
                </div>
              </div>
              <div className="field">
                <label>현장명 *</label>
                <input
                  className="input"
                  required
                  placeholder="예: 서초동 25평 카페 원상복구 현장"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </div>
              <div className="field">
                <label>현장 주소</label>
                <input
                  className="input"
                  placeholder="도로명 또는 지번 주소"
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                />
              </div>
              <div className="form-grid-2">
                <div className="field">
                  <label>발주처 / 고객명</label>
                  <input
                    className="input"
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>고객 연락처</label>
                  <input
                    className="input"
                    value={newClientContact}
                    onChange={(e) => setNewClientContact(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>현장 담당자 (소장)</label>
                  <input
                    className="input"
                    placeholder="예: 김소장"
                    value={newManager}
                    onChange={(e) => setNewManager(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>계약 공급가액 (원, VAT 별도)</label>
                  <input
                    className="input num"
                    type="number"
                    step="10000"
                    value={newSupply}
                    onChange={(e) => setNewSupply(Number(e.target.value))}
                  />
                </div>
                <div className="field">
                  <label>착공일</label>
                  <input
                    className="input"
                    type="date"
                    value={newStart}
                    onChange={(e) => setNewStart(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>준공 예정일</label>
                  <input
                    className="input"
                    type="date"
                    value={newEnd}
                    onChange={(e) => setNewEnd(e.target.value)}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowNewModal(false)}>
                  취소
                </button>
                <button type="submit" className="btn btn-primary">
                  현장 등록 완료
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
