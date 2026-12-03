import React, { useState } from 'react';
import { Download, Printer, Usb, X } from 'lucide-react';
import { InventoryItem, LabelPrinterLanguage } from '../types';
import { encodeCode128Optimal } from '../utils/barcode';
import {
  downloadBarcodeLabelPdf,
  escapeHtml,
  printHtmlDocument,
} from '../utils/pdfExport';
import { formatCurrency } from '../utils/posLogic';
import {
  buildBarcodeLabelBytes,
  getConnectedPrinterName,
  sendBytesToConnectedPrinter,
} from '../utils/thermalPrinter';
import { BarcodeSvg } from './BarcodeSvg';
import { BrandWordmark } from './BrandWordmark';

interface BarcodeLabelModalProps {
  item: InventoryItem;
  labelLang: LabelPrinterLanguage;
  onOpenPrinterSetup: () => void;
  onClose: () => void;
}

export const BarcodeLabelModal: React.FC<BarcodeLabelModalProps> = ({
  item,
  labelLang,
  onOpenPrinterSetup,
  onClose,
}) => {
  const [notice, setNotice] = useState('');
  const [errorNotice, setErrorNotice] = useState('');

  const handlePrint = () => {
    setErrorNotice('');
    const encoded = encodeCode128Optimal(item.barcode);
    const rects = encoded.bars
      .map(
        (b) =>
          `<rect x="${b.x}" y="0" width="${b.width}" height="42" fill="#000000" />`
      )
      .join('');

    const html = `
      <div style="width:57mm;height:32mm;padding:2.5mm;display:flex;flex-direction:column;justify-content:space-between;text-align:center;">
        <div>
          <div class="fancy-brand" style="font-size:11px;color:#991B1B;">Collections <span class="fancy-by" style="font-size:13px;">By</span> Rashi <span style="font-size:7px;font-family:sans-serif;font-weight:600;color:#57534E;">· Lakeville, MN</span></div>
          <div style="font-size:9px;font-weight:600;margin-top:1px;">${escapeHtml(item.name)}</div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:center;">
          <svg viewBox="0 0 ${encoded.totalModules} 42" style="width:46mm;height:10mm;" shape-rendering="crispEdges">
            <rect x="0" y="0" width="${encoded.totalModules}" height="42" fill="#FFFFFF" />
            ${rects}
          </svg>
          <div class="mono" style="font-size:8px;letter-spacing:1px;">${escapeHtml(encoded.value)}</div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid #ddd;padding-top:2px;font-size:9px;">
          <span class="mono">SKU: ${escapeHtml(item.sku)}</span>
          <span class="mono" style="font-weight:700;font-size:11px;">${formatCurrency(item.retailPrice)}</span>
        </div>
      </div>
    `;

    printHtmlDocument(
      `Label ${item.sku}`,
      html,
      '@page { size: 57mm 32mm; margin: 0; }'
    );
    setNotice('Sent adhesive label to print dialog.');
  };

  const handleDownloadPdf = () => {
    setErrorNotice('');
    downloadBarcodeLabelPdf(item);
    setNotice(`Downloaded barcode-${item.sku}.pdf (57mm x 32mm label).`);
  };

  const handleUsbPrint = async () => {
    setNotice('');
    setErrorNotice('');
    if (!getConnectedPrinterName()) {
      onOpenPrinterSetup();
      return;
    }
    try {
      const bytes = buildBarcodeLabelBytes(item, labelLang);
      await sendBytesToConnectedPrinter(bytes);
      setNotice(`Sent ${labelLang} barcode label to ${getConnectedPrinterName()}.`);
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'USB label print failed.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="barcode-label-title"
    >
      <div className="w-full max-w-sm bg-white border border-[#EAE4DC] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#EAE4DC] flex items-center justify-between bg-[#FAF8F5]">
          <h3 id="barcode-label-title" className="text-sm font-semibold text-[#1C1917]">
            Adhesive Barcode Label Preview
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close barcode label modal"
            className="p-1.5 rounded-lg text-[#57534E] hover:bg-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 flex flex-col items-center">
          <div className="w-full border border-dashed border-[#D6CFC5] rounded-lg p-5 bg-white text-center">
            <p>
              <BrandWordmark variant="label" />
            </p>
            <p className="mt-1 text-sm font-semibold text-[#1C1917] leading-snug">
              {item.name}
            </p>

            <div className="mt-3 flex justify-center">
              <BarcodeSvg value={item.barcode} height={48} showText className="max-w-full" />
            </div>

            <div className="mt-3 pt-2.5 border-t border-[#EAE4DC] flex items-center justify-between text-xs">
              <span className="font-mono text-[#57534E] tabular-nums">SKU: {item.sku}</span>
              <span className="font-mono text-base font-bold text-[#1C1917] tabular-nums">
                {formatCurrency(item.retailPrice)}
              </span>
            </div>
          </div>
        </div>

        <div className="px-6 pb-6 space-y-2.5">
          {notice && (
            <p className="text-xs text-center font-medium text-[#15803D] bg-[#16A34A]/10 py-1.5 px-3 rounded-lg">
              {notice}
            </p>
          )}
          {errorNotice && (
            <p role="alert" className="text-xs text-center font-medium text-[#991B1B] bg-[#991B1B]/10 py-1.5 px-3 rounded-lg">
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
              <span>Print Label</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border border-[#991B1B]/30 bg-[#991B1B]/5 hover:bg-[#991B1B]/10 text-[#991B1B] text-xs font-semibold whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Save Label PDF</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleUsbPrint}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] hover:bg-[#F3EFE9] text-xs font-medium text-[#1C1917] whitespace-nowrap"
            >
              <Usb className="w-3.5 h-3.5 text-[#991B1B]" />
              <span>USB Label Print ({labelLang})</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="py-2 px-4 rounded-lg border border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] text-xs font-medium text-[#57534E] whitespace-nowrap"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
