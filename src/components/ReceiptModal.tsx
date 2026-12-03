import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Mail,
  MessageSquare,
  Printer,
  Share2,
  Usb,
  X,
} from 'lucide-react';
import { ReceiptPaperWidth, SaleRecord } from '../types';
import { formatCurrency } from '../utils/posLogic';
import {
  BOUTIQUE_LOCATION,
  BOUTIQUE_THANK_YOU_MESSAGE,
  buildReceiptPdfFile,
  downloadReceiptPdf,
  escapeHtml,
  printHtmlDocument,
} from '../utils/pdfExport';
import {
  buildEscPosReceipt,
  getConnectedPrinterName,
  sendBytesToConnectedPrinter,
} from '../utils/thermalPrinter';
import { BrandWordmark } from './BrandWordmark';

interface ReceiptModalProps {
  sale: SaleRecord;
  paperWidth: ReceiptPaperWidth;
  onOpenPrinterSetup: () => void;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  sale,
  paperWidth,
  onOpenPrinterSetup,
  onClose,
}) => {
  const [notice, setNotice] = useState('');
  const [errorNotice, setErrorNotice] = useState('');
  const [sendChannel, setSendChannel] = useState<'email' | 'sms' | null>(null);
  const [recipientInput, setRecipientInput] = useState('');

  const shippingDisplay =
    sale.shippingMode === 'manual' && (sale.shippingCost ?? 0) > 0
      ? formatCurrency(sale.shippingCost ?? 0)
      : 'Included ($0.00)';

  const buildPlainTextReceipt = () => {
    const lines = [
      BOUTIQUE_THANK_YOU_MESSAGE,
      '',
      `Receipt: ${sale.receiptNumber}`,
      `Date: ${new Date(sale.timestamp).toLocaleString()}`,
      `Cashier: ${sale.cashierName}`,
      '--------------------------------',
      ...sale.items.map(
        (item) =>
          `${item.quantity}x ${item.name} - ${formatCurrency(item.unitPrice * item.quantity)}`
      ),
      '--------------------------------',
      `Subtotal: ${formatCurrency(sale.subtotal)}`,
      sale.taxEnabled ? `Tax: ${formatCurrency(sale.taxAmount)}` : 'Tax: $0.00',
      `Shipping: ${shippingDisplay}`,
      `Total Paid (${sale.paymentMode}): ${formatCurrency(sale.total)}`,
      sale.paymentReference ? `Reference: ${sale.paymentReference}` : '',
      '',
      'Please see the attached PDF receipt.',
    ].filter((l) => l !== undefined);

    return lines.join('\n');
  };

  const buildSmsText = () =>
    `${BOUTIQUE_THANK_YOU_MESSAGE}\nReceipt ${sale.receiptNumber} · Total Paid: ${formatCurrency(
      sale.total
    )} (${sale.paymentMode}). Please see your attached PDF receipt.`;

  const triggerUriNavigation = (uri: string) => {
    const link = document.createElement('a');
    link.href = uri;
    link.target = '_top';
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const copyMessageToClipboard = async (text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Clipboard may be blocked in non-HTTPS or headless contexts
    }
    return false;
  };

  const tryNativePdfShare = async (channelLabel: string): Promise<'shared' | 'cancelled' | 'unsupported'> => {
    const pdfFile = buildReceiptPdfFile(sale, paperWidth);
    const nav = navigator as Navigator & {
      canShare?: (data: ShareData) => boolean;
      share?: (data: ShareData) => Promise<void>;
    };

    if (!nav.share || !nav.canShare || !nav.canShare({ files: [pdfFile] })) {
      return 'unsupported';
    }

    try {
      await nav.share({
        files: [pdfFile],
        title: `Collections By Rashi | Lakeville, MN Receipt (${sale.receiptNumber})`,
        text: channelLabel === 'sms' ? buildSmsText() : buildPlainTextReceipt(),
      });
      setNotice(`Shared PDF receipt with ${BOUTIQUE_THANK_YOU_MESSAGE}`);
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'cancelled';
      }
      return 'unsupported';
    }
  };

  const handlePrint = () => {
    setErrorNotice('');
    const itemsHtml = sale.items
      .map(
        (item) => `
        <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:6px;">
          <div>
            <div style="font-weight:600;font-size:12px;">${escapeHtml(item.name)}</div>
            <div class="mono" style="font-size:10px;color:#555;">
              ${item.quantity} x ${formatCurrency(item.unitPrice)}${
                item.priceOverridden ? ` (was ${formatCurrency(item.originalPrice)})` : ''
              }
            </div>
          </div>
          <div class="mono" style="font-weight:600;font-size:12px;white-space:nowrap;">
            ${formatCurrency(item.unitPrice * item.quantity)}
          </div>
        </div>`
      )
      .join('');

    const html = `
      <div style="width:${paperWidth}mm;max-width:100%;margin:0 auto;padding:4mm;font-size:12px;">
        <div style="text-align:center;border-bottom:1px dashed #999;padding-bottom:8px;margin-bottom:8px;">
          <div class="fancy-brand" style="font-size:19px;">Collections <span class="fancy-by" style="font-size:21px;">By</span> Rashi</div>
          <div style="font-size:10px;color:#555;">Nepali Clothing & Handmade Handicrafts · ${escapeHtml(BOUTIQUE_LOCATION)}</div>
          <div class="mono" style="font-size:10px;margin-top:4px;">${escapeHtml(sale.receiptNumber)}</div>
          <div style="font-size:10px;color:#555;">${escapeHtml(new Date(sale.timestamp).toLocaleString())}</div>
          <div style="font-size:10px;color:#555;">Served by: ${escapeHtml(sale.cashierName)}</div>
        </div>
        <div style="border-bottom:1px dashed #999;padding-bottom:6px;margin-bottom:8px;">
          ${itemsHtml}
        </div>
        <div style="font-size:11px;line-height:1.5;">
          <div style="display:flex;justify-content:space-between;">
            <span>Subtotal</span>
            <span class="mono">${formatCurrency(sale.subtotal)}</span>
          </div>
          <div style="display:flex;justify-content:space-between;">
            <span>Sales Tax ${sale.taxEnabled ? `(${(sale.taxRate * 100).toFixed(2)}%)` : '(Off)'}</span>
            <span class="mono">${formatCurrency(sale.taxAmount)}</span>
          </div>
          <div style="display:flex;justify-content:space-between;">
            <span>Shipping</span>
            <span class="mono">${escapeHtml(shippingDisplay)}</span>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:14px;font-weight:700;border-top:1px solid #ccc;padding-top:4px;margin-top:4px;">
            <span>Total Paid</span>
            <span class="mono">${formatCurrency(sale.total)}</span>
          </div>
          <div style="display:flex;justify-content:space-between;margin-top:4px;">
            <span>Payment</span>
            <span>${escapeHtml(sale.paymentMode)}${
              sale.paymentReference ? ` · ${escapeHtml(sale.paymentReference)}` : ''
            }</span>
          </div>
        </div>
        <div style="text-align:center;font-size:10px;color:#555;margin-top:12px;">
          ${escapeHtml(BOUTIQUE_THANK_YOU_MESSAGE)}
        </div>
      </div>
    `;

    printHtmlDocument(
      `Receipt ${sale.receiptNumber}`,
      html,
      `@page { size: ${paperWidth}mm auto; margin: 2mm; }`
    );
    setNotice(`Sent ${paperWidth}mm receipt to print dialog.`);
  };

  const handleDownloadPdf = () => {
    setErrorNotice('');
    downloadReceiptPdf(sale, paperWidth);
    setNotice(`Downloaded receipt-${sale.receiptNumber}.pdf (${paperWidth}mm thermal format).`);
  };

  const handleUsbPrint = async () => {
    setNotice('');
    setErrorNotice('');
    if (!getConnectedPrinterName()) {
      onOpenPrinterSetup();
      return;
    }
    try {
      const bytes = buildEscPosReceipt(sale, paperWidth);
      await sendBytesToConnectedPrinter(bytes);
      setNotice(`Printed directly to USB printer (${getConnectedPrinterName()}).`);
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'USB receipt print failed.');
    }
  };

  const handleOpenChannel = async (channel: 'email' | 'sms') => {
    setNotice('');
    setErrorNotice('');
    const result = await tryNativePdfShare(channel);
    if (result === 'shared' || result === 'cancelled') {
      return;
    }
    // Desktop / non-WebShare fallback: open recipient input & PDF attachment helper
    setRecipientInput('');
    setSendChannel((prev) => (prev === channel ? null : channel));
  };

  const handleLaunchDesktopDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sendChannel) return;
    setErrorNotice('');

    // Always download the PDF receipt so it can be attached immediately
    downloadReceiptPdf(sale, paperWidth);
    const recipient = recipientInput.trim();

    if (sendChannel === 'email') {
      const subject = encodeURIComponent(
        `Your Receipt from Collections By Rashi | Lakeville, MN (${sale.receiptNumber})`
      );
      const bodyText = buildPlainTextReceipt();
      await copyMessageToClipboard(bodyText);
      const body = encodeURIComponent(bodyText);
      triggerUriNavigation(`mailto:${encodeURIComponent(recipient)}?subject=${subject}&body=${body}`);
      setNotice(
        `Downloaded receipt-${sale.receiptNumber}.pdf and opened your email app${
          recipient ? ` for ${recipient}` : ''
        }. Attach the downloaded PDF before sending.`
      );
      return;
    }

    const smsText = buildSmsText();
    await copyMessageToClipboard(smsText);
    const body = encodeURIComponent(smsText);
    const cleanPhone = recipient.replace(/[^+\d]/g, '');
    triggerUriNavigation(cleanPhone ? `sms:${cleanPhone}?&body=${body}` : `sms:?&body=${body}`);
    setNotice(
      `Downloaded receipt-${sale.receiptNumber}.pdf and opened your SMS app${
        cleanPhone ? ` for ${cleanPhone}` : ''
      }. Attach the PDF to send.`
    );
  };

  const handleSharePdfDirect = async () => {
    const res = await tryNativePdfShare(sendChannel ?? 'email');
    if (res === 'unsupported') {
      downloadReceiptPdf(sale, paperWidth);
      const copied = await copyMessageToClipboard(
        sendChannel === 'sms' ? buildSmsText() : buildPlainTextReceipt()
      );
      setNotice(
        `Downloaded receipt-${sale.receiptNumber}.pdf${
          copied ? ' and copied thank-you message' : ''
        }. Direct OS file sharing is available on tablets/phones (iOS/Android).`
      );
    }
  };

  const handleCopyThankYou = async () => {
    const text = sendChannel === 'sms' ? buildSmsText() : buildPlainTextReceipt();
    const ok = await copyMessageToClipboard(text);
    if (ok) {
      setNotice('Copied receipt & thank-you message to clipboard.');
    } else {
      setErrorNotice('Clipboard permission unavailable in this browser.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-[#EAE4DC] rounded-xl overflow-hidden my-8">
        <div className="px-6 py-4 border-b border-[#EAE4DC] flex items-center justify-between bg-[#FAF8F5]">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1C1917]">
            <Check className="w-4 h-4 text-[#16A34A]" />
            <span id="receipt-modal-title">Sale Completed</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt modal"
            className="p-1.5 rounded-lg text-[#57534E] hover:bg-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 text-sm text-[#1C1917]">
          <div className="text-center pb-4 border-b border-dashed border-[#D6CFC5]">
            <h4>
              <BrandWordmark variant="receipt" />
            </h4>
            <p className="text-xs text-[#57534E] mt-1">
              Nepali Clothing &amp; Handmade Handicrafts · {BOUTIQUE_LOCATION}
            </p>
            <p className="font-mono text-xs text-[#57534E] mt-2 tabular-nums">
              {sale.receiptNumber} · {new Date(sale.timestamp).toLocaleString()}
            </p>
            <p className="text-xs text-[#57534E] mt-0.5">Served by: {sale.cashierName}</p>
          </div>

          <div className="py-4 border-b border-dashed border-[#D6CFC5] space-y-2.5">
            {sale.items.map((item) => (
              <div key={item.itemId} className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-[#1C1917]">{item.name}</p>
                  <p className="font-mono text-xs text-[#78716C] tabular-nums">
                    {item.quantity} × {formatCurrency(item.unitPrice)}
                    {item.priceOverridden
                      ? ` (Override from ${formatCurrency(item.originalPrice)})`
                      : ''}
                  </p>
                </div>
                <span className="font-mono font-medium tabular-nums shrink-0">
                  {formatCurrency(item.unitPrice * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="py-4 space-y-1.5 text-xs">
            <div className="flex justify-between text-[#57534E]">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatCurrency(sale.subtotal)}</span>
            </div>
            <div className="flex justify-between text-[#57534E]">
              <span>
                Sales Tax {sale.taxEnabled ? `(${(sale.taxRate * 100).toFixed(2)}%)` : '(Off)'}
              </span>
              <span className="font-mono tabular-nums">{formatCurrency(sale.taxAmount)}</span>
            </div>
            <div className="flex justify-between text-[#57534E]">
              <span>Shipping</span>
              <span className="font-mono tabular-nums">{shippingDisplay}</span>
            </div>
            <div className="flex justify-between text-base font-semibold text-[#1C1917] pt-2 border-t border-[#EAE4DC]">
              <span>Total Paid</span>
              <span className="font-mono tabular-nums">{formatCurrency(sale.total)}</span>
            </div>
            <div className="flex justify-between text-[#57534E] pt-1">
              <span>Payment Method</span>
              <span className="font-medium text-[#1C1917]">
                {sale.paymentMode}
                {sale.paymentReference ? ` · ${sale.paymentReference}` : ''}
              </span>
            </div>
          </div>

          <div className="pt-3 pb-2 border-t border-dashed border-[#D6CFC5] flex items-center justify-between text-xs font-semibold text-[#1C1917]">
            <span>Served &amp; Signed By:</span>
            <span className="font-mono text-[#991B1B]">{sale.cashierName}</span>
          </div>

          <p className="text-center text-xs text-[#57534E] pt-2 font-medium">
            {BOUTIQUE_THANK_YOU_MESSAGE}
          </p>
        </div>

        <div className="px-6 pb-6 space-y-2.5">
          {notice && (
            <p
              role="status"
              className="text-xs text-center font-medium text-[#15803D] bg-[#16A34A]/10 py-2 px-3 rounded-lg"
            >
              {notice}
            </p>
          )}
          {errorNotice && (
            <p
              role="alert"
              className="text-xs text-center font-medium text-[#991B1B] bg-[#991B1B]/10 py-2 px-3 rounded-lg"
            >
              {errorNotice}
            </p>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-semibold whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Receipt</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border border-[#991B1B]/30 bg-[#991B1B]/5 hover:bg-[#991B1B]/10 text-[#991B1B] text-xs font-semibold whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Save Receipt PDF</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleUsbPrint}
              className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] hover:bg-[#F3EFE9] text-[#1C1917] text-xs font-medium whitespace-nowrap"
            >
              <Usb className="w-3.5 h-3.5 text-[#991B1B]" />
              <span>USB Print</span>
            </button>
            <button
              type="button"
              onClick={() => void handleOpenChannel('email')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
                sendChannel === 'email'
                  ? 'border-[#991B1B] bg-[#991B1B]/10 text-[#991B1B]'
                  : 'border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] text-[#1C1917]'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Email PDF</span>
            </button>
            <button
              type="button"
              onClick={() => void handleOpenChannel('sms')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
                sendChannel === 'sms'
                  ? 'border-[#991B1B] bg-[#991B1B]/10 text-[#991B1B]'
                  : 'border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] text-[#1C1917]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Text / SMS PDF</span>
            </button>
          </div>

          {sendChannel && (
            <form
              onSubmit={handleLaunchDesktopDraft}
              className="mt-2 p-3.5 rounded-xl bg-[#FAF8F5] border border-[#EAE4DC] space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <label
                  htmlFor="receipt-recipient-input"
                  className="text-xs font-semibold text-[#1C1917]"
                >
                  {sendChannel === 'email'
                    ? 'Send PDF Receipt via Email'
                    : 'Send PDF Receipt via Text / SMS'}
                </label>
                <button
                  type="button"
                  onClick={() => setSendChannel(null)}
                  className="text-xs text-[#78716C] hover:text-[#1C1917]"
                >
                  Hide
                </button>
              </div>

              <input
                id="receipt-recipient-input"
                type={sendChannel === 'email' ? 'email' : 'tel'}
                value={recipientInput}
                onChange={(e) => setRecipientInput(e.target.value)}
                placeholder={
                  sendChannel === 'email'
                    ? 'Customer email (e.g. customer@gmail.com)'
                    : 'Customer mobile number (e.g. +16125550199)'
                }
                className="w-full px-3 py-2 rounded-lg border border-[#EAE4DC] bg-white text-xs focus:outline-none focus:border-[#991B1B]"
                autoFocus
              />

              <p className="text-[11px] text-[#57534E] leading-relaxed">
                Message: &ldquo;{BOUTIQUE_THANK_YOU_MESSAGE}&rdquo; — attaches{' '}
                <span className="font-mono text-[#1C1917]">receipt-{sale.receiptNumber}.pdf</span>.
              </p>

              <div className="space-y-2">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-semibold whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {sendChannel === 'email'
                      ? 'Download PDF & Open Email'
                      : 'Download PDF & Open SMS'}
                  </span>
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSharePdfDirect()}
                    aria-label="Share PDF via device share sheet"
                    className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg border border-[#EAE4DC] bg-white hover:bg-[#F3EFE9] text-xs font-medium text-[#1C1917] whitespace-nowrap"
                  >
                    <Share2 className="w-3.5 h-3.5 text-[#991B1B]" />
                    <span>Share PDF File</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyThankYou()}
                    aria-label="Copy thank-you message"
                    className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg border border-[#EAE4DC] bg-white hover:bg-[#F3EFE9] text-xs font-medium text-[#57534E] whitespace-nowrap"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Message</span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
