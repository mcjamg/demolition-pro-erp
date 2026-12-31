import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Building,
  Building2,
  CheckCircle2,
  ClipboardList,
  Hammer,
  HardHat,
  Home,
  LayoutDashboard,
  Lock,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  Store,
} from 'lucide-react';
import type {
  ApartmentComplex,
  ApartmentSpecs,
  AuditLog,
  CompanySettings,
  DemolitionType,
  ErpDatabase,
  Estimate,
  EstimateStatus,
  Site,
  UnitPriceItem,
} from './types/erp';
import { INITIAL_DB } from './data/seedData';
import { loadDatabase, loginWithPassword, saveDatabase } from './api/erpApi';
import { addDaysISO, getDefaultTasksForSite, todayISO, uid } from './utils/calculations';
import { Dashboard } from './components/Dashboard';
import { EstimateList } from './components/EstimateList';
import { EstimateEditor } from './components/EstimateEditor';
import { EstimatePrintModal } from './components/EstimatePrintModal';
import { SiteList } from './components/SiteList';
import { SiteDetail } from './components/SiteDetail';
import { UnitPriceManager } from './components/UnitPriceManager';
import { ComplexManager } from './components/ComplexManager';
import { SettingsView } from './components/SettingsView';
import { AiEstimateModal } from './components/AiEstimateModal';

type AppView =
  | 'dashboard'
  | 'estimates'
  | 'estimate_editor'
  | 'sites'
  | 'site_detail'
  | 'complexes'
  | 'unit_prices'
  | 'settings';

