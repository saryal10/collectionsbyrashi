import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBarcodeLabelBytes,
  buildEscPosReceipt,
  buildTsplBarcodeLabel,
  buildZplBarcodeLabel,
} from './thermalPrinter';
import {
  categoriesToSheetRows,
  generateInventoryExcelCsv,
  inventoryToSheetRows,
  parseSpreadsheetId,
  salesToSheetRows,
  sheetRowsToCategories,
  sheetRowsToInventory,
  sheetRowsToSales,
} from './googleSheets';
import { generateSalesCsv } from './posLogic';
import { SEED_INVENTORY, createInitialSeedSales } from '../data/seedData';

test('buildEscPosReceipt encodes ESC/POS init, items, totals, and cut sequence', () => {
  const sale = createInitialSeedSales()[0];
  const bytes58 = buildEscPosReceipt(sale, 58);
  const text58 = new TextDecoder().decode(bytes58);

  // Starts with ESC @ (0x1b, 0x40)
  assert.equal(bytes58[0], 0x1b);
  assert.equal(bytes58[1], 0x40);
  // Ends with GS V 66 0 cut command
  assert.equal(bytes58[bytes58.length - 4], 0x1d);
  assert.equal(bytes58[bytes58.length - 3], 0x56);
  assert.equal(bytes58[bytes58.length - 2], 0x42);
  assert.equal(bytes58[bytes58.length - 1], 0x00);

  assert.ok(text58.includes('Collections By Rashi'));
  assert.ok(text58.includes('Lakeville, MN'));
  assert.ok(text58.includes('Thank you for doing business with'));
  assert.ok(text58.includes('Handwoven Dhaka Kurta'));
  assert.ok(text58.includes('TOTAL PAID'));
  assert.ok(text58.includes('Zelle'));
});

test('TSPL and ZPL barcode label builders emit valid Code-128 printer commands', () => {
  const item = SEED_INVENTORY[0];
  const tspl = new TextDecoder().decode(buildTsplBarcodeLabel(item));
  assert.ok(tspl.includes('SIZE 57 mm,32 mm'));
  assert.ok(tspl.includes('Lakeville, MN'));
  assert.ok(tspl.includes(`BARCODE 36,74,"128",64,1,0,2,2,"${item.barcode}"`));
  assert.ok(tspl.includes(`SKU: ${item.sku}`));
  assert.ok(tspl.includes('PRINT 1,1'));

  const zpl = new TextDecoder().decode(buildZplBarcodeLabel(item));
  assert.ok(zpl.startsWith('^XA'));
  assert.ok(zpl.includes('Lakeville, MN'));
  assert.ok(zpl.includes(`^FD${item.barcode}^FS`));
  assert.ok(zpl.trimEnd().endsWith('^XZ'));

  const viaLang = buildBarcodeLabelBytes(item, 'ZPL');
  assert.deepEqual(viaLang, buildZplBarcodeLabel(item));
});

test('Google Sheets serialization round-trips inventory, categories, and sales', () => {
  assert.equal(
    parseSpreadsheetId('https://docs.google.com/spreadsheets/d/1AbC_xyz-123/edit#gid=0'),
    '1AbC_xyz-123'
  );
  assert.equal(parseSpreadsheetId('1AbC_xyz-123'), '1AbC_xyz-123');

  const invRows = inventoryToSheetRows(SEED_INVENTORY).map((r) => r.map(String));
  const parsedInv = sheetRowsToInventory(invRows);
  assert.equal(parsedInv.length, SEED_INVENTORY.length);
  assert.equal(parsedInv[0].name, SEED_INVENTORY[0].name);
  assert.equal(parsedInv[0].retailPrice, SEED_INVENTORY[0].retailPrice);
  assert.equal(parsedInv[0].costPrice, SEED_INVENTORY[0].costPrice);

  const cats = ['Nepali Clothing', 'Wall Hangings'];
  const parsedCats = sheetRowsToCategories(categoriesToSheetRows(cats));
  assert.deepEqual(parsedCats, cats);

  const sales = createInitialSeedSales();
  const saleRows = salesToSheetRows(sales).map((r) => r.map(String));
  const parsedSales = sheetRowsToSales(saleRows);
  assert.equal(parsedSales.length, sales.length);
  assert.equal(parsedSales[0].receiptNumber, sales[0].receiptNumber);
  assert.equal(parsedSales[0].items.length, sales[0].items.length);
});

test('generateInventoryExcelCsv and generateSalesCsv include Excel UTF-8 BOM and correct columns', () => {
  const invCsv = generateInventoryExcelCsv(SEED_INVENTORY, true);
  assert.ok(invCsv.startsWith('\uFEFF'), 'Inventory CSV must start with UTF-8 BOM for Excel');
  assert.ok(invCsv.includes('Handwoven Dhaka Kurta'));
  assert.ok(invCsv.includes('Owner Cost Price'));
  assert.ok(invCsv.includes('CBR-NCL-101'));

  const employeeInvCsv = generateInventoryExcelCsv(SEED_INVENTORY, false);
  assert.ok(!employeeInvCsv.includes('Owner Cost Price'), 'Employee inventory CSV must not include owner cost price');

  const sales = createInitialSeedSales();
  const salesCsv = generateSalesCsv(sales);
  assert.ok(salesCsv.startsWith('\uFEFF'), 'Sales CSV must start with UTF-8 BOM for Excel');
  assert.ok(salesCsv.includes('Receipt Number'));
  assert.ok(salesCsv.includes(sales[0].receiptNumber));
});
