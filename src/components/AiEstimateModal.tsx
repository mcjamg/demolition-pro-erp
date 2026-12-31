import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AiEstimateDraftResult,
  CompanySettings,
  Estimate,
  UnitPriceItem,
} from '../types/erp';
import { DEMOLITION_SCOPE_LABELS, DEMOLITION_TYPE_LABELS } from '../types/erp';
import { requestAiEstimateDraft } from '../api/erpApi';
import { buildEstimateFromAiDraft, formatKRW, formatNum } from '../utils/calculations';

interface AiEstimateModalProps {
  unitPrices: UnitPriceItem[];
  nextEstimateNo: string;
  company: CompanySettings;
  onApply: (estimate: Estimate) => void;
  onClose: () => void;
}

const MAX_MEMO_LEN = 4000;

const EXAMPLE_MEMOS = [
  {
    label: '상가 음식점 야간',
    text: '수원 영통 3층 음식점 25평, 덕트·천장·칸막이 철거 및 원상복구, 화물 승강기 있음, 야간 작업 요청',
  },
  {
    label: '아파트 32평 올철거',
    text: '수원 벽적골 아파트 32평 12층 올철거, 강마루+싱크대+욕실 2개 전체 철거, 승강기 올보양 및 관리소 동의서 필요',
  },
  {
    label: '상가 부분철거',
    text: '광교 1층 카페 18평 부분철거, 주방 카운터랑 벽체 가벽만 철거하고 홀 바닥과 에어컨은 존치 예정',
  },
];

const ELEVATOR_LABELS: Record<AiEstimateDraftResult['hasElevator'], string> = {
  freight: '화물 승강기 있음',
  passenger: '승객용 승강기 있음',
  none: '승강기 없음 / 1층',
};

