import {
  InventoryItem,
  LabelPrinterLanguage,
  ReceiptPaperWidth,
  SaleRecord,
} from '../types';
import { formatCurrency } from './posLogic';

const encoder = new TextEncoder();

function concatBytes(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

function padTwoColumn(left: string, right: string, columns: number): string {
  const maxLeft = Math.max(4, columns - right.length - 1);
  const clippedLeft = left.length > maxLeft ? `${left.slice(0, maxLeft - 1)}.` : left;
  const spaces = Math.max(1, columns - clippedLeft.length - right.length);
  return `${clippedLeft}${' '.repeat(spaces)}${right}`;
}

/**
 * Builds standard ESC/POS binary bytes for 58mm (32 cols) or 80mm (48 cols) USB thermal receipt printers.
 */
export function buildEscPosReceipt(
  sale: SaleRecord,
  paperWidthMm: ReceiptPaperWidth = 80
): Uint8Array {
  const cols = paperWidthMm === 58 ? 32 : 48;
  const divider = '-'.repeat(cols);

  const INIT = new Uint8Array([0x1b, 0x40]);
  const ALIGN_CENTER = new Uint8Array([0x1b, 0x61, 0x01]);
  const ALIGN_LEFT = new Uint8Array([0x1b, 0x61, 0x00]);
  const BOLD_ON = new Uint8Array([0x1b, 0x45, 0x01]);
  const BOLD_OFF = new Uint8Array([0x1b, 0x45, 0x00]);
  const DOUBLE_ON = new Uint8Array([0x1d, 0x21, 0x11]);
  const NORMAL_SIZE = new Uint8Array([0x1d, 0x21, 0x00]);
  const FEED_AND_CUT = new Uint8Array([0x1b, 0x64, 0x04, 0x1d, 0x56, 0x42, 0x00]);

  const chunks: Uint8Array[] = [
    INIT,
    ALIGN_CENTER,
    BOLD_ON,
    DOUBLE_ON,
    encoder.encode('Collections By Rashi\n'),
    NORMAL_SIZE,
    BOLD_OFF,
    encoder.encode('Nepali Clothing & Handicrafts\n'),
    encoder.encode('Lakeville, MN\n'),
    encoder.encode(`${sale.receiptNumber}\n`),
    encoder.encode(`${new Date(sale.timestamp).toLocaleString()}\n`),
    encoder.encode(`Cashier: ${sale.cashierName}\n`),
    ALIGN_LEFT,
    encoder.encode(`${divider}\n`),
  ];

  for (const item of sale.items) {
    const lineTotal = formatCurrency(item.unitPrice * item.quantity);
    chunks.push(BOLD_ON);
    chunks.push(encoder.encode(`${padTwoColumn(item.name, lineTotal, cols)}\n`));
    chunks.push(BOLD_OFF);
    const qtyDetail = `  ${item.quantity} x ${formatCurrency(item.unitPrice)}${
      item.priceOverridden ? ' (Override)' : ''
    }`;
    chunks.push(encoder.encode(`${qtyDetail}\n`));
  }

  chunks.push(encoder.encode(`${divider}\n`));
  chunks.push(encoder.encode(`${padTwoColumn('Subtotal', formatCurrency(sale.subtotal), cols)}\n`));
  chunks.push(
    encoder.encode(
      `${padTwoColumn(
        sale.taxEnabled ? `Tax (${(sale.taxRate * 100).toFixed(2)}%)` : 'Tax (Off)',
        formatCurrency(sale.taxAmount),
        cols
      )}\n`
    )
  );
  const shipLabel =
    sale.shippingMode === 'manual' && (sale.shippingCost ?? 0) > 0
      ? formatCurrency(sale.shippingCost ?? 0)
      : 'Included ($0.00)';
  chunks.push(encoder.encode(`${padTwoColumn('Shipping', shipLabel, cols)}\n`));
  chunks.push(BOLD_ON);
  chunks.push(encoder.encode(`${padTwoColumn('TOTAL PAID', formatCurrency(sale.total), cols)}\n`));
  chunks.push(BOLD_OFF);
  chunks.push(
    encoder.encode(
      `${padTwoColumn('Payment', `${sale.paymentMode}${sale.paymentReference ? ` (${sale.paymentReference})` : ''}`, cols)}\n`
    )
  );
  chunks.push(encoder.encode(`${divider}\n`));
  chunks.push(BOLD_ON);
  chunks.push(encoder.encode(`Served & Signed: ${sale.cashierName}\n`));
  chunks.push(BOLD_OFF);
  chunks.push(ALIGN_CENTER);
  chunks.push(
    encoder.encode(
      'Thank you for doing business with\nCollections By Rashi | Lakeville, MN\n'
    )
  );
  chunks.push(FEED_AND_CUT);

  return concatBytes(chunks);
}

/**
 * Builds TSPL commands for USB thermal barcode label printers (e.g. Rollo, Munbyn, Brother/TSC 50x25mm or 2.25x1.25").
 */
export function buildTsplBarcodeLabel(item: InventoryItem): Uint8Array {
  const safeName = item.name.replace(/"/g, "'").slice(0, 32);
  const priceText = formatCurrency(item.retailPrice);
  const cmds = [
    'SIZE 57 mm,32 mm',
    'GAP 3 mm,0 mm',
    'DIRECTION 1',
    'CLS',
    'TEXT 18,14,"2",0,1,1,"Collections By Rashi | Lakeville, MN"',
    `TEXT 24,42,"2",0,1,1,"${safeName}"`,
    `BARCODE 36,74,"128",64,1,0,2,2,"${item.barcode}"`,
    `TEXT 24,204,"2",0,1,1,"SKU: ${item.sku}"`,
    `TEXT 330,200,"3",0,1,1,"${priceText}"`,
    'PRINT 1,1',
    '',
  ].join('\r\n');

  return encoder.encode(cmds);
}

/**
 * Builds ZPL II commands for Zebra / ZPL-compatible USB barcode label printers.
 */
export function buildZplBarcodeLabel(item: InventoryItem): Uint8Array {
  const safeName = item.name.replace(/\^|~/g, ' ').slice(0, 34);
  const priceText = formatCurrency(item.retailPrice);
  const zpl = [
    '^XA',
    '^PW456',
    '^LL256',
    '^FO18,18^A0N,20,20^FDCollections By Rashi | Lakeville, MN^FS',
    `^FO24,48^A0N,22,22^FD${safeName}^FS`,
    `^FO40,80^BY2,2,64^BCN,64,Y,N,N^FD${item.barcode}^FS`,
    `^FO24,205^A0N,20,20^FDSKU: ${item.sku}^FS`,
    `^FO330,200^A0N,26,26^FD${priceText}^FS`,
    '^XZ',
    '',
  ].join('\n');

  return encoder.encode(zpl);
}

export function buildBarcodeLabelBytes(
  item: InventoryItem,
  lang: LabelPrinterLanguage
): Uint8Array {
  return lang === 'ZPL' ? buildZplBarcodeLabel(item) : buildTsplBarcodeLabel(item);
}

// --- Browser WebUSB & Web Serial Hardware Transport ---

interface UsbConnection {
  kind: 'usb';
  name: string;
  device: USBDevice;
  endpointOut: number;
  interfaceNumber: number;
}

interface SerialConnection {
  kind: 'serial';
  name: string;
  port: SerialPort;
}

export type ActivePrinterConnection = UsbConnection | SerialConnection;

let activePrinter: ActivePrinterConnection | null = null;

export function getWebPrinterCapabilities(): { webUsb: boolean; webSerial: boolean } {
  if (typeof navigator === 'undefined') {
    return { webUsb: false, webSerial: false };
  }
  const nav = navigator as Navigator & { usb?: USB; serial?: Serial };
  return {
    webUsb: Boolean(nav.usb),
    webSerial: Boolean(nav.serial),
  };
}

export function getConnectedPrinterName(): string | null {
  return activePrinter?.name ?? null;
}

export async function connectUsbPrinter(): Promise<string> {
  const nav = navigator as Navigator & { usb?: USB };
  if (!nav.usb) {
    throw new Error(
      'WebUSB is not available in this browser. Use Android/Desktop Chrome or "Print / Download PDF" to print via your OS USB printer driver.'
    );
  }

  const device = await nav.usb.requestDevice({ filters: [] });
  await device.open();
  if (device.configuration === null) {
    await device.selectConfiguration(1);
  }

  let foundInterface = 0;
  let foundEndpoint = 1;
  let found = false;

  for (const iface of device.configuration?.interfaces ?? []) {
    for (const alt of iface.alternates) {
      const outEp = alt.endpoints.find((ep) => ep.direction === 'out');
      if (outEp) {
        foundInterface = iface.interfaceNumber;
        foundEndpoint = outEp.endpointNumber;
        found = true;
        break;
      }
    }
    if (found) break;
  }

  await device.claimInterface(foundInterface);
  const name = device.productName || device.manufacturerName || 'USB Thermal Printer';
  activePrinter = {
    kind: 'usb',
    name,
    device,
    endpointOut: foundEndpoint,
    interfaceNumber: foundInterface,
  };
  return name;
}

export async function connectSerialPrinter(baudRate = 9600): Promise<string> {
  const nav = navigator as Navigator & { serial?: Serial };
  if (!nav.serial) {
    throw new Error(
      'Web Serial is not available in this browser. Use Desktop Chrome or "Print / Download PDF".'
    );
  }

  const port = await nav.serial.requestPort();
  await port.open({ baudRate });
  const name = 'USB-Serial Thermal Printer';
  activePrinter = { kind: 'serial', name, port };
  return name;
}

export async function disconnectPrinter(): Promise<void> {
  if (!activePrinter) return;
  try {
    if (activePrinter.kind === 'usb') {
      await activePrinter.device.close();
    } else {
      await activePrinter.port.close();
    }
  } catch {
    // Ignore close errors
  } finally {
    activePrinter = null;
  }
}

export async function sendBytesToConnectedPrinter(bytes: Uint8Array): Promise<void> {
  if (!activePrinter) {
    throw new Error('No USB printer connected. Connect a printer in Printer & Sync settings first.');
  }

  if (activePrinter.kind === 'usb') {
    await activePrinter.device.transferOut(activePrinter.endpointOut, bytes as BufferSource);
    return;
  }

  const writable = activePrinter.port.writable;
  if (!writable) {
    throw new Error('Serial printer port is not writable.');
  }
  const writer = writable.getWriter();
  try {
    await writer.write(bytes);
  } finally {
    writer.releaseLock();
  }
}

// Minimal WebUSB/WebSerial type shims for TypeScript --noEmit
interface USB {
  requestDevice(options: { filters: Array<Record<string, number>> }): Promise<USBDevice>;
}
interface USBDevice {
  productName?: string;
  manufacturerName?: string;
  configuration: USBConfiguration | null;
  open(): Promise<void>;
  close(): Promise<void>;
  selectConfiguration(configValue: number): Promise<void>;
  claimInterface(interfaceNumber: number): Promise<void>;
  transferOut(endpointNumber: number, data: BufferSource): Promise<unknown>;
}
interface USBConfiguration {
  interfaces: Array<{
    interfaceNumber: number;
    alternates: Array<{
      endpoints: Array<{ direction: 'in' | 'out'; endpointNumber: number }>;
    }>;
  }>;
}
interface Serial {
  requestPort(): Promise<SerialPort>;
}
interface SerialPort {
  writable: WritableStream<Uint8Array> | null;
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
}