export function App() {
  const [db, setDb] = useState<ErpDatabase>(INITIAL_DB);
  const [loaded, setLoaded] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [storageMode, setStorageMode] = useState<'server' | 'local'>('server');

  const [view, setView] = useState<AppView>('dashboard');
  const [editingEstimate, setEditingEstimate] = useState<Estimate | null>(null);
  const [newEstimateType, setNewEstimateType] = useState<DemolitionType>('commercial');
  const [printingEstimate, setPrintingEstimate] = useState<Estimate | null>(null);
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiDraftSeq, setAiDraftSeq] = useState(0);
  const [selectedSiteId, setSelectedSiteId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const reloadFromServer = async (showNotice = false) => {
    const res = await loadDatabase();
    if (res.authRequired) {
      setAuthRequired(true);
      setLoaded(true);
      return;
    }
    setAuthRequired(false);
    setDb(res.db);
    setStorageMode(res.storageMode);
    setLoaded(true);
    if (showNotice) {
      notify(
        res.storageMode === 'server'
          ? '서버의 최신 ERP 데이터로 동기화되었습니다.'
          : '브라우저 저장소 데이터를 불러왔습니다.'
      );
    }
  };

  useEffect(() => {
    reloadFromServer(false);
  }, []);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const res = await loginWithPassword(passwordInput, true);
    if (res.ok) {
      setPasswordInput('');
      await reloadFromServer(false);
    } else {
      setAuthError(res.message || '비밀번호를 다시 확인해 주세요.');
    }
  };

  const persist = (updater: (prev: ErpDatabase) => ErpDatabase) => {
    setDb((prev) => {
      const next = updater(prev);
      saveDatabase(next).then((mode) => setStorageMode(mode));
      return next;
    });
  };

  const nextEstimateNo = useMemo(() => {
    const year = new Date().getFullYear();
    const prefix = `GT-${year}-`;
    const maxNum = db.estimates.reduce((max, e) => {
      if (e.estimateNo.startsWith(prefix)) {
        const numPart = e.estimateNo.slice(prefix.length).split('-')[0];
        const n = Number(numPart);
        if (Number.isFinite(n) && n > max) return n;
      }
      return max;
    }, 0);
    return `${prefix}${String(maxNum + 1).padStart(4, '0')}-01`;
  }, [db.estimates]);

  const nextSiteCode = useMemo(() => {
    const year = new Date().getFullYear();
    const prefix = `SITE-${year}-`;
    const maxNum = db.sites.reduce((max, s) => {
      if (s.siteCode.startsWith(prefix)) {
        const n = Number(s.siteCode.slice(prefix.length));
        if (Number.isFinite(n) && n > max) return n;
      }
      return max;
    }, 0);
    return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
  }, [db.sites]);

  const selectedSite = useMemo(
    () => db.sites.find((s) => s.id === selectedSiteId) ?? null,
    [db.sites, selectedSiteId]
  );

  // Handlers
  const handleStartNewEstimate = (type: DemolitionType) => {
    setEditingEstimate(null);
    setNewEstimateType(type);
    setView('estimate_editor');
  };

  const handleEditEstimate = (estimate: Estimate) => {
    setEditingEstimate(estimate);
    setNewEstimateType(estimate.type);
    setView('estimate_editor');
  };

  const handleApplyAiEstimate = (draftEstimate: Estimate) => {
    setEditingEstimate(draftEstimate);
    setNewEstimateType(draftEstimate.type);
    setAiDraftSeq((n) => n + 1);
    setShowAiModal(false);
    setView('estimate_editor');
    notify('AI 견적 초안이 적용되었습니다. 내역과 단가를 확인한 뒤 저장해 주세요.');
  };

  const handleSaveEstimate = (
    estimate: Estimate,
    openPrint = false,
    newAuditLogs: AuditLog[] = []
  ) => {
    persist((prev) => {
      const exists = prev.estimates.some((e) => e.id === estimate.id);
      const estimates = exists
        ? prev.estimates.map((e) => (e.id === estimate.id ? estimate : e))
        : [estimate, ...prev.estimates];
      const auditLogs =
        newAuditLogs.length > 0 ? [...newAuditLogs, ...(prev.auditLogs || [])] : prev.auditLogs || [];
      return { ...prev, estimates, auditLogs };
    });
    notify(`견적서 [${estimate.estimateNo}]이(가) 저장되었습니다.`);
    setView('estimates');
    if (openPrint) {
      setPrintingEstimate(estimate);
    }
  };

  const handleDuplicateEstimate = (source: Estimate) => {
    const copy: Estimate = {
      ...source,
      id: uid('est'),
      estimateNo: nextEstimateNo,
      title: `${source.title} (사본)`,
      status: 'draft',
      createdAt: todayISO(),
      updatedAt: todayISO(),
      validUntil: addDaysISO(todayISO(), 15),
      linkedSiteId: undefined,
      items: source.items.map((item) => ({ ...item, id: uid('item') })),
    };
    persist((prev) => ({ ...prev, estimates: [copy, ...prev.estimates] }));
    notify(`견적서가 복사되었습니다 (${copy.estimateNo}).`);
  };

  const handleDeleteEstimate = (id: string) => {
    persist((prev) => ({
      ...prev,
      estimates: prev.estimates.filter((e) => e.id !== id),
    }));
    notify('견적서가 삭제되었습니다.');
  };

  const handleChangeEstimateStatus = (id: string, status: EstimateStatus) => {
    persist((prev) => ({
      ...prev,
      estimates: prev.estimates.map((e) =>
        e.id === id ? { ...e, status, updatedAt: todayISO() } : e
      ),
    }));
  };

  const handleConvertEstimateToSite = (est: Estimate) => {
    if (est.linkedSiteId) {
      setSelectedSiteId(est.linkedSiteId);
      setView('site_detail');
      return;
    }

    const startDate = todayISO();
    const durationDays = est.type === 'building' ? 14 : est.type === 'commercial' ? 4 : 3;
    const endDate = addDaysISO(startDate, durationDays);
    const deposit = Math.round(est.grandTotal * 0.3);

    const newSite: Site = {
      id: uid('site'),
      siteCode: nextSiteCode,
      estimateId: est.id,
      complexId: est.type === 'apartment' ? (est.specs as ApartmentSpecs).complexId : undefined,
      type: est.type,
      demolitionScope: est.demolitionScope,
      name: est.title,
      address: est.siteAddress,
      clientName: est.clientName,
      clientContact: est.clientContact,
      clientCompany: est.clientCompany,
      managerName: '',
      status: 'scheduled',
      startDate,
      endDate,
      areaPyeong: est.areaPyeong,
      contractSupplyAmount: est.supplyTotal,
      contractVatAmount: est.vatAmount,
      contractTotalAmount: est.grandTotal,
      tasks: getDefaultTasksForSite(est.type, startDate),
      dailyLogs: [],
      wastes: [],
      expenses: [],
      changeOrders: [],
      payments: [
        {
          id: uid('pay'),
          date: startDate,
          stage: '계약금',
          amount: deposit,
          status: 'scheduled',
          method: '계좌이체',
          note: '계약금 30%',
        },
        {
          id: uid('pay'),
          date: endDate,
          stage: '잔금',
          amount: est.grandTotal - deposit,
          status: 'scheduled',
          method: '계좌이체',
          note: '준공 후 잔금',
        },
      ],
      notes: est.memo || '',
      createdAt: todayISO(),
      updatedAt: todayISO(),
    };

    persist((prev) => ({
      ...prev,
      sites: [newSite, ...prev.sites],
      estimates: prev.estimates.map((e) =>
        e.id === est.id ? { ...e, status: 'confirmed', linkedSiteId: newSite.id, updatedAt: todayISO() } : e
      ),
    }));

    setSelectedSiteId(newSite.id);
    setView('site_detail');
    notify(`견적서 [${est.estimateNo}]이(가) 계약 확정되어 현장 [${newSite.siteCode}]이 생성되었습니다.`);
  };

  const handleCreateSite = (site: Site) => {
    persist((prev) => ({ ...prev, sites: [site, ...prev.sites] }));
    setSelectedSiteId(site.id);
    setView('site_detail');
    notify(`신규 현장 [${site.siteCode}]이 등록되었습니다.`);
  };

  const handleUpdateSite = (updated: Site) => {
    persist((prev) => ({
      ...prev,
      sites: prev.sites.map((s) => (s.id === updated.id ? updated : s)),
    }));
  };

  const handleDeleteSite = (id: string) => {
    persist((prev) => ({
      ...prev,
      sites: prev.sites.filter((s) => s.id !== id),
      estimates: prev.estimates.map((e) =>
        e.linkedSiteId === id ? { ...e, linkedSiteId: undefined } : e
      ),
    }));
    notify('현장이 삭제되었습니다.');
  };

  const handleUpdateUnitPrices = (next: UnitPriceItem[]) => {
    persist((prev) => ({ ...prev, unitPrices: next }));
  };

  const handleUpdateComplexes = (next: ApartmentComplex[]) => {
    persist((prev) => ({ ...prev, apartmentComplexes: next }));
  };

  const handleSaveCompany = (company: CompanySettings) => {
    persist((prev) => ({ ...prev, company }));
  };

  const handleImportDatabase = (imported: ErpDatabase) => {
    persist(() => imported);
  };

  const pageMeta: Record<AppView, { title: string; subtitle: string }> = {
    dashboard: {
      title: '통합 대시보드',
      subtitle: '상가 · 아파트 세대 · 건물 철거 견적 및 현장별 공정·손익 현황',
    },
    estimates: {
      title: '견적서 관리',
      subtitle: '작성된 철거 견적서 조회, A4 인쇄/PDF 출력, 문자 요약 복사 및 현장 전환',
    },
    estimate_editor: {
      title: editingEstimate ? `견적서 수정 (${editingEstimate.estimateNo})` : '새 철거 견적서 작성',
      subtitle: '상가 / 아파트 세대 / 건물별 현장 조건 입력 및 자동 단가 산출',
    },
    sites: {
      title: '현장별 관리 ERP',
      subtitle: '착공부터 준공까지 현장별 공정·작업일지·폐기물·원가·수금·순이익 통합 관리',
    },
    site_detail: {
      title: selectedSite ? selectedSite.name : '현장 상세 관리',
      subtitle: selectedSite ? `${selectedSite.siteCode} · ${selectedSite.address}` : '',
    },
    complexes: {
      title: '아파트 단지 마스터 (S6)',
      subtitle: '수원·경기 단지별 구축/신축 등급, 승강기 보양 규정, 예치금, 소음시간 및 난이도 보정계수 관리',
    },
    unit_prices: {
      title: '표준 단가표 마스터 (6요소 필수 · v1.0)',
      subtitle: '아파트(L1~L4·욕실·싱크대) · 벽체(WALL) · 상가(완전/부분) · 건물해체(방호·인허가) 2026 기준 단가',
    },
    settings: {
      title: '회사 정보 & 데이터 백업',
      subtitle: '국토포레스 철거 공급자 정보, 기본 특약사항 및 로컬 DB 백업/복원',
    },
  };

  if (!loaded) {
    return (
      <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', color: '#475569' }}>
        국토포레스 철거 ERP 데이터를 불러오는 중...
      </div>
    );
  }

  if (authRequired) {
    return (
      <div className="auth-shell">
        <form className="auth-card" onSubmit={handleLoginSubmit}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="brand-icon">
              <Lock size={20} />
            </div>
            <div>
              <div style={{ fontSize: 18, fontWeight: 800, color: '#0f172a' }}>국토포레스 철거 ERP 로그인</div>
              <div style={{ fontSize: 12.5, color: '#64748b' }}>관리자 비밀번호를 입력해 접속하세요</div>
            </div>
          </div>
          <div className="field">
            <label>비밀번호</label>
            <input
              className="input"
              type="password"
              required
              autoFocus
              placeholder="비밀번호 입력"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
            />
          </div>
          {authError && <div style={{ color: '#dc2626', fontSize: 12.5, fontWeight: 600 }}>{authError}</div>}
          <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '10px 14px' }}>
            접속하기
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="app-shell">
      {/* Sidebar */}
      <aside className="sidebar no-print">
        <div className="sidebar-brand">
          <div className="brand-icon">
            <Hammer size={21} />
          </div>
          <div>
            <div className="brand-title">국토포레스 철거</div>
            <div className="brand-sub">{db.company.region || '수원·경기'} · {db.company.phone}</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">메인 메뉴</div>
          <button
            className={`nav-item ${view === 'dashboard' ? 'active' : ''}`}
            onClick={() => setView('dashboard')}
          >
            <LayoutDashboard size={17} />
            <span>대시보드</span>
          </button>
          <button
            className={`nav-item ${view === 'estimates' || view === 'estimate_editor' ? 'active' : ''}`}
            onClick={() => setView('estimates')}
          >
            <ClipboardList size={17} />
            <span>견적서 관리</span>
            <span className="nav-badge num">{db.estimates.length}</span>
          </button>
          <button
            className={`nav-item ${view === 'sites' || view === 'site_detail' ? 'active' : ''}`}
            onClick={() => setView('sites')}
          >
            <HardHat size={17} />
            <span>현장별 관리</span>
            <span className="nav-badge num">{db.sites.length}</span>
          </button>

          <div className="nav-section-label">유형별 빠른 견적</div>
          <button className="nav-item" onClick={() => handleStartNewEstimate('commercial')}>
            <Store size={16} color="#60a5fa" />
            <span>상가 철거 견적</span>
          </button>
          <button className="nav-item" onClick={() => handleStartNewEstimate('apartment')}>
            <Home size={16} color="#34d399" />
            <span>아파트 세대 견적</span>
          </button>
          <button className="nav-item" onClick={() => handleStartNewEstimate('building')}>
            <Building2 size={16} color="#fbbf24" />
            <span>건물 철거 견적</span>
          </button>

          <div className="nav-section-label">마스터 / 설정</div>
          <button
            className={`nav-item ${view === 'complexes' ? 'active' : ''}`}
            onClick={() => setView('complexes')}
          >
            <Building size={17} />
            <span>단지 마스터</span>
            <span className="nav-badge num">{(db.apartmentComplexes || []).length}</span>
          </button>
          <button
            className={`nav-item ${view === 'unit_prices' ? 'active' : ''}`}
            onClick={() => setView('unit_prices')}
          >
            <BookOpen size={17} />
            <span>표준 단가표 (6요소)</span>
            <span className="nav-badge num">{db.unitPrices.length}</span>
          </button>
          <button
            className={`nav-item ${view === 'settings' ? 'active' : ''}`}
            onClick={() => setView('settings')}
          >
            <Settings size={17} />
            <span>회사정보 · 백업</span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <div className={`storage-pill ${storageMode === 'local' ? 'local' : ''}`}>
            <span>●</span>
            {storageMode === 'server' ? '웹 서버 DB 실시간 저장' : '브라우저 로컬 저장'}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="main-area">
        <header className="topbar no-print">
          <div>
            <h2 className="page-title">{pageMeta[view].title}</h2>
            <p className="page-subtitle">{pageMeta[view].subtitle}</p>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {storageMode === 'server' && (
              <button
                className="btn btn-secondary btn-sm"
                title="다른 기기(PC/스마트폰)에서 수정한 최신 데이터 불러오기"
                onClick={() => reloadFromServer(true)}
              >
                <RefreshCw size={14} /> 동기화
              </button>
            )}
            {view !== 'estimate_editor' && (
              <>
                <button className="btn btn-ai" onClick={() => setShowAiModal(true)}>
                  <Sparkles size={15} /> 내용으로 자동 작성
                </button>
                <button className="btn btn-primary" onClick={() => handleStartNewEstimate('commercial')}>
                  <Plus size={16} /> 새 견적서
                </button>
              </>
            )}
          </div>
        </header>

        <main className="content-container">
          {view === 'dashboard' && (
            <Dashboard
              db={db}
              onStartNewEstimate={handleStartNewEstimate}
              onOpenAiModal={() => setShowAiModal(true)}
              onOpenEstimate={handleEditEstimate}
              onOpenSite={(site) => {
                setSelectedSiteId(site.id);
                setView('site_detail');
              }}
              onNavigate={(target) => setView(target)}
            />
          )}

          {view === 'estimates' && (
            <EstimateList
              estimates={db.estimates}
              company={db.company}
              onCreateNew={handleStartNewEstimate}
              onEdit={handleEditEstimate}
              onDuplicate={handleDuplicateEstimate}
              onDelete={handleDeleteEstimate}
              onPrint={(est) => setPrintingEstimate(est)}
              onChangeStatus={handleChangeEstimateStatus}
              onConvertToSite={handleConvertEstimateToSite}
              onOpenLinkedSite={(siteId) => {
                setSelectedSiteId(siteId);
                setView('site_detail');
              }}
              onNotify={notify}
            />
          )}

          {view === 'estimate_editor' && (
            <EstimateEditor
              key={`${editingEstimate ? editingEstimate.id : `new_${newEstimateType}`}_${aiDraftSeq}`}
              initialEstimate={editingEstimate}
              defaultType={newEstimateType}
              nextEstimateNo={nextEstimateNo}
              unitPrices={db.unitPrices}
              apartmentComplexes={db.apartmentComplexes || []}
              company={db.company}
              onOpenAiModal={() => setShowAiModal(true)}
              onSave={(est, logs) => handleSaveEstimate(est, false, logs)}
              onSaveAndPrint={(est, logs) => handleSaveEstimate(est, true, logs)}
              onCancel={() => setView('estimates')}
            />
          )}

          {view === 'sites' && (
            <SiteList
              sites={db.sites}
              nextSiteCode={nextSiteCode}
              onSelectSite={(site) => {
                setSelectedSiteId(site.id);
                setView('site_detail');
              }}
              onCreateSite={handleCreateSite}
              onDeleteSite={handleDeleteSite}
            />
          )}

          {view === 'site_detail' && selectedSite && (
            <SiteDetail
              site={selectedSite}
              company={db.company}
              linkedEstimate={db.estimates.find((e) => e.id === selectedSite.estimateId)}
              onUpdateSite={handleUpdateSite}
              onOpenEstimate={handleEditEstimate}
              onBack={() => setView('sites')}
              onNotify={notify}
            />
          )}

          {view === 'complexes' && (
            <ComplexManager
              complexes={db.apartmentComplexes || []}
              onChange={handleUpdateComplexes}
              onNotify={notify}
            />
          )}

          {view === 'unit_prices' && (
            <UnitPriceManager
              unitPrices={db.unitPrices}
              onChange={handleUpdateUnitPrices}
              onNotify={notify}
            />
          )}

          {view === 'settings' && (
            <SettingsView
              db={db}
              storageMode={storageMode}
              onSaveCompany={handleSaveCompany}
              onImportDatabase={handleImportDatabase}
              onRefreshFromServer={() => reloadFromServer(true)}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-nav no-print">
        <button
          className={`mobile-nav-btn ${view === 'dashboard' ? 'active' : ''}`}
          onClick={() => setView('dashboard')}
        >
          <LayoutDashboard size={18} />
          <span>대시보드</span>
        </button>
        <button
          className={`mobile-nav-btn ${view === 'estimates' || view === 'estimate_editor' ? 'active' : ''}`}
          onClick={() => setView('estimates')}
        >
          <ClipboardList size={18} />
          <span>견적서</span>
        </button>
        <button
          className={`mobile-nav-btn ${view === 'sites' || view === 'site_detail' ? 'active' : ''}`}
          onClick={() => setView('sites')}
        >
          <HardHat size={18} />
          <span>현장관리</span>
        </button>
        <button
          className={`mobile-nav-btn ${view === 'unit_prices' ? 'active' : ''}`}
          onClick={() => setView('unit_prices')}
        >
          <BookOpen size={18} />
          <span>단가표</span>
        </button>
        <button
          className={`mobile-nav-btn ${view === 'settings' ? 'active' : ''}`}
          onClick={() => setView('settings')}
        >
          <Settings size={18} />
          <span>설정</span>
        </button>
      </nav>

      {/* AI Auto Estimate Modal */}
      {showAiModal && (
        <AiEstimateModal
          unitPrices={db.unitPrices}
          nextEstimateNo={nextEstimateNo}
          company={db.company}
          onApply={handleApplyAiEstimate}
          onClose={() => setShowAiModal(false)}
        />
      )}

      {/* Print Preview Modal */}
      {printingEstimate && (
        <EstimatePrintModal
          estimate={printingEstimate}
          company={db.company}
          onClose={() => setPrintingEstimate(null)}
          onNotify={notify}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className="toast no-print">
          <CheckCircle2 size={16} color="#4ade80" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default App;
