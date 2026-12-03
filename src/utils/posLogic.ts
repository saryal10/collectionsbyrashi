import {
  CartItem,
  InventoryItem,
  PaymentMode,
  PAYMENT_MODES,
  Role,
  SaleLineItem,
  SaleRecord,
  SalesPeriod,
  ShippingMode,
  StaffMember,
  UserSession,
} from '../types';

export const ADMIN_PIN = '1234';
export const EMPLOYEE_PIN = '0000';
export const DEFAULT_TAX_RATE = 0.0825;

export function verifyRolePin(role: Role, pin: string, staffList?: StaffMember[]): boolean {
  const clean = pin.trim();
  if (staffList && staffList.length > 0) {
    const match = staffList.find((m) => m.active && m.role === role && m.pin === clean);
    if (match) return true;
  }
  if (role === 'admin') {
    return clean === ADMIN_PIN;
  }
  if (role === 'manager') {
    return clean === '5678';
  }
  return clean === EMPLOYEE_PIN || clean === '2026';
}

export function verifyAdminOverridePin(pin: string, staffList?: StaffMember[]): boolean {
  const clean = pin.trim();
  if (staffList && staffList.length > 0) {
    const match = staffList.find((m) => m.active && m.role === 'admin' && m.pin === clean);
    if (match) return true;
  }
  return clean === ADMIN_PIN;
}

export function verifyAdminOrManagerOverridePin(
  pin: string,
  staffList?: StaffMember[]
): boolean {
  const clean = pin.trim();
  if (staffList && staffList.length > 0) {
    const match = staffList.find(
      (m) => m.active && (m.role === 'admin' || m.role === 'manager') && m.pin === clean
    );
    if (match) return true;
  }
  return clean === ADMIN_PIN || clean === '5678';
}

export function canViewCostAndProfit(role: Role): boolean {
  return role === 'admin';
}

export function canModifyInventory(role: Role): boolean {
  return role === 'admin' || role === 'manager';
}

export function getLowStockItems(inventory: InventoryItem[]): InventoryItem[] {
  return inventory.filter((item) => item.quantity <= item.lowStockThreshold);
}

export function findItemByScanQuery(
  inventory: InventoryItem[],
  query: string
): InventoryItem | undefined {
  const clean = query.trim().toLowerCase();
  if (!clean) return undefined;
  return (
    inventory.find((item) => item.barcode.toLowerCase() === clean) ||
    inventory.find((item) => item.sku.toLowerCase() === clean)
  );
}

export function addOrIncrementCartItem(
  cart: CartItem[],
  item: InventoryItem,
  quantityToAdd = 1
): { cart: CartItem[]; error?: string } {
  if (item.quantity <= 0) {
    return { cart, error: `${item.name} is currently out of stock.` };
  }

  const existingIndex = cart.findIndex((c) => c.itemId === item.id);
  if (existingIndex >= 0) {
    const existing = cart[existingIndex];
    const nextQty = existing.quantity + quantityToAdd;
    if (nextQty > item.quantity) {
      return {
        cart,
        error: `Only ${item.quantity} unit(s) of ${item.name} available in stock.`,
      };
    }
    const updated = cart.map((c, idx) =>
      idx === existingIndex ? { ...c, quantity: nextQty, maxStock: item.quantity } : c
    );
    return { cart: updated };
  }

  const clampedQty = Math.min(quantityToAdd, item.quantity);
  const newItem: CartItem = {
    itemId: item.id,
    name: item.name,
    category: item.category,
    sku: item.sku,
    barcode: item.barcode,
    originalPrice: item.retailPrice,
    unitPrice: item.retailPrice,
    costPrice: item.costPrice,
    quantity: clampedQty,
    maxStock: item.quantity,
    priceOverridden: false,
    imageUrl: item.imageUrl,
  };

  return { cart: [...cart, newItem] };
}

