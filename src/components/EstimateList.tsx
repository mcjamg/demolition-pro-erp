import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Copy,
  Edit3,
  HardHat,
  Home,
  MessageSquare,
  Plus,
  Printer,
  Search,
  Store,
  Trash2,
} from 'lucide-react';
import type {
  CompanySettings,
  DemolitionType,
  Estimate,
  EstimateStatus,
} from '../types/erp';
import { DEMOLITION_TYPE_LABELS, ESTIMATE_STATUS_LABELS } from '../types/erp';
import { formatKRW } from '../utils/calculations';
import { copyEstimateSheetToClipboard } from '../utils/estimateCapture';

interface EstimateListProps {
  estimates: Estimate[];
  company: CompanySettings;
  onCreateNew: (type: DemolitionType) => void;
  onEdit: (estimate: Estimate) => void;
  onDuplicate: (estimate: Estimate) => void;
  onDelete: (id: string) => void;
  onPrint: (estimate: Estimate) => void;
  onChangeStatus: (id: string, status: EstimateStatus) => void;
  onConvertToSite: (estimate: Estimate) => void;
  onOpenLinkedSite: (siteId: string) => void;
  onNotify: (msg: string) => void;
}

export const EstimateList: React.FC<EstimateListProps> = ({
  estimates,
  company,
  onCreateNew,
  onEdit,
  onDuplicate,
  onDelete,
  onPrint,
  onChangeStatus,
  onConvertToSite,
  onOpenLinkedSite,
  onNotify,
}) => {
  const [typeFilter, setTypeFilter] = useState<'all' | DemolitionType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | EstimateStatus>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return estimates.filter((e) => {
      if (typeFilter !== 'all' && e.type !== typeFilter) return false;
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      if (q) {
        const hay = `${e.estimateNo} ${e.title} ${e.clientName} ${e.clientCompany} ${e.siteAddress}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [estimates, typeFilter, statusFilter, search]);

  const totalSum = filtered.reduce((sum, e) => sum + e.grandTotal, 0);

  const handleCopySms = async (est: Estimate) => {
    try {
      const mode = await copyEstimateSheetToClipboard(est, company);
      if (mode === 'image_and_text' || mode === 'image_only') {
        onNotify('공식 견적서 자체가 클립보드에 복사되었습니다! 카톡·문자에 바로 붙여넣기(Ctrl+V) 하세요.');
      } else {
        onNotify('견적서 이미지(PNG)를 저장하고 전체 견적 내역을 클립보드에 복사했습니다.');
      }
    } catch {
      onNotify('견적서 복사 중 오류가 발생했습니다. 미리보기에서 이미지 저장을 이용해 주세요.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Quick Create Bar */}
      <div className="card" style={{ padding: '14px 18px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <strong style={{ fontSize: 14, marginRight: 6 }}>새 견적 작성:</strong>
            <button className="btn btn-secondary btn-sm" onClick={() => onCreateNew('commercial')}>
              <Store size={14} color="#2563eb" /> 상가 철거 견적
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => onCreateNew('apartment')}>
              <Home size={14} color="#059669" /> 아파트 세대 견적
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => onCreateNew('building')}>
              <Building2 size={14} color="#d97706" /> 건물 철거 견적
            </button>
          </div>
          <div style={{ fontSize: 13, color: '#475569' }}>
            조회 <strong className="num">{filtered.length}건</strong> · 합계{' '}
            <strong className="num" style={{ color: '#0f172a' }}>{formatKRW(totalSum)}</strong>
          </div>
        </div>
      </div>

      {/* Filters & Table */}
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
              상가 철거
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
              건물 철거
            </button>
          </div>

          <select
            className="select"
            style={{ width: 150 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | EstimateStatus)}
          >
            <option value="all">전체 상태</option>
            {(Object.keys(ESTIMATE_STATUS_LABELS) as EstimateStatus[]).map((st) => (
              <option key={st} value={st}>
                {ESTIMATE_STATUS_LABELS[st]}
              </option>
            ))}
          </select>

          <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
            <Search
              size={15}
              color="#94a3b8"
              style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              className="input"
              style={{ paddingLeft: 32 }}
              placeholder="견적번호, 현장명, 고객명, 주소 검색..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '44px 16px', color: '#94a3b8' }}>
            <p style={{ marginBottom: 12 }}>조건에 해당하는 견적서가 없습니다.</p>
            <button className="btn btn-primary" onClick={() => onCreateNew('commercial')}>
              <Plus size={15} /> 첫 견적서 작성하기
            </button>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>견적번호 / 일자</th>
                  <th>구분</th>
                  <th>견적명 / 현장주소</th>
                  <th>발주처 / 연락처</th>
                  <th className="text-right">면적</th>
                  <th className="text-right">최종 견적액</th>
                  <th>상태</th>
                  <th className="text-center">현장 전환</th>
                  <th className="text-right">관리</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((est) => (
                  <tr key={est.id}>
                    <td>
                      <div className="num" style={{ fontWeight: 700, color: '#0f172a' }}>
                        {est.estimateNo}
                      </div>
                      <div className="num" style={{ fontSize: 11.5, color: '#64748b' }}>
                        {est.createdAt}
                      </div>
                    </td>
                    <td>
                      <span className={`badge badge-${est.type}`}>
                        {DEMOLITION_TYPE_LABELS[est.type].replace(' 철거', '')}
                      </span>
                      <div style={{ fontSize: 11, color: '#64748b', marginTop: 3 }}>
                        {est.demolitionScope === 'PARTIAL' ? '부분철거' : '완전철거'}
                      </div>
                    </td>
                    <td>
                      <div
                        style={{ fontWeight: 700, color: '#0f172a', cursor: 'pointer' }}
                        onClick={() => onEdit(est)}
                      >
                        {est.title}
                      </div>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>
                        {est.siteAddress || '주소 미입력'}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>
                        {est.clientName || '-'} {est.clientCompany ? `(${est.clientCompany})` : ''}
                      </div>
                      <div className="num" style={{ fontSize: 11.5, color: '#64748b' }}>
                        {est.clientContact || ''}
                      </div>
                    </td>
                    <td className="text-right num" style={{ whiteSpace: 'nowrap' }}>
                      <strong>{est.areaPyeong}평</strong>
                      <div style={{ fontSize: 11, color: '#94a3b8' }}>{est.areaSqm}㎡</div>
                    </td>
                    <td className="text-right num" style={{ whiteSpace: 'nowrap' }}>
                      <div style={{ fontWeight: 800, color: '#0f172a' }}>{formatKRW(est.grandTotal)}</div>
                      <div style={{ fontSize: 11, color: '#64748b' }}>
                        공급가 {formatKRW(est.supplyTotal)}
                      </div>
                    </td>
                    <td>
                      <select
                        className="select"
                        style={{ padding: '4px 8px', fontSize: 12, width: 102 }}
                        value={est.status}
                        onChange={(e) => onChangeStatus(est.id, e.target.value as EstimateStatus)}
                      >
                        {(Object.keys(ESTIMATE_STATUS_LABELS) as EstimateStatus[]).map((st) => (
                          <option key={st} value={st}>
                            {ESTIMATE_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="text-center">
                      {est.linkedSiteId ? (
                        <button
                          className="btn btn-secondary btn-sm"
                          style={{ color: '#059669', borderColor: '#a7f3d0', background: '#ecfdf5' }}
                          onClick={() => onOpenLinkedSite(est.linkedSiteId!)}
                        >
                          <CheckCircle2 size={13} /> 현장 보기
                        </button>
                      ) : (
                        <button
                          className="btn btn-success btn-sm"
                          onClick={() => onConvertToSite(est)}
                          title="이 견적을 계약 확정하고 현장별 관리에 등록합니다"
                        >
                          <HardHat size={13} /> 현장 생성
                        </button>
                      )}
                    </td>
                    <td className="text-right" style={{ whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', gap: 4 }}>
                        <button
                          className="btn btn-secondary btn-sm"
                          title="공식 A4 인쇄 / PDF"
                          onClick={() => onPrint(est)}
                        >
                          <Printer size={13} />
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          title="카톡/문자용 공식 견적서 자체 복사 (Ctrl+V)"
                          onClick={() => handleCopySms(est)}
                        >
                          <MessageSquare size={13} />
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          title="견적 수정"
                          onClick={() => onEdit(est)}
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          title="견적 복사"
                          onClick={() => onDuplicate(est)}
                        >
                          <Copy size={13} />
                        </button>
                        <button
                          className="btn btn-danger-ghost btn-sm"
                          title="삭제"
                          onClick={() => {
                            if (window.confirm(`견적서 [${est.estimateNo}]을(를) 삭제하시겠습니까?`)) {
                              onDelete(est.id);
                            }
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
