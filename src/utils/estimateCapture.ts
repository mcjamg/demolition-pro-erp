import type {
  ApartmentSpecs,
  BuildingSpecs,
  CommercialSpecs,
  CompanySettings,
  Estimate,
} from '../types/erp';
import {
  COM_SUBTYPE_LABELS,
  DEMOLITION_SCOPE_LABELS,
  DEMOLITION_TYPE_LABELS,
} from '../types/erp';
import { calculateSinkJa, formatKRW, formatNum } from './calculations';

export function summarizeEstimateSpecs(estimate: Estimate): string {
  if (estimate.type === 'commercial') {
    const s = estimate.specs as CommercialSpecs;
    return [
      `업종: ${s.businessType}`,
      COM_SUBTYPE_LABELS[s.comSubtype] || (s.workScope === 'full_restore' ? '전체 원상복구' : '부분 철거'),
      `층수: ${s.floor}`,
      s.kitchenDuct ? `주방·덕트(${s.ductLengthM || 4}m)` : '',
      s.signboard ? '간판 포함' : '',
      s.workTime === 'night' ? '야간작업' : s.workTime === 'weekend' ? '주말작업' : '주간작업',
      s.occupancyStatus && s.occupancyStatus !== '공실' ? s.occupancyStatus : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }
  if (estimate.type === 'apartment') {
    const s = estimate.specs as ApartmentSpecs;
    const sink = s.kitchenYn
      ? calculateSinkJa(s.sinkTopLengthM, s.sinkBottomLengthM, s.sinkShape, s.sinkCountertop)
      : null;
    return [
      s.complexName,
      `${s.floor}층`,
      DEMOLITION_SCOPE_LABELS[estimate.demolitionScope || 'FULL'],
      `바닥: ${s.flooringType}(${s.floorLayers || 1}겹·${s.floorDepthLevel || 'L1'})`,
      s.bathroomCount > 0 ? `욕실 ${s.bathroomCount}실(${s.bathScope === 'partial' ? '부분' : '완전'})` : '',
      sink ? `싱크대 ${sink.netJa}자(${s.sinkShape})` : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }
  const s = estimate.specs as BuildingSpecs;
  return [
    `구조: ${s.structureDetail || s.structureType.toUpperCase()}`,
    `지상 ${s.floorsAbove}층 / 지하 ${s.floorsBelow}층 (H=${s.heightM || 0}m)`,
    `방호벽 ${s.perimeterM || 0}m(${s.fenceType || 'EGI'})`,
    s.asbestosPresent ? '석면해체 포함' : '석면 미확인/없음',
    s.permitIncluded ? '인허가·감리 별도 계상' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

function getVatLabel(vatMode: Estimate['vatMode']): string {
  if (vatMode === 'separate') return '부가가치세 10% 별도 합산';
  if (vatMode === 'included') return '부가가치세 포함 금액';
  return '부가가치세 미적용';
}

export function buildFullEstimateText(estimate: Estimate, company: CompanySettings): string {
  const divider = '━━━━━━━━━━━━━━━━━━━━━━';
  const subDivider = '──────────────────────';
  const footer = company.footerText || `${company.companyName} · ${company.region || '수원·경기'} · ${company.phone}`;
  const lines: string[] = [
    divider,
    `         [ 견   적   서 ]`,
    divider,
    `• 견적번호 : ${estimate.estimateNo}`,
    `• 철거구분 : ${DEMOLITION_TYPE_LABELS[estimate.type]} (${DEMOLITION_SCOPE_LABELS[estimate.demolitionScope || 'FULL']})`,
    `• 발행일자 : ${estimate.createdAt} (유효기간: ${estimate.validUntil})`,
    '',
    `[수신 (공급받는자)]`,
    `• 고객명 : ${estimate.clientCompany ? `${estimate.clientCompany} ` : ''}${estimate.clientName || '고객'} 귀하`,
    estimate.clientContact ? `• 연락처 : ${estimate.clientContact}` : '',
    `• 공사명 : ${estimate.title}`,
    `• 현장주소 : ${estimate.siteAddress || '-'}${estimate.siteDetail ? ` ${estimate.siteDetail}` : ''}`,
    `• 면적/규모 : ${estimate.areaPyeong}평 (${estimate.areaSqm}㎡ · ${estimate.areaBasis || '실측'})`,
    `• 현장조건 : ${summarizeEstimateSpecs(estimate)}`,
    '',
    `[발신 (공급자)]`,
    `• 상호(대표) : ${company.companyName} (대표 ${company.ceoName})`,
    `• 사업자번호 : ${company.businessNumber}`,
    `• 대표번호 : ${company.phone}`,
    `• 주소 : ${company.address}`,
    `• 입금계좌 : ${company.bankInfo}`,
    subDivider,
    `▶ 총 견적금액 : ${formatKRW(estimate.grandTotal)} (${getVatLabel(estimate.vatMode)})`,
    subDivider,
    '',
    `[상세 견적 내역]`,
    ...estimate.items.map((item, idx) => {
      const specPart = item.spec ? ` (${item.spec})` : '';
      const notePart = item.note ? ` ※${item.note}` : '';
      return `${idx + 1}. [${item.code || item.category}] ${item.name}${specPart}\n   ${item.quantity}${item.unit} × ${formatNum(item.unitPrice)}원 = ${formatKRW(item.amount)}${notePart}`;
    }),
    '',
    subDivider,
    `• A~D 항목 소계 : ${formatKRW(estimate.subtotal)}`,
    (estimate.salvageCreditTotal || 0) > 0 ? `• 유가물 매입 공제 : -${formatKRW(estimate.salvageCreditTotal || 0)}` : '',
    estimate.discountAmount > 0 ? `• 할인/절사 : -${formatKRW(estimate.discountAmount)}` : '',
    `• E. 공급가액 : ${formatKRW(estimate.supplyTotal)}`,
    `• F. 부가가치세 : ${formatKRW(estimate.vatAmount)}`,
    `▶ G. 최종 합계 : ${formatKRW(estimate.grandTotal)}`,
    subDivider,
    '',
    `[특약사항 및 시공 조건]`,
    estimate.terms || '-',
    '',
    footer,
    divider,
  ];
  return lines.filter((line) => line !== '').join('\n');
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const safe = (text || '').replace(/\r/g, '');
  if (!safe) return [''];
  const paragraphs = safe.split('\n');
  const result: string[] = [];

  for (const para of paragraphs) {
    if (!para) {
      result.push('');
      continue;
    }
    let current = '';
    for (const ch of para) {
      const test = current + ch;
      if (ctx.measureText(test).width > maxWidth && current.length > 0) {
        result.push(current);
        current = ch;
      } else {
        current = test;
      }
    }
    if (current) result.push(current);
  }
  return result.length > 0 ? result : [''];
}

export async function renderEstimateSheetToPngBlob(
  estimate: Estimate,
  company: CompanySettings
): Promise<Blob> {
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore
    }
  }

  const FONT_FAMILY = `'Pretendard Variable', Pretendard, 'Malgun Gothic', sans-serif`;
  const W = 1240;
  const PAD = 56;
  const CONTENT_W = W - PAD * 2;

  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d')!;

  const cols = [
    { key: 'no', label: 'No', w: 46, align: 'center' as const },
    { key: 'cat', label: '코드', w: 112, align: 'center' as const },
    { key: 'name', label: '품명 / 작업내용', w: 280, align: 'left' as const },
    { key: 'spec', label: '규격 / 산정 근거', w: 202, align: 'left' as const },
    { key: 'unit', label: '단위', w: 54, align: 'center' as const },
    { key: 'qty', label: '수량', w: 66, align: 'right' as const },
    { key: 'price', label: '단가', w: 112, align: 'right' as const },
    { key: 'amount', label: '금액', w: 126, align: 'right' as const },
    { key: 'note', label: '비고', w: 130, align: 'left' as const },
  ];

  const leftW = 520;
  const gapMeta = 24;
  const rightW = CONTENT_W - leftW - gapMeta;

  mctx.font = `500 15px ${FONT_FAMILY}`;
  const clientRows = [
    { label: '공사명', val: estimate.title || '-', bold: true },
    { label: '현장주소', val: `${estimate.siteAddress || '-'}${estimate.siteDetail ? ` ${estimate.siteDetail}` : ''}`, bold: false },
    { label: '면적/기준', val: `${estimate.areaPyeong}평 (${estimate.areaSqm}㎡ · ${estimate.areaBasis || '실측'})`, bold: false },
    { label: '현장조건', val: summarizeEstimateSpecs(estimate) || '-', bold: false },
    { label: '연락처', val: estimate.clientContact || '-', bold: false },
  ];

  const clientRowHeights = clientRows.map((r) => {
    mctx.font = `${r.bold ? 700 : 500} 15px ${FONT_FAMILY}`;
    const lines = wrapTextLines(mctx, r.val, leftW - 104 - 20);
    return Math.max(36, lines.length * 22 + 14);
  });
  const clientSectionH = 44 + clientRowHeights.reduce((a, b) => a + b, 0);
  const supplierRowH = 42;
  const supplierSectionH = supplierRowH * 5;
  const metaSectionH = Math.max(clientSectionH, supplierSectionH);

  const itemRowMetrics = estimate.items.map((item, idx) => {
    mctx.font = `600 15px ${FONT_FAMILY}`;
    const nameLines = wrapTextLines(mctx, item.name || '-', cols[2].w - 16);
    mctx.font = `400 14px ${FONT_FAMILY}`;
    const specLines = wrapTextLines(mctx, item.spec || '-', cols[3].w - 16);
    const noteLines = wrapTextLines(mctx, item.note || '', cols[8].w - 14);
    const catLines = wrapTextLines(mctx, item.code || item.category || '', cols[1].w - 10);
    const maxLines = Math.max(1, nameLines.length, specLines.length, noteLines.length, catLines.length);
    const h = Math.max(38, maxLines * 21 + 16);
    return { item, idx, nameLines, specLines, noteLines, catLines, h };
  });

  const itemsHeaderH = 42;
  const itemsBodyH = itemRowMetrics.reduce((sum, r) => sum + r.h, 0);
  let summaryRowsCount = 4;
  if ((estimate.salvageCreditTotal || 0) > 0) summaryRowsCount += 1;
  if (estimate.discountAmount > 0) summaryRowsCount += 1;
  const summaryRowH = 38;
  const itemsTableH = itemsHeaderH + itemsBodyH + summaryRowsCount * summaryRowH;

  mctx.font = `400 14.5px ${FONT_FAMILY}`;
  const termsLines = wrapTextLines(mctx, estimate.terms || '-', CONTENT_W - 36);
  const termsBoxH = 46 + termsLines.length * 23 + 18;

  const titleSectionH = 104;
  const bannerH = 76;
  const footerH = 40;
  const H =
    PAD + titleSectionH + 22 + metaSectionH + 22 + bannerH + 20 + itemsTableH + 22 + termsBoxH + footerH + PAD;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = Math.ceil(H);
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, canvas.height);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, W - 32, canvas.height - 32);

  const drawCell = (x: number, y: number, w: number, h: number, opts?: { fill?: string; stroke?: string }) => {
    if (opts?.fill) {
      ctx.fillStyle = opts.fill;
      ctx.fillRect(x, y, w, h);
    }
    ctx.strokeStyle = opts?.stroke || '#94a3b8';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  };

  let y = PAD;

  ctx.fillStyle = '#0f172a';
  ctx.font = `900 42px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('견    적    서', W / 2, y);

  ctx.fillStyle = '#475569';
  ctx.font = `600 15px ${FONT_FAMILY}`;
  ctx.fillText(
    `견적번호: ${estimate.estimateNo}   |   구분: ${DEMOLITION_TYPE_LABELS[estimate.type]} (${DEMOLITION_SCOPE_LABELS[estimate.demolitionScope || 'FULL']})   |   발행일: ${estimate.createdAt}   |   유효기간: ${estimate.validUntil}`,
    W / 2,
    y + 58
  );

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(PAD, y + 92);
  ctx.lineTo(W - PAD, y + 92);
  ctx.stroke();

  y += titleSectionH + 22;

  const leftX = PAD;
  const rightX = PAD + leftW + gapMeta;

  const clientTitle = `${estimate.clientCompany ? `${estimate.clientCompany} ` : ''}${estimate.clientName || '고객'}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#0f172a';
  ctx.font = `800 22px ${FONT_FAMILY}`;
  ctx.fillText(clientTitle, leftX + 2, y + 26);
  const titleW = ctx.measureText(clientTitle).width;
  ctx.font = `500 16px ${FONT_FAMILY}`;
  ctx.fillStyle = '#334155';
  ctx.fillText(' 귀하', leftX + 6 + titleW, y + 26);

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(leftX, y + 36);
  ctx.lineTo(leftX + leftW, y + 36);
  ctx.stroke();

  let cy = y + 44;
  clientRows.forEach((row, i) => {
    const rh = clientRowHeights[i];
    drawCell(leftX, cy, 104, rh, { fill: '#f1f5f9' });
    drawCell(leftX + 104, cy, leftW - 104, rh, { fill: '#ffffff' });

    ctx.fillStyle = '#1e293b';
    ctx.font = `700 14px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(row.label, leftX + 52, cy + rh / 2);

    ctx.fillStyle = '#0f172a';
    ctx.font = `${row.bold ? 700 : 500} 15px ${FONT_FAMILY}`;
    ctx.textAlign = 'left';
    const lines = wrapTextLines(ctx, row.val, leftW - 104 - 20);
    const startTextY = cy + (rh - (lines.length - 1) * 22) / 2;
    lines.forEach((line, li) => ctx.fillText(line, leftX + 114, startTextY + li * 22));
    cy += rh;
  });

  const supLabelColW = 42;
  const supKeyW = 96;
  const supValW = rightW - supLabelColW - supKeyW;
  const sy0 = y + (metaSectionH - supplierSectionH) / 2;

  drawCell(rightX, sy0, supLabelColW, supplierSectionH, { fill: '#f1f5f9' });
  ctx.fillStyle = '#0f172a';
  ctx.font = `800 16px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ['공', '급', '자'].forEach((ch, idx) =>
    ctx.fillText(ch, rightX + supLabelColW / 2, sy0 + supplierSectionH / 2 + (idx - 1) * 28)
  );

  const drawSupFullRow = (rowIdx: number, key: string, val: string, bold = false) => {
    const ry = sy0 + rowIdx * supplierRowH;
    drawCell(rightX + supLabelColW, ry, supKeyW, supplierRowH, { fill: '#f1f5f9' });
    drawCell(rightX + supLabelColW + supKeyW, ry, supValW, supplierRowH, { fill: '#ffffff' });
    ctx.fillStyle = '#1e293b';
    ctx.font = `700 14px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(key, rightX + supLabelColW + supKeyW / 2, ry + supplierRowH / 2);

    ctx.fillStyle = '#0f172a';
    ctx.font = `${bold ? 700 : 500} 14.5px ${FONT_FAMILY}`;
    ctx.textAlign = 'left';
    const lines = wrapTextLines(ctx, val || '-', supValW - 20);
    ctx.fillText(lines[0], rightX + supLabelColW + supKeyW + 10, ry + supplierRowH / 2);
  };

  drawSupFullRow(0, '등록번호', company.businessNumber, true);

  const r1y = sy0 + supplierRowH;
  const nameValW = 200;
  const ceoKeyW = 72;
  const ceoValW = supValW - nameValW - ceoKeyW;
  drawCell(rightX + supLabelColW, r1y, supKeyW, supplierRowH, { fill: '#f1f5f9' });
  drawCell(rightX + supLabelColW + supKeyW, r1y, nameValW, supplierRowH, { fill: '#ffffff' });
  drawCell(rightX + supLabelColW + supKeyW + nameValW, r1y, ceoKeyW, supplierRowH, { fill: '#f1f5f9' });
  drawCell(rightX + supLabelColW + supKeyW + nameValW + ceoKeyW, r1y, ceoValW, supplierRowH, { fill: '#ffffff' });

  ctx.fillStyle = '#1e293b';
  ctx.font = `700 14px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('상호', rightX + supLabelColW + supKeyW / 2, r1y + supplierRowH / 2);
  ctx.fillText('대표자', rightX + supLabelColW + supKeyW + nameValW + ceoKeyW / 2, r1y + supplierRowH / 2);

  ctx.fillStyle = '#0f172a';
  ctx.font = `700 15px ${FONT_FAMILY}`;
  ctx.textAlign = 'left';
  ctx.fillText(company.companyName, rightX + supLabelColW + supKeyW + 10, r1y + supplierRowH / 2);
  ctx.fillText(company.ceoName, rightX + supLabelColW + supKeyW + nameValW + ceoKeyW + 10, r1y + supplierRowH / 2);

  const stampX = rightX + rightW - 34;
  const stampY = r1y + supplierRowH / 2;
  ctx.save();
  ctx.translate(stampX, stampY);
  ctx.rotate(-0.14);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#dc2626';
  ctx.font = `800 10.5px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(company.companyName.slice(0, 4), 0, -5);
  ctx.fillText('직인', 0, 8);
  ctx.restore();

  drawSupFullRow(2, '지역/주소', `${company.region || '수원·경기'} · ${company.address}`);
  drawSupFullRow(3, '대표번호', company.phone, true);
  drawSupFullRow(4, '입금계좌', company.bankInfo);

  y += metaSectionH + 22;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(PAD, y, CONTENT_W, bannerH);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(PAD, y, CONTENT_W, bannerH);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0f172a';
  ctx.font = `800 19px ${FONT_FAMILY}`;
  ctx.fillText(`총 견적금액 (${getVatLabel(estimate.vatMode)})`, PAD + 22, y + 28);
  ctx.fillStyle = '#64748b';
  ctx.font = `500 13.5px ${FONT_FAMILY}`;
  ctx.fillText('아래와 같이 정밀 견적합니다. (모든 금액 부가세 별도 기준)', PAD + 22, y + 53);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#0f172a';
  ctx.font = `900 30px ${FONT_FAMILY}`;
  ctx.fillText(`₩ ${formatNum(estimate.grandTotal)} 원정`, W - PAD - 22, y + bannerH / 2);

  y += bannerH + 20;

  let cx = PAD;
  cols.forEach((col) => {
    drawCell(cx, y, col.w, itemsHeaderH, { fill: '#f1f5f9' });
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 14.5px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(col.label, cx + col.w / 2, y + itemsHeaderH / 2);
    cx += col.w;
  });
  y += itemsHeaderH;

  itemRowMetrics.forEach(({ item, idx, nameLines, specLines, noteLines, catLines, h }) => {
    let x = PAD;
    const rowFill = idx % 2 === 1 ? '#fcfdff' : '#ffffff';

    const drawLinesInCol = (
      colIdx: number,
      lines: string[],
      font: string,
      color: string,
      align: 'left' | 'center' | 'right'
    ) => {
      const col = cols[colIdx];
      drawCell(x, y, col.w, h, { fill: rowFill });
      ctx.font = font;
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      const startY = y + (h - (lines.length - 1) * 21) / 2;
      const textX = align === 'center' ? x + col.w / 2 : align === 'right' ? x + col.w - 8 : x + 8;
      lines.forEach((ln, li) => ctx.fillText(ln, textX, startY + li * 21));
      x += col.w;
    };

    drawLinesInCol(0, [String(idx + 1)], `500 14px ${FONT_FAMILY}`, '#334155', 'center');
    drawLinesInCol(1, catLines, `600 12.5px ${FONT_FAMILY}`, '#334155', 'center');
    drawLinesInCol(2, nameLines, `600 15px ${FONT_FAMILY}`, '#0f172a', 'left');
    drawLinesInCol(3, specLines, `400 13.5px ${FONT_FAMILY}`, '#475569', 'left');
    drawLinesInCol(4, [item.unit], `500 14px ${FONT_FAMILY}`, '#334155', 'center');
    drawLinesInCol(5, [String(item.quantity)], `600 14.5px ${FONT_FAMILY}`, '#0f172a', 'right');
    drawLinesInCol(6, [formatNum(item.unitPrice)], `500 14.5px ${FONT_FAMILY}`, '#0f172a', 'right');
    drawLinesInCol(7, [formatNum(item.amount)], `700 15px ${FONT_FAMILY}`, '#0f172a', 'right');
    drawLinesInCol(8, noteLines, `400 13px ${FONT_FAMILY}`, '#64748b', 'left');

    y += h;
  });

  const labelSpanW = cols.slice(0, 7).reduce((s, c) => s + c.w, 0);
  const amountColW = cols[7].w;
  const noteColW = cols[8].w;

  const drawSummaryRow = (label: string, valueText: string, opts?: { highlight?: boolean; valueColor?: string }) => {
    drawCell(PAD, y, labelSpanW, summaryRowH, { fill: opts?.highlight ? '#f1f5f9' : '#f8fafc' });
    drawCell(PAD + labelSpanW, y, amountColW, summaryRowH, { fill: opts?.highlight ? '#f8fafc' : '#ffffff' });
    drawCell(PAD + labelSpanW + amountColW, y, noteColW, summaryRowH, { fill: '#ffffff' });
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#0f172a';
    ctx.font = `${opts?.highlight ? 800 : 700} ${opts?.highlight ? 16 : 14.5}px ${FONT_FAMILY}`;
    ctx.fillText(label, PAD + labelSpanW - 14, y + summaryRowH / 2);
    ctx.fillStyle = opts?.valueColor || '#0f172a';
    ctx.font = `${opts?.highlight ? 900 : 700} ${opts?.highlight ? 16.5 : 15}px ${FONT_FAMILY}`;
    ctx.fillText(valueText, PAD + labelSpanW + amountColW - 8, y + summaryRowH / 2);
    y += summaryRowH;
  };

  drawSummaryRow('A~D 항목 소계', formatNum(estimate.subtotal));
  if ((estimate.salvageCreditTotal || 0) > 0) {
    drawSummaryRow('유가물 매입 공제 (계근표 정산)', `-${formatNum(estimate.salvageCreditTotal || 0)}`, { valueColor: '#059669' });
  }
  if (estimate.discountAmount > 0) {
    drawSummaryRow('할인 / 단수 절사', `-${formatNum(estimate.discountAmount)}`, { valueColor: '#dc2626' });
  }
  drawSummaryRow('E. 공급가액', formatNum(estimate.supplyTotal));
  drawSummaryRow('F. 부가가치세 (10%, 절사)', formatNum(estimate.vatAmount));
  drawSummaryRow('G. 총 견적금액', formatKRW(estimate.grandTotal), { highlight: true });

  y += 22;

  drawCell(PAD, y, CONTENT_W, termsBoxH, { fill: '#ffffff', stroke: '#94a3b8' });
  ctx.fillStyle = '#0f172a';
  ctx.font = `800 15px ${FONT_FAMILY}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('[ 표준 특약사항 및 시공 조건 ]', PAD + 18, y + 14);
  ctx.fillStyle = '#334155';
  ctx.font = `400 14.5px ${FONT_FAMILY}`;
  termsLines.forEach((line, li) => ctx.fillText(line, PAD + 18, y + 44 + li * 23));

  y += termsBoxH + 18;
  ctx.fillStyle = '#64748b';
  ctx.font = `700 14px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.fillText(company.footerText || `${company.companyName} · ${company.region || '수원·경기'} · ${company.phone}`, W / 2, y);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('견적서 이미지 생성에 실패했습니다.'));
    }, 'image/png');
  });
}

export async function copyEstimateSheetToClipboard(
  estimate: Estimate,
  company: CompanySettings
): Promise<'image_and_text' | 'image_only' | 'text_and_download'> {
  const fullText = buildFullEstimateText(estimate, company);
  const pngBlob = await renderEstimateSheetToPngBlob(estimate, company);

  if (navigator.clipboard && typeof window.ClipboardItem !== 'undefined') {
    try {
      const textBlob = new Blob([fullText], { type: 'text/plain' });
      await navigator.clipboard.write([
        new window.ClipboardItem({ 'image/png': pngBlob, 'text/plain': textBlob }),
      ]);
      return 'image_and_text';
    } catch {
      try {
        await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': pngBlob })]);
        return 'image_only';
      } catch {
        // fallback
      }
    }
  }

  try {
    await navigator.clipboard.writeText(fullText);
  } catch {
    // ignore
  }
  triggerBlobDownload(pngBlob, `${estimate.estimateNo}_${estimate.title.replace(/[\\/:*?"<>|]/g, '_')}.png`);
  return 'text_and_download';
}

export async function downloadEstimateSheetPng(
  estimate: Estimate,
  company: CompanySettings
): Promise<void> {
  const pngBlob = await renderEstimateSheetToPngBlob(estimate, company);
  const safeName = `${estimate.estimateNo}_${estimate.title}`.replace(/[\\/:*?"<>|]/g, '_');
  triggerBlobDownload(pngBlob, `${safeName}.png`);
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