export function updateCartQuantity(
  cart: CartItem[],
  itemId: string,
  nextQty: number
): CartItem[] {
  if (nextQty <= 0) {
    return cart.filter((c) => c.itemId !== itemId);
  }
  return cart.map((c) =>
    c.itemId === itemId ? { ...c, quantity: Math.min(nextQty, c.maxStock) } : c
  );
}

export function applyPriceOverride(
  cart: CartItem[],
  itemId: string,
  newPrice: number,
  role: Role,
  overridePin?: string,
  staffList?: StaffMember[]
): { cart: CartItem[]; error?: string } {
  if (!Number.isFinite(newPrice) || newPrice < 0) {
    return { cart, error: 'Please enter a valid non-negative price.' };
  }

  if (role === 'admin' || role === 'manager') {
    const rounded = Math.round(newPrice * 100) / 100;
    const updated = cart.map((c) =>
      c.itemId === itemId
        ? {
            ...c,
            unitPrice: rounded,
            priceOverridden: rounded !== c.originalPrice,
            overrideAuthorizedBy: role,
          }
        : c
    );
    return { cart: updated };
  }

  if (!verifyAdminOrManagerOverridePin(overridePin ?? '', staffList)) {
    return { cart, error: 'Invalid PIN. Price override requires Admin or Manager authorization.' };
  }

  const rounded = Math.round(newPrice * 100) / 100;
  const updated = cart.map((c) =>
    c.itemId === itemId
      ? {
          ...c,
          unitPrice: rounded,
          priceOverridden: rounded !== c.originalPrice,
          overrideAuthorizedBy: 'admin' as Role,
        }
      : c
  );

  return { cart: updated };
}

export function calculateCartTotals(
  cart: CartItem[],
  taxEnabled: boolean,
  taxRate = DEFAULT_TAX_RATE,
  shippingMode: ShippingMode = 'included',
  manualShippingCost = 0
): {
  subtotal: number;
  taxAmount: number;
  shippingCost: number;
  total: number;
  totalCost: number;
  itemCount: number;
} {
  const subtotal = roundCurrency(
    cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
  );
  const taxAmount = taxEnabled ? roundCurrency(subtotal * taxRate) : 0;
  const shippingCost =
    shippingMode === 'manual' && Number.isFinite(manualShippingCost)
      ? roundCurrency(Math.max(0, manualShippingCost))
      : 0;
  const total = roundCurrency(subtotal + taxAmount + shippingCost);
  const totalCost = roundCurrency(
    cart.reduce((sum, item) => sum + item.costPrice * item.quantity, 0)
  );
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return { subtotal, taxAmount, shippingCost, total, totalCost, itemCount };
}

