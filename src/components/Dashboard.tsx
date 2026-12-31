import React from 'react';
import {
  Building2,
  ClipboardList,
  HardHat,
  Home,
  Plus,
  Sparkles,
  Store,
  TrendingUp,
  Wallet,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import type { DemolitionType, ErpDatabase, Estimate, Site } from '../types/erp';
import {
  DEMOLITION_TYPE_LABELS,
  ESTIMATE_STATUS_LABELS,
  SITE_STATUS_LABELS,
} from '../types/erp';
import { calcSiteFinancials, formatKRW } from '../utils/calculations';

interface DashboardProps {
  db: ErpDatabase;
  onStartNewEstimate: (type: DemolitionType) => void;
  onOpenAiModal: () => void;
  onOpenEstimate: (estimate: Estimate) => void;
  onOpenSite: (site: Site) => void;
  onNavigate: (view: 'estimates' | 'sites') => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  db,
  onStartNewEstimate,
  onOpenAiModal,
  onOpenEstimate,
  onOpenSite,
  onNavigate,
}) => {
  const activeSites = db.sites.filter(
    (s) => s.status === 'in_progress' || s.status === 'scheduled' || s.status === 'inspection'
  );
  const inProgressCount = db.sites.filter((s) => s.status === 'in_progress').length;

  const totalContractAmount = db.sites.reduce((sum, s) => sum + (s.contractTotalAmount || 0), 0);
  const financialsList = db.sites.map((s) => ({ site: s, fin: calcSiteFinancials(s) }));
  const totalReceived = financialsList.reduce((sum, x) => sum + x.fin.totalReceived, 0);
  const totalReceivable = financialsList.reduce((sum, x) => sum + x.fin.totalReceivable, 0);
  const totalProfit = financialsList.reduce((sum, x) => sum + x.fin.estimatedProfit, 0);

  const pendingEstimates = db.estimates.filter((e) => e.status === 'draft' || e.status === 'sent');
  const pendingEstimateSum = pendingEstimates.reduce((sum, e) => sum + e.grandTotal, 0);

  const countByType = (type: DemolitionType) => ({
    estimates: db.estimates.filter((e) => e.type === type).length,
    sites: db.sites.filter((s) => s.type === type).length,
  });

  const comStat = countByType('commercial');
  const aptStat = countByType('apartment');
  const bldStat = countByType('building');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span>진행·예정 현장</span>
            <div className="kpi-icon" style={{ background: '#fff7ed', color: '#ea580c' }}>
              <HardHat size={18} />
            </div>
          </div>
          <div className="kpi-value num">{activeSites.length}곳</div>
          <div className="kpi-sub">
            현재 시공중 <strong>{inProgressCount}곳</strong> · 전체 현장 {db.sites.length}곳
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>진행 견적 (작성·발송)</span>
            <div className="kpi-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
              <ClipboardList size={18} />
            </div>
          </div>
          <div className="kpi-value num">{pendingEstimates.length}건</div>
          <div className="kpi-sub num">대기 견적액 {formatKRW(pendingEstimateSum)}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>현장 총 계약액 / 수금</span>
            <div className="kpi-icon" style={{ background: '#ecfdf5', color: '#059669' }}>
              <Wallet size={18} />
            </div>
          </div>
          <div className="kpi-value num">{formatKRW(totalContractAmount)}</div>
          <div className="kpi-sub num">
            수금완료 {formatKRW(totalReceived)} · 미수금 <strong style={{ color: '#dc2626' }}>{formatKRW(totalReceivable)}</strong>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>누적 현장 예상 순이익</span>
            <div className="kpi-icon" style={{ background: '#f5f3ff', color: '#7c3aed' }}>
              <TrendingUp size={18} />
            </div>
          </div>
          <div className="kpi-value num" style={{ color: totalProfit >= 0 ? '#059669' : '#dc2626' }}>
            {formatKRW(totalProfit)}
          </div>
          <div className="kpi-sub">공급가액 대비 지출(인건비·장비·폐기물) 차감</div>
        </div>
      </div>

      {/* Quick Estimate Launch by 3 Demolition Types */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">철거 유형별 빠른 견적 작성</h3>
            <span style={{ fontSize: 12.5, color: '#64748b' }}>
              유형을 선택하거나 카톡·현장 메모를 붙여넣으면 견적 초안이 자동 구성됩니다
            </span>
          </div>
          <button type="button" className="btn btn-ai btn-sm" onClick={onOpenAiModal}>
            <Sparkles size={14} /> 내용으로 자동 작성
          </button>
        </div>
        <div className="type-selector-grid">
          <button className="type-card commercial" onClick={() => onStartNewEstimate('commercial')}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span className="badge badge-commercial">
                <Store size={13} /> 상가 철거
              </span>
              <Plus size={18} color="#2563eb" />
            </div>
            <div style={{ fontSize: 16, fontWeight: 800 }}>상가 원상복구 · 인테리어 철거</div>
            <div style={{ fontSize: 12.5, color: '#64748b' }}>
              음식점·카페·사무실·학원 / 천장·칸막이·바닥·주방덕트·간판·야간할증
            </div>
            <div style={{ fontSize: 12, color: '#2563eb', fontWeight: 700, marginTop: 4 }}>
              견적 {comStat.estimates}건 · 현장 {comStat.sites}곳
            </div>
          </button>

          <button className="type-card apartment" onClick={() => onStartNewEstimate('apartment')}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span className="badge badge-apartment">
                <Home size={13} /> 아파트 세대 철거
              </span>
              <Plus size={18} color="#059669" />
            </div>
            <div style={{ fontSize: 16, fontWeight: 800 }}>아파트 주거 전체 · 부분 철거</div>
            <div style={{ fontSize: 12.5, color: '#64748b' }}>
              싱크대·가구·강마루·욕실·샷시·베란다확장·승강기보양·입주민동의서
            </div>
            <div style={{ fontSize: 12, color: '#059669', fontWeight: 700, marginTop: 4 }}>
              견적 {aptStat.estimates}건 · 현장 {aptStat.sites}곳
            </div>
          </button>

          <button className="type-card building" onClick={() => onStartNewEstimate('building')}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span className="badge badge-building">
                <Building2 size={13} /> 건물 철거
              </span>
              <Plus size={18} color="#d97706" />
            </div>
            <div style={{ fontSize: 16, fontWeight: 800 }}>건물 완파 · 구조물 해체</div>
            <div style={{ fontSize: 12.5, color: '#64748b' }}>
              RC/조적/철골·해체신고·비계/펜스·석면해체·포크레인·25톤 폐기물·멸실
            </div>
            <div style={{ fontSize: 12, color: '#d97706', fontWeight: 700, marginTop: 4 }}>
              견적 {bldStat.estimates}건 · 현장 {bldStat.sites}곳
            </div>
          </button>
        </div>
      </div>

      {/* Active Sites & Recent Estimates */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <HardHat size={17} color="#ea580c" /> 현장별 진행 현황
            </h3>
            <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('sites')}>
              전체 현장 <ArrowRight size={13} />
            </button>
          </div>
          {db.sites.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '28px 0', color: '#94a3b8' }}>
              등록된 현장이 없습니다. 견적서를 계약 확정하여 현장을 생성해 보세요.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {db.sites.slice(0, 5).map((site) => {
                const fin = calcSiteFinancials(site);
                const doneTasks = site.tasks.filter((t) => t.done).length;
                const progress =
                  site.tasks.length > 0 ? Math.round((doneTasks / site.tasks.length) * 100) : 0;

                return (
                  <div
                    key={site.id}
                    onClick={() => onOpenSite(site)}
                    style={{
                      border: '1px solid #e2e8f0',
                      borderRadius: 10,
                      padding: 14,
                      cursor: 'pointer',
                      background: '#fafcff',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span className={`badge badge-${site.type}`}>
                          {DEMOLITION_TYPE_LABELS[site.type]}
                        </span>
                        <span className={`badge badge-status-${site.status}`}>
                          {SITE_STATUS_LABELS[site.status]}
                        </span>
                        <strong style={{ fontSize: 14 }}>{site.name}</strong>
                      </div>
                      <span className="num" style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                        {formatKRW(site.contractTotalAmount)}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#64748b', marginBottom: 8 }}>
                      <span>
                        {site.startDate} ~ {site.endDate} · 담당: {site.managerName || '미배정'}
                      </span>
                      <span className="num">
                        공정 {doneTasks}/{site.tasks.length} ({progress}%)
                      </span>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${progress}%` }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginTop: 8, color: '#475569' }}>
                      <span className="num">지출 원가: {formatKRW(fin.totalExpenses)}</span>
                      <span className="num" style={{ fontWeight: 700, color: fin.estimatedProfit >= 0 ? '#059669' : '#dc2626' }}>
                        예상 순익: {formatKRW(fin.estimatedProfit)} ({fin.profitMarginPct}%)
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <ClipboardList size={17} color="#2563eb" /> 최근 견적서
            </h3>
            <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('estimates')}>
              전체 견적서 <ArrowRight size={13} />
            </button>
          </div>
          {db.estimates.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '28px 0', color: '#94a3b8' }}>
              작성된 견적서가 없습니다.
            </div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>견적번호 / 현장명</th>
                    <th>유형</th>
                    <th>상태</th>
                    <th className="text-right">총 견적액</th>
                  </tr>
                </thead>
                <tbody>
                  {db.estimates.slice(0, 6).map((est) => (
                    <tr key={est.id} onClick={() => onOpenEstimate(est)} style={{ cursor: 'pointer' }}>
                      <td>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{est.title}</div>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>
                          {est.estimateNo} · {est.clientName || '미입력'} · {est.areaPyeong}평
                        </div>
                      </td>
                      <td>
                        <span className={`badge badge-${est.type}`}>
                          {DEMOLITION_TYPE_LABELS[est.type].replace(' 철거', '')}
                        </span>
                      </td>
                      <td>
                        <span className={`badge badge-status-${est.status}`}>
                          {est.status === 'confirmed' && <CheckCircle2 size={11} />}
                          {ESTIMATE_STATUS_LABELS[est.status]}
                        </span>
                      </td>
                      <td className="text-right num" style={{ fontWeight: 700 }}>
                        {formatKRW(est.grandTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
