import React, { useEffect, useRef, useState } from 'react';
import { Copy, Database, Download, Globe, RefreshCw, Save, Server, Smartphone, Upload } from 'lucide-react';
import type { CompanySettings, ErpDatabase } from '../types/erp';
import { createServerBackup, fetchServerInfo, type ServerInfo } from '../api/erpApi';

interface SettingsViewProps {
  db: ErpDatabase;
  storageMode: 'server' | 'local';
  onSaveCompany: (company: CompanySettings) => void;
  onImportDatabase: (imported: ErpDatabase) => void;
  onRefreshFromServer: () => void;
  onNotify: (msg: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  db,
  storageMode,
  onSaveCompany,
  onImportDatabase,
  onRefreshFromServer,
  onNotify,
}) => {
  const [form, setForm] = useState<CompanySettings>(db.company);
  const [serverInfo, setServerInfo] = useState<ServerInfo>({ ok: false });
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    fetchServerInfo().then(setServerInfo);
  }, []);

  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      onNotify(`접속 주소가 복사되었습니다: ${url}`);
    } catch {
      window.prompt('접속 주소를 복사하세요:', url);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCompany(form);
    onNotify('우리 회사(공급자) 정보가 저장되었습니다. 인쇄 견적서에 즉시 반영됩니다.');
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `demolition-erp-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('전체 ERP 데이터 백업 파일(JSON)을 다운로드했습니다.');
  };

  const handleServerSnapshot = async () => {
    const res = await createServerBackup(db);
    if (res.ok) {
      onNotify(`서버 백업 폴더에 저장 완료: ${res.filename}`);
    } else {
      onNotify(res.message || '서버 백업 실패');
    }
  };

  const handleUploadJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as ErpDatabase;
        if (!parsed.company || !Array.isArray(parsed.estimates) || !Array.isArray(parsed.sites)) {
          throw new Error('올바른 철거PRO ERP 백업 파일이 아닙니다.');
        }
        if (window.confirm('현재 데이터를 선택한 백업 파일로 복원하시겠습니까?')) {
          onImportDatabase(parsed);
          setForm(parsed.company);
          onNotify('백업 데이터가 성공적으로 복원되었습니다.');
        }
      } catch (err) {
        alert(err instanceof Error ? err.message : '파일을 읽을 수 없습니다.');
      } finally {
        if (fileRef.current) fileRef.current.value = '';
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <form className="card" onSubmit={handleSubmit}>
        <div className="card-header">
          <h3 className="card-title">공급자 (우리 회사) 정보 설정</h3>
          <button type="submit" className="btn btn-primary">
            <Save size={15} /> 회사 정보 저장
          </button>
        </div>

        <div className="form-grid">
          <div className="field">
            <label>상호 (회사명)</label>
            <input
              className="input"
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
            />
          </div>
          <div className="field">
            <label>대표자명</label>
            <input
              className="input"
              value={form.ceoName}
              onChange={(e) => setForm({ ...form, ceoName: e.target.value })}
            />
          </div>
          <div className="field">
            <label>사업자등록번호</label>
            <input
              className="input num"
              value={form.businessNumber}
              onChange={(e) => setForm({ ...form, businessNumber: e.target.value })}
            />
          </div>
          <div className="field">
            <label>대표 전화 (고객용 기본 노출)</label>
            <input
              className="input num"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div className="field">
            <label>활동 지역</label>
            <input
              className="input"
              placeholder="예: 수원·경기"
              value={form.region || ''}
              onChange={(e) => setForm({ ...form, region: e.target.value })}
            />
          </div>
          <div className="field">
            <label>업종 표기</label>
            <input
              className="input"
              placeholder="예: 상가·사무실·건물 철거, 원상복구"
              value={form.businessDesc || ''}
              onChange={(e) => setForm({ ...form, businessDesc: e.target.value })}
            />
          </div>
          <div className="field" style={{ gridColumn: 'span 2' }}>
            <label>문서 하단 고정 문구</label>
            <input
              className="input"
              placeholder="국토포레스 철거 · 수원·경기 · 031-205-5444"
              value={form.footerText || ''}
              onChange={(e) => setForm({ ...form, footerText: e.target.value })}
            />
          </div>
          <div className="field">
            <label>입금 계좌 정보</label>
            <input
              className="input"
              value={form.bankInfo}
              onChange={(e) => setForm({ ...form, bankInfo: e.target.value })}
            />
          </div>
          <div className="field" style={{ gridColumn: 'span 3' }}>
            <label>사업장 주소</label>
            <input
              className="input"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>
          <div className="field" style={{ gridColumn: 'span 3' }}>
            <label>견적서 기본 특약사항 (새 견적 작성 시 자동 입력)</label>
            <textarea
              className="textarea"
              rows={5}
              value={form.defaultTerms}
              onChange={(e) => setForm({ ...form, defaultTerms: e.target.value })}
            />
          </div>
        </div>
      </form>

      {/* Web & Mobile Access Card */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            <Globe size={17} color="#2563eb" /> 웹 · 모바일 접속 및 동기화
          </h3>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onRefreshFromServer}>
            <RefreshCw size={13} /> 서버 최신 데이터 불러오기
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13, color: '#475569' }}>
          <div>
            <strong>현재 웹 주소:</strong>{' '}
            <code style={{ background: '#f1f5f9', padding: '2px 8px', borderRadius: 6 }}>
              {window.location.origin}
            </code>
          </div>

          {serverInfo.ok && serverInfo.lanUrls && serverInfo.lanUrls.length > 0 && (
            <div
              style={{
                background: '#eff6ff',
                border: '1px solid #bfdbfe',
                borderRadius: 10,
                padding: '12px 14px',
              }}
            >
              <div style={{ fontWeight: 700, color: '#1d4ed8', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Smartphone size={15} /> 같은 Wi-Fi 스마트폰 · 태블릿 · 다른 PC 접속 주소
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {serverInfo.lanUrls.map((url) => (
                  <button
                    key={url}
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => copyUrl(url)}
                  >
                    <Copy size={12} /> {url}
                  </button>
                ))}
              </div>
              <div style={{ fontSize: 12, color: '#3b82f6', marginTop: 6 }}>
                스마트폰 브라우저에서 위 주소를 열고 [홈 화면에 추가]를 누르면 모바일 앱처럼 바로 사용 가능합니다.
              </div>
            </div>
          )}

          <div style={{ fontSize: 12.5, color: '#64748b' }}>
            외부 인터넷(현장 LTE/5G)에서 언제든 접속하려면 프로젝트 폴더의 <strong>웹_배포_가이드.md</strong>를 따라 Render.com 또는 Vercel에 무료로 배포할 수 있습니다. (환경변수 <code>ERP_PASSWORD</code> 설정 시 웹 로그인 비밀번호 보호 자동 적용)
          </div>
        </div>
      </div>

      {/* Data Backup & Restore */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            <Database size={17} color="#ea580c" /> 데이터 저장 상태 및 백업/복원
          </h3>
          <span className={`badge ${storageMode === 'server' ? 'badge-status-confirmed' : 'badge-building'}`}>
            {storageMode === 'server' ? '로컬 파일 DB 자동 저장 연동중 (data/erp-data.json)' : '브라우저 로컬 저장 모드'}
          </span>
        </div>

        <p style={{ marginTop: 0, color: '#475569', fontSize: 13 }}>
          현재 저장된 데이터: 견적서 <strong>{db.estimates.length}건</strong>, 현장 <strong>{db.sites.length}곳</strong>, 기준 단가{' '}
          <strong>{db.unitPrices.length}개</strong>. 정기적으로 백업 파일을 보관하면 PC 교체 시에도 안전하게 복원할 수 있습니다.
        </p>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-dark" onClick={handleServerSnapshot}>
            <Server size={15} /> 서버 백업 폴더에 스냅샷 저장
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleDownloadJson}>
            <Download size={15} /> 백업 파일(JSON) PC 다운로드
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => fileRef.current?.click()}>
            <Upload size={15} /> 백업 파일(JSON) 불러오기
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={handleUploadJson}
          />
        </div>
      </div>
    </div>
  );
};
