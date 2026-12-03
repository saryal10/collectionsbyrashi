import React, { useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  ExternalLink,
  Printer,
  RefreshCw,
  Usb,
  X,
} from 'lucide-react';
import {
  Category,
  InventoryItem,
  LabelPrinterLanguage,
  ReceiptPaperWidth,
  Role,
  SaleRecord,
} from '../types';
import {
  connectSerialPrinter,
  connectUsbPrinter,
  disconnectPrinter,
  getConnectedPrinterName,
  getWebPrinterCapabilities,
  sendBytesToConnectedPrinter,
} from '../utils/thermalPrinter';
import {
  getOrCreateBoutiqueSpreadsheet,
  parseSpreadsheetId,
  pullAllFromGoogleSheets,
  syncAllToGoogleSheets,
} from '../utils/googleSheets';
import { getAccessToken, googleSignIn, googleSignOut } from '../utils/googleAuth';
import { GoogleSignInButton } from './GoogleSignInButton';

interface CloudAndPrintersModalProps {
  role: Role;
  googleEmail: string | null;
  onGoogleAuthChanged: (email: string | null) => void;
  spreadsheetId: string;
  onSpreadsheetIdChange: (id: string) => void;
  autoSyncSheets: boolean;
  onAutoSyncChange: (enabled: boolean) => void;
  inventory: InventoryItem[];
  categories: Category[];
  sales: SaleRecord[];
  onApplyPulledData: (data: {
    inventory: InventoryItem[];
    categories: Category[];
    sales: SaleRecord[];
  }) => void;
  paperWidth: ReceiptPaperWidth;
  onPaperWidthChange: (width: ReceiptPaperWidth) => void;
  labelLang: LabelPrinterLanguage;
  onLabelLangChange: (lang: LabelPrinterLanguage) => void;
  initialSection?: 'printers' | 'sheets';
  onClose: () => void;
}

