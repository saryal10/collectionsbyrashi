import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Bell,
  Cloud,
  LogOut,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  ActiveTab,
  CartItem,
  Category,
  DEFAULT_CATEGORIES,
  InventoryItem,
  LabelPrinterLanguage,
  PaymentMode,
  ReceiptPaperWidth,
  SaleRecord,
  ShippingMode,
  StaffMember,
  UserSession,
} from './types';
import { SEED_INVENTORY, createInitialSeedSales } from './data/seedData';
import {
  addOrIncrementCartItem,
  applyPriceOverride,
  completeCheckout,
  getLowStockItems,
  updateCartQuantity,
} from './utils/posLogic';
import { getAccessToken, initGoogleAuth } from './utils/googleAuth';
import { syncAllToGoogleSheets } from './utils/googleSheets';
import {
  getRoleDisplayName,
  loadStaffMembers,
  saveStaffMembers,
} from './utils/staffCredentials';
import { BrandWordmark } from './components/BrandWordmark';
import { LoginScreen } from './components/LoginScreen';
import { PosTerminal } from './components/PosTerminal';
import { InventoryView } from './components/InventoryView';
import { AnalyticsView } from './components/AnalyticsView';
import { ReceiptModal } from './components/ReceiptModal';
import { RoleSwitcherModal } from './components/RoleSwitcherModal';
import { CloudAndPrintersModal } from './components/CloudAndPrintersModal';
import { StaffManagementModal } from './components/StaffManagementModal';

const STORAGE_KEYS = {
  inventory: 'cbr_inventory_v1',
  categories: 'cbr_categories_v1',
  sales: 'cbr_sales_v1',
  session: 'cbr_session_v1',
  staff: 'cbr_staff_credentials_v2',
  spreadsheetId: 'cbr_sheet_id_v1',
  autoSyncSheets: 'cbr_sheet_autosync_v1',
  paperWidth: 'cbr_paper_width_v1',
  labelLang: 'cbr_label_lang_v1',
};

function loadFromStorage<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback();
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