export function completeCheckout(params: {
  inventory: InventoryItem[];
  cart: CartItem[];
  session: UserSession;
  paymentMode: PaymentMode;
  paymentReference?: string;
  taxEnabled: boolean;
  taxRate?: number;
  shippingMode?: ShippingMode;
  shippingCost?: number;
  timestamp?: string;
  receiptNumber?: string;
}): {
  updatedInventory: InventoryItem[];
  saleRecord: SaleRecord;
  newlyLowStockItems: InventoryItem[];
  error?: string;
} {
  const {
    inventory,
    cart,
    session,
    paymentMode,
    paymentReference,
    taxEnabled,
    taxRate = DEFAULT_TAX_RATE,
    shippingMode = 'included',
    shippingCost = 0,
    timestamp = new Date().toISOString(),
    receiptNumber = generateReceiptNumber(timestamp),
  } = params;

  if (cart.length === 0) {
    throw new Error('Cannot complete checkout with an empty cart.');
  }

  const cartById = new Map(cart.map((c) => [c.itemId, c]));
  for (const cartItem of cart) {
    const invItem = inventory.find((i) => i.id === cartItem.itemId);
    if (!invItem || invItem.quantity < cartItem.quantity) {
      throw new Error(`Insufficient stock for ${cartItem.name}.`);
    }
  }

  const newlyLowStockItems: InventoryItem[] = [];
  const updatedInventory = inventory.map((invItem) => {
    const cartItem = cartById.get(invItem.id);
    if (!cartItem) return invItem;
    const nextQty = Math.max(0, invItem.quantity - cartItem.quantity);
    const updatedItem: InventoryItem = {
      ...invItem,
      quantity: nextQty,
      updatedAt: timestamp,
    };
    if (nextQty <= invItem.lowStockThreshold) {
      newlyLowStockItems.push(updatedItem);
    }
    return updatedItem;
  });

  const totals = calculateCartTotals(cart, taxEnabled, taxRate, shippingMode, shippingCost);
  const saleItems: SaleLineItem[] = cart.map((c) => ({
    itemId: c.itemId,
    name: c.name,
    category: c.category,
    sku: c.sku,
    quantity: c.quantity,
    unitPrice: c.unitPrice,
    originalPrice: c.originalPrice,
    costPrice: c.costPrice,
    priceOverridden: c.priceOverridden,
  }));

  const saleRecord: SaleRecord = {
    id: `sale_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    receiptNumber,
    timestamp,
    cashierRole: session.role,
    cashierName: session.displayName,
    cashierId: session.userId,
    items: saleItems,
    subtotal: totals.subtotal,
    taxEnabled,
    taxRate: taxEnabled ? taxRate : 0,
    taxAmount: totals.taxAmount,
    shippingMode,
    shippingCost: totals.shippingCost,
    total: totals.total,
    totalCost: totals.totalCost,
    paymentMode,
    paymentReference: paymentReference?.trim() || undefined,
  };

  return { updatedInventory, saleRecord, newlyLowStockItems };
}

export function generateReceiptNumber(isoTimestamp = new Date().toISOString()): string {
  const datePart = isoTimestamp.slice(2, 10).replace(/-/g, '');
  const randPart = Math.floor(1000 + Math.random() * 9000);
  return `CBR-${datePart}-${randPart}`;
}

export function filterSalesByPeriod(
  sales: SaleRecord[],
  period: SalesPeriod,
  referenceDate = new Date()
): SaleRecord[] {
  const refStartOfDay = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );

  return sales.filter((sale) => {
    const saleDate = new Date(sale.timestamp);
    if (Number.isNaN(saleDate.getTime())) return false;

    if (period === 'daily') {
      return (
        saleDate.getFullYear() === referenceDate.getFullYear() &&
        saleDate.getMonth() === referenceDate.getMonth() &&
        saleDate.getDate() === referenceDate.getDate()
      );
    }

    if (period === 'weekly') {
      const weekAgo = new Date(refStartOfDay);
      weekAgo.setDate(refStartOfDay.getDate() - 6);
      return saleDate >= weekAgo && saleDate <= endOfDay(referenceDate);
    }

    if (period === 'monthly') {
      return (
        saleDate.getFullYear() === referenceDate.getFullYear() &&
        saleDate.getMonth() === referenceDate.getMonth()
      );
    }

    return saleDate.getFullYear() === referenceDate.getFullYear();
  });
}

function endOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

export interface AdminSalesSummary {
  totalRevenue: number;
  totalSubtotal: number;
  totalTax: number;
  totalShipping: number;
  totalCost: number;
  totalProfit: number;
  profitMarginPct: number;
  transactionCount: number;
  itemsSold: number;
  paymentBreakdown: Record<PaymentMode, { count: number; amount: number }>;
}

export function computeAdminAnalytics(filteredSales: SaleRecord[]): AdminSalesSummary {
  const paymentBreakdown = PAYMENT_MODES.reduce((acc, mode) => {
    acc[mode] = { count: 0, amount: 0 };
    return acc;
  }, {} as Record<PaymentMode, { count: number; amount: number }>);

  let totalRevenue = 0;
  let totalSubtotal = 0;
  let totalTax = 0;
  let totalShipping = 0;
  let totalCost = 0;
  let itemsSold = 0;

  for (const sale of filteredSales) {
    totalRevenue += sale.total;
    totalSubtotal += sale.subtotal;
    totalTax += sale.taxAmount;
    totalShipping += sale.shippingCost ?? 0;
    totalCost += sale.totalCost;
    itemsSold += sale.items.reduce((sum, i) => sum + i.quantity, 0);

    const bucket = paymentBreakdown[sale.paymentMode];
    if (bucket) {
      bucket.count += 1;
      bucket.amount = roundCurrency(bucket.amount + sale.total);
    }
  }

  const totalProfit = roundCurrency(totalSubtotal - totalCost);
  const profitMarginPct =
    totalSubtotal > 0 ? Math.round((totalProfit / totalSubtotal) * 1000) / 10 : 0;

  return {
    totalRevenue: roundCurrency(totalRevenue),
    totalSubtotal: roundCurrency(totalSubtotal),
    totalTax: roundCurrency(totalTax),
    totalShipping: roundCurrency(totalShipping),
    totalCost: roundCurrency(totalCost),
    totalProfit,
    profitMarginPct,
    transactionCount: filteredSales.length,
    itemsSold,
    paymentBreakdown,
  };
}

export interface EmployeePersonalSummary {
  todayTotal: number;
  todayTransactions: number;
  weekTotal: number;
  weekTransactions: number;
}

export function computeEmployeePersonalSummary(
  allSales: SaleRecord[],
  employeeId: string,
  referenceDate = new Date()
): EmployeePersonalSummary {
  const ownSales = allSales.filter((s) => s.cashierId === employeeId);
  const todaySales = filterSalesByPeriod(ownSales, 'daily', referenceDate);
  const weekSales = filterSalesByPeriod(ownSales, 'weekly', referenceDate);

  return {
    todayTotal: roundCurrency(todaySales.reduce((sum, s) => sum + s.total, 0)),
    todayTransactions: todaySales.length,
    weekTotal: roundCurrency(weekSales.reduce((sum, s) => sum + s.total, 0)),
    weekTransactions: weekSales.length,
  };
}

export function generateSalesCsv(sales: SaleRecord[]): string {
  const headers = [
    'Receipt Number',
    'Date Time',
    'Cashier',
    'Role',
    'Items Summary',
    'Subtotal',
    'Tax',
    'Shipping Mode',
    'Shipping Cost',
    'Total Revenue',
    'Owner Cost',
    'Net Profit',
    'Payment Mode',
    'Payment Reference',
  ];

  const escapeCell = (val: string | number) => {
    const str = String(val);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = sales.map((s) => {
    const itemsSummary = s.items
      .map((i) => `${i.quantity}x ${i.name} ($${i.unitPrice.toFixed(2)})`)
      .join('; ');
    const profit = roundCurrency(s.subtotal - s.totalCost);
    const shipMode = s.shippingMode ?? 'included';
    const shipCost = s.shippingCost ?? 0;

    return [
      s.receiptNumber,
      s.timestamp,
      s.cashierName,
      s.cashierRole,
      itemsSummary,
      s.subtotal.toFixed(2),
      s.taxAmount.toFixed(2),
      shipMode === 'included' ? 'Included' : 'Manual',
      shipCost.toFixed(2),
      s.total.toFixed(2),
      s.totalCost.toFixed(2),
      profit.toFixed(2),
      s.paymentMode,
      s.paymentReference ?? '',
    ]
      .map(escapeCell)
      .join(',');
  });

  // Prepend UTF-8 BOM (\uFEFF) so Microsoft Excel opens it directly without character encoding artifacts
  return '\uFEFF' + [headers.map(escapeCell).join(','), ...rows].join('\n');
}

export function formatCurrency(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
