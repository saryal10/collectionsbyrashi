import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Barcode,
  Camera,
  CheckCircle2,
  CreditCard,
  Minus,
  PencilLine,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  Truck,
} from 'lucide-react';
import {
  CartItem,
  Category,
  InventoryItem,
  PaymentMode,
  PAYMENT_MODES,
  Role,
  ShippingMode,
} from '../types';
import {
  calculateCartTotals,
  DEFAULT_TAX_RATE,
  findItemByScanQuery,
  formatCurrency,
} from '../utils/posLogic';
import { playScanBeep } from '../utils/sound';
import { ProductImage } from './ProductImage';
import { PriceOverrideModal } from './PriceOverrideModal';
import { CameraScannerModal } from './CameraScannerModal';

interface PosTerminalProps {
  inventory: InventoryItem[];
  categories: Category[];
  cart: CartItem[];
  role: Role;
  onAddToCart: (item: InventoryItem) => string | undefined;
  onUpdateCartQuantity: (itemId: string, nextQty: number) => void;
  onOverridePrice: (itemId: string, newPrice: number, adminPin?: string) => string | undefined;
  onClearCart: () => void;
  onCompleteSale: (params: {
    paymentMode: PaymentMode;
    paymentReference: string;
    taxEnabled: boolean;
    shippingMode: ShippingMode;
    shippingCost: number;
  }) => void;
}

