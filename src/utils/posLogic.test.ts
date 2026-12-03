import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addOrIncrementCartItem,
  applyPriceOverride,
  calculateCartTotals,
  canModifyInventory,
  canViewCostAndProfit,
  completeCheckout,
  computeAdminAnalytics,
  computeEmployeePersonalSummary,
  filterSalesByPeriod,
  findItemByScanQuery,
  generateSalesCsv,
  getLowStockItems,
  verifyAdminOverridePin,
  verifyRolePin,
} from './posLogic';
import { SEED_INVENTORY, createInitialSeedSales } from '../data/seedData';
import { UserSession } from '../types';

const ADMIN_SESSION: UserSession = {
  role: 'admin',
  displayName: 'Rashi (Admin)',
  userId: 'admin_rashi',
};

const EMPLOYEE_SESSION: UserSession = {
  role: 'employee',
  displayName: 'Boutique Associate',
  userId: 'employee_default',
};

test('role PIN verification and strict role permissions', () => {
  assert.equal(verifyRolePin('admin', '1234'), true);
  assert.equal(verifyRolePin('admin', '0000'), false);
  assert.equal(verifyRolePin('employee', '0000'), true);
  assert.equal(verifyRolePin('employee', '1234'), false);
  assert.equal(verifyAdminOverridePin('1234'), true);
  assert.equal(verifyAdminOverridePin('0000'), false);

  assert.equal(canViewCostAndProfit('admin'), true);
  assert.equal(canViewCostAndProfit('employee'), false);
  assert.equal(canModifyInventory('admin'), true);
  assert.equal(canModifyInventory('employee'), false);
});

test('barcode/SKU scan lookup and cart stock clamping', () => {
  const kurta = findItemByScanQuery(SEED_INVENTORY, '890128100101');
  assert.ok(kurta);
  assert.equal(kurta.name, 'Handwoven Dhaka Kurta');

  const feltPurse = findItemByScanQuery(SEED_INVENTORY, 'CBR-HND-104');
  assert.ok(feltPurse);
  assert.equal(feltPurse.quantity, 3);

  let cartResult = addOrIncrementCartItem([], feltPurse, 2);
  assert.equal(cartResult.error, undefined);
  assert.equal(cartResult.cart[0].quantity, 2);

  // Attempting to exceed stock returns error
  cartResult = addOrIncrementCartItem(cartResult.cart, feltPurse, 2);
  assert.ok(cartResult.error);
  assert.equal(cartResult.cart[0].quantity, 2);
});

test('price override enforces Admin PIN for employees and works immediately for Admin', () => {
  const kurta = SEED_INVENTORY[0];
  const { cart } = addOrIncrementCartItem([], kurta, 1);

  // Employee without valid Admin PIN fails
  const denied = applyPriceOverride(cart, kurta.id, 65, 'employee', '9999');
  assert.ok(denied.error);
  assert.equal(denied.cart[0].unitPrice, 78);

  // Employee with Admin PIN 1234 succeeds
  const authorized = applyPriceOverride(cart, kurta.id, 65, 'employee', '1234');
  assert.equal(authorized.error, undefined);
  assert.equal(authorized.cart[0].unitPrice, 65);
  assert.equal(authorized.cart[0].priceOverridden, true);

  // Admin succeeds immediately without PIN
  const adminOk = applyPriceOverride(cart, kurta.id, 70, 'admin');
  assert.equal(adminOk.error, undefined);
  assert.equal(adminOk.cart[0].unitPrice, 70);
});

test('checkout deducts inventory, records sale, and flags newly low-stock items', () => {
  const pashmina = SEED_INVENTORY[1]; // qty 4, threshold 3
  const { cart } = addOrIncrementCartItem([], pashmina, 2);
  const totals = calculateCartTotals(cart, true, 0.0825);
  assert.equal(totals.subtotal, 290);
  assert.equal(totals.taxAmount, 23.93);
  assert.equal(totals.total, 313.93);

  const result = completeCheckout({
    inventory: SEED_INVENTORY,
    cart,
    session: EMPLOYEE_SESSION,
    paymentMode: 'Venmo',
    paymentReference: '@customer1',
    taxEnabled: true,
    timestamp: '2026-12-02T15:00:00.000Z',
  });

  const updatedPashmina = result.updatedInventory.find((i) => i.id === pashmina.id);
  assert.equal(updatedPashmina?.quantity, 2);
  assert.equal(result.newlyLowStockItems.some((i) => i.id === pashmina.id), true);
  assert.equal(result.saleRecord.paymentMode, 'Venmo');
  assert.equal(result.saleRecord.cashierId, EMPLOYEE_SESSION.userId);
  assert.equal(result.saleRecord.total, 313.93);

  const allLowStock = getLowStockItems(result.updatedInventory);
  assert.ok(allLowStock.some((i) => i.id === pashmina.id));
});

test('analytics filtering, admin profit metrics, employee personal summary, and CSV export', () => {
  const refNow = new Date('2026-12-02T18:00:00.000Z');
  const sales = createInitialSeedSales(refNow);

  const daily = filterSalesByPeriod(sales, 'daily', refNow);
  const weekly = filterSalesByPeriod(sales, 'weekly', refNow);
  const monthly = filterSalesByPeriod(sales, 'monthly', refNow);

  assert.equal(daily.length, 1);
  assert.equal(weekly.length, 3);
  assert.ok(monthly.length >= 1);

  const adminSummary = computeAdminAnalytics(weekly);
  assert.equal(adminSummary.transactionCount, 3);
  assert.ok(adminSummary.totalProfit > 0);
  assert.equal(adminSummary.paymentBreakdown.Zelle.count, 1);
  assert.equal(adminSummary.paymentBreakdown.Venmo.count, 1);
  assert.equal(adminSummary.paymentBreakdown.Cash.count, 1);

  const empSummary = computeEmployeePersonalSummary(sales, EMPLOYEE_SESSION.userId, refNow);
  assert.equal(empSummary.todayTransactions, 1);
  assert.equal(empSummary.todayTotal, 110.42);
  assert.equal(empSummary.weekTransactions, 2);
  assert.equal(empSummary.weekTotal, 179.7);

  const csv = generateSalesCsv(weekly);
  assert.ok(csv.includes('Receipt Number'));
  assert.ok(csv.includes('Shipping Cost'));
  assert.ok(csv.includes('Zelle'));
  assert.ok(csv.includes('CBR-261202-4011'));
});

test('shipping supports included ($0) and manual entry added to checkout total', () => {
  const kurta = SEED_INVENTORY[0];
  const { cart } = addOrIncrementCartItem([], kurta, 1); // $78.00

  const includedTotals = calculateCartTotals(cart, true, 0.0825, 'included', 15);
  assert.equal(includedTotals.shippingCost, 0);
  assert.equal(includedTotals.total, 84.44);

  const manualTotals = calculateCartTotals(cart, true, 0.0825, 'manual', 12.5);
  assert.equal(manualTotals.shippingCost, 12.5);
  assert.equal(manualTotals.total, 96.94);

  const checkout = completeCheckout({
    inventory: SEED_INVENTORY,
    cart,
    session: ADMIN_SESSION,
    paymentMode: 'Zelle',
    taxEnabled: true,
    shippingMode: 'manual',
    shippingCost: 12.5,
  });

  assert.equal(checkout.saleRecord.shippingMode, 'manual');
  assert.equal(checkout.saleRecord.shippingCost, 12.5);
  assert.equal(checkout.saleRecord.total, 96.94);
});
