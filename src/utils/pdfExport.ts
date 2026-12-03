import { jsPDF } from 'jspdf';
import {
  InventoryItem,
  PAYMENT_MODES,
  ReceiptPaperWidth,
  SaleRecord,
  SalesPeriod,
} from '../types';
import { encodeCode128Optimal } from './barcode';
import { AdminSalesSummary, formatCurrency } from './posLogic';

export const BOUTIQUE_LOCATION = 'Lakeville, MN';
export const BOUTIQUE_THANK_YOU_MESSAGE =
  'Thank you for doing business with Collections By Rashi | Lakeville, MN';

export function buildReceiptPdfBlob(
  sale: SaleRecord,
  paperWidthMm: ReceiptPaperWidth = 80
): jsPDF {
  const lineCount = sale.items.length;
  const estimatedHeight = Math.max(135, 95 + lineCount * 14);
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [paperWidthMm, estimatedHeight],
  });

  const margin = paperWidthMm === 58 ? 4 : 6;
  const rightX = paperWidthMm - margin;
  const centerX = paperWidthMm / 2;
  let y = 10;

  doc.setFont('times', 'bold');
  doc.setFontSize(paperWidthMm === 58 ? 13 : 15);
  doc.setTextColor(28, 25, 23);
  doc.text('Collections By Rashi', centerX, y, { align: 'center' });
  y += 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(87, 83, 78);
  doc.text('Nepali Clothing & Handmade Handicrafts', centerX, y, { align: 'center' });
  y += 3.5;
  doc.text(BOUTIQUE_LOCATION, centerX, y, { align: 'center' });
  y += 4;
  doc.text(`Receipt: ${sale.receiptNumber}`, centerX, y, { align: 'center' });
  y += 3.5;
  doc.text(new Date(sale.timestamp).toLocaleString(), centerX, y, { align: 'center' });
  y += 3.5;
  doc.text(`Cashier: ${sale.cashierName}`, centerX, y, { align: 'center' });
  y += 4;

  doc.setLineDashPattern([1, 1], 0);
  doc.line(margin, y, rightX, y);
  y += 5;

  doc.setFontSize(8);
  for (const item of sale.items) {
    doc.setFont('helvetica', 'bold');
    const wrappedName = doc.splitTextToSize(item.name, paperWidthMm - margin * 2 - 18);
    doc.text(wrappedName, margin, y);
    doc.text(formatCurrency(item.unitPrice * item.quantity), rightX, y, {
      align: 'right',
    });
    y += wrappedName.length * 3.8;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    const detail = `${item.quantity} x ${formatCurrency(item.unitPrice)}${
      item.priceOverridden ? ` (was ${formatCurrency(item.originalPrice)})` : ''
    }`;
    doc.text(detail, margin, y);
    y += 4.5;
    doc.setFontSize(8);
  }

  doc.line(margin, y, rightX, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.text('Subtotal', margin, y);
  doc.text(formatCurrency(sale.subtotal), rightX, y, { align: 'right' });
  y += 4;

  doc.text(
    `Tax ${sale.taxEnabled ? `(${(sale.taxRate * 100).toFixed(2)}%)` : '(Off)'}`,
    margin,
    y
  );
  doc.text(formatCurrency(sale.taxAmount), rightX, y, { align: 'right' });
  y += 4;

  const shipText =
    sale.shippingMode === 'manual' && (sale.shippingCost ?? 0) > 0
      ? formatCurrency(sale.shippingCost ?? 0)
      : 'Included ($0.00)';
  doc.text('Shipping', margin, y);
  doc.text(shipText, rightX, y, { align: 'right' });
  y += 5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(28, 25, 23);
  doc.text('TOTAL PAID', margin, y);
  doc.text(formatCurrency(sale.total), rightX, y, { align: 'right' });
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(
    `Paid via ${sale.paymentMode}${sale.paymentReference ? ` (${sale.paymentReference})` : ''}`,
    margin,
    y
  );
  y += 7;

  doc.setLineDashPattern([], 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text(`Served & Signed By: ${sale.cashierName}`, margin, y);
  y += 5;

  const footerLines = doc.splitTextToSize(
    BOUTIQUE_THANK_YOU_MESSAGE,
    paperWidthMm - margin * 2
  );
  doc.text(footerLines, centerX, y, { align: 'center' });

  return doc;
}

export function buildReceiptPdfFile(
  sale: SaleRecord,
  paperWidthMm: ReceiptPaperWidth = 80
): File {
  const doc = buildReceiptPdfBlob(sale, paperWidthMm);
  const blob = doc.output('blob');
  return new File([blob], `receipt-${sale.receiptNumber}.pdf`, {
    type: 'application/pdf',
  });
}

export function downloadReceiptPdf(
  sale: SaleRecord,
  paperWidthMm: ReceiptPaperWidth = 80
): void {
  const doc = buildReceiptPdfBlob(sale, paperWidthMm);
  doc.save(`receipt-${sale.receiptNumber}.pdf`);
}

export function downloadBarcodeLabelPdf(item: InventoryItem): void {
  // 2.25in x 1.25in (~57mm x 32mm) standard thermal boutique tag
  const widthMm = 57;
  const heightMm = 32;
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [widthMm, heightMm],
  });

  const centerX = widthMm / 2;
  doc.setFont('times', 'bolditalic');
  doc.setFontSize(8.5);
  doc.setTextColor(153, 27, 27);
  doc.text('Collections By Rashi · Lakeville, MN', centerX, 5, { align: 'center' });

  doc.setTextColor(28, 25, 23);
  doc.setFontSize(7.5);
  const title = item.name.length > 34 ? `${item.name.slice(0, 33)}…` : item.name;
  doc.text(title, centerX, 9.5, { align: 'center' });

  // Draw real vector Code-128 bars
  const encoded = encodeCode128Optimal(item.barcode);
  const barcodeAreaWidthMm = 46;
  const moduleWidthMm = barcodeAreaWidthMm / encoded.totalModules;
  const startX = (widthMm - barcodeAreaWidthMm) / 2;
  const barTopY = 11.5;
  const barHeightMm = 10;

  doc.setFillColor(0, 0, 0);
  for (const bar of encoded.bars) {
    doc.rect(
      startX + bar.x * moduleWidthMm,
      barTopY,
      bar.width * moduleWidthMm,
      barHeightMm,
      'F'
    );
  }

  doc.setFont('courier', 'normal');
  doc.setFontSize(6.5);
  doc.text(encoded.value, centerX, 24.5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text(`SKU: ${item.sku}`, 4, 29);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(formatCurrency(item.retailPrice), widthMm - 4, 29, { align: 'right' });

  doc.save(`barcode-${item.sku}.pdf`);
}

