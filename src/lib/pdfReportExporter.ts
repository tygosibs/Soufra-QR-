import { jsPDF } from 'jspdf';
import { AppLang, Order, Restaurant, WhatsAppMessage } from '../types/soufra';

export interface PdfShiftSummary {
  cashSales: number;
  visaSales: number;
  expensesTotal: number;
  netExpectedCash: number;
  shiftsCount: number;
}

export interface PdfReportOptions {
  restaurant: Restaurant;
  orders: Order[];
  messages: WhatsAppMessage[];
  lang: AppLang;
  includeOrders: boolean;
  includeWhatsapp: boolean;
  dateLabel: string;
  shiftSummary?: PdfShiftSummary;
}

export interface StructuredA4ReportInput {
  title: string;
  subtitle?: string;
  establishmentName: string;
  lang: AppLang;
  metrics?: Array<{ label: string; value: string }>;
  columns: string[];
  rows: Array<Array<string | number>>;
  footerNote?: string;
  filenamePrefix?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates an A4 PDF download from any TYGOS workspace (Analytics, Hesabaty, Taklefy, Fareeqy, AlQayed).
 */
export function exportStructuredPdfReport(input: StructuredA4ReportInput): void {
  const {
    title,
    subtitle,
    establishmentName,
    metrics = [],
    columns,
    rows,
    footerNote,
    filenamePrefix = 'tygos-report',
  } = input;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFillColor(14, 35, 86);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(249, 115, 22);
  doc.setFontSize(16);
  doc.text(title.slice(0, 68), 14, 15);
  doc.setTextColor(241, 245, 249);
  doc.setFontSize(9.5);
  doc.text(
    `${establishmentName}  |  ${subtitle || new Date().toLocaleDateString()}`,
    14,
    24,
  );

  let y = 42;

  if (metrics.length > 0) {
    doc.setTextColor(14, 35, 86);
    doc.setFontSize(11);
    doc.text('Key Figures', 14, y);
    y += 6;
    doc.setFontSize(9.5);
    metrics.forEach((m, idx) => {
      if (y > 270) {
        doc.addPage();
        y = 18;
      }
      const x = idx % 2 === 0 ? 14 : 110;
      doc.setTextColor(100, 116, 139);
      doc.text(`${m.label}:`, x, y);
      doc.setTextColor(15, 23, 42);
      doc.text(String(m.value), x + 42, y);
      if (idx % 2 === 1 || idx === metrics.length - 1) {
        y += 6.5;
      }
    });
    y += 4;
  }

  if (columns.length > 0) {
    doc.setFillColor(243, 235, 221);
    doc.rect(14, y - 4, 182, 7.5, 'F');
    doc.setTextColor(14, 35, 86);
    doc.setFontSize(9);
    const colW = Math.floor(180 / Math.max(1, columns.length));
    columns.forEach((col, cIdx) => {
      doc.text(String(col).slice(0, 24), 15 + cIdx * colW, y + 1);
    });
    y += 8;

    doc.setFontSize(8.5);
    rows.slice(0, 80).forEach((row, rIdx) => {
      if (y > 274) {
        doc.addPage();
        y = 18;
      }
      if (rIdx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(14, y - 4, 182, 6.2, 'F');
      }
      doc.setTextColor(30, 41, 59);
      row.forEach((cell, cIdx) => {
        doc.text(String(cell).slice(0, 28), 15 + cIdx * colW, y);
      });
      y += 6.2;
    });
  }

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    footerNote || `TYGOS Hospitality Platform · ${new Date().toISOString()}`,
    14,
    287,
  );
  doc.save(`${filenamePrefix}-${Date.now()}.pdf`);
}

/**
 * Cleanly prints a crisp A4 formatted sheet inside any browser/iframe without popup windows.
 */
