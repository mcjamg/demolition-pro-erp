import React, { useState } from 'react';
import { ClipboardCheck, Download, Eye, EyeOff, FileText, Image as ImageIcon, Printer, X } from 'lucide-react';
import type { CompanySettings, Estimate } from '../types/erp';
import {
  COST_GROUP_LABELS,
  DEMOLITION_SCOPE_LABELS,
  DEMOLITION_TYPE_LABELS,
} from '../types/erp';
import {
  formatKRW,
  formatNum,
  inferCostGroup,
  maskName,
  maskPhone,
} from '../utils/calculations';
import {
  copyEstimateSheetToClipboard,
  downloadEstimateSheetPng,
  summarizeEstimateSpecs,
} from '../utils/estimateCapture';

interface EstimatePrintModalProps {
  estimate: Estimate;
  company: CompanySettings;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export const EstimatePrintModal: React.FC<EstimatePrintModalProps> = ({
  estimate,
  company,
  onClose,
  onNotify,
}) => {
  const [copying, setCopying] = useState(false);
  const [maskPii, setMaskPii] = useState(false);
  const [docTab, setDocTab] = useState<'estimate' | 'checklist'>('estimate');

  const vatLabel =
    estimate.vatMode === 'separate'
      ? '부가가치세 10% 별도 합산'
      : estimate.vatMode === 'included'
        ? '부가가치세 포함 금액'
        : '부가가치세 미적용';

  const footerText =
    company.footerText || `${company.companyName} · ${company.region || '수원·경기'} · ${company.phone}`;

  // 섹션별 A/B/C/D 집계
  const secA =
    estimate.sectionAWork ??
    estimate.items.filter((i) => inferCostGroup(i) === 'A_WORK').reduce((s, i) => s + i.amount, 0);
  const secB =
    estimate.sectionBSafety ??
    estimate.items.filter((i) => inferCostGroup(i) === 'B_SAFETY').reduce((s, i) => s + i.amount, 0);
  const secC =
    estimate.sectionCPermit ??
    estimate.items.filter((i) => inferCostGroup(i) === 'C_PERMIT').reduce((s, i) => s + i.amount, 0);
  const secD =
    estimate.sectionDWaste ??
    estimate.items.filter((i) => inferCostGroup(i) === 'D_WASTE').reduce((s, i) => s + i.amount, 0);

  const hasUnconfirmed = estimate.items.some((i) => i.isConfirmed === false);

  const displayClientName = maskPii ? maskName(estimate.clientName) : estimate.clientName || '고객';
  const displayClientPhone = maskPii ? maskPhone(estimate.clientContact) : estimate.clientContact || '-';
  const displayAddress = maskPii
    ? `${estimate.siteAddress.split(' ').slice(0, 3).join(' ')} (상세주소 마스킹)`
    : `${estimate.siteAddress || '-'}${estimate.siteDetail ? ` ${estimate.siteDetail}` : ''}`;

  const handleCopyEstimateSheet = async () => {
    setCopying(true);
    try {
      const mode = await copyEstimateSheetToClipboard(estimate, company);
      if (mode === 'image_and_text' || mode === 'image_only') {
        onNotify('공식 견적서 이미지가 클립보드에 복사되었습니다! 카톡·문자에 붙여넣기(Ctrl+V) 하세요.');
      } else {
        onNotify('견적서 이미지(PNG)를 저장하고 전체 내역을 클립보드에 복사했습니다.');
      }
    } catch {
      onNotify('견적서 복사 중 오류가 발생했습니다. [이미지 저장]을 이용해 주세요.');
    } finally {
      setCopying(false);
    }
  };

  const handleDownloadPng = async () => {
    try {
      await downloadEstimateSheetPng(estimate, company);
      onNotify('공식 견적서 이미지(PNG)가 저장되었습니다.');
    } catch {
      onNotify('이미지 저장 중 오류가 발생했습니다.');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div className="chip-group">
              <button
                type="button"
                className={`chip-btn ${docTab === 'estimate' ? 'active' : ''}`}
                onClick={() => setDocTab('estimate')}
              >
                <FileText size={13} style={{ verticalAlign: 'middle' }} /> 고객용 견적서
              </button>
              <button
                type="button"
                className={`chip-btn ${docTab === 'checklist' ? 'active' : ''}`}
                onClick={() => setDocTab('checklist')}
              >
                <ClipboardCheck size={13} style={{ verticalAlign: 'middle' }} /> 실사 체크리스트
              </button>
            </div>
            <button
              type="button"
              className={`btn btn-sm ${maskPii ? 'btn-primary' : 'btn-secondary'}`}
              title="공유용 문서에서 고객명·연락처·동호수 마스킹"
              onClick={() => setMaskPii((v) => !v)}
            >
              {maskPii ? <EyeOff size={13} /> : <Eye size={13} />} {maskPii ? '개인정보 마스킹 ON' : '마스킹 OFF'}
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {docTab === 'estimate' && (
              <>
                <button className="btn btn-dark btn-sm" disabled={copying} onClick={handleCopyEstimateSheet}>
                  <ImageIcon size={14} /> {copying ? '복사 중...' : '카톡/문자 복사'}
                </button>
                <button className="btn btn-secondary btn-sm" onClick={handleDownloadPng}>
                  <Download size={14} /> PNG 저장
                </button>
              </>
            )}
            <button className="btn btn-primary btn-sm" onClick={() => window.print()}>
              <Printer size={14} /> 인쇄 / PDF
            </button>
            <button className="btn btn-secondary btn-sm" onClick={onClose}>
              <X size={14} /> 닫기
            </button>
          </div>
        </div>

        <div className="modal-body">
          {docTab === 'estimate' ? (
            <div className="print-sheet">
              <div className="sheet-title-row">
                <h1 className="sheet-title">
                  {hasUnconfirmed ? '가 견 적 서 (초안)' : '견 적 서'}
                </h1>
                <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>
                  견적번호: <strong>{estimate.estimateNo}</strong> &nbsp;|&nbsp; 구분:{' '}
                  <strong>
                    {DEMOLITION_TYPE_LABELS[estimate.type]} ({DEMOLITION_SCOPE_LABELS[estimate.demolitionScope || 'FULL']})
                  </strong>{' '}
                  &nbsp;|&nbsp; 발행일: <strong>{estimate.createdAt}</strong> &nbsp;|&nbsp; 유효기간:{' '}
                  <strong>{estimate.validUntil}</strong>
                </div>
              </div>

              <div className="sheet-meta-grid">
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 10, borderBottom: '2px solid #0f172a', paddingBottom: 6 }}>
                    {estimate.clientCompany ? `${estimate.clientCompany} ` : ''}
                    {displayClientName} <span style={{ fontSize: 13, fontWeight: 500 }}>귀하</span>
                  </div>
                  <table className="sheet-table">
                    <tbody>
                      <tr>
                        <th style={{ width: 78 }}>공사명</th>
                        <td style={{ fontWeight: 700 }}>{estimate.title}</td>
                      </tr>
                      <tr>
                        <th>현장주소</th>
                        <td>{displayAddress}</td>
                      </tr>
                      <tr>
                        <th>면적/기준</th>
                        <td className="num">
                          {estimate.areaPyeong}평 ({estimate.areaSqm}㎡ · {estimate.areaBasis || '실측'} 기준, 1평=3.3㎡)
                        </td>
                      </tr>
                      <tr>
                        <th>현장조건</th>
                        <td style={{ fontSize: 11.5 }}>{summarizeEstimateSpecs(estimate)}</td>
                      </tr>
                      <tr>
                        <th>연락처</th>
                        <td className="num">{displayClientPhone}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div>
                  <table className="sheet-table">
                    <tbody>
                      <tr>
                        <th rowSpan={5} style={{ width: 32, writingMode: 'vertical-rl', letterSpacing: 4 }}>
                          공급자
                        </th>
                        <th style={{ width: 78 }}>등록번호</th>
                        <td colSpan={3} className="num" style={{ fontWeight: 700 }}>
                          {company.businessNumber}
                        </td>
                      </tr>
                      <tr>
                        <th>상호</th>
                        <td style={{ fontWeight: 700 }}>{company.companyName}</td>
                        <th style={{ width: 52 }}>대표자</th>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                            <strong>{company.ceoName}</strong>
                            <span className="stamp-box">
                              {company.companyName.slice(0, 4)}
                              <br />
                              직인
                            </span>
                          </div>
                        </td>
                      </tr>
                      <tr>
                        <th>업종/지역</th>
                        <td colSpan={3} style={{ fontSize: 11 }}>
                          {company.businessDesc || '상가·사무실·건물 철거, 원상복구'} ({company.region || '수원·경기'})
                        </td>
                      </tr>
                      <tr>
                        <th>대표번호</th>
                        <td colSpan={3} className="num" style={{ fontWeight: 700 }}>
                          {company.phone}
                        </td>
                      </tr>
                      <tr>
                        <th>입금계좌</th>
                        <td colSpan={3} style={{ fontSize: 11.5 }}>
                          {company.bankInfo}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 7-1 요약표 (A~G 구조 분리 표시) */}
              <div className="sheet-total-banner">
                <div>
                  <div style={{ fontSize: 14, fontWeight: 800 }}>총 견적금액 ({vatLabel})</div>
                  <div style={{ fontSize: 11.5, color: '#475569' }}>
                    A. 공사비 {formatKRW(secA)} · B. 방호·가설 {formatKRW(secB)} · C. 인허가·감리 {formatKRW(secC)} · D. 폐기물 {formatKRW(secD)}
                  </div>
                </div>
                <div className="num" style={{ fontSize: 24, fontWeight: 900, color: '#0f172a' }}>
                  ₩ {formatNum(estimate.grandTotal)} 원정
                </div>
              </div>

              {/* 7-2 상세 내역서 */}
              <table className="sheet-table" style={{ marginBottom: 14 }}>
                <thead>
                  <tr>
                    <th style={{ width: 32 }}>No</th>
                    <th style={{ width: 92 }}>구분/코드</th>
                    <th>품명 / 작업내용</th>
                    <th style={{ width: 156 }}>규격 / 산정 근거</th>
                    <th style={{ width: 42 }}>단위</th>
                    <th style={{ width: 48 }}>수량</th>
                    <th style={{ width: 84 }}>단가</th>
                    <th style={{ width: 92 }}>금액</th>
                    <th style={{ width: 76 }}>비고</th>
                  </tr>
                </thead>
                <tbody>
                  {estimate.items.map((item, idx) => (
                    <tr key={item.id}>
                      <td className="text-center num">{idx + 1}</td>
                      <td className="text-center" style={{ fontSize: 10.5 }}>
                        <div style={{ fontWeight: 700 }}>{COST_GROUP_LABELS[inferCostGroup(item)].slice(0, 6)}</div>
                        <div style={{ color: '#64748b' }}>{item.code || item.category}</div>
                      </td>
                      <td style={{ fontWeight: 600 }}>{item.name}</td>
                      <td style={{ fontSize: 11, color: '#475569' }}>
                        {item.spec}
                        {item.pricingBasisSnapshot && item.pricingBasisSnapshot !== item.spec
                          ? ` (${item.pricingBasisSnapshot})`
                          : ''}
                      </td>
                      <td className="text-center">{item.unit}</td>
                      <td className="text-right num">{item.quantity}</td>
                      <td className="text-right num">
                        {item.isConfirmed === false ? '확인필요' : formatNum(item.unitPrice)}
                      </td>
                      <td className="text-right num" style={{ fontWeight: 700 }}>
                        {item.isConfirmed === false ? '실사확정' : formatNum(item.amount)}
                      </td>
                      <td style={{ fontSize: 10.5 }}>{item.isConfirmed === false ? '현장실사 확정' : item.note}</td>
                    </tr>
                  ))}

                  <tr>
                    <th colSpan={7} style={{ textAlign: 'right', paddingRight: 12 }}>
                      A. 철거 공사비 / B. 방호·가설·안전 / C. 인허가·감리 / D. 폐기물 처리 합계
                    </th>
                    <td className="text-right num" style={{ fontWeight: 700 }}>
                      {formatNum(estimate.subtotal)}
                    </td>
                    <td style={{ fontSize: 10.5 }}>
                      {(estimate.estimatedWasteTon || 0) > 0 ? `약 ${estimate.estimatedWasteTon}톤` : ''}
                    </td>
                  </tr>
                  {(estimate.salvageCreditTotal || 0) > 0 && (
                    <tr>
                      <th colSpan={7} style={{ textAlign: 'right', paddingRight: 12 }}>
                        유가물 매입 공제 (계근표 기준 정산)
                      </th>
                      <td className="text-right num" style={{ fontWeight: 700, color: '#059669' }}>
                        -{formatNum(estimate.salvageCreditTotal || 0)}
                      </td>
                      <td></td>
                    </tr>
                  )}
                  {estimate.discountAmount > 0 && (
                    <tr>
                      <th colSpan={7} style={{ textAlign: 'right', paddingRight: 12 }}>
                        할인 / 단수 절사
                      </th>
                      <td className="text-right num" style={{ fontWeight: 700, color: '#dc2626' }}>
                        -{formatNum(estimate.discountAmount)}
                      </td>
                      <td></td>
                    </tr>
                  )}
                  <tr>
                    <th colSpan={7} style={{ textAlign: 'right', paddingRight: 12 }}>
                      E. 공급가액 (부가세 별도)
                    </th>
                    <td className="text-right num" style={{ fontWeight: 700 }}>
                      {formatNum(estimate.supplyTotal)}
                    </td>
                    <td></td>
                  </tr>
                  <tr>
                    <th colSpan={7} style={{ textAlign: 'right', paddingRight: 12 }}>
                      F. 부가가치세 (10%, 원 단위 절사)
                    </th>
                    <td className="text-right num" style={{ fontWeight: 700 }}>
                      {formatNum(estimate.vatAmount)}
                    </td>
                    <td></td>
                  </tr>
                  <tr style={{ background: '#f8fafc' }}>
                    <th colSpan={7} style={{ textAlign: 'right', paddingRight: 12, fontSize: 13.5 }}>
                      G. 총 견적금액
                    </th>
                    <td className="text-right num" style={{ fontWeight: 900, fontSize: 13.5 }}>
                      {formatKRW(estimate.grandTotal)}
                    </td>
                    <td></td>
                  </tr>
                </tbody>
              </table>

              {/* 특약사항 */}
              <div style={{ border: '1px solid #94a3b8', padding: '10px 14px', borderRadius: 4, marginBottom: 12 }}>
                <div style={{ fontWeight: 800, fontSize: 12.5, marginBottom: 6 }}>[ 표준 특약사항 및 시공 조건 ]</div>
                <div style={{ whiteSpace: 'pre-line', fontSize: 11.5, lineHeight: 1.6, color: '#334155' }}>
                  {estimate.terms}
                </div>
              </div>

              {/* 0-3 문서 하단 고정 문구 */}
              <div style={{ textAlign: 'center', fontSize: 11.5, color: '#64748b', borderTop: '1px solid #cbd5e1', paddingTop: 8 }}>
                <strong>{footerText}</strong> · 모든 금액 부가세 별도 기준 · 시중노임 2026-09-01 적용 기준
              </div>
            </div>
          ) : (
            /* 7-5 현장 실사 체크리스트 출력 */
            <div className="print-sheet">
              <div className="sheet-title-row">
                <h1 className="sheet-title" style={{ fontSize: 22 }}>현장 실사 체크리스트 (7-5)</h1>
                <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>
                  현장: <strong>{estimate.title}</strong> · 주소: <strong>{displayAddress}</strong> · 실사일: {estimate.createdAt}
                </div>
              </div>

              <table className="sheet-table" style={{ marginBottom: 14 }}>
                <thead>
                  <tr>
                    <th style={{ width: 110 }}>점검 구분</th>
                    <th>필수 확인 항목 (빠뜨리면 추가금 발생)</th>
                    <th style={{ width: 120 }}>확인 / 메모</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th>공통 실사</th>
                    <td>
                      건물유형({DEMOLITION_TYPE_LABELS[estimate.type]}) · 범위({DEMOLITION_SCOPE_LABELS[estimate.demolitionScope || 'FULL']}) · 준공연도 · 층수/높이 · 엘리베이터(화물/문폭) · 사다리차 가능 · 장비진입(가능/미니/수작업) · 작업시간 · 관리소 규정/예치금 · 반출 동선 · 전경 사진
                    </td>
                    <td>[ ] 확인완료</td>
                  </tr>
                  {estimate.type === 'apartment' && (
                    <tr>
                      <th>아파트(APT)</th>
                      <td>
                        단지 마스터 연결 · 실별 면적/마감재 · 바닥 겹수/깊이(L1~L4) · 아랫집 천장 사전사진(L3/L4) · 욕실 완전/부분/덧방 겹수 · 싱크대 상부/하부 자수·코너·상판 재질·빌트인 가전 · 천장 종류/층고 · 보양/동의서
                      </td>
                      <td>[ ] 확인완료</td>
                    </tr>
                  )}
                  {estimate.type === 'commercial' && (
                    <tr>
                      <th>상가(COM)</th>
                      <td>
                        업종 · 실측 평수 · 주방/후드/덕트 길이 · 그리스트랩/트렌치 · 도시가스/급배수/전기 차단 · 간판/어닝(스카이차 여부) · [부분철거] 존치 구역/존치 설비/경계면 사진 · 원상복구 기준층 사양서/자산구분표
                      </td>
                      <td>[ ] 확인완료</td>
                    </tr>
                  )}
                  {estimate.type === 'building' && (
                    <tr>
                      <th>건물(BLD)</th>
                      <td>
                        구조(RC/조적/철골/목조) · 연면적/층수/높이 · 건축물대장 · 도로점용/버스정류장/인접 5m · 석면 의심(비주택 50㎡↑·주택 200㎡↑) · 지하층/흙막이 · 10톤↑ 장비 탑재 · 방호벽 둘레 · 지장물(전기/가스/수도/통신) 폐전 · 인접 균열 사전조사
                      </td>
                      <td>[ ] 확인완료</td>
                    </tr>
                  )}
                  <tr>
                    <th>벽체(WALL)</th>
                    <td>
                      위치 · 가로×높이−개구부 · 재질(경량/조적/RC/특수) · 두께(mm) · 마감 겹수 · 단열재 · <strong>내력벽 도면 확인(BLOCK)</strong> · 공법 · <strong>매립 배관 5종(전기·통신·수도·가스·소방) 확인(BLOCK)</strong> · 정면/단면 사진
                    </td>
                    <td>[ ] 5종 확인</td>
                  </tr>
                  <tr>
                    <th>사진 증빙</th>
                    <td>
                      실별 6면(천장·바닥·좌·우·앞·뒤), 바닥/벽체 단면, 아랫집 천장(L3/L4), 인접벽 균열, 계량기/밸브 차단 전, 존치물, 폐업 지원금용 철거 전 전경
                    </td>
                    <td>[ ] 촬영완료</td>
                  </tr>
                </tbody>
              </table>

              <div style={{ textAlign: 'center', fontSize: 11.5, color: '#64748b', borderTop: '1px solid #cbd5e1', paddingTop: 8 }}>
                <strong>{footerText}</strong>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
