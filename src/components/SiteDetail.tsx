import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  FileCheck2,
  FilePlus2,
  FileText,
  Plus,
  Printer,
  Receipt,
  Trash2,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import type {
  ApprovalMethod,
  ChangeOrder,
  ChangeOrderReason,
  CompanySettings,
  DailyLog,
  Estimate,
  ExpenseCategory,
  ExpenseRecord,
  PaymentRecord,
  PaymentStage,
  Site,
  SiteStatus,
  WasteCategory,
  WasteRecord,
} from '../types/erp';
import { DEMOLITION_SCOPE_LABELS, DEMOLITION_TYPE_LABELS, SITE_STATUS_LABELS } from '../types/erp';
import { calcSiteFinancials, formatKRW, todayISO, uid } from '../utils/calculations';

interface SiteDetailProps {
  site: Site;
  company: CompanySettings;
  linkedEstimate?: Estimate;
  onUpdateSite: (updated: Site) => void;
  onOpenEstimate: (estimate: Estimate) => void;
  onBack: () => void;
  onNotify: (msg: string) => void;
}

type SiteTab = 'overview' | 'change_orders' | 'logs' | 'wastes' | 'expenses' | 'payments';

const WASTE_CATEGORIES: WasteCategory[] = [
  '혼합건설폐기물',
  '건설폐재류(벽돌·토사)',
  '폐콘크리트(순수)',
  '불연성(타일·몰탈)',
  '폐석고보드·판넬',
  '폐목재',
  '고철/비철(유가물)',
  '지정폐기물(석면)',
  '사업장생활폐기물',
];

const CO_REASONS: ChangeOrderReason[] = [
  '현장조건변경',
  '숨은철거물발견',
  '고객요청',
  '법규추가',
  '물량증감',
  '기타',
];

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  '인건비',
  '장비대',
  '폐기물처리',
  '자재/보양',
  '식대/유류',
  '인허가/민원',
  '외주/기타',
];

const PAYMENT_STAGES: PaymentStage[] = ['계약금', '중도금', '잔금', '추가공사', '기타'];