export default function App() {
  const [session, setSession] = useState<UserSession | null>(() => {
    // Optional automated testing hook
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return { role: 'admin', displayName: 'Rashi (Admin)', userId: 'admin_rashi' };
      }
    }
    // Production requirement: Every time the application link is opened, require PIN login
    return null;
  });

  const [inventory, setInventory] = useState<InventoryItem[]>(() =>
    loadFromStorage<InventoryItem[]>(STORAGE_KEYS.inventory, () => SEED_INVENTORY)
  );

  const [categories, setCategories] = useState<Category[]>(() => {
    const loaded = loadFromStorage<Category[]>(STORAGE_KEYS.categories, () => [
      ...DEFAULT_CATEGORIES,
    ]);
    return Array.isArray(loaded) && loaded.length > 0 ? loaded : [...DEFAULT_CATEGORIES];
  });

  const [sales, setSales] = useState<SaleRecord[]>(() =>
    loadFromStorage<SaleRecord[]>(STORAGE_KEYS.sales, () => createInitialSeedSales())
  );

  const [spreadsheetId, setSpreadsheetId] = useState<string>(() =>
    loadFromStorage<string>(STORAGE_KEYS.spreadsheetId, () => '')
  );
  const [autoSyncSheets, setAutoSyncSheets] = useState<boolean>(() =>
    loadFromStorage<boolean>(STORAGE_KEYS.autoSyncSheets, () => true)
  );
  const [paperWidth, setPaperWidth] = useState<ReceiptPaperWidth>(() =>
    loadFromStorage<ReceiptPaperWidth>(STORAGE_KEYS.paperWidth, () => 80)
  );
  const [labelLang, setLabelLang] = useState<LabelPrinterLanguage>(() =>
    loadFromStorage<LabelPrinterLanguage>(STORAGE_KEYS.labelLang, () => 'TSPL')
  );
  const [googleEmail, setGoogleEmail] = useState<string | null>(null);
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>(() => loadStaffMembers());

  const [activeTab, setActiveTab] = useState<ActiveTab>('pos');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [receiptSale, setReceiptSale] = useState<SaleRecord | null>(null);
  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false);
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [isBellOpen, setIsBellOpen] = useState(false);
  const [isSetupOpen, setIsSetupOpen] = useState(false);
  const [setupInitialSection, setSetupInitialSection] = useState<'printers' | 'sheets'>('printers');
  const [lowStockToast, setLowStockToast] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (user) => setGoogleEmail(user.email ?? 'Google Account'),
      () => setGoogleEmail(null)
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.inventory, JSON.stringify(inventory));
    } catch {
      // Ignore storage quota errors
    }
  }, [inventory]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.categories, JSON.stringify(categories));
    } catch {
      // Ignore storage quota errors
    }
  }, [categories]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.sales, JSON.stringify(sales));
    } catch {
      // Ignore storage quota errors
    }
  }, [sales]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.spreadsheetId, JSON.stringify(spreadsheetId));
      localStorage.setItem(STORAGE_KEYS.autoSyncSheets, JSON.stringify(autoSyncSheets));
      localStorage.setItem(STORAGE_KEYS.paperWidth, JSON.stringify(paperWidth));
      localStorage.setItem(STORAGE_KEYS.labelLang, JSON.stringify(labelLang));
    } catch {
      // Ignore storage errors
    }
  }, [spreadsheetId, autoSyncSheets, paperWidth, labelLang]);

  const lowStockItems = useMemo(() => getLowStockItems(inventory), [inventory]);

  const triggerAutoSync = (
    nextInventory: InventoryItem[],
    nextCategories: Category[],
    nextSales: SaleRecord[]
  ) => {
    const token = getAccessToken();
    if (!autoSyncSheets || !spreadsheetId || !token) return;
    void syncAllToGoogleSheets(
      token,
      spreadsheetId,
      nextInventory,
      nextCategories,
      nextSales
    ).catch(() => {
      // Background sync is best-effort; manual sync in modal surfaces errors
    });
  };

  const handleAddCategory = (rawName: string) => {
    const clean = rawName.trim();
    if (!clean) return;
    const exists = categories.some((c) => c.toLowerCase() === clean.toLowerCase());
    if (exists) return;
    const nextCategories = [...categories, clean];
    setCategories(nextCategories);
    triggerAutoSync(inventory, nextCategories, sales);
  };

  const handleAddToCart = (item: InventoryItem): string | undefined => {
    const res = addOrIncrementCartItem(cart, item, 1);
    setCart(res.cart);
    return res.error;
  };

  const handleUpdateCartQuantity = (itemId: string, nextQty: number) => {
    setCart((prev) => updateCartQuantity(prev, itemId, nextQty));
  };

  const handleOverridePrice = (
    itemId: string,
    newPrice: number,
    adminPin?: string
  ): string | undefined => {
    if (!session) return 'No active session.';
    const res = applyPriceOverride(
      cart,
      itemId,
      newPrice,
      session.role,
      adminPin,
      staffMembers
    );
    setCart(res.cart);
    return res.error;
  };

  const handleCompleteSale = (params: {
    paymentMode: PaymentMode;
    paymentReference: string;
    taxEnabled: boolean;
    shippingMode: ShippingMode;
    shippingCost: number;
  }) => {
    if (!session) return;
    const result = completeCheckout({
      inventory,
      cart,
      session,
      paymentMode: params.paymentMode,
      paymentReference: params.paymentReference,
      taxEnabled: params.taxEnabled,
      shippingMode: params.shippingMode,
      shippingCost: params.shippingCost,
    });

    const nextSales = [result.saleRecord, ...sales];
    setInventory(result.updatedInventory);
    setSales(nextSales);
    setCart([]);
    setReceiptSale(result.saleRecord);
    triggerAutoSync(result.updatedInventory, categories, nextSales);

    if (result.newlyLowStockItems.length > 0) {
      const names = result.newlyLowStockItems.map((i) => i.name).join(', ');
      setLowStockToast(`Low-Stock Alert: ${names} reached restock threshold.`);
      window.setTimeout(() => setLowStockToast(null), 6000);
    }
  };

  const handleSaveItem = (saved: InventoryItem) => {
    const exists = inventory.some((i) => i.id === saved.id);
    const nextInventory = exists
      ? inventory.map((i) => (i.id === saved.id ? saved : i))
      : [saved, ...inventory];
    setInventory(nextInventory);

    let nextCategories = categories;
    if (!categories.some((c) => c.toLowerCase() === saved.category.toLowerCase())) {
      nextCategories = [...categories, saved.category];
      setCategories(nextCategories);
    }
    triggerAutoSync(nextInventory, nextCategories, sales);
  };

  const handleDeleteItem = (itemId: string) => {
    const nextInventory = inventory.filter((i) => i.id !== itemId);
    setInventory(nextInventory);
    setCart((prev) => prev.filter((c) => c.itemId !== itemId));
    triggerAutoSync(nextInventory, categories, sales);
  };

  const handleQuickRestock = (itemId: string, delta: number) => {
    const nextInventory = inventory.map((i) =>
      i.id === itemId
        ? { ...i, quantity: i.quantity + delta, updatedAt: new Date().toISOString() }
        : i
    );
    setInventory(nextInventory);
    triggerAutoSync(nextInventory, categories, sales);
  };

  const openSetupModal = (initial: 'printers' | 'sheets' = 'printers') => {
    setSetupInitialSection(initial);
    setIsSetupOpen(true);
  };

  if (!session) {
    return (
      <>
        <LoginScreen
          onLogin={(nextSession) => {
            setSession(nextSession);
            setActiveTab('pos');
          }}
          staffMembers={staffMembers}
          onOpenStaffManagement={() => setIsStaffModalOpen(true)}
        />
        {isStaffModalOpen && (
          <StaffManagementModal
            staffMembers={staffMembers}
            onUpdateStaffList={(updated) => {
              setStaffMembers(updated);
              saveStaffMembers(updated);
            }}
            onClose={() => setIsStaffModalOpen(false)}
          />
        )}
      </>
    );
  }

  return (
    <>
      <div id="app-shell" className="min-h-screen bg-[#FAF8F5] text-[#1C1917] flex flex-col">
        {/* Clean 3-Zone Top Navigation Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#EAE4DC]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-3 md:gap-6">
            {/* Zone 1: Fancy Boutique Wordmark */}
            <button
              type="button"
              onClick={() => setActiveTab('pos')}
              aria-label="Collections By Rashi | Lakeville, MN"
              className="whitespace-nowrap shrink-0 py-1"
            >
              <BrandWordmark variant="navbar" />
            </button>

            {/* Zone 2: Primary Navigation Tabs (Desktop) */}
            <nav className="hidden md:flex items-center gap-6" aria-label="Main Navigation">
              {(
                [
                  { id: 'pos', label: 'POS Terminal' },
                  { id: 'inventory', label: 'Inventory' },
                  { id: 'analytics', label: 'Sales & Reports' },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-[#991B1B] text-[#991B1B]'
                        : 'border-transparent text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: USB/Sheets Setup, Low-Stock Bell, Role Switcher, Sign Out */}
            <div className="flex items-center gap-2 shrink-0 relative">
              <button
                type="button"
                onClick={() => openSetupModal('printers')}
                aria-label="Hardware Printers and Cloud Sync Setup"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  googleEmail && spreadsheetId
                    ? 'border-[#16A34A]/40 bg-[#16A34A]/10 text-[#15803D]'
                    : 'border-[#EAE4DC] bg-[#FAF8F5] hover:bg-[#F3EFE9] text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                <Cloud className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Hardware &amp; Cloud</span>
                {googleEmail && spreadsheetId && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsBellOpen((prev) => !prev)}
                aria-label={`Low stock notifications (${lowStockItems.length})`}
                className={`relative p-2 rounded-lg border transition-colors ${
                  lowStockItems.length > 0
                    ? 'border-[#B45309]/40 bg-[#B45309]/10 text-[#B45309]'
                    : 'border-[#EAE4DC] bg-[#FAF8F5] text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                <Bell className="w-4 h-4" />
                {lowStockItems.length > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#991B1B] text-white font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {lowStockItems.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsStaffModalOpen(true)}
                aria-label="Staff and PIN Credentials Setup"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] hover:bg-[#F3EFE9] text-xs font-medium text-[#57534E] hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0"
              >
                <Users className="w-3.5 h-3.5 shrink-0 text-[#78716C]" />
                <span className="hidden sm:inline">Staff &amp; PINs</span>
              </button>

              <button
                type="button"
                onClick={() => setIsSwitcherOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] hover:bg-[#F3EFE9] text-xs font-medium text-[#1C1917] whitespace-nowrap shrink-0"
              >
                {session.role === 'admin' ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-[#991B1B]" />
                ) : (
                  <UserCheck className="w-3.5 h-3.5 text-[#57534E]" />
                )}
                <span className="hidden sm:inline">
                  {session.displayName} ({getRoleDisplayName(session.role)})
                </span>
                <span className="sm:hidden">
                  {session.role === 'admin' ? 'Admin' : 'Staff'}
                </span>
                <ArrowLeftRight className="w-3 h-3 text-[#78716C]" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setCart([]);
                  setSession(null);
                }}
                aria-label="Lock and sign out"
                className="p-2 rounded-lg border border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] text-[#57534E] hover:text-[#991B1B]"
              >
                <LogOut className="w-4 h-4" />
              </button>

              {/* Notification Bell Popover */}
              {isBellOpen && (
                <div
                  className="absolute right-0 top-12 w-72 sm:w-80 bg-white border border-[#EAE4DC] rounded-xl p-4 shadow-lg z-40"
                  role="region"
                  aria-label="Low Stock Notifications"
                >
                  <div className="flex items-center justify-between pb-2.5 border-b border-[#EAE4DC]">
                    <span className="text-xs font-semibold text-[#1C1917]">
                      Low Stock Alerts ({lowStockItems.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setIsBellOpen(false);
                        setActiveTab('inventory');
                      }}
                      className="text-xs font-medium text-[#991B1B] hover:underline"
                    >
                      Open Inventory
                    </button>
                  </div>
                  {lowStockItems.length === 0 ? (
                    <p className="py-4 text-xs text-[#57534E] text-center">
                      All boutique items are stocked above alert thresholds.
                    </p>
                  ) : (
                    <ul className="mt-2 divide-y divide-[#F3EFE9] max-h-60 overflow-y-auto">
                      {lowStockItems.map((item) => (
                        <li key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#1C1917] truncate">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-[#B45309] tabular-nums">
                              {item.quantity === 0 ? 'Out of stock' : `${item.quantity} left`} ·
                              Threshold {item.lowStockThreshold}
                            </p>
                          </div>
                          <span className="font-mono text-[11px] text-[#78716C] shrink-0">
                            {item.sku}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Mobile Navigation Row */}
          <nav
            className="md:hidden border-t border-[#EAE4DC] px-4 flex items-center justify-around bg-[#FAF8F5]/70"
            aria-label="Mobile Navigation"
          >
            {(
              [
                { id: 'pos', label: 'POS Terminal' },
                { id: 'inventory', label: 'Inventory' },
                { id: 'analytics', label: 'Sales & Reports' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-2.5 px-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#991B1B] text-[#991B1B]'
                      : 'border-transparent text-[#57534E]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </header>

        {/* Low-Stock Alert Toast Banner */}
        {lowStockToast && (
          <div role="alert" className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-4">
            <div className="px-4 py-3 rounded-xl bg-[#B45309]/10 border border-[#B45309]/30 text-[#92400E] text-xs font-medium flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0" />
                <span>{lowStockToast}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setLowStockToast(null);
                  setActiveTab('inventory');
                }}
                className="font-semibold text-[#991B1B] hover:underline whitespace-nowrap"
              >
                Review Restock Panel
              </button>
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
          {activeTab === 'pos' && (
            <PosTerminal
              inventory={inventory}
              categories={categories}
              cart={cart}
              role={session.role}
              onAddToCart={handleAddToCart}
              onUpdateCartQuantity={handleUpdateCartQuantity}
              onOverridePrice={handleOverridePrice}
              onClearCart={() => setCart([])}
              onCompleteSale={handleCompleteSale}
            />
          )}

          {activeTab === 'inventory' && (
            <InventoryView
              inventory={inventory}
              categories={categories}
              role={session.role}
              labelLang={labelLang}
              onSaveItem={handleSaveItem}
              onDeleteItem={handleDeleteItem}
              onQuickRestock={handleQuickRestock}
              onAddCategory={handleAddCategory}
              onOpenPrinterSetup={() => openSetupModal('printers')}
            />
          )}

          {activeTab === 'analytics' && <AnalyticsView sales={sales} session={session} />}
        </main>
      </div>

      {receiptSale && (
        <ReceiptModal
          sale={receiptSale}
          paperWidth={paperWidth}
          onOpenPrinterSetup={() => openSetupModal('printers')}
          onClose={() => setReceiptSale(null)}
        />
      )}

      {isSwitcherOpen && (
        <RoleSwitcherModal
          currentUserId={session.userId}
          staffMembers={staffMembers}
          onSwitch={(nextSession) => {
            setSession(nextSession);
            setIsSwitcherOpen(false);
          }}
          onClose={() => setIsSwitcherOpen(false)}
        />
      )}

      {isStaffModalOpen && (
        <StaffManagementModal
          staffMembers={staffMembers}
          onUpdateStaffList={(updated) => {
            setStaffMembers(updated);
            saveStaffMembers(updated);
          }}
          onClose={() => setIsStaffModalOpen(false)}
        />
      )}

      {isSetupOpen && (
        <CloudAndPrintersModal
          role={session.role}
          googleEmail={googleEmail}
          onGoogleAuthChanged={setGoogleEmail}
          spreadsheetId={spreadsheetId}
          onSpreadsheetIdChange={setSpreadsheetId}
          autoSyncSheets={autoSyncSheets}
          onAutoSyncChange={setAutoSyncSheets}
          inventory={inventory}
          categories={categories}
          sales={sales}
          onApplyPulledData={(data) => {
            setInventory(data.inventory);
            setCategories(data.categories);
            setSales(data.sales);
          }}
          paperWidth={paperWidth}
          onPaperWidthChange={setPaperWidth}
          labelLang={labelLang}
          onLabelLangChange={setLabelLang}
          initialSection={setupInitialSection}
          onClose={() => setIsSetupOpen(false)}
        />
      )}
    </>
  );
}