export function printStructuredA4Report(input: StructuredA4ReportInput): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const existing = document.getElementById('tygos-a4-print-root');
  if (existing) existing.remove();

  const isRtl = input.lang !== 'en';
  const dir = isRtl ? 'rtl' : 'ltr';
  const root = document.createElement('div');
  root.id = 'tygos-a4-print-root';
  root.setAttribute('dir', dir);
  root.style.display = 'none';

  const metricsHtml =
    input.metrics && input.metrics.length > 0
      ? `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin:16px 0;">
          ${input.metrics
            .map(
              (m) =>
                `<div style="border:1px solid #d6dce5;border-radius:8px;padding:10px;background:#faf6ee;">
                  <div style="font-size:11px;color:#475569;margin-bottom:4px;">${escapeHtml(m.label)}</div>
                  <div style="font-size:15px;font-weight:800;color:#0e2356;">${escapeHtml(m.value)}</div>
                </div>`,
            )
            .join('')}
        </div>`
      : '';

  const tableHtml =
    input.columns.length > 0
      ? `<table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:14px;">
          <thead>
            <tr style="background:#0e2356;color:#ffffff;">
              ${input.columns
                .map(
                  (c) =>
                    `<th style="padding:8px 10px;text-align:${isRtl ? 'right' : 'left'};border:1px solid #0e2356;">${escapeHtml(c)}</th>`,
                )
                .join('')}
            </tr>
          </thead>
          <tbody>
            ${input.rows
              .map(
                (r, idx) =>
                  `<tr style="background:${idx % 2 === 1 ? '#f8fafc' : '#ffffff'};">
                    ${r
                      .map(
                        (cell) =>
                          `<td style="padding:7px 10px;border:1px solid #e2e8f0;color:#0f172a;">${escapeHtml(String(cell))}</td>`,
                      )
                      .join('')}
                  </tr>`,
              )
              .join('')}
          </tbody>
        </table>`
      : '';

  root.innerHTML = `
    <div style="font-family:'IBM Plex Sans Arabic','Cairo',Arial,sans-serif;max-width:780px;margin:0 auto;color:#0f172a;">
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #0e2356;padding-bottom:12px;margin-bottom:14px;">
        <div>
          <div style="font-size:11px;font-weight:800;color:#f97316;text-transform:uppercase;">TYGOS · A4 Official Print</div>
          <h1 style="font-size:20px;font-weight:800;margin:4px 0 2px 0;color:#0e2356;">${escapeHtml(input.title)}</h1>
          ${input.subtitle ? `<div style="font-size:12px;color:#475569;">${escapeHtml(input.subtitle)}</div>` : ''}
        </div>
        <div style="text-align:${isRtl ? 'left' : 'right'};font-size:12px;">
          <div style="font-weight:800;color:#0e2356;">${escapeHtml(input.establishmentName)}</div>
          <div style="color:#64748b;font-size:11px;">${escapeHtml(new Date().toLocaleString(isRtl ? 'ar-EG' : 'en-US'))}</div>
        </div>
      </div>
      ${metricsHtml}
      ${tableHtml}
      <div style="margin-top:24px;padding-top:10px;border-top:1px solid #e2e8f0;display:flex;justify-content:space-between;font-size:10px;color:#64748b;">
        <span>${escapeHtml(input.footerNote || 'TYGOS Hospitality Management System')}</span>
        <span>A4 Standard Print</span>
      </div>
    </div>
  `;

  document.body.appendChild(root);
  document.body.classList.add('tygos-printing-a4');

  const cleanup = () => {
    document.body.classList.remove('tygos-printing-a4');
    root.remove();
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
  window.setTimeout(cleanup, 1200);
}

export function exportAnalyticsPdfReport(options: PdfReportOptions): void {
  const { restaurant, orders, messages, includeOrders, includeWhatsapp, dateLabel, shiftSummary } = options;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const totalRevenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.total, 0);
  const completedOrders = orders.filter((o) => o.status === 'completed').length;

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setTextColor(212, 175, 55);
  doc.setFontSize(18);
  doc.text('TYGOS / SOUFRA QR - A4 OPERATIONS REPORT', 14, 16);
  doc.setTextColor(226, 232, 240);
  doc.setFontSize(10);
  doc.text(
    `Restaurant: ${restaurant.nameEn} (${restaurant.slug})   |   Period: ${dateLabel}`,
    14,
    25,
  );

  let y = 44;
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  doc.text('Executive Summary', 14, y);
  y += 7;
  doc.setFontSize(10);
  doc.text(`Total Orders: ${orders.length} (${completedOrders} Settled)`, 14, y);
  doc.text(`Gross Revenue: ${totalRevenue.toFixed(2)} ${restaurant.currency}`, 85, y);
  doc.text(`WhatsApp Shares: ${messages.length}`, 155, y);

  if (shiftSummary) {
    y += 7;
    doc.text(
      `Cash Sales: ${shiftSummary.cashSales.toFixed(2)} ${restaurant.currency}  |  Visa Sales: ${shiftSummary.visaSales.toFixed(2)} ${restaurant.currency}`,
      14,
      y,
    );
    y += 6;
    doc.text(
      `Drawer Expenses: ${shiftSummary.expensesTotal.toFixed(2)} ${restaurant.currency}  |  Net Expected Drawer: ${shiftSummary.netExpectedCash.toFixed(2)} ${restaurant.currency} (${shiftSummary.shiftsCount} shifts)`,
      14,
      y,
    );
  }

  y += 12;

  if (includeOrders) {
    doc.setFontSize(12);
    doc.text('Filtered Orders & Department Routing', 14, y);
    y += 6;
    doc.setFontSize(9);
    for (const order of orders.slice(0, 15)) {
      if (y > 265) {
        doc.addPage();
        y = 20;
      }
      const stations = Array.from(new Set(order.items.map((i) => i.stationNameEn))).join(', ');
      doc.text(
        `#${order.orderNumber} | ${order.orderType.toUpperCase()} | ${order.status.toUpperCase()} | ${order.total.toFixed(2)} ${restaurant.currency} | Stations: ${stations}`,
        14,
        y,
      );
      y += 6;
    }
    y += 6;
  }

  if (includeWhatsapp) {
    if (y > 240) {
      doc.addPage();
      y = 20;
    }
    doc.setFontSize(12);
    doc.text('WhatsApp Phone Shares & Receipts Log', 14, y);
    y += 6;
    doc.setFontSize(9);
    for (const msg of messages.slice(0, 12)) {
      if (y > 272) {
        doc.addPage();
        y = 20;
      }
      doc.text(
        `[WA.ME] ${msg.messageType.toUpperCase()} (${msg.status.toUpperCase()}) -> ${msg.recipientPhone} | ${msg.recipientName}`,
        14,
        y,
      );
      y += 5;
    }
  }

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Generated by TYGOS Hospitality OS - ${new Date().toISOString()}`,
    14,
    287,
  );

  doc.save(`tygos-a4-report-${restaurant.slug}-${Date.now()}.pdf`);
}