export const SiteDetail: React.FC<SiteDetailProps> = ({
  site,
  company,
  linkedEstimate,
  onUpdateSite,
  onOpenEstimate,
  onBack,
  onNotify,
}) => {
  const [tab, setTab] = useState<SiteTab>('overview');
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [printingCo, setPrintingCo] = useState<ChangeOrder | null>(null);
  const fin = calcSiteFinancials(site);
  const doneTasks = site.tasks.filter((t) => t.done).length;
  const progress = site.tasks.length > 0 ? Math.round((doneTasks / site.tasks.length) * 100) : 0;
  const changeOrders = site.changeOrders || [];

  // 추가공사(CO) 폼
  const [coReason, setCoReason] = useState<ChangeOrderReason>('숨은철거물발견');
  const [coRequestedBy, setCoRequestedBy] = useState<'현장' | '고객' | '회사'>('현장');
  const [coDesc, setCoDesc] = useState('');
  const [coDelta, setCoDelta] = useState(0);
  const [coMethod, setCoMethod] = useState<ApprovalMethod>('문자');
  const [coEvidence, setCoEvidence] = useState('');

  // New Task Form
  const [taskPhase, setTaskPhase] = useState('본철거');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDue, setTaskDue] = useState(todayISO());

  // New Daily Log Form
  const [logDate, setLogDate] = useState(todayISO());
  const [logWeather, setLogWeather] = useState('맑음');
  const [logWorkers, setLogWorkers] = useState(4);
  const [logEquip, setLogEquip] = useState('');
  const [logSummary, setLogSummary] = useState('');
  const [logIssues, setLogIssues] = useState('');

  // New Waste Form
  const [wasteDate, setWasteDate] = useState(todayISO());
  const [wasteCat, setWasteCat] = useState<WasteCategory>('혼합건설폐기물');
  const [wasteTruck, setWasteTruck] = useState('2.5톤');
  const [wasteCount, setWasteCount] = useState(1);
  const [wasteTon, setWasteTon] = useState(2.5);
  const [wasteSiteName, setWasteSiteName] = useState('');
  const [wasteCost, setWasteCost] = useState(450000);
  const [wasteAllbaro, setWasteAllbaro] = useState('');
  const [wasteAlsoAddExpense, setWasteAlsoAddExpense] = useState(true);

  // New Expense Form
  const [expDate, setExpDate] = useState(todayISO());
  const [expCat, setExpCat] = useState<ExpenseCategory>('인건비');
  const [expDesc, setExpDesc] = useState('');
  const [expVendor, setExpVendor] = useState('');
  const [expAmount, setExpAmount] = useState(0);
  const [expPaid, setExpPaid] = useState(true);

  // New Payment Form
  const [payDate, setPayDate] = useState(todayISO());
  const [payStage, setPayStage] = useState<PaymentStage>('중도금');
  const [payAmount, setPayAmount] = useState(0);
  const [payStatus, setPayStatus] = useState<'scheduled' | 'received'>('received');
  const [payMethod, setPayMethod] = useState('계좌이체');
  const [payNote, setPayNote] = useState('');

  const patchSite = (patch: Partial<Site>) => {
    onUpdateSite({
      ...site,
      ...patch,
      updatedAt: todayISO(),
    });
  };

  // Tasks
  const handleToggleTask = (id: string) => {
    patchSite({
      tasks: site.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
    });
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    patchSite({
      tasks: [
        ...site.tasks,
        { id: uid('task'), phase: taskPhase, title: taskTitle.trim(), done: false, dueDate: taskDue, note: '' },
      ],
    });
    setTaskTitle('');
    onNotify('공정 항목이 추가되었습니다.');
  };

  // Daily Logs
  const handleAddLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!logSummary.trim()) return;
    const nextLog: DailyLog = {
      id: uid('log'),
      date: logDate,
      weather: logWeather,
      workersCount: logWorkers,
      equipment: logEquip.trim(),
      workSummary: logSummary.trim(),
      issues: logIssues.trim(),
    };
    patchSite({ dailyLogs: [nextLog, ...site.dailyLogs] });
    setLogSummary('');
    setLogIssues('');
    onNotify('작업 일지가 등록되었습니다.');
  };

  // Wastes
  const handleAddWaste = (e: React.FormEvent) => {
    e.preventDefault();
    const record: WasteRecord = {
      id: uid('waste'),
      date: wasteDate,
      category: wasteCat,
      truckSize: wasteTruck,
      truckCount: wasteCount,
      tonnage: wasteTon,
      disposalSite: wasteSiteName.trim() || '지정 처리장',
      cost: wasteCost,
      allbaroNo: wasteAllbaro.trim(),
      note: '',
    };
    const nextExpenses = wasteAlsoAddExpense && wasteCost > 0
      ? [
          {
            id: uid('exp'),
            date: wasteDate,
            category: '폐기물처리' as ExpenseCategory,
            description: `${wasteCat} ${wasteTruck} × ${wasteCount}대 (${wasteTon}톤)`,
            vendor: record.disposalSite,
            amount: wasteCost,
            paid: false,
            note: wasteAllbaro ? `올바로: ${wasteAllbaro}` : '폐기물 반출 연동',
          },
          ...site.expenses,
        ]
      : site.expenses;

    patchSite({
      wastes: [record, ...site.wastes],
      expenses: nextExpenses,
    });
    setWasteAllbaro('');
    onNotify(
      wasteAlsoAddExpense
        ? '폐기물 반출 기록 및 현장 지출 원가가 함께 반영되었습니다.'
        : '폐기물 반출 기록이 추가되었습니다.'
    );
  };

  // Expenses
  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expDesc.trim() || expAmount <= 0) return;
    const record: ExpenseRecord = {
      id: uid('exp'),
      date: expDate,
      category: expCat,
      description: expDesc.trim(),
      vendor: expVendor.trim(),
      amount: expAmount,
      paid: expPaid,
      note: '',
    };
    patchSite({ expenses: [record, ...site.expenses] });
    setExpDesc('');
    setExpAmount(0);
    onNotify('현장 지출 내역이 등록되었습니다.');
  };

  // Payments
  const handleAddPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (payAmount <= 0) return;
    const record: PaymentRecord = {
      id: uid('pay'),
      date: payDate,
      stage: payStage,
      amount: payAmount,
      status: payStatus,
      method: payMethod,
      note: payNote.trim(),
    };
    patchSite({ payments: [...site.payments, record] });
    setPayAmount(0);
    setPayNote('');
    onNotify('수금/정산 내역이 등록되었습니다.');
  };

  const totalWorkerDays = site.dailyLogs.reduce((sum, l) => sum + (l.workersCount || 0), 0);
  const totalWasteTons = site.wastes.reduce((sum, w) => sum + (w.tonnage || 0), 0);
  const totalWasteTrucks = site.wastes.reduce((sum, w) => sum + (w.truckCount || 0), 0);
  // V-18: 폐기물 10톤 이상인데 올바로 번호 미입력 시 완료 차단 경고
  const missingAllbaroForCompletion =
    totalWasteTons >= 10 && site.wastes.some((w) => !w.allbaroNo?.trim());

  const handleStatusChange = (nextStatus: SiteStatus) => {
    if (nextStatus === 'completed' && missingAllbaroForCompletion) {
      alert(
        'V-18 차단: 누적 건설폐기물이 10톤 이상입니다. [폐기물 반출] 탭에서 모든 반출 건의 올바로 전자인계서 번호를 입력한 뒤 준공 완료 처리하세요.'
      );
      return;
    }
    patchSite({ status: nextStatus });
  };

  // 추가공사(CO) 등록
  const handleAddChangeOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!coDesc.trim() || coDelta === 0) return;
    const nextNo = `CO-${String(changeOrders.length + 1).padStart(2, '0')}`;
    const beforeAmount = fin.revisedSupply;
    const co: ChangeOrder = {
      id: uid('co'),
      coNo: nextNo,
      requestedBy: coRequestedBy,
      reason: coReason,
      description: coDesc.trim(),
      beforeAmount,
      deltaAmount: coDelta,
      afterAmount: beforeAmount + coDelta,
      approvalMethod: coMethod,
      approvalEvidence: coEvidence.trim(),
      requestedAt: todayISO(),
      approvedAt: coEvidence.trim() ? todayISO() : '',
      status: coEvidence.trim() ? '승인' : '작성',
      note: '',
    };
    patchSite({ changeOrders: [co, ...changeOrders] });
    setCoDesc('');
    setCoDelta(0);
    setCoEvidence('');
    onNotify(`추가공사 [${nextNo}]가 등록되었습니다. (서면·문자 승인 증빙 필수)`);
  };

  const handleUpdateCoStatus = (co: ChangeOrder, nextStatus: ChangeOrder['status']) => {
    // V-13: 승인 증빙 없이 작업완료 전환 차단
    if ((nextStatus === '작업완료' || nextStatus === '승인') && !co.approvalEvidence.trim()) {
      alert('V-13 차단: 문자·카카오톡·서명 등 서면 승인 증빙(문구·일시)이 없으면 승인 또는 작업완료로 전환할 수 없습니다. 구두 승인 불가.');
      return;
    }
    patchSite({
      changeOrders: changeOrders.map((x) =>
        x.id === co.id
          ? { ...x, status: nextStatus, approvedAt: x.approvedAt || todayISO() }
          : x
      ),
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Top Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn btn-secondary" onClick={onBack}>
            <ArrowLeft size={15} /> 현장 목록
          </button>
          <span className="num" style={{ fontWeight: 700, color: '#64748b' }}>
            {site.siteCode}
          </span>
          <span className={`badge badge-${site.type}`}>{DEMOLITION_TYPE_LABELS[site.type]}</span>
          <select
            className="select"
            style={{ width: 130, padding: '6px 10px', fontWeight: 700 }}
            value={site.status}
            onChange={(e) => handleStatusChange(e.target.value as SiteStatus)}
          >
            {(Object.keys(SITE_STATUS_LABELS) as SiteStatus[]).map((st) => (
              <option key={st} value={st}>
                {SITE_STATUS_LABELS[st]}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-primary btn-sm" onClick={() => setShowCompletionModal(true)}>
            <FileCheck2 size={14} /> 작업 완료·폐기물 확인서
          </button>
          {linkedEstimate && (
            <button className="btn btn-dark btn-sm" onClick={() => onOpenEstimate(linkedEstimate)}>
              <FileText size={14} /> 연결 견적서 ({linkedEstimate.estimateNo})
            </button>
          )}
        </div>
      </div>

      {missingAllbaroForCompletion && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, padding: '10px 14px', fontSize: 12.5, color: '#b91c1c', display: 'flex', alignItems: 'center', gap: 8 }}>
          <AlertTriangle size={16} />
          <span>
            <strong>V-18 올바로 필수 알림:</strong> 누적 폐기물 {totalWasteTons.toFixed(1)}톤(10톤 이상)이나 올바로 인계번호가 비어 있는 건이 있습니다. 입력 전 준공 완료 전환이 차단됩니다.
          </span>
        </div>
      )}

      {/* Site Financial KPI Strip */}
      <div className="kpi-grid" style={{ marginBottom: 0 }}>
        <div className="kpi-card">
          <div className="kpi-top">수정 계약 총액 (추가공사 포함)</div>
          <div className="kpi-value num">{formatKRW(fin.revisedTotal)}</div>
          <div className="kpi-sub num">
            공급가 {formatKRW(fin.revisedSupply)}
            {fin.changeOrderDelta !== 0 ? ` (CO ${fin.changeOrderDelta > 0 ? '+' : ''}${formatKRW(fin.changeOrderDelta)})` : ''}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">수금 완료 / 잔여 미수금</div>
          <div className="kpi-value num" style={{ color: '#2563eb' }}>
            {formatKRW(fin.totalReceived)}
          </div>
          <div className="kpi-sub num">
            미수금 <strong style={{ color: fin.totalReceivable > 0 ? '#dc2626' : '#059669' }}>{formatKRW(fin.totalReceivable)}</strong>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">누적 지출 원가 (원가율)</div>
          <div className="kpi-value num">{formatKRW(fin.totalExpenses)}</div>
          <div className="kpi-sub num">
            원가율 <strong style={{ color: fin.costRatePct > 92 ? '#dc2626' : '#0f172a' }}>{fin.costRatePct}%</strong> · 미지급 {formatKRW(fin.unpaidExpenses)}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">현장 예상 순이익 (이익률)</div>
          <div
            className="kpi-value num"
            style={{ color: fin.estimatedProfit >= 0 ? '#059669' : '#dc2626' }}
          >
            {formatKRW(fin.estimatedProfit)}
          </div>
          <div className="kpi-sub num">
            이익률 <strong>{fin.profitMarginPct}%</strong> · 공정률 <strong>{progress}%</strong>
          </div>
        </div>
      </div>

      {/* Tabs Container */}
      <div className="card">
        <div className="tab-bar">
          <button className={`tab-btn ${tab === 'overview' ? 'active' : ''}`} onClick={() => setTab('overview')}>
            <ClipboardCheck size={15} /> 개요 & 공정 ({doneTasks}/{site.tasks.length})
          </button>
          <button className={`tab-btn ${tab === 'change_orders' ? 'active' : ''}`} onClick={() => setTab('change_orders')}>
            <FilePlus2 size={15} /> 추가공사 승인 ({changeOrders.length})
          </button>
          <button className={`tab-btn ${tab === 'logs' ? 'active' : ''}`} onClick={() => setTab('logs')}>
            <CalendarDays size={15} /> 작업 일지 ({site.dailyLogs.length})
          </button>
          <button className={`tab-btn ${tab === 'wastes' ? 'active' : ''}`} onClick={() => setTab('wastes')}>
            <Truck size={15} /> 폐기물·올바로 ({site.wastes.length})
          </button>
          <button className={`tab-btn ${tab === 'expenses' ? 'active' : ''}`} onClick={() => setTab('expenses')}>
            <Receipt size={15} /> 실투입 원가 ({site.expenses.length})
          </button>
          <button className={`tab-btn ${tab === 'payments' ? 'active' : ''}`} onClick={() => setTab('payments')}>
            <Wallet size={15} /> 수금·세금계산서 ({site.payments.length})
          </button>
        </div>

        {/* TAB 1: Overview & Tasks */}
        {tab === 'overview' && (
          <div className="grid-2">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <h4 style={{ margin: 0, fontSize: 14.5 }}>현장 기본 정보</h4>
              <div className="form-grid-2">
                <div className="field" style={{ gridColumn: 'span 2' }}>
                  <label>현장명</label>
                  <input
                    className="input"
                    value={site.name}
                    onChange={(e) => patchSite({ name: e.target.value })}
                  />
                </div>
                <div className="field" style={{ gridColumn: 'span 2' }}>
                  <label>현장 주소</label>
                  <input
                    className="input"
                    value={site.address}
                    onChange={(e) => patchSite({ address: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>착공일</label>
                  <input
                    className="input"
                    type="date"
                    value={site.startDate}
                    onChange={(e) => patchSite({ startDate: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>준공(예정)일</label>
                  <input
                    className="input"
                    type="date"
                    value={site.endDate}
                    onChange={(e) => patchSite({ endDate: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>현장 담당 소장</label>
                  <input
                    className="input"
                    value={site.managerName}
                    onChange={(e) => patchSite({ managerName: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>면적 (평)</label>
                  <input
                    className="input num"
                    type="number"
                    value={site.areaPyeong}
                    onChange={(e) => patchSite({ areaPyeong: Number(e.target.value) })}
                  />
                </div>
                <div className="field">
                  <label>발주처 / 고객명</label>
                  <input
                    className="input"
                    value={site.clientName}
                    onChange={(e) => patchSite({ clientName: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>고객 연락처</label>
                  <input
                    className="input"
                    value={site.clientContact}
                    onChange={(e) => patchSite({ clientContact: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>계약 공급가액 (원)</label>
                  <input
                    className="input num"
                    type="number"
                    step="10000"
                    value={site.contractSupplyAmount}
                    onChange={(e) => {
                      const sup = Number(e.target.value) || 0;
                      const vat = Math.round(sup * 0.1);
                      patchSite({
                        contractSupplyAmount: sup,
                        contractVatAmount: vat,
                        contractTotalAmount: sup + vat,
                      });
                    }}
                  />
                </div>
                <div className="field">
                  <label>계약 총액 (VAT 포함)</label>
                  <input
                    className="input num"
                    type="number"
                    step="10000"
                    value={site.contractTotalAmount}
                    onChange={(e) => patchSite({ contractTotalAmount: Number(e.target.value) || 0 })}
                  />
                </div>
              </div>
              <div className="field">
                <label>현장 특이사항 / 출입 비밀번호 / 관리소·임대인 메모</label>
                <textarea
                  className="textarea"
                  rows={4}
                  value={site.notes}
                  onChange={(e) => patchSite({ notes: e.target.value })}
                />
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h4 style={{ margin: 0, fontSize: 14.5 }}>공정 체크리스트 ({progress}%)</h4>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${progress}%` }} />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {site.tasks.map((task) => (
                  <div
                    key={task.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      border: '1px solid #e2e8f0',
                      borderRadius: 9,
                      background: task.done ? '#f8fafc' : '#ffffff',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleTask(task.id)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex' }}
                    >
                      {task.done ? (
                        <CheckCircle2 size={20} color="#059669" />
                      ) : (
                        <Circle size={20} color="#cbd5e1" />
                      )}
                    </button>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className="badge badge-common">{task.phase}</span>
                        <span
                          style={{
                            fontWeight: 600,
                            textDecoration: task.done ? 'line-through' : 'none',
                            color: task.done ? '#94a3b8' : '#0f172a',
                          }}
                        >
                          {task.title}
                        </span>
                      </div>
                      <div className="num" style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>
                        예정일: {task.dueDate} {task.note ? `· ${task.note}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-sm"
                      onClick={() => patchSite({ tasks: site.tasks.filter((t) => t.id !== task.id) })}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleAddTask}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '100px 1fr 130px auto',
                  gap: 8,
                  paddingTop: 8,
                  borderTop: '1px solid #f1f5f9',
                }}
              >
                <input
                  className="input"
                  value={taskPhase}
                  onChange={(e) => setTaskPhase(e.target.value)}
                  placeholder="단계"
                />
                <input
                  className="input"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="새 공정 항목 입력..."
                />
                <input
                  className="input"
                  type="date"
                  value={taskDue}
                  onChange={(e) => setTaskDue(e.target.value)}
                />
                <button type="submit" className="btn btn-dark btn-sm">
                  <Plus size={14} /> 추가
                </button>
              </form>
            </div>
          </div>
        )}

        {/* TAB 1.5: Change Orders (추가공사 변경계약 승인 2-11 & 7-4) */}
        {tab === 'change_orders' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <form
              onSubmit={handleAddChangeOrder}
              style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: 16 }}
            >
              <div style={{ fontWeight: 700, marginBottom: 4 }}>추가공사(변경계약) 승인 등록 (V-13 · 구두 승인 불가)</div>
              <div style={{ fontSize: 12, color: '#64748b', marginBottom: 12 }}>
                숨은 철거물·현장 조건 변경 시 사진·금액 회신 후 문자·카카오톡·서명 승인 증빙을 입력해야 승인/작업완료 전환이 가능합니다.
              </div>
              <div className="form-grid-4" style={{ marginBottom: 10 }}>
                <div className="field">
                  <label>변경 사유</label>
                  <select className="select" value={coReason} onChange={(e) => setCoReason(e.target.value as ChangeOrderReason)}>
                    {CO_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>요청 주체</label>
                  <select className="select" value={coRequestedBy} onChange={(e) => setCoRequestedBy(e.target.value as '현장' | '고객' | '회사')}>
                    <option value="현장">현장 발견</option>
                    <option value="고객">고객 요청</option>
                    <option value="회사">회사 제안</option>
                  </select>
                </div>
                <div className="field">
                  <label>증감 공급가액 (원, VAT 별도) *</label>
                  <input className="input num" type="number" step="10000" required value={coDelta} onChange={(e) => setCoDelta(Number(e.target.value))} />
                </div>
                <div className="field">
                  <label>승인 방법 (구두 불가)</label>
                  <select className="select" value={coMethod} onChange={(e) => setCoMethod(e.target.value as ApprovalMethod)}>
                    <option value="문자">문자(SMS)</option>
                    <option value="카카오톡">카카오톡</option>
                    <option value="서명">현장 서명</option>
                    <option value="이메일">이메일</option>
                  </select>
                </div>
              </div>
              <div className="form-grid-2" style={{ marginBottom: 10 }}>
                <div className="field">
                  <label>추가/변경 작업 내용 *</label>
                  <input className="input" required placeholder="예: 거실·주방 방통 하부 기포콘크리트 68.2㎡ 추가 발견" value={coDesc} onChange={(e) => setCoDesc(e.target.value)} />
                </div>
                <div className="field">
                  <label>승인 증빙 (문자·카톡 승인 문구 및 일시)</label>
                  <input className="input" placeholder="예: 2026-12-30 14:20 카톡 '네 진행해주세요' 확인" value={coEvidence} onChange={(e) => setCoEvidence(e.target.value)} />
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <button type="submit" className="btn btn-primary btn-sm">
                  <Plus size={14} /> 추가공사 등록
                </button>
              </div>
            </form>

            {changeOrders.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 32, color: '#94a3b8' }}>등록된 추가공사(변경계약)가 없습니다.</div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th style={{ width: 76 }}>번호</th>
                      <th>사유 / 작업 내용</th>
                      <th className="text-right">증감액(VAT별도)</th>
                      <th>승인방법 / 증빙</th>
                      <th style={{ width: 118 }}>상태</th>
                      <th style={{ width: 110 }} className="text-center">승인서/삭제</th>
                    </tr>
                  </thead>
                  <tbody>
                    {changeOrders.map((co) => (
                      <tr key={co.id}>
                        <td className="num" style={{ fontWeight: 800 }}>{co.coNo}</td>
                        <td>
                          <span className="badge badge-common" style={{ marginRight: 6 }}>{co.reason}</span>
                          <strong>{co.description}</strong>
                          <div style={{ fontSize: 11.5, color: '#64748b' }}>
                            기존 {formatKRW(co.beforeAmount)} → 변경 {formatKRW(co.afterAmount)}
                          </div>
                        </td>
                        <td className="text-right num" style={{ fontWeight: 800, color: co.deltaAmount >= 0 ? '#ea580c' : '#059669' }}>
                          {co.deltaAmount >= 0 ? '+' : ''}{formatKRW(co.deltaAmount)}
                        </td>
                        <td>
                          <div style={{ fontSize: 12, fontWeight: 600 }}>{co.approvalMethod}</div>
                          <input
                            className="table-input"
                            style={{ fontSize: 11.5, marginTop: 2 }}
                            placeholder="승인 증빙 입력(필수)"
                            value={co.approvalEvidence}
                            onChange={(e) =>
                              patchSite({
                                changeOrders: changeOrders.map((x) =>
                                  x.id === co.id ? { ...x, approvalEvidence: e.target.value } : x
                                ),
                              })
                            }
                          />
                        </td>
                        <td>
                          <select
                            className="select"
                            style={{ padding: '4px 6px', fontSize: 12 }}
                            value={co.status}
                            onChange={(e) => handleUpdateCoStatus(co, e.target.value as ChangeOrder['status'])}
                          >
                            {(['작성', '발송', '승인', '거절', '작업완료'] as const).map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        </td>
                        <td className="text-center" style={{ whiteSpace: 'nowrap' }}>
                          <button type="button" className="btn btn-secondary btn-sm" style={{ marginRight: 4 }} onClick={() => setPrintingCo(co)}>
                            <Printer size={12} /> 승인서
                          </button>
                          <button type="button" className="btn btn-danger-ghost btn-sm" onClick={() => patchSite({ changeOrders: changeOrders.filter((x) => x.id !== co.id) })}>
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
        )}

        {/* TAB 2: Daily Logs */}
        {tab === 'logs' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <form
              onSubmit={handleAddLog}
              style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: 16 }}
            >
              <div style={{ fontWeight: 700, marginBottom: 12 }}>새 작업 일지 작성 (누적 투입 인원: {totalWorkerDays}품)</div>
              <div className="form-grid-4" style={{ marginBottom: 10 }}>
                <div className="field">
                  <label>작업일자</label>
                  <input className="input" type="date" value={logDate} onChange={(e) => setLogDate(e.target.value)} />
                </div>
                <div className="field">
                  <label>날씨</label>
                  <select className="select" value={logWeather} onChange={(e) => setLogWeather(e.target.value)}>
                    {['맑음', '흐림', '비', '눈', '실내작업'].map((w) => (
                      <option key={w} value={w}>{w}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>투입 인원 (명/품)</label>
                  <input
                    className="input num"
                    type="number"
                    min={0}
                    value={logWorkers}
                    onChange={(e) => setLogWorkers(Number(e.target.value))}
                  />
                </div>
                <div className="field">
                  <label>투입 장비</label>
                  <input
                    className="input"
                    placeholder="예: 브레이커, 02 포크레인, 2.5톤"
                    value={logEquip}
                    onChange={(e) => setLogEquip(e.target.value)}
                  />
                </div>
              </div>
              <div className="form-grid-2" style={{ marginBottom: 10 }}>
                <div className="field">
                  <label>금일 주요 작업 내용 *</label>
                  <input
                    className="input"
                    required
                    placeholder="예: 홀 바닥 타일 철거 80% 진행, 주방 덕트 마감 완료"
                    value={logSummary}
                    onChange={(e) => setLogSummary(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>특이사항 / 민원 / 안전 메모</label>
                  <input
                    className="input"
                    placeholder="예: 인접 상가 소음 양해, 내일 오전 사다리차 예약"
                    value={logIssues}
                    onChange={(e) => setLogIssues(e.target.value)}
                  />
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <button type="submit" className="btn btn-primary btn-sm">
                  <Plus size={14} /> 작업 일지 등록
                </button>
              </div>
            </form>

            {site.dailyLogs.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 32, color: '#94a3b8' }}>등록된 작업 일지가 없습니다.</div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th style={{ width: 110 }}>일자</th>
                      <th style={{ width: 80 }}>날씨</th>
                      <th style={{ width: 90 }} className="text-right">투입인원</th>
                      <th style={{ width: 200 }}>투입장비</th>
                      <th>작업 내용</th>
                      <th>특이사항</th>
                      <th style={{ width: 46 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {site.dailyLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="num" style={{ fontWeight: 700 }}>{log.date}</td>
                        <td>{log.weather}</td>
                        <td className="text-right num" style={{ fontWeight: 700 }}>{log.workersCount}명</td>
                        <td>{log.equipment || '-'}</td>
                        <td style={{ fontWeight: 600 }}>{log.workSummary}</td>
                        <td style={{ color: '#64748b' }}>{log.issues || '-'}</td>
                        <td>
                          <button
                            className="btn btn-danger-ghost btn-sm"
                            onClick={() => patchSite({ dailyLogs: site.dailyLogs.filter((l) => l.id !== log.id) })}
                          >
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
        )}

        {/* TAB 3: Waste Management */}
        {tab === 'wastes' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <form
              onSubmit={handleAddWaste}
              style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: 16 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                <strong>폐기물 반출 기록 추가</strong>
                <span className="num" style={{ fontSize: 12.5, color: '#475569' }}>
                  누적 <strong>{totalWasteTrucks}대</strong> · <strong>{totalWasteTons.toFixed(1)}톤</strong> · 처리비{' '}
                  <strong>{formatKRW(fin.wasteCostTotal)}</strong>
                </span>
              </div>
              <div className="form-grid-4" style={{ marginBottom: 10 }}>
                <div className="field">
                  <label>반출일</label>
                  <input className="input" type="date" value={wasteDate} onChange={(e) => setWasteDate(e.target.value)} />
                </div>
                <div className="field">
                  <label>폐기물 성상</label>
                  <select className="select" value={wasteCat} onChange={(e) => setWasteCat(e.target.value as WasteCategory)}>
                    {WASTE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>차량 규격</label>
                  <select className="select" value={wasteTruck} onChange={(e) => setWasteTruck(e.target.value)}>
                    {['1톤', '2.5톤', '5톤', '15톤', '25톤 덤프'].map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>차수(대) / 톤수(톤)</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      className="input num"
                      type="number"
                      min={1}
                      value={wasteCount}
                      onChange={(e) => setWasteCount(Number(e.target.value))}
                    />
                    <input
                      className="input num"
                      type="number"
                      step="0.1"
                      value={wasteTon}
                      onChange={(e) => setWasteTon(Number(e.target.value))}
                    />
                  </div>
                </div>
                <div className="field">
                  <label>처리장 / 운반업체</label>
                  <input
                    className="input"
                    placeholder="예: 강동환경자원"
                    value={wasteSiteName}
                    onChange={(e) => setWasteSiteName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>처리 비용 (원)</label>
                  <input
                    className="input num"
                    type="number"
                    step="10000"
                    value={wasteCost}
                    onChange={(e) => setWasteCost(Number(e.target.value))}
                  />
                </div>
                <div className="field" style={{ gridColumn: 'span 2' }}>
                  <label>올바로 인계번호 / 비고</label>
                  <input
                    className="input"
                    placeholder="예: ALB-261207-001"
                    value={wasteAllbaro}
                    onChange={(e) => setWasteAllbaro(e.target.value)}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={wasteAlsoAddExpense}
                    onChange={(e) => setWasteAlsoAddExpense(e.target.checked)}
                  />
                  이 처리 비용을 [원가/지출] 탭에도 자동으로 등록
                </label>
                <button type="submit" className="btn btn-primary btn-sm">
                  <Plus size={14} /> 반출 기록 추가
                </button>
              </div>
            </form>

            {site.wastes.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 32, color: '#94a3b8' }}>등록된 폐기물 반출 기록이 없습니다.</div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>반출일</th>
                      <th>성상</th>
                      <th>차량규격</th>
                      <th className="text-right">대수</th>
                      <th className="text-right">톤수</th>
                      <th>처리장</th>
                      <th>올바로 번호</th>
                      <th className="text-right">처리비용</th>
                      <th style={{ width: 46 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {site.wastes.map((w) => (
                      <tr key={w.id}>
                        <td className="num" style={{ fontWeight: 700 }}>{w.date}</td>
                        <td><span className="badge badge-common">{w.category}</span></td>
                        <td>{w.truckSize}</td>
                        <td className="text-right num">{w.truckCount}대</td>
                        <td className="text-right num">{w.tonnage}톤</td>
                        <td>{w.disposalSite}</td>
                        <td className="num" style={{ fontSize: 12, color: '#475569' }}>{w.allbaroNo || '-'}</td>
                        <td className="text-right num" style={{ fontWeight: 700 }}>{formatKRW(w.cost)}</td>
                        <td>
                          <button
                            className="btn btn-danger-ghost btn-sm"
                            onClick={() => patchSite({ wastes: site.wastes.filter((x) => x.id !== w.id) })}
                          >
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
        )}

        {/* TAB 4: Expenses */}
        {tab === 'expenses' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <form
              onSubmit={handleAddExpense}
              style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: 16 }}
            >
              <div style={{ fontWeight: 700, marginBottom: 12 }}>현장 원가 / 지출 등록</div>
              <div className="form-grid-4" style={{ marginBottom: 10 }}>
                <div className="field">
                  <label>지출일</label>
                  <input className="input" type="date" value={expDate} onChange={(e) => setExpDate(e.target.value)} />
                </div>
                <div className="field">
                  <label>지출 분류</label>
                  <select className="select" value={expCat} onChange={(e) => setExpCat(e.target.value as ExpenseCategory)}>
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>거래처 / 팀명</label>
                  <input
                    className="input"
                    placeholder="예: 직영팀, 대성중기"
                    value={expVendor}
                    onChange={(e) => setExpVendor(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>금액 (원) *</label>
                  <input
                    className="input num"
                    type="number"
                    required
                    step="10000"
                    value={expAmount}
                    onChange={(e) => setExpAmount(Number(e.target.value))}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  className="input"
                  style={{ flex: 1, minWidth: 220 }}
                  required
                  placeholder="지출 상세 내역 (예: 3일차 철거 인부 4품, 스카이차 반일)"
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                />
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600 }}>
                  <input type="checkbox" checked={expPaid} onChange={(e) => setExpPaid(e.target.checked)} />
                  지급 완료
                </label>
                <button type="submit" className="btn btn-primary btn-sm">
                  <Plus size={14} /> 지출 등록
                </button>
              </div>
            </form>

            {site.expenses.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 32, color: '#94a3b8' }}>등록된 지출 내역이 없습니다.</div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>일자</th>
                      <th>분류</th>
                      <th>내역</th>
                      <th>거래처/팀</th>
                      <th className="text-right">금액</th>
                      <th className="text-center">지급여부</th>
                      <th style={{ width: 46 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {site.expenses.map((exp) => (
                      <tr key={exp.id}>
                        <td className="num" style={{ fontWeight: 700 }}>{exp.date}</td>
                        <td><span className="badge badge-common">{exp.category}</span></td>
                        <td style={{ fontWeight: 600 }}>{exp.description}</td>
                        <td>{exp.vendor || '-'}</td>
                        <td className="text-right num" style={{ fontWeight: 700 }}>{formatKRW(exp.amount)}</td>
                        <td className="text-center">
                          <button
                            type="button"
                            className={`badge ${exp.paid ? 'badge-status-confirmed' : 'badge-status-on_hold'}`}
                            style={{ border: 'none', cursor: 'pointer' }}
                            onClick={() =>
                              patchSite({
                                expenses: site.expenses.map((x) =>
                                  x.id === exp.id ? { ...x, paid: !x.paid } : x
                                ),
                              })
                            }
                          >
                            {exp.paid ? '지급완료' : '미지급'}
                          </button>
                        </td>
                        <td>
                          <button
                            className="btn btn-danger-ghost btn-sm"
                            onClick={() => patchSite({ expenses: site.expenses.filter((x) => x.id !== exp.id) })}
                          >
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
        )}

        {/* TAB 5: Payments */}
        {tab === 'payments' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <form
              onSubmit={handleAddPayment}
              style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: 16 }}
            >
              <div style={{ fontWeight: 700, marginBottom: 12 }}>수금 / 정산 내역 추가</div>
              <div className="form-grid-4" style={{ marginBottom: 10 }}>
                <div className="field">
                  <label>일자</label>
                  <input className="input" type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} />
                </div>
                <div className="field">
                  <label>구분</label>
                  <select className="select" value={payStage} onChange={(e) => setPayStage(e.target.value as PaymentStage)}>
                    {PAYMENT_STAGES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>금액 (원) *</label>
                  <input
                    className="input num"
                    type="number"
                    required
                    step="10000"
                    value={payAmount}
                    onChange={(e) => setPayAmount(Number(e.target.value))}
                  />
                </div>
                <div className="field">
                  <label>수금 상태</label>
                  <select
                    className="select"
                    value={payStatus}
                    onChange={(e) => setPayStatus(e.target.value as 'scheduled' | 'received')}
                  >
                    <option value="received">입금완료</option>
                    <option value="scheduled">입금예정</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <select
                  className="select"
                  style={{ width: 140 }}
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                >
                  {['계좌이체', '세금계산서 후불', '카드결제', '현금'].map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
                <input
                  className="input"
                  style={{ flex: 1, minWidth: 200 }}
                  placeholder="비고 / 세금계산서 발행 여부 등"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                />
                <button type="submit" className="btn btn-primary btn-sm">
                  <Plus size={14} /> 수금 추가
                </button>
              </div>
            </form>

            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>일자</th>
                    <th>구분</th>
                    <th>결제수단</th>
                    <th>메모</th>
                    <th className="text-right">금액</th>
                    <th className="text-center">상태 (클릭하여 전환)</th>
                    <th style={{ width: 46 }}></th>
                  </tr>
                </thead>
                <tbody>
                  {site.payments.map((p) => (
                    <tr key={p.id}>
                      <td className="num" style={{ fontWeight: 700 }}>{p.date}</td>
                      <td><span className="badge badge-common">{p.stage}</span></td>
                      <td>{p.method}</td>
                      <td style={{ color: '#64748b' }}>{p.note || '-'}</td>
                      <td className="text-right num" style={{ fontWeight: 800 }}>{formatKRW(p.amount)}</td>
                      <td className="text-center">
                        <button
                          type="button"
                          className={`badge ${p.status === 'received' ? 'badge-status-confirmed' : 'badge-status-scheduled'}`}
                          style={{ border: 'none', cursor: 'pointer' }}
                          onClick={() =>
                            patchSite({
                              payments: site.payments.map((x) =>
                                x.id === p.id
                                  ? { ...x, status: x.status === 'received' ? 'scheduled' : 'received' }
                                  : x
                              ),
                            })
                          }
                        >
                          {p.status === 'received' ? '입금완료' : '입금예정'}
                        </button>
                      </td>
                      <td>
                        <button
                          className="btn btn-danger-ghost btn-sm"
                          onClick={() => patchSite({ payments: site.payments.filter((x) => x.id !== p.id) })}
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* 7-4 추가공사 승인서 인쇄 모달 */}
      {printingCo && (
        <div className="modal-backdrop" onClick={() => setPrintingCo(null)}>
          <div className="modal-panel" style={{ maxWidth: 780 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header no-print">
              <strong>추가공사(변경계약) 승인서 ({printingCo.coNo})</strong>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-primary btn-sm" onClick={() => window.print()}>
                  <Printer size={14} /> 인쇄 / PDF
                </button>
                <button className="btn btn-secondary btn-sm" onClick={() => setPrintingCo(null)}>
                  <X size={14} /> 닫기
                </button>
              </div>
            </div>
            <div className="modal-body">
              <div className="print-sheet">
                <div className="sheet-title-row">
                  <h1 className="sheet-title" style={{ fontSize: 24 }}>추가공사 승인서 ({printingCo.coNo})</h1>
                  <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>
                    현장코드: {site.siteCode} · 작성일: {printingCo.requestedAt}
                  </div>
                </div>
                <table className="sheet-table" style={{ marginBottom: 16 }}>
                  <tbody>
                    <tr><th style={{ width: 120 }}>현장명 / 주소</th><td><strong>{site.name}</strong> ({site.address})</td></tr>
                    <tr><th>발주처 / 고객</th><td>{site.clientName} ({site.clientContact})</td></tr>
                    <tr><th>변경 사유</th><td>{printingCo.reason} ({printingCo.requestedBy})</td></tr>
                    <tr><th>추가/변경 내용</th><td style={{ fontWeight: 700 }}>{printingCo.description}</td></tr>
                    <tr>
                      <th>금액 변경 (VAT 별도)</th>
                      <td className="num">
                        기존 {formatKRW(printingCo.beforeAmount)} → 변경 <strong>{formatKRW(printingCo.afterAmount)}</strong> (증감{' '}
                        <strong style={{ color: '#ea580c' }}>{printingCo.deltaAmount >= 0 ? '+' : ''}{formatKRW(printingCo.deltaAmount)}</strong>)
                      </td>
                    </tr>
                    <tr><th>승인 방법</th><td>{printingCo.approvalMethod} (구두 승인 불가 · 서면/문자 확인 필수)</td></tr>
                    <tr><th>승인 증빙·일시</th><td>{printingCo.approvalEvidence || '미입력'}</td></tr>
                  </tbody>
                </table>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 28, fontSize: 13 }}>
                  <div>시공사: <strong>{company.companyName}</strong> ({company.phone})</div>
                  <div>고객 확인(서명): ______________________</div>
                </div>
                <div style={{ textAlign: 'center', fontSize: 11.5, color: '#64748b', borderTop: '1px solid #cbd5e1', paddingTop: 10, marginTop: 24 }}>
                  {company.footerText || `${company.companyName} · ${company.region || '수원·경기'} · ${company.phone}`}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 7-6 작업 완료·폐기물 확인서 인쇄 모달 */}
      {showCompletionModal && (
        <div className="modal-backdrop" onClick={() => setShowCompletionModal(false)}>
          <div className="modal-panel" style={{ maxWidth: 820 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header no-print">
              <strong>작업 완료 · 폐기물 처리 확인서 ({site.siteCode})</strong>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-primary btn-sm" onClick={() => window.print()}>
                  <Printer size={14} /> 인쇄 / PDF
                </button>
                <button className="btn btn-secondary btn-sm" onClick={() => setShowCompletionModal(false)}>
                  <X size={14} /> 닫기
                </button>
              </div>
            </div>
            <div className="modal-body">
              <div className="print-sheet">
                <div className="sheet-title-row">
                  <h1 className="sheet-title" style={{ fontSize: 24 }}>작업 완료 · 폐기물 확인서</h1>
                  <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>
                    현장코드: {site.siteCode} · 공사기간: {site.startDate} ~ {site.endDate} · 완료확인일: {todayISO()}
                  </div>
                </div>
                <table className="sheet-table" style={{ marginBottom: 14 }}>
                  <tbody>
                    <tr><th style={{ width: 120 }}>현장명</th><td><strong>{site.name}</strong></td></tr>
                    <tr><th>현장 주소</th><td>{site.address} ({site.areaPyeong}평)</td></tr>
                    <tr><th>철거 구분</th><td>{DEMOLITION_TYPE_LABELS[site.type]} ({DEMOLITION_SCOPE_LABELS[site.demolitionScope || 'FULL']})</td></tr>
                    <tr><th>완료 공정</th><td>{site.tasks.filter((t) => t.done).map((t) => t.title).join(' / ') || '전체 공정 완료'}</td></tr>
                    <tr>
                      <th>폐기물 반출·올바로</th>
                      <td>
                        총 <strong>{totalWasteTrucks}대 · {totalWasteTons.toFixed(1)}톤</strong>
                        {site.wastes.map((w) => (
                          <div key={w.id} style={{ fontSize: 11.5, marginTop: 2 }}>
                            • {w.date} {w.category} {w.truckSize}×{w.truckCount}대 ({w.tonnage}톤) · 처리장: {w.disposalSite} · 올바로: <strong>{w.allbaroNo || '미입력'}</strong>
                          </div>
                        ))}
                      </td>
                    </tr>
                    <tr>
                      <th>추가공사 (CO)</th>
                      <td>
                        {changeOrders.length > 0
                          ? changeOrders.map((c) => `${c.coNo} ${c.description} (${formatKRW(c.deltaAmount)}, ${c.status})`).join(' / ')
                          : '해당 없음'}
                      </td>
                    </tr>
                    <tr>
                      <th>최종 정산 금액</th>
                      <td className="num">
                        수정 공급가액 {formatKRW(fin.revisedSupply)} · 합계 총액 <strong>{formatKRW(fin.revisedTotal)}</strong> (수금완료 {formatKRW(fin.totalReceived)} / 잔금 {formatKRW(fin.totalReceivable)})
                      </td>
                    </tr>
                  </tbody>
                </table>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 28, fontSize: 13 }}>
                  <div>고객(발주처) 확인: {site.clientName} ___________________</div>
                  <div>시공사: <strong>{company.companyName}</strong> ({company.phone})</div>
                </div>
                <div style={{ textAlign: 'center', fontSize: 11.5, color: '#64748b', borderTop: '1px solid #cbd5e1', paddingTop: 10, marginTop: 24 }}>
                  {company.footerText || `${company.companyName} · ${company.region || '수원·경기'} · ${company.phone}`}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
