import React, { useMemo, useState } from 'react';
import { Download, FileDown, Printer } from 'lucide-react';
import { PAYMENT_MODES, SaleRecord, SalesPeriod, UserSession } from '../types';
import {
  computeAdminAnalytics,
  computeEmployeePersonalSummary,
  filterSalesByPeriod,
  formatCurrency,
  generateSalesCsv,
} from '../utils/posLogic';
import {
  downloadSalesReportPdf,
  escapeHtml,
  printHtmlDocument,
} from '../utils/pdfExport';
import { BrandWordmark } from './BrandWordmark';

interface AnalyticsViewProps {
  sales: SaleRecord[];
  session: UserSession;
}

const PERIOD_LABELS: Array<{ value: SalesPeriod; label: string }> = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
];

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ sales, session }) => {
  const [period, setPeriod] = useState<SalesPeriod>('weekly');
  const [reportNotice, setReportNotice] = useState('');

  const filteredSales = useMemo(() => filterSalesByPeriod(sales, period), [sales, period]);
  const summary = useMemo(() => computeAdminAnalytics(filteredSales), [filteredSales]);

  // Strict Employee View: Hide all charts, profit metrics, owner costs, and monthly/yearly totals
  if (session.role !== 'admin') {
    const personal = computeEmployeePersonalSummary(sales, session.userId);
    const ownTodaySales = filterSalesByPeriod(
      sales.filter((s) => s.cashierId === session.userId),
      'daily'
    );

    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="bg-white border border-[#EAE4DC] rounded-xl p-6">
          <p className="text-xs font-medium text-[#78716C]">Employee Sales Summary</p>
          <h2
            className="text-2xl font-semibold text-[#1C1917] mt-1"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {session.displayName} — Personal Totals
          </h2>
          <p className="text-sm text-[#57534E] mt-1">
            Showing your own completed transactions for Today and This Week.
          </p>

          <div className="grid sm:grid-cols-2 gap-4 mt-6">
            <div className="p-5 rounded-xl bg-[#FAF8F5] border border-[#EAE4DC]">
              <p className="text-xs font-medium text-[#57534E]">Today&apos;s Sales</p>
              <p className="mt-2 font-mono text-3xl font-semibold text-[#1C1917] tabular-nums">
                {formatCurrency(personal.todayTotal)}
              </p>
              <p className="mt-1 text-xs text-[#78716C] tabular-nums">
                {personal.todayTransactions} transaction
                {personal.todayTransactions === 1 ? '' : 's'} today
              </p>
            </div>

            <div className="p-5 rounded-xl bg-[#FAF8F5] border border-[#EAE4DC]">
              <p className="text-xs font-medium text-[#57534E]">This Week&apos;s Sales</p>
              <p className="mt-2 font-mono text-3xl font-semibold text-[#1C1917] tabular-nums">
                {formatCurrency(personal.weekTotal)}
              </p>
              <p className="mt-1 text-xs text-[#78716C] tabular-nums">
                {personal.weekTransactions} transaction
                {personal.weekTransactions === 1 ? '' : 's'} in the past 7 days
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#EAE4DC] rounded-xl p-6">
          <h3 className="text-sm font-semibold text-[#1C1917]">Your Sales Today</h3>
          {ownTodaySales.length === 0 ? (
            <p className="text-sm text-[#57534E] mt-3">No personal sales recorded yet today.</p>
          ) : (
            <div className="mt-3 divide-y divide-[#F3EFE9] text-sm">
              {ownTodaySales.map((sale) => (
                <div key={sale.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-mono text-xs font-medium text-[#1C1917] tabular-nums">
                      {sale.receiptNumber}
                    </p>
                    <p className="text-xs text-[#78716C]">
                      {new Date(sale.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      · {sale.paymentMode}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-[#1C1917] tabular-nums">
                    {formatCurrency(sale.total)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  const handleExportCsv = () => {
    const csv = generateSalesCsv(filteredSales);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `collections-by-rashi-${period}-sales.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setReportNotice(`Downloaded collections-by-rashi-${period}-sales.csv`);
  };

  const handleDownloadPdf = () => {
    downloadSalesReportPdf(filteredSales, summary, period);
    setReportNotice(`Downloaded collections-by-rashi-${period}-report.pdf`);
  };

  const handlePrintReport = () => {
    const paymentRows = PAYMENT_MODES.map((mode) => {
      const b = summary.paymentBreakdown[mode];
      return `<div style="padding:6px 10px;border:1px solid #e5e0d8;border-radius:6px;">
        <div style="font-size:11px;color:#57534E;">${escapeHtml(mode)}</div>
        <div class="mono" style="font-weight:700;font-size:13px;">${formatCurrency(b.amount)}</div>
        <div style="font-size:10px;color:#78716C;">${b.count} sale${b.count === 1 ? '' : 's'}</div>
      </div>`;
    }).join('');

    const ledgerRows =
      filteredSales.length === 0
        ? `<tr><td colspan="7" style="padding:16px;text-align:center;color:#57534E;">No sales recorded for this period.</td></tr>`
        : filteredSales
            .map((sale) => {
              const profit = sale.subtotal - sale.totalCost;
              return `<tr>
                <td class="mono" style="padding:6px 8px;border-bottom:1px solid #eee;">${escapeHtml(sale.receiptNumber)}</td>
                <td style="padding:6px 8px;border-bottom:1px solid #eee;">${escapeHtml(new Date(sale.timestamp).toLocaleString())}</td>
                <td style="padding:6px 8px;border-bottom:1px solid #eee;">${escapeHtml(sale.cashierName)}</td>
                <td style="padding:6px 8px;border-bottom:1px solid #eee;">${escapeHtml(sale.paymentMode)}</td>
                <td class="mono" style="padding:6px 8px;border-bottom:1px solid #eee;text-align:right;">${formatCurrency(sale.total)}</td>
                <td class="mono" style="padding:6px 8px;border-bottom:1px solid #eee;text-align:right;">${formatCurrency(sale.totalCost)}</td>
                <td class="mono" style="padding:6px 8px;border-bottom:1px solid #eee;text-align:right;font-weight:600;">${formatCurrency(profit)}</td>
              </tr>`;
            })
            .join('');

    const html = `
      <div style="padding:8px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #991B1B;padding-bottom:10px;margin-bottom:14px;">
          <div>
            <div class="fancy-brand" style="font-size:22px;color:#1C1917;">Collections <span class="fancy-by" style="font-size:25px;">By</span> Rashi <span style="font-size:11px;font-family:sans-serif;font-weight:600;color:#57534E;">| Lakeville, MN</span></div>
            <div style="font-size:12px;color:#57534E;">Sales & Profit Report (${escapeHtml(
              PERIOD_LABELS.find((p) => p.value === period)?.label ?? period
            )})</div>
          </div>
          <div style="font-size:11px;color:#57534E;">Generated ${escapeHtml(new Date().toLocaleString())}</div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:14px;">
          <div style="padding:8px;border:1px solid #e5e0d8;border-radius:6px;">
            <div style="font-size:10px;color:#57534E;">Total Revenue</div>
            <div class="mono" style="font-size:15px;font-weight:700;">${formatCurrency(summary.totalRevenue)}</div>
          </div>
          <div style="padding:8px;border:1px solid #e5e0d8;border-radius:6px;">
            <div style="font-size:10px;color:#57534E;">Net Profit</div>
            <div class="mono" style="font-size:15px;font-weight:700;color:#15803D;">${formatCurrency(summary.totalProfit)} (${summary.profitMarginPct}%)</div>
          </div>
          <div style="padding:8px;border:1px solid #e5e0d8;border-radius:6px;">
            <div style="font-size:10px;color:#57534E;">Transactions</div>
            <div class="mono" style="font-size:15px;font-weight:700;">${summary.transactionCount}</div>
          </div>
          <div style="padding:8px;border:1px solid #e5e0d8;border-radius:6px;">
            <div style="font-size:10px;color:#57534E;">Items Sold</div>
            <div class="mono" style="font-size:15px;font-weight:700;">${summary.itemsSold}</div>
          </div>
        </div>
        <div style="font-size:12px;font-weight:700;margin-bottom:6px;">Payment Mode Breakdown</div>
        <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:16px;">${paymentRows}</div>
        <div style="font-size:12px;font-weight:700;margin-bottom:6px;">Transactions Ledger (${filteredSales.length})</div>
        <table style="width:100%;border-collapse:collapse;font-size:11px;">
          <thead>
            <tr style="background:#FAF8F5;text-align:left;border-bottom:1px solid #d6cfc5;">
              <th style="padding:6px 8px;">Receipt #</th>
              <th style="padding:6px 8px;">Date</th>
              <th style="padding:6px 8px;">Cashier</th>
              <th style="padding:6px 8px;">Payment</th>
              <th style="padding:6px 8px;text-align:right;">Revenue</th>
              <th style="padding:6px 8px;text-align:right;">Cost</th>
              <th style="padding:6px 8px;text-align:right;">Profit</th>
            </tr>
          </thead>
          <tbody>${ledgerRows}</tbody>
        </table>
      </div>
    `;

    printHtmlDocument(
      `Collections By Rashi Lakeville, MN - ${period} Sales Report`,
      html,
      '@page { size: letter portrait; margin: 0.4in; }'
    );
    setReportNotice('Sent sales report to print dialog.');
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="bg-white border border-[#EAE4DC] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="flex flex-wrap items-baseline gap-2">
            <BrandWordmark variant="report" />
            <span className="text-base sm:text-lg font-medium text-[#57534E]">
              — Sales &amp; Profit Report
            </span>
          </h2>
          <p className="text-xs text-[#57534E] mt-0.5">
            Period: {PERIOD_LABELS.find((p) => p.value === period)?.label} · Generated{' '}
            {new Date().toLocaleDateString()}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-lg bg-[#FAF8F5] border border-[#EAE4DC]">
            {PERIOD_LABELS.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setPeriod(item.value)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  period === item.value
                    ? 'bg-[#991B1B] text-white'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 py-2 px-3 rounded-lg border border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] text-xs font-semibold text-[#1C1917] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#991B1B]" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 py-2 px-3 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-semibold whitespace-nowrap"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Export PDF Report</span>
          </button>

          <button
            type="button"
            onClick={handlePrintReport}
            className="inline-flex items-center gap-1.5 py-2 px-3 rounded-lg border border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] text-xs font-semibold text-[#1C1917] whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5 text-[#57534E]" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {reportNotice && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-lg bg-[#16A34A]/10 text-[#15803D] text-xs font-medium"
        >
          {reportNotice}
        </div>
      )}

      {/* 4 KPI Summary Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#EAE4DC] rounded-xl p-5">
          <p className="text-xs font-medium text-[#57534E]">Total Revenue</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#1C1917] tabular-nums">
            {formatCurrency(summary.totalRevenue)}
          </p>
          <p className="mt-1 text-xs text-[#78716C] tabular-nums">
            Items {formatCurrency(summary.totalSubtotal)} · Tax {formatCurrency(summary.totalTax)}
            {summary.totalShipping > 0 ? ` · Ship ${formatCurrency(summary.totalShipping)}` : ''}
          </p>
        </div>

        <div className="bg-white border border-[#EAE4DC] rounded-xl p-5">
          <p className="text-xs font-medium text-[#57534E]">Net Profit (After Owner Cost)</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#15803D] tabular-nums">
            {formatCurrency(summary.totalProfit)}
          </p>
          <p className="mt-1 text-xs text-[#78716C] tabular-nums">
            Margin {summary.profitMarginPct}% · Cost {formatCurrency(summary.totalCost)}
          </p>
        </div>

        <div className="bg-white border border-[#EAE4DC] rounded-xl p-5">
          <p className="text-xs font-medium text-[#57534E]">Transactions</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#1C1917] tabular-nums">
            {summary.transactionCount}
          </p>
          <p className="mt-1 text-xs text-[#78716C]">Completed checkouts</p>
        </div>

        <div className="bg-white border border-[#EAE4DC] rounded-xl p-5">
          <p className="text-xs font-medium text-[#57534E]">Items Sold</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#1C1917] tabular-nums">
            {summary.itemsSold}
          </p>
          <p className="mt-1 text-xs text-[#78716C]">Total boutique units</p>
        </div>
      </div>

      {/* Payment Mode Breakdown */}
      <div className="bg-white border border-[#EAE4DC] rounded-xl p-5">
        <h3 className="text-sm font-semibold text-[#1C1917]">Breakdown by Payment Mode</h3>
        <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {PAYMENT_MODES.map((mode) => {
            const bucket = summary.paymentBreakdown[mode];
            const sharePct =
              summary.totalRevenue > 0
                ? Math.round((bucket.amount / summary.totalRevenue) * 100)
                : 0;
            return (
              <div key={mode} className="p-3.5 rounded-lg bg-[#FAF8F5]">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#1C1917]">{mode}</span>
                  <span className="font-mono text-[#78716C] tabular-nums">{sharePct}%</span>
                </div>
                <p className="mt-2 font-mono text-lg font-semibold text-[#1C1917] tabular-nums">
                  {formatCurrency(bucket.amount)}
                </p>
                <div className="mt-2 h-1.5 w-full rounded-full bg-[#EAE4DC] overflow-hidden">
                  <div
                    className="h-full bg-[#991B1B] rounded-full"
                    style={{ width: `${sharePct}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-[#78716C] tabular-nums">
                  {bucket.count} sale{bucket.count === 1 ? '' : 's'}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Transaction Ledger */}
      <div className="bg-white border border-[#EAE4DC] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#EAE4DC] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#1C1917]">
            Transactions Ledger ({filteredSales.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#EAE4DC] bg-[#FAF8F5] text-xs font-semibold text-[#57534E]">
                <th className="py-3 px-4">Receipt #</th>
                <th className="py-3 px-4">Date &amp; Time</th>
                <th className="py-3 px-4">Cashier</th>
                <th className="py-3 px-4">Items</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4 text-right">Revenue</th>
                <th className="py-3 px-4 text-right">Owner Cost</th>
                <th className="py-3 px-4 text-right">Net Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3EFE9] text-sm">
              {filteredSales.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-[#57534E]">
                    No sales recorded for this time period.
                  </td>
                </tr>
              ) : (
                filteredSales.map((sale) => {
                  const profit = sale.subtotal - sale.totalCost;
                  return (
                    <tr key={sale.id} className="hover:bg-[#FAF8F5]/70">
                      <td className="py-3 px-4 font-mono text-xs font-medium text-[#1C1917] tabular-nums whitespace-nowrap">
                        {sale.receiptNumber}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#57534E] whitespace-nowrap tabular-nums">
                        {new Date(sale.timestamp).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#1C1917] whitespace-nowrap">
                        {sale.cashierName}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#57534E]">
                        {sale.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#1C1917] whitespace-nowrap">
                        {sale.paymentMode}
                        {sale.paymentReference ? (
                          <span className="text-[#78716C]"> · {sale.paymentReference}</span>
                        ) : null}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-[#1C1917] tabular-nums">
                        <div>{formatCurrency(sale.total)}</div>
                        {(sale.shippingCost ?? 0) > 0 && (
                          <div className="text-[10px] font-normal text-[#78716C]">
                            incl. {formatCurrency(sale.shippingCost ?? 0)} ship
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[#57534E] tabular-nums">
                        {formatCurrency(sale.totalCost)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-[#15803D] tabular-nums">
                        {formatCurrency(profit)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
