import { Category, InventoryItem, PaymentMode, Role, SaleLineItem, SaleRecord, ShippingMode } from '../types';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export function parseSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match?.[1]) return match[1];
  return trimmed;
}

async function sheetsFetch<T>(
  url: string,
  accessToken: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });

  if (!res.ok) {
    const errText = await res.text();
    let message = `Google Sheets error (${res.status})`;
    try {
      const parsed = JSON.parse(errText) as { error?: { message?: string } };
      if (parsed.error?.message) message = parsed.error.message;
    } catch {
      // Keep fallback message
    }
    throw new Error(message);
  }

  return (await res.json()) as T;
}

const INVENTORY_HEADERS = [
  'ID',
  'Name',
  'Category',
  'SKU',
  'Barcode',
  'RetailPrice',
  'CostPrice',
  'Quantity',
  'LowStockThreshold',
  'ImageUrl',
  'UpdatedAt',
];

const CATEGORIES_HEADERS = ['CategoryName'];

const SALES_HEADERS = [
  'ID',
  'ReceiptNumber',
  'Timestamp',
  'CashierRole',
  'CashierName',
  'CashierId',
  'Subtotal',
  'TaxEnabled',
  'TaxRate',
  'TaxAmount',
  'Total',
  'TotalCost',
  'PaymentMode',
  'PaymentReference',
  'ItemsJSON',
  'ShippingMode',
  'ShippingCost',
];

export function inventoryToSheetRows(items: InventoryItem[]): (string | number)[][] {
  return [
    INVENTORY_HEADERS,
    ...items.map((item) => [
      item.id,
      item.name,
      item.category,
      item.sku,
      item.barcode,
      item.retailPrice,
      item.costPrice,
      item.quantity,
      item.lowStockThreshold,
      item.imageUrl ?? '',
      item.updatedAt,
    ]),
  ];
}

export function sheetRowsToInventory(rows: string[][]): InventoryItem[] {
  if (rows.length <= 1) return [];
  return rows
    .slice(1)
    .filter((r) => r[0] && r[1])
    .map((r) => ({
      id: r[0],
      name: r[1],
      category: r[2] || 'Handicrafts',
      sku: r[3] || '',
      barcode: r[4] || '',
      retailPrice: Number(r[5]) || 0,
      costPrice: Number(r[6]) || 0,
      quantity: Number.parseInt(r[7] ?? '0', 10) || 0,
      lowStockThreshold: Number.parseInt(r[8] ?? '3', 10) || 3,
      imageUrl: r[9] || undefined,
      updatedAt: r[10] || new Date().toISOString(),
    }));
}

export function categoriesToSheetRows(categories: Category[]): string[][] {
  return [CATEGORIES_HEADERS, ...categories.map((c) => [c])];
}

export function sheetRowsToCategories(rows: string[][]): Category[] {
  if (rows.length <= 1) return [];
  return rows
    .slice(1)
    .map((r) => (r[0] ?? '').trim())
    .filter(Boolean);
}

export function saleToSheetRow(s: SaleRecord): (string | number | boolean)[] {
  return [
    s.id,
    s.receiptNumber,
    s.timestamp,
    s.cashierRole,
    s.cashierName,
    s.cashierId,
    s.subtotal,
    s.taxEnabled ? 'TRUE' : 'FALSE',
    s.taxRate,
    s.taxAmount,
    s.total,
    s.totalCost,
    s.paymentMode,
    s.paymentReference ?? '',
    JSON.stringify(s.items),
    s.shippingMode ?? 'included',
    s.shippingCost ?? 0,
  ];
}

export function salesToSheetRows(sales: SaleRecord[]): (string | number | boolean)[][] {
  return [SALES_HEADERS, ...sales.map(saleToSheetRow)];
}

export function sheetRowsToSales(rows: string[][]): SaleRecord[] {
  if (rows.length <= 1) return [];
  return rows
    .slice(1)
    .filter((r) => r[0] && r[1])
    .map((r) => {
      let items: SaleLineItem[] = [];
      try {
        items = JSON.parse(r[14] || '[]') as SaleLineItem[];
      } catch {
        items = [];
      }
      return {
        id: r[0],
        receiptNumber: r[1],
        timestamp: r[2],
        cashierRole: (r[3] === 'admin' ? 'admin' : 'employee') as Role,
        cashierName: r[4] || 'Associate',
        cashierId: r[5] || 'employee_default',
        subtotal: Number(r[6]) || 0,
        taxEnabled: String(r[7]).toUpperCase() === 'TRUE',
        taxRate: Number(r[8]) || 0,
        taxAmount: Number(r[9]) || 0,
        total: Number(r[10]) || 0,
        totalCost: Number(r[11]) || 0,
        paymentMode: (r[12] || 'Cash') as PaymentMode,
        paymentReference: r[13] || undefined,
        items,
        shippingMode: (r[15] === 'manual' ? 'manual' : 'included') as ShippingMode,
        shippingCost: Number(r[16]) || 0,
      };
    });
}