export const PosTerminal: React.FC<PosTerminalProps> = ({
  inventory,
  categories,
  cart,
  role,
  onAddToCart,
  onUpdateCartQuantity,
  onOverridePrice,
  onClearCart,
  onCompleteSale,
}) => {
  const [scanInput, setScanInput] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | Category>('All');
  const [taxEnabled, setTaxEnabled] = useState(true);
  const [shippingMode, setShippingMode] = useState<ShippingMode>('included');
  const [manualShippingInput, setManualShippingInput] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Zelle');
  const [paymentReference, setPaymentReference] = useState('');
  const [scanFeedback, setScanFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [overrideTarget, setOverrideTarget] = useState<CartItem | null>(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);

  const scanInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    scanInputRef.current?.focus();
  }, []);

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setScanFeedback({ type, message });
    window.setTimeout(() => {
      setScanFeedback((prev) => (prev?.message === message ? null : prev));
    }, 2600);
  };

  const handleProductAdd = (item: InventoryItem) => {
    const err = onAddToCart(item);
    if (err) {
      playScanBeep('error');
      showFeedback('error', err);
    } else {
      playScanBeep('scan');
      showFeedback('success', `Added ${item.name} (${formatCurrency(item.retailPrice)})`);
    }
  };

  const filteredProducts = useMemo(() => {
    const q = scanInput.trim().toLowerCase();
    return inventory.filter((item) => {
      const catMatch = selectedCategory === 'All' || item.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.barcode.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [inventory, selectedCategory, scanInput]);

  const handleScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = scanInput.trim();
    if (!q) return;

    // 1. Exact barcode or SKU match
    const exactMatch = findItemByScanQuery(inventory, q);
    if (exactMatch) {
      handleProductAdd(exactMatch);
      setScanInput('');
      scanInputRef.current?.focus();
      return;
    }

    // 2. Single search match
    if (filteredProducts.length === 1) {
      handleProductAdd(filteredProducts[0]);
      setScanInput('');
      scanInputRef.current?.focus();
      return;
    }

    playScanBeep('error');
    showFeedback('error', `No exact barcode or SKU found for "${q}".`);
  };

  const parsedManualShipping = useMemo(() => {
    const n = Number(manualShippingInput);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }, [manualShippingInput]);

  const totals = useMemo(
    () =>
      calculateCartTotals(
        cart,
        taxEnabled,
        DEFAULT_TAX_RATE,
        shippingMode,
        parsedManualShipping
      ),
    [cart, taxEnabled, shippingMode, parsedManualShipping]
  );

  const handleCheckoutSubmit = () => {
    if (cart.length === 0) return;
    playScanBeep('success');
    onCompleteSale({
      paymentMode,
      paymentReference,
      taxEnabled,
      shippingMode,
      shippingCost: totals.shippingCost,
    });
    setPaymentReference('');
    setShippingMode('included');
    setManualShippingInput('');
    scanInputRef.current?.focus();
  };

  const handleCameraCodeDetected = (
    code: string
  ): { matched: boolean; message: string } => {
    const exactMatch = findItemByScanQuery(inventory, code);
    if (!exactMatch) {
      playScanBeep('error');
      const message = `Scanned "${code}" — not found in boutique inventory.`;
      showFeedback('error', message);
      return { matched: false, message };
    }

    const err = onAddToCart(exactMatch);
    if (err) {
      playScanBeep('error');
      showFeedback('error', err);
      return { matched: false, message: err };
    }

    playScanBeep('scan');
    const message = `Added ${exactMatch.name} (${formatCurrency(exactMatch.retailPrice)})`;
    showFeedback('success', message);
    return { matched: true, message };
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Left 7 Columns: Scanner Bar + Product Grid */}
      <div className="lg:col-span-7 xl:col-span-8 space-y-5">
        {/* Prominent Barcode Scanner (BCR + Camera) / Search Input */}
        <div className="bg-white border border-[#EAE4DC] rounded-xl p-4">
          <form onSubmit={handleScanSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Barcode className="w-4 h-4 text-[#991B1B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={scanInputRef}
                id="pos-scan-input"
                type="text"
                value={scanInput}
                onChange={(e) => setScanInput(e.target.value)}
                placeholder="Scan with BCR or Search Item (SKU, Name, or Barcode)..."
                aria-label="Scan Barcode with BCR or Search Item"
                className="w-full pl-10 pr-9 py-2.5 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] text-sm text-[#1C1917] placeholder:text-[#78716C] focus:outline-none focus:border-[#991B1B] focus:bg-white"
                autoFocus
              />
              <Search className="w-4 h-4 text-[#78716C] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                className="flex-1 sm:flex-none py-2.5 px-4 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
              >
                BCR Add
              </button>
              <button
                type="button"
                onClick={() => setIsCameraOpen(true)}
                aria-label="Scan barcode with cell phone camera"
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-lg border border-[#991B1B]/35 bg-[#991B1B]/5 hover:bg-[#991B1B]/10 text-[#991B1B] text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
              >
                <Camera className="w-4 h-4" />
                <span>Camera Scan</span>
              </button>
            </div>
          </form>

          {scanFeedback && (
            <div
              role="status"
              className={`mt-2.5 px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2 ${
                scanFeedback.type === 'success'
                  ? 'bg-[#16A34A]/10 text-[#15803D]'
                  : 'bg-[#991B1B]/10 text-[#991B1B]'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{scanFeedback.message}</span>
            </div>
          )}

          {/* Category Filter Tabs */}
          <div className="mt-3 pt-3 border-t border-[#EAE4DC] flex flex-wrap items-center gap-1.5">
            {(['All', ...categories] as const).map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#991B1B] text-white'
                      : 'bg-[#FAF8F5] text-[#57534E] hover:bg-[#F3EFE9] hover:text-[#1C1917]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        {/* Visual Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="bg-white border border-[#EAE4DC] rounded-xl p-10 text-center">
            <p className="text-sm font-medium text-[#1C1917]">No matching boutique items found</p>
            <p className="text-xs text-[#57534E] mt-1">
              Clear your search filter or switch categories to view items.
            </p>
            <button
              type="button"
              onClick={() => {
                setScanInput('');
                setSelectedCategory('All');
              }}
              className="mt-4 py-2 px-4 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] text-xs font-medium text-[#1C1917] hover:bg-[#F3EFE9]"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredProducts.map((item) => {
              const outOfStock = item.quantity <= 0;
              const isLow = item.quantity > 0 && item.quantity <= item.lowStockThreshold;

              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={outOfStock}
                  onClick={() => handleProductAdd(item)}
                  className={`group text-left bg-white border rounded-xl overflow-hidden transition-all flex flex-col ${
                    outOfStock
                      ? 'border-[#EAE4DC] opacity-60 cursor-not-allowed'
                      : 'border-[#EAE4DC] hover:border-[#991B1B]/60 hover:-translate-y-0.5'
                  }`}
                >
                  <div className="aspect-[4/3] w-full bg-[#F3EFE9] overflow-hidden">
                    <ProductImage
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                    />
                  </div>
                  <div className="p-3.5 flex-1 flex flex-col justify-between">
                    <div>
                      <p className="text-[11px] text-[#78716C] truncate">
                        {item.category} · <span className="font-mono">{item.sku}</span>
                      </p>
                      <h3 className="mt-1 text-sm font-semibold text-[#1C1917] leading-snug line-clamp-2">
                        {item.name}
                      </h3>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-[#F3EFE9] flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-semibold text-[#1C1917] tabular-nums">
                        {formatCurrency(item.retailPrice)}
                      </span>
                      <span
                        className={`text-xs font-medium tabular-nums ${
                          outOfStock
                            ? 'text-[#991B1B]'
                            : isLow
                              ? 'text-[#B45309]'
                              : 'text-[#57534E]'
                        }`}
                      >
                        {outOfStock
                          ? 'Out of stock'
                          : isLow
                            ? `Low: ${item.quantity} left`
                            : `${item.quantity} in stock`}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right 5 Columns: Active Cart & Payment Terminal */}
      <div className="lg:col-span-5 xl:col-span-4 bg-white border border-[#EAE4DC] rounded-xl p-5 lg:sticky lg:top-20">
        <div className="flex items-center justify-between pb-3.5 border-b border-[#EAE4DC]">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[#991B1B]" />
            <h2 className="text-base font-semibold text-[#1C1917]">
              Checkout Cart ({totals.itemCount})
            </h2>
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={onClearCart}
              className="text-xs font-medium text-[#57534E] hover:text-[#991B1B]"
            >
              Clear All
            </button>
          )}
        </div>

        {/* Cart Line Items */}
        {cart.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm font-medium text-[#57534E]">Cart is empty</p>
            <p className="text-xs text-[#78716C] mt-1">
              Scan a barcode or click any boutique item to start a sale.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#F3EFE9] max-h-[340px] overflow-y-auto pr-1">
            {cart.map((item) => (
              <div key={item.itemId} className="py-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#1C1917] leading-snug">
                      {item.name}
                    </p>
                    <p className="font-mono text-xs text-[#78716C] tabular-nums mt-0.5">
                      {formatCurrency(item.unitPrice)} each
                      {item.priceOverridden && (
                        <span className="text-[#B45309] ml-1.5">
                          (Overridden from {formatCurrency(item.originalPrice)})
                        </span>
                      )}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-semibold text-[#1C1917] tabular-nums shrink-0">
                    {formatCurrency(item.unitPrice * item.quantity)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center border border-[#EAE4DC] rounded-lg bg-[#FAF8F5]">
                    <button
                      type="button"
                      onClick={() => onUpdateCartQuantity(item.itemId, item.quantity - 1)}
                      aria-label={`Decrease quantity of ${item.name}`}
                      className="p-1.5 text-[#57534E] hover:text-[#1C1917]"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-2.5 font-mono text-xs font-medium tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      disabled={item.quantity >= item.maxStock}
                      onClick={() => onUpdateCartQuantity(item.itemId, item.quantity + 1)}
                      aria-label={`Increase quantity of ${item.name}`}
                      className="p-1.5 text-[#57534E] hover:text-[#1C1917] disabled:opacity-40"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setOverrideTarget(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] text-xs font-medium text-[#57534E] hover:text-[#991B1B] whitespace-nowrap"
                    >
                      <PencilLine className="w-3 h-3" />
                      <span>Override Price</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateCartQuantity(item.itemId, 0)}
                      aria-label={`Remove ${item.name} from cart`}
                      className="p-1.5 rounded-md text-[#78716C] hover:text-[#991B1B] hover:bg-[#FAF8F5]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Totals, Tax & Shipping Options */}
        <div className="mt-4 pt-4 border-t border-[#EAE4DC] space-y-2.5 text-sm">
          <div className="flex items-center justify-between text-[#57534E]">
            <span>Subtotal</span>
            <span className="font-mono tabular-nums text-[#1C1917]">
              {formatCurrency(totals.subtotal)}
            </span>
          </div>

          <div className="flex items-center justify-between text-[#57534E]">
            <label htmlFor="pos-tax-toggle" className="inline-flex items-center gap-2 cursor-pointer">
              <input
                id="pos-tax-toggle"
                type="checkbox"
                checked={taxEnabled}
                onChange={(e) => setTaxEnabled(e.target.checked)}
                className="rounded border-[#D6CFC5] text-[#991B1B] focus:ring-[#991B1B]"
              />
              <span>Sales Tax (8.25%)</span>
            </label>
            <span className="font-mono tabular-nums text-[#1C1917]">
              {formatCurrency(totals.taxAmount)}
            </span>
          </div>

          {/* Shipping Selector: Included vs Manual */}
          <div className="pt-1 space-y-2">
            <div className="flex items-center justify-between gap-2 text-[#57534E]">
              <span className="inline-flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#991B1B]" />
                <span>Shipping</span>
              </span>
              <span className="font-mono tabular-nums text-[#1C1917]">
                {shippingMode === 'included'
                  ? 'Included ($0.00)'
                  : formatCurrency(totals.shippingCost)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Shipping option">
              <button
                type="button"
                onClick={() => setShippingMode('included')}
                className={`py-1.5 px-2.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                  shippingMode === 'included'
                    ? 'border-[#991B1B] bg-[#991B1B] text-white'
                    : 'border-[#EAE4DC] bg-[#FAF8F5] text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Included ($0.00)
              </button>
              <button
                type="button"
                onClick={() => setShippingMode('manual')}
                className={`py-1.5 px-2.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                  shippingMode === 'manual'
                    ? 'border-[#991B1B] bg-[#991B1B] text-white'
                    : 'border-[#EAE4DC] bg-[#FAF8F5] text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Enter Shipping ($)
              </button>
            </div>

            {shippingMode === 'manual' && (
              <div className="flex items-center gap-2">
                <label htmlFor="pos-shipping-input" className="text-xs text-[#57534E] whitespace-nowrap">
                  Shipping Cost ($)
                </label>
                <input
                  id="pos-shipping-input"
                  type="number"
                  min="0"
                  step="0.01"
                  value={manualShippingInput}
                  onChange={(e) => setManualShippingInput(e.target.value)}
                  placeholder="0.00"
                  className="flex-1 px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] font-mono text-xs tabular-nums text-right focus:outline-none focus:border-[#991B1B] focus:bg-white"
                />
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-lg font-semibold text-[#1C1917] pt-2 border-t border-[#EAE4DC]">
            <span>Total</span>
            <span className="font-mono tabular-nums">{formatCurrency(totals.total)}</span>
          </div>
        </div>

        {/* Payment Mode Selection */}
        <div className="mt-5 pt-4 border-t border-[#EAE4DC] space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#57534E]">
            <CreditCard className="w-3.5 h-3.5 text-[#991B1B]" />
            <span>Payment Mode</span>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-3 gap-1.5">
            {PAYMENT_MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPaymentMode(mode)}
                className={`py-2 px-2.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                  paymentMode === mode
                    ? 'border-[#991B1B] bg-[#991B1B] text-white'
                    : 'border-[#EAE4DC] bg-[#FAF8F5] text-[#1C1917] hover:bg-[#F3EFE9]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <div>
            <label
              htmlFor="pos-payment-ref"
              className="block text-xs font-medium text-[#57534E] mb-1"
            >
              Payment Reference / Handle (Optional)
            </label>
            <input
              id="pos-payment-ref"
              type="text"
              value={paymentReference}
              onChange={(e) => setPaymentReference(e.target.value)}
              placeholder={`e.g. @handle or ${paymentMode} confirmation #`}
              className="w-full px-3 py-2 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] text-xs focus:outline-none focus:border-[#991B1B] focus:bg-white"
            />
          </div>

          <button
            type="button"
            disabled={cart.length === 0}
            onClick={handleCheckoutSubmit}
            className="w-full py-3 px-4 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] disabled:bg-[#D6CFC5] disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors whitespace-nowrap"
          >
            Complete Transaction · {formatCurrency(totals.total)}
          </button>
        </div>
      </div>

      {overrideTarget && (
        <PriceOverrideModal
          item={overrideTarget}
          role={role}
          onConfirm={onOverridePrice}
          onClose={() => setOverrideTarget(null)}
        />
      )}

      {isCameraOpen && (
        <CameraScannerModal
          onCodeDetected={handleCameraCodeDetected}
          onClose={() => {
            setIsCameraOpen(false);
            scanInputRef.current?.focus();
          }}
        />
      )}
    </div>
  );
};
