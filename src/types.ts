export type Role = 'admin' | 'manager' | 'employee';

export interface StaffMember {
  id: string;
  name: string;
  role: Role;
  pin: string; // 4 to 6 digit numeric PIN
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export type Category = string;

export const DEFAULT_CATEGORIES: string[] = [
  'Nepali Clothing',
  'Pashmina & Shawls',
  'Handicrafts',
  'Singing Bowls',
  'Jewelry',
];

export type PaymentMode = 'Zelle' | 'Venmo' | 'PayPal' | 'CashApp' | 'Cash';

export const PAYMENT_MODES: PaymentMode[] = [
  'Zelle',
  'Venmo',
  'PayPal',
  'CashApp',
  'Cash',
];

export type SalesPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface UserSession {
  role: Role;
  displayName: string;
  userId: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: Category;
  sku: string;
  barcode: string;
  retailPrice: number;
  costPrice: number;
  quantity: number;
  lowStockThreshold: number;
  imageUrl?: string;
  updatedAt: string;
}

export interface CartItem {
  itemId: string;
  name: string;
  category: Category;
  sku: string;
  barcode: string;
  originalPrice: number;
  unitPrice: number;
  costPrice: number;
  quantity: number;
  maxStock: number;
  priceOverridden: boolean;
  overrideAuthorizedBy?: Role;
  imageUrl?: string;
}

export interface SaleLineItem {
  itemId: string;
  name: string;
  category: Category;
  sku: string;
  quantity: number;
  unitPrice: number;
  originalPrice: number;
  costPrice: number;
  priceOverridden: boolean;
}

export type ShippingMode = 'included' | 'manual';

export interface SaleRecord {
  id: string;
  receiptNumber: string;
  timestamp: string;
  cashierRole: Role;
  cashierName: string;
  cashierId: string;
  items: SaleLineItem[];
  subtotal: number;
  taxEnabled: boolean;
  taxRate: number;
  taxAmount: number;
  shippingMode?: ShippingMode;
  shippingCost?: number;
  total: number;
  totalCost: number;
  paymentMode: PaymentMode;
  paymentReference?: string;
}

export type ActiveTab = 'pos' | 'inventory' | 'analytics';

export type ReceiptPaperWidth = 58 | 80;
export type LabelPrinterLanguage = 'TSPL' | 'ZPL';