export const CloudAndPrintersModal: React.FC<CloudAndPrintersModalProps> = ({
  role,
  googleEmail,
  onGoogleAuthChanged,
  spreadsheetId,
  onSpreadsheetIdChange,
  autoSyncSheets,
  onAutoSyncChange,
  inventory,
  categories,
  sales,
  onApplyPulledData,
  paperWidth,
  onPaperWidthChange,
  labelLang,
  onLabelLangChange,
  initialSection = 'printers',
  onClose,
}) => {
  const [section, setSection] = useState<'printers' | 'sheets'>(
    role === 'admin' ? initialSection : 'printers'
  );
  const [printerName, setPrinterName] = useState<string | null>(() => getConnectedPrinterName());
  const [sheetInput, setSheetInput] = useState(spreadsheetId);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);

  const capabilities = getWebPrinterCapabilities();

  const handleConnectUsb = async () => {
    setStatusMessage(null);
    try {
      const name = await connectUsbPrinter();
      setPrinterName(name);
      setStatusMessage({ type: 'success', text: `Connected to ${name} via USB.` });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to connect USB printer.',
      });
    }
  };

  const handleConnectSerial = async () => {
    setStatusMessage(null);
    try {
      const name = await connectSerialPrinter();
      setPrinterName(name);
      setStatusMessage({ type: 'success', text: `Connected to ${name}.` });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to connect Serial printer.',
      });
    }
  };

  const handleDisconnectPrinter = async () => {
    await disconnectPrinter();
    setPrinterName(null);
    setStatusMessage({ type: 'success', text: 'USB printer disconnected.' });
  };

  const handleTestThermalPrint = async () => {
    setStatusMessage(null);
    try {
      const testText = new TextEncoder().encode(
        '\x1b@\x1ba\x01Collections By Rashi | Lakeville, MN\nUSB Printer Test OK\n\n\n\x1dVB\x00'
      );
      await sendBytesToConnectedPrinter(testText);
      setStatusMessage({ type: 'success', text: 'Test slip sent to USB printer.' });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Test print failed.',
      });
    }
  };

  const handleGoogleLogin = async () => {
    setBusy(true);
    setStatusMessage(null);
    try {
      const res = await googleSignIn();
      onGoogleAuthChanged(res.user.email ?? 'Google Account');
      const token = res.accessToken;
      const sheet = await getOrCreateBoutiqueSpreadsheet(
        token,
        spreadsheetId,
        inventory,
        categories,
        sales
      );
      setSheetInput(sheet.spreadsheetId);
      onSpreadsheetIdChange(sheet.spreadsheetId);
      setStatusMessage({
        type: 'success',
        text: `Connected to dedicated boutique spreadsheet: "${sheet.title}".`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Google sign-in failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogout = async () => {
    await googleSignOut();
    onGoogleAuthChanged(null);
    setStatusMessage({ type: 'success', text: 'Signed out of Google Sheets.' });
  };

  const handlePullFromSheets = async () => {
    const token = getAccessToken();
    const cleanId = parseSpreadsheetId(sheetInput || spreadsheetId);
    if (!token) {
      setStatusMessage({ type: 'error', text: 'Please connect Google account first.' });
      return;
    }
    if (!cleanId) {
      setStatusMessage({
        type: 'error',
        text: 'No boutique spreadsheet connected yet. Click Sync Local Data below to link it.',
      });
      return;
    }
    setBusy(true);
    setStatusMessage(null);
    try {
      const pulled = await pullAllFromGoogleSheets(token, cleanId);
      onApplyPulledData({
        inventory: pulled.inventory.length > 0 ? pulled.inventory : inventory,
        categories: pulled.categories.length > 0 ? pulled.categories : categories,
        sales: pulled.sales,
      });
      setStatusMessage({
        type: 'success',
        text: `Loaded ${pulled.inventory.length} items and ${pulled.sales.length} sales from "${pulled.title}".`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to pull from Google Sheets.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handlePushToSheets = async () => {
    const token = getAccessToken();
    if (!token) {
      setStatusMessage({
        type: 'error',
        text: 'Please connect Google account first.',
      });
      return;
    }
    setBusy(true);
    setConfirmOverwrite(false);
    setStatusMessage(null);
    try {
      const sheet = await getOrCreateBoutiqueSpreadsheet(
        token,
        spreadsheetId || sheetInput,
        inventory,
        categories,
        sales
      );
      setSheetInput(sheet.spreadsheetId);
      onSpreadsheetIdChange(sheet.spreadsheetId);
      setStatusMessage({
        type: 'success',
        text: `Synced ${inventory.length} items, ${categories.length} categories, and ${sales.length} sales to "${sheet.title}".`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to sync to Google Sheets.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="setup-modal-title"
    >
      <div className="w-full max-w-xl bg-white border border-[#EAE4DC] rounded-xl overflow-hidden my-8">
        <div className="px-6 py-4 border-b border-[#EAE4DC] flex items-center justify-between bg-[#FAF8F5]">
          <h3 id="setup-modal-title" className="text-base font-semibold text-[#1C1917]">
            Hardware Printers &amp; Google Sheets Backend
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close setup modal"
            className="p-1.5 rounded-lg text-[#57534E] hover:bg-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pt-4 flex items-center gap-2 border-b border-[#EAE4DC]">
          <button
            type="button"
            onClick={() => setSection('printers')}
            className={`inline-flex items-center gap-1.5 pb-3 px-1 text-sm font-medium border-b-2 transition-colors ${
              section === 'printers'
                ? 'border-[#991B1B] text-[#991B1B]'
                : 'border-transparent text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <Printer className="w-4 h-4" />
            <span>USB Receipt &amp; Label Printers</span>
          </button>

          {role === 'admin' && (
            <button
              type="button"
              onClick={() => setSection('sheets')}
              className={`inline-flex items-center gap-1.5 pb-3 px-1 text-sm font-medium border-b-2 transition-colors ${
                section === 'sheets'
                  ? 'border-[#991B1B] text-[#991B1B]'
                  : 'border-transparent text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              <Cloud className="w-4 h-4" />
              <span>Google Sheets &amp; GitHub Hosting</span>
            </button>
          )}
        </div>

        <div className="p-6 space-y-5 text-sm">
          {statusMessage && (
            <div
              role="status"
              className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
                statusMessage.type === 'success'
                  ? 'bg-[#16A34A]/10 text-[#15803D]'
                  : 'bg-[#991B1B]/10 text-[#991B1B]'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMessage.text}</span>
            </div>
          )}

          {section === 'printers' ? (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#EAE4DC] space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#1C1917]">
                      Direct USB Printer (Tablet / Phone / Desktop)
                    </p>
                    <p className="text-xs text-[#57534E] mt-0.5">
                      {printerName
                        ? `Connected: ${printerName}`
                        : 'Pair an ESC/POS receipt printer or TSPL/ZPL barcode printer over USB-C / OTG.'}
                    </p>
                  </div>
                  <Usb
                    className={`w-5 h-5 shrink-0 ${
                      printerName ? 'text-[#16A34A]' : 'text-[#78716C]'
                    }`}
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  {!printerName ? (
                    <>
                      <button
                        type="button"
                        onClick={handleConnectUsb}
                        className="py-2 px-3.5 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-semibold whitespace-nowrap"
                      >
                        Connect USB Printer (WebUSB)
                      </button>
                      <button
                        type="button"
                        onClick={handleConnectSerial}
                        className="py-2 px-3.5 rounded-lg border border-[#EAE4DC] bg-white hover:bg-[#F3EFE9] text-xs font-medium text-[#1C1917] whitespace-nowrap"
                      >
                        Connect USB-Serial Port
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleTestThermalPrint}
                        className="py-2 px-3.5 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-semibold whitespace-nowrap"
                      >
                        Send Test Slip
                      </button>
                      <button
                        type="button"
                        onClick={handleDisconnectPrinter}
                        className="py-2 px-3.5 rounded-lg border border-[#EAE4DC] bg-white hover:bg-[#F3EFE9] text-xs font-medium text-[#57534E] whitespace-nowrap"
                      >
                        Disconnect
                      </button>
                    </>
                  )}
                </div>

                {!capabilities.webUsb && !capabilities.webSerial && (
                  <p className="text-xs text-[#B45309]">
                    Direct WebUSB is unavailable in this browser. On iPad/iPhone or Safari, use
                    &ldquo;Download PDF&rdquo; or &ldquo;Print Receipt / Label&rdquo; to print via
                    your tablet&apos;s connected USB or AirPrint driver.
                  </p>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <span className="block text-xs font-medium text-[#57534E] mb-1.5">
                    Receipt Roll Width
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {([58, 80] as const).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => onPaperWidthChange(w)}
                        className={`py-2 px-3 rounded-lg border text-xs font-medium ${
                          paperWidth === w
                            ? 'border-[#991B1B] bg-[#991B1B] text-white'
                            : 'border-[#EAE4DC] bg-[#FAF8F5] text-[#1C1917]'
                        }`}
                      >
                        {w}mm Thermal
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#57534E] mb-1.5">
                    USB Barcode Label Language
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(['TSPL', 'ZPL'] as const).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => onLabelLangChange(lang)}
                        className={`py-2 px-3 rounded-lg border text-xs font-medium ${
                          labelLang === lang
                            ? 'border-[#991B1B] bg-[#991B1B] text-white'
                            : 'border-[#EAE4DC] bg-[#FAF8F5] text-[#1C1917]'
                        }`}
                      >
                        {lang} ({lang === 'TSPL' ? 'Rollo/TSC' : 'Zebra'})
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Google Sign-In Status */}
              <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#EAE4DC] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-[#1C1917]">Google Sheets Account</p>
                  <p className="text-xs text-[#57534E] mt-0.5">
                    {googleEmail
                      ? `Connected: ${googleEmail}`
                      : 'Sign in with Google to use a Google Sheet as your live static backend.'}
                  </p>
                </div>
                {googleEmail ? (
                  <button
                    type="button"
                    onClick={handleGoogleLogout}
                    className="py-2 px-3 rounded-lg border border-[#EAE4DC] bg-white hover:bg-[#F3EFE9] text-xs font-medium text-[#57534E]"
                  >
                    Sign Out
                  </button>
                ) : (
                  <GoogleSignInButton onClick={handleGoogleLogin} disabled={busy} />
                )}
              </div>

              {/* Dedicated Boutique Cloud Backend Card */}
              <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#EAE4DC] space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-[#1C1917]">Dedicated Boutique Cloud Backend</p>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${
                          googleEmail && (spreadsheetId || sheetInput)
                            ? 'bg-[#16A34A]/10 text-[#15803D]'
                            : 'bg-[#B45309]/10 text-[#B45309]'
                        }`}
                      >
                        {googleEmail && (spreadsheetId || sheetInput)
                          ? 'Connected & Synced'
                          : 'Store Account Ready'}
                      </span>
                    </div>
                    <p className="text-xs text-[#57534E] mt-0.5">
                      File Name:{' '}
                      <strong className="text-[#1C1917]">
                        Collections By Rashi | Lakeville, MN — POS &amp; Inventory
                      </strong>
                    </p>
                    <p className="text-[11px] text-[#78716C] mt-0.5">
                      Location:{' '}
                      <span className="font-medium text-[#57534E]">
                        Google Drive (drive.google.com) under {googleEmail ?? 'your Google Account'}
                      </span>
                    </p>
                  </div>
                  <Cloud
                    className={`w-6 h-6 shrink-0 ${
                      googleEmail && (spreadsheetId || sheetInput)
                        ? 'text-[#16A34A]'
                        : 'text-[#78716C]'
                    }`}
                  />
                </div>

                {googleEmail && (spreadsheetId || sheetInput) ? (
                  <div className="pt-2 border-t border-[#EAE4DC]/80 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-[#78716C] text-[11px] break-all">
                        Spreadsheet ID: {parseSpreadsheetId(sheetInput || spreadsheetId)}
                      </span>
                      <a
                        href={`https://docs.google.com/spreadsheets/d/${parseSpreadsheetId(
                          sheetInput || spreadsheetId
                        )}/edit`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-[#991B1B] text-white font-semibold text-xs hover:bg-[#7F1D1D] transition-colors"
                      >
                        <span>Open Live Spreadsheet in Google Sheets</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-lg bg-amber-50/60 border border-amber-200/60 text-xs text-amber-900">
                    Signing in with your Google account will automatically connect or create this
                    dedicated spreadsheet in your Google Drive with 3 live tabs:{' '}
                    <strong>Inventory</strong>, <strong>Categories</strong>, and{' '}
                    <strong>Sales</strong>.
                  </div>
                )}

                {/* Optional Custom Sheet ID/URL Input for Admin */}
                {role === 'admin' && (
                  <div className="pt-2 border-t border-[#EAE4DC]/80">
                    <details className="text-xs">
                      <summary className="cursor-pointer font-medium text-[#78716C] hover:text-[#1C1917]">
                        Link an existing Google Sheet or customize Sheet ID
                      </summary>
                      <div className="mt-2 flex items-center gap-2">
                        <input
                          type="text"
                          value={sheetInput}
                          onChange={(e) => setSheetInput(e.target.value)}
                          placeholder="Paste Google Sheet URL or ID..."
                          className="flex-1 px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white text-xs font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const clean = parseSpreadsheetId(sheetInput);
                            if (clean) {
                              onSpreadsheetIdChange(clean);
                              setStatusMessage({
                                type: 'success',
                                text: `Linked spreadsheet ID: ${clean}`,
                              });
                            }
                          }}
                          className="py-1.5 px-3 rounded-lg border border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] text-xs font-semibold text-[#1C1917]"
                        >
                          Link Sheet
                        </button>
                      </div>
                    </details>
                  </div>
                )}
              </div>

              {/* Sync Controls */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={busy || !googleEmail}
                  onClick={handlePullFromSheets}
                  className="inline-flex items-center gap-1.5 py-2 px-3.5 rounded-lg border border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] text-xs font-semibold text-[#1C1917] disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh from Cloud</span>
                </button>

                {!confirmOverwrite ? (
                  <button
                    type="button"
                    disabled={busy || !googleEmail}
                    onClick={() => setConfirmOverwrite(true)}
                    className="py-2 px-3.5 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-semibold disabled:opacity-50"
                  >
                    Sync Now to Cloud
                  </button>
                ) : (
                  <div className="w-full p-3 rounded-lg bg-[#B45309]/10 border border-[#B45309]/30 space-y-2">
                    <p className="text-xs font-medium text-[#1C1917]">
                      Sync current boutique inventory ({inventory.length}), categories ({categories.length}),
                      and sales ({sales.length}) to the store&apos;s cloud spreadsheet?
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handlePushToSheets}
                        className="py-1.5 px-3 rounded-md bg-[#991B1B] text-white text-xs font-semibold"
                      >
                        Confirm Sync
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmOverwrite(false)}
                        className="py-1.5 px-3 rounded-md border border-[#EAE4DC] bg-white text-xs font-medium text-[#57534E]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2 text-xs text-[#57534E] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={autoSyncSheets}
                  onChange={(e) => onAutoSyncChange(e.target.checked)}
                  className="rounded border-[#D6CFC5] text-[#991B1B]"
                />
                <span>Automatically sync to Google Sheets after sales and inventory updates</span>
              </label>

              <div className="p-3.5 rounded-lg bg-[#FAF8F5] border border-[#EAE4DC] text-xs text-[#57534E] space-y-1">
                <p className="font-semibold text-[#1C1917]">Static GitHub Pages Deployment</p>
                <p>
                  This app runs 100% client-side with zero server required. Run{' '}
                  <span className="font-mono text-[#1C1917]">npm run build</span> and publish the{' '}
                  <span className="font-mono text-[#1C1917]">dist/</span> folder to GitHub Pages
                  (and add your <span className="font-mono">*.github.io</span> domain under
                  Firebase Auth Authorized Domains).
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