export const AiEstimateModal: React.FC<AiEstimateModalProps> = ({
  unitPrices,
  nextEstimateNo,
  company,
  onApply,
  onClose,
}) => {
  const [memo, setMemo] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<AiEstimateDraftResult | null>(null);

  const previewEstimate = useMemo(() => {
    if (!draft) return null;
    return buildEstimateFromAiDraft({
      draft,
      sourceMemo: memo,
      unitPrices,
      nextEstimateNo,
      company,
    });
  }, [draft, memo, unitPrices, nextEstimateNo, company]);

  const unconfirmedCount = useMemo(() => {
    if (!previewEstimate) return 0;
    return previewEstimate.items.filter((i) => i.isConfirmed === false).length;
  }, [previewEstimate]);

  const handleGenerate = async () => {
    const trimmed = memo.trim();
    if (!trimmed) {
      setError('현장 메모나 카카오톡 문의 내용을 입력해 주세요.');
      return;
    }
    if (trimmed.length > MAX_MEMO_LEN) {
      setError(`최대 ${MAX_MEMO_LEN.toLocaleString('ko-KR')}자까지 입력할 수 있습니다.`);
      return;
    }

    setLoading(true);
    setError('');
    const res = await requestAiEstimateDraft(trimmed);
    setLoading(false);

    if (!res.ok || !res.draft) {
      setError(res.message || 'AI 견적 초안 생성에 실패했습니다.');
      return;
    }
    setDraft(res.draft);
  };

  const handleApplyToEditor = () => {
    if (!previewEstimate) return;
    onApply(previewEstimate);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        style={{ maxWidth: 820, maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: 'linear-gradient(135deg, #ea580c, #f97316)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Sparkles size={18} />
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
                AI 현장 메모 · 카톡 내용으로 견적 초안 자동 작성
              </div>
              <div style={{ fontSize: 12, color: '#64748b' }}>
                표준 단가 코드만 자동 매칭하며, 금액·부가세는 ERP 공식 계산기로 정확히 산출합니다
              </div>
            </div>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            <X size={15} /> 닫기
          </button>
        </div>

        <div className="modal-body" style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {!draft || !previewEstimate ? (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#475569', marginRight: 4 }}>
                  빠른 예시 채우기:
                </span>
                {EXAMPLE_MEMOS.map((ex) => (
                  <button
                    key={ex.label}
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={loading}
                    onClick={() => {
                      setMemo(ex.text);
                      setError('');
                    }}
                  >
                    {ex.label}
                  </button>
                ))}
              </div>

              <div className="field">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ fontWeight: 700 }}>현장 메모 또는 카카오톡 문의 내용 붙여넣기</label>
                  <span
                    className="num"
                    style={{
                      fontSize: 11.5,
                      color: memo.length > MAX_MEMO_LEN ? '#dc2626' : '#64748b',
                      fontWeight: memo.length > MAX_MEMO_LEN ? 700 : 400,
                    }}
                  >
                    {memo.length.toLocaleString('ko-KR')} / {MAX_MEMO_LEN.toLocaleString('ko-KR')}자
                  </span>
                </div>
                <textarea
                  className="textarea"
                  rows={7}
                  disabled={loading}
                  placeholder="예: 수원 영통 3층 음식점 25평, 덕트·천장·칸막이 철거, 야간 작업"
                  value={memo}
                  onChange={(e) => {
                    setMemo(e.target.value);
                    if (error) setError('');
                  }}
                />
              </div>

              {error && (
                <div
                  style={{
                    background: '#fef2f2',
                    border: '1px solid #fecaca',
                    borderRadius: 10,
                    padding: '12px 14px',
                    color: '#b91c1c',
                    fontSize: 13,
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 8,
                  }}
                >
                  <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{error}</span>
                </div>
              )}

              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: 10,
                  padding: '10px 14px',
                  fontSize: 12.5,
                  color: '#475569',
                }}
              >
                • AI는 <strong>등록된 표준 단가표 코드</strong>만 선별하며, 단가·합계·부가세(10%)는 기존 ERP 공식으로 안전하게 계산됩니다.
                <br />• 미확인 단가(<code>확인 필요</code>)가 포함된 경우 기존 규칙대로 초안으로만 저장되며 단가 확정 후 발행할 수 있습니다.
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-secondary" disabled={loading} onClick={onClose}>
                  취소
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={loading || !memo.trim() || memo.length > MAX_MEMO_LEN}
                  onClick={handleGenerate}
                >
                  {loading ? (
                    <>
                      <Loader2 size={15} className="spin" /> AI가 현장 내용을 분석 중...
                    </>
                  ) : (
                    <>
                      <Sparkles size={15} /> 견적 초안 만들기
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <>
              {/* 추출 요약 배너 */}
              <div
                style={{
                  background: '#fff7ed',
                  border: '1px solid #fed7aa',
                  borderRadius: 12,
                  padding: '14px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span className={`badge badge-${previewEstimate.type}`}>
                      {DEMOLITION_TYPE_LABELS[previewEstimate.type]}
                    </span>
                    <span className="badge badge-status-sent">
                      {DEMOLITION_SCOPE_LABELS[previewEstimate.demolitionScope]}
                    </span>
                    {draft.isNightWork && (
                      <span className="badge badge-status-cancelled">야간/주말 작업</span>
                    )}
                    <strong style={{ fontSize: 15, color: '#0f172a' }}>{previewEstimate.title}</strong>
                  </div>
                  <div className="num" style={{ fontSize: 16, fontWeight: 900, color: '#c2410c' }}>
                    예상 총액 {formatKRW(previewEstimate.grandTotal)}
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: 12.5, color: '#475569' }}>
                  <span>
                    면적: <strong className="num">{previewEstimate.areaPyeong}평</strong> ({previewEstimate.areaSqm}㎡)
                  </span>
                  <span>
                    층수: <strong>{draft.floor || '미기재'}</strong>
                  </span>
                  <span>
                    승강기: <strong>{ELEVATOR_LABELS[draft.hasElevator]}</strong>
                  </span>
                  <span>
                    공급가액: <strong className="num">{formatKRW(previewEstimate.supplyTotal)}</strong> (VAT{' '}
                    <span className="num">{formatKRW(previewEstimate.vatAmount)}</span>)
                  </span>
                </div>
              </div>

              {/* 추출된 표준 단가 항목 표 */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <strong style={{ fontSize: 14, color: '#0f172a' }}>
                    자동 매칭된 견적 항목 ({previewEstimate.items.length}건 · ERP 단가표 기준)
                  </strong>
                  {unconfirmedCount > 0 && (
                    <span className="badge badge-status-cancelled">
                      <AlertTriangle size={12} /> 확인 필요 단가 {unconfirmedCount}건 포함 (초안 저장 후 단가 입력 필요)
                    </span>
                  )}
                </div>

                {previewEstimate.items.length === 0 ? (
                  <div
                    style={{
                      padding: '18px 14px',
                      border: '1px dashed #cbd5e1',
                      borderRadius: 10,
                      textAlign: 'center',
                      fontSize: 13,
                      color: '#64748b',
                    }}
                  >
                    메모에서 자동 매칭된 표준 코드 항목이 없습니다. [견적서에 적용] 후 편집 화면에서 항목을 직접 추가하실 수 있습니다.
                  </div>
                ) : (
                  <div className="table-wrap" style={{ maxHeight: 260, overflowY: 'auto' }}>
                    <table className="table">
                      <thead>
                        <tr>
                          <th>코드</th>
                          <th>품목명</th>
                          <th className="text-right">수량</th>
                          <th className="text-right">기준단가</th>
                          <th className="text-right">금액</th>
                          <th>비고 / 상태</th>
                        </tr>
                      </thead>
                      <tbody>
                        {previewEstimate.items.map((item) => {
                          const unconfirmed = item.isConfirmed === false;
                          return (
                            <tr
                              key={item.id}
                              style={unconfirmed ? { background: '#fef2f2' } : undefined}
                            >
                              <td className="num" style={{ fontSize: 11.5, fontWeight: 700, color: '#475569' }}>
                                {item.code}
                              </td>
                              <td style={{ fontWeight: 600 }}>{item.name}</td>
                              <td className="text-right num" style={{ whiteSpace: 'nowrap' }}>
                                {item.quantity} {item.unit}
                              </td>
                              <td className="text-right num" style={{ whiteSpace: 'nowrap' }}>
                                {unconfirmed ? (
                                  <span style={{ color: '#dc2626', fontWeight: 700 }}>확인 필요</span>
                                ) : (
                                  `${formatNum(item.unitPrice)}원`
                                )}
                              </td>
                              <td className="text-right num" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                                {unconfirmed ? '-' : formatKRW(item.amount)}
                              </td>
                              <td style={{ fontSize: 12, color: unconfirmed ? '#b91c1c' : '#64748b' }}>
                                {item.note || (unconfirmed ? '단가 입력 필요' : '확정 단가')}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* 놓치기 쉬운 추가 확인 질문 (missingInfo) */}
              {draft.missingInfo.length > 0 && (
                <div
                  style={{
                    background: '#fffbeb',
                    border: '1px solid #fde68a',
                    borderRadius: 12,
                    padding: '12px 16px',
                  }}
                >
                  <div
                    style={{
                      fontSize: 13.5,
                      fontWeight: 800,
                      color: '#92400e',
                      marginBottom: 8,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <HelpCircle size={15} /> 견적 확정 전 꼭 추가로 확인하세요 ({draft.missingInfo.length}건)
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: '#78350f', lineHeight: 1.65 }}>
                    {draft.missingInfo.map((q, idx) => (
                      <li key={idx}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setDraft(null);
                    setError('');
                  }}
                >
                  <RotateCcw size={14} /> 메모 다시 입력
                </button>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn btn-secondary" onClick={onClose}>
                    취소
                  </button>
                  <button type="button" className="btn btn-primary" onClick={handleApplyToEditor}>
                    <CheckCircle2 size={15} /> 견적서에 적용 <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