export function downloadSalesReportPdf(
  sales: SaleRecord[],
  summary: AdminSalesSummary,
  period: SalesPeriod
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter',
  });

  const margin = 14;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const rightX = pageWidth - margin;
  let y = 16;

  doc.setFont('times', 'bolditalic');
  doc.setFontSize(18);
  doc.setTextColor(153, 27, 27);
  doc.text('Collections By Rashi | Lakeville, MN', margin, y);

  doc.setTextColor(28, 25, 23);
  doc.setFontSize(11);
  doc.text(
    `Sales & Profit Report (${period.charAt(0).toUpperCase() + period.slice(1)})`,
    rightX,
    y,
    { align: 'right' }
  );
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(87, 83, 78);
  doc.text(`Generated: ${new Date().toLocaleString()}`, margin, y);
  y += 5;

  doc.setDrawColor(234, 228, 220);
  doc.line(margin, y, rightX, y);
  y += 7;

  // KPI Grid
  doc.setTextColor(28, 25, 23);
  const kpis = [
    ['Total Revenue', formatCurrency(summary.totalRevenue)],
    ['Net Profit', `${formatCurrency(summary.totalProfit)} (${summary.profitMarginPct}%)`],
    ['Owner Cost', formatCurrency(summary.totalCost)],
    ['Transactions / Units', `${summary.transactionCount} / ${summary.itemsSold}`],
  ];

  const colW = (pageWidth - margin * 2) / 4;
  kpis.forEach(([label, value], idx) => {
    const x = margin + idx * colW;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(87, 83, 78);
    doc.text(label, x, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(28, 25, 23);
    doc.text(value, x, y + 5);
  });
  y += 14;

  // Payment Mode Breakdown
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Payment Mode Breakdown', margin, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const paymentSummaryLine = PAYMENT_MODES.map((m) => {
    const b = summary.paymentBreakdown[m];
    return `${m}: ${formatCurrency(b.amount)} (${b.count})`;
  }).join('   |   ');
  const wrappedPay = doc.splitTextToSize(paymentSummaryLine, pageWidth - margin * 2);
  doc.text(wrappedPay, margin, y);
  y += wrappedPay.length * 4.5 + 5;

  // Ledger Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Transactions Ledger (${sales.length})`, margin, y);
  y += 5;

  const drawTableHeader = () => {
    doc.setFillColor(250, 248, 245);
    doc.rect(margin, y - 3.5, pageWidth - margin * 2, 6.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(87, 83, 78);
    doc.text('Receipt #', margin + 1, y);
    doc.text('Date', margin + 35, y);
    doc.text('Cashier', margin + 67, y);
    doc.text('Payment', margin + 101, y);
    doc.text('Revenue', rightX - 36, y, { align: 'right' });
    doc.text('Cost', rightX - 18, y, { align: 'right' });
    doc.text('Profit', rightX - 1, y, { align: 'right' });
    y += 6;
  };

  drawTableHeader();

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  for (const sale of sales) {
    if (y > pageHeight - 16) {
      doc.addPage();
      y = 16;
      drawTableHeader();
    }
    const profit = sale.subtotal - sale.totalCost;
    doc.setTextColor(28, 25, 23);
    doc.text(sale.receiptNumber, margin + 1, y);
    doc.text(new Date(sale.timestamp).toLocaleDateString(), margin + 35, y);
    doc.text(sale.cashierName.slice(0, 18), margin + 67, y);
    doc.text(sale.paymentMode, margin + 101, y);
    doc.text(formatCurrency(sale.total), rightX - 36, y, { align: 'right' });
    doc.text(formatCurrency(sale.totalCost), rightX - 18, y, { align: 'right' });
    doc.text(formatCurrency(profit), rightX - 1, y, { align: 'right' });
    y += 5.5;
  }

  doc.save(`collections-by-rashi-${period}-report.pdf`);
}

/**
 * Prints cleanly using an isolated hidden iframe so ancestor display:none rules
 * never blank out modal contents and thermal page sizes are respected.
 */
export function printHtmlDocument(title: string, bodyHtml: string, pageCss = '@page { margin: 0.35in; }'): void {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    window.print();
    return;
  }

  doc.open();
  doc.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,600;0,700;1,600&family=Great+Vibes&display=swap" rel="stylesheet" />
  <style>
    ${pageCss}
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #111111;
      background: #ffffff;
    }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .fancy-brand { font-family: "Cormorant Garamond", Georgia, serif; font-weight: 700; letter-spacing: 0.02em; }
    .fancy-by { font-family: "Great Vibes", "Cormorant Garamond", Georgia, serif; font-style: italic; font-weight: 400; color: #991B1B; }
  </style>
</head>
<body>${bodyHtml}</body>
</html>`);
  doc.close();

  const triggerPrint = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      window.setTimeout(() => {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      }, 1500);
    }
  };

  window.setTimeout(triggerPrint, 120);
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