interface SpreadsheetMetadata {
  spreadsheetId: string;
  spreadsheetUrl: string;
  properties: { title: string };
  sheets: Array<{ properties: { title: string } }>;
}

export async function inspectSpreadsheet(
  accessToken: string,
  spreadsheetId: string
): Promise<{ title: string; sheetTitles: string[]; url: string }> {
  const data = await sheetsFetch<SpreadsheetMetadata>(
    `${SHEETS_API_BASE}/${spreadsheetId}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties.title`,
    accessToken
  );
  return {
    title: data.properties.title,
    url: data.spreadsheetUrl,
    sheetTitles: data.sheets.map((s) => s.properties.title),
  };
}

async function ensureTabsExist(
  accessToken: string,
  spreadsheetId: string,
  existingTitles: string[],
  requiredTitles: string[]
): Promise<void> {
  const missing = requiredTitles.filter((t) => !existingTitles.includes(t));
  if (missing.length === 0) return;

  await sheetsFetch(
    `${SHEETS_API_BASE}/${spreadsheetId}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: missing.map((title) => ({
          addSheet: { properties: { title } },
        })),
      }),
    }
  );
}

export async function createBoutiqueSpreadsheet(
  accessToken: string,
  inventory: InventoryItem[],
  categories: Category[],
  sales: SaleRecord[]
): Promise<{ spreadsheetId: string; spreadsheetUrl: string }> {
  const created = await sheetsFetch<SpreadsheetMetadata>(SHEETS_API_BASE, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title: 'Collections By Rashi | Lakeville, MN — POS & Inventory' },
      sheets: [
        { properties: { title: 'Inventory' } },
        { properties: { title: 'Categories' } },
        { properties: { title: 'Sales' } },
      ],
    }),
  });

  await syncAllToGoogleSheets(
    accessToken,
    created.spreadsheetId,
    inventory,
    categories,
    sales
  );

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl,
  };
}

export async function syncAllToGoogleSheets(
  accessToken: string,
  spreadsheetId: string,
  inventory: InventoryItem[],
  categories: Category[],
  sales: SaleRecord[]
): Promise<void> {
  const meta = await inspectSpreadsheet(accessToken, spreadsheetId);
  await ensureTabsExist(accessToken, spreadsheetId, meta.sheetTitles, [
    'Inventory',
    'Categories',
    'Sales',
  ]);

  // Clear existing ranges cleanly first so deleted rows don't linger
  await sheetsFetch(
    `${SHEETS_API_BASE}/${spreadsheetId}/values:batchClear`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        ranges: ['Inventory!A:Z', 'Categories!A:Z', 'Sales!A:Z'],
      }),
    }
  );

  await sheetsFetch(
    `${SHEETS_API_BASE}/${spreadsheetId}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          { range: 'Inventory!A1', values: inventoryToSheetRows(inventory) },
          { range: 'Categories!A1', values: categoriesToSheetRows(categories) },
          { range: 'Sales!A1', values: salesToSheetRows(sales) },
        ],
      }),
    }
  );
}

export async function pullAllFromGoogleSheets(
  accessToken: string,
  spreadsheetId: string
): Promise<{
  title: string;
  url: string;
  inventory: InventoryItem[];
  categories: Category[];
  sales: SaleRecord[];
}> {
  const meta = await inspectSpreadsheet(accessToken, spreadsheetId);
  const ranges: string[] = [];
  const hasInventory = meta.sheetTitles.includes('Inventory');
  const hasCategories = meta.sheetTitles.includes('Categories');
  const hasSales = meta.sheetTitles.includes('Sales');

  if (hasInventory) ranges.push('Inventory!A:K');
  if (hasCategories) ranges.push('Categories!A:A');
  if (hasSales) ranges.push('Sales!A:Q');

  if (ranges.length === 0) {
    throw new Error(
      `Spreadsheet "${meta.title}" does not have Inventory, Categories, or Sales tabs yet. Click "Push Local Data to Sheet" to initialize it.`
    );
  }

  const query = ranges.map((r) => `ranges=${encodeURIComponent(r)}`).join('&');
  const res = await sheetsFetch<{
    valueRanges?: Array<{ range: string; values?: string[][] }>;
  }>(`${SHEETS_API_BASE}/${spreadsheetId}/values:batchGet?${query}`, accessToken);

  const byTab = new Map<string, string[][]>();
  for (const vr of res.valueRanges ?? []) {
    const tabName = vr.range.split('!')[0].replace(/^'|'$/g, '');
    byTab.set(tabName, vr.values ?? []);
  }

  return {
    title: meta.title,
    url: meta.url,
    inventory: sheetRowsToInventory(byTab.get('Inventory') ?? []),
    categories: sheetRowsToCategories(byTab.get('Categories') ?? []),
    sales: sheetRowsToSales(byTab.get('Sales') ?? []),
  };
}

export const DEDICATED_BOUTIQUE_SPREADSHEET_TITLE =
  'Collections By Rashi | Lakeville, MN — POS & Inventory';

export async function getOrCreateBoutiqueSpreadsheet(
  accessToken: string,
  existingSpreadsheetId: string | undefined,
  inventory: InventoryItem[],
  categories: Category[],
  sales: SaleRecord[]
): Promise<{ spreadsheetId: string; spreadsheetUrl: string; title: string }> {
  const preferredId =
    existingSpreadsheetId?.trim() ||
    (typeof import.meta !== 'undefined' &&
      (import.meta as unknown as { env?: { VITE_GOOGLE_SPREADSHEET_ID?: string } }).env
        ?.VITE_GOOGLE_SPREADSHEET_ID?.trim()) ||
    '';

  if (preferredId) {
    try {
      const meta = await inspectSpreadsheet(accessToken, preferredId);
      await syncAllToGoogleSheets(accessToken, preferredId, inventory, categories, sales);
      return {
        spreadsheetId: preferredId,
        spreadsheetUrl: meta.url,
        title: meta.title,
      };
    } catch {
      // If preferred spreadsheet is invalid or inaccessible, fall through to auto-create
    }
  }

  // Create dedicated boutique spreadsheet automatically with zero user prompt
  const created = await createBoutiqueSpreadsheet(accessToken, inventory, categories, sales);
  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl,
    title: DEDICATED_BOUTIQUE_SPREADSHEET_TITLE,
  };
}

export function generateInventoryExcelCsv(inventory: InventoryItem[], isAdmin = true): string {
  const headers = [
    'SKU',
    'Barcode',
    'Item Name',
    'Category',
    'Customer Retail Price ($)',
    ...(isAdmin ? ['Owner Cost Price ($)', 'Unit Margin ($)', 'Markup (%)'] : []),
    'Quantity in Stock',
    'Low Stock Alert Threshold',
    'Stock Status',
    'Image URL',
    'Last Updated',
  ];

  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = inventory.map((item) => {
    const margin = item.retailPrice - item.costPrice;
    const markupPct =
      item.costPrice > 0 ? ((margin / item.costPrice) * 100).toFixed(1) + '%' : 'N/A';
    const status =
      item.quantity === 0
        ? 'OUT OF STOCK'
        : item.quantity <= item.lowStockThreshold
        ? 'LOW STOCK'
        : 'IN STOCK';

    return [
      item.sku,
      item.barcode,
      item.name,
      item.category,
      item.retailPrice.toFixed(2),
      ...(isAdmin ? [item.costPrice.toFixed(2), margin.toFixed(2), markupPct] : []),
      item.quantity,
      item.lowStockThreshold,
      status,
      item.imageUrl ?? '',
      new Date(item.updatedAt).toLocaleString(),
    ]
      .map(escapeCell)
      .join(',');
  });

  // Prepend UTF-8 BOM (\uFEFF) so Microsoft Excel opens it directly without character encoding artifacts
  return '\uFEFF' + [headers.map(escapeCell).join(','), ...rows].join('\n');
}

export function downloadInventoryExcelCsv(inventory: InventoryItem[], isAdmin = true): void {
  const csv = generateInventoryExcelCsv(inventory, isAdmin);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const dateStr = new Date().toISOString().slice(0, 10);
  link.download = `Collections-By-Rashi-Inventory-${dateStr}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
