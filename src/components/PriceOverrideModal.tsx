import React, { useState } from 'react';
import { Lock, X } from 'lucide-react';
import { CartItem, Role } from '../types';
import { formatCurrency } from '../utils/posLogic';

interface PriceOverrideModalProps {
  item: CartItem;
  role: Role;
  onConfirm: (itemId: string, newPrice: number, adminPin?: string) => string | undefined;
  onClose: () => void;
}

export const PriceOverrideModal: React.FC<PriceOverrideModalProps> = ({
  item,
  role,
  onConfirm,
  onClose,
}) => {
  const [priceInput, setPriceInput] = useState(item.unitPrice.toFixed(2));
  const [adminPin, setAdminPin] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(priceInput);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setError('Enter a valid non-negative price.');
      return;
    }

    const err = onConfirm(item.itemId, parsed, role === 'admin' ? undefined : adminPin);
    if (err) {
      setError(err);
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="override-price-title"
    >
      <div className="w-full max-w-md bg-white border border-[#EAE4DC] rounded-xl p-6">
        <div className="flex items-center justify-between">
          <h3 id="override-price-title" className="text-lg font-semibold text-[#1C1917]">
            Override Unit Price
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close price override dialog"
            className="p-1.5 rounded-lg text-[#57534E] hover:bg-[#FAF8F5]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#57534E] mt-1">
          {item.name} · Standard Retail{' '}
          <span className="font-mono tabular-nums text-[#1C1917]">
            {formatCurrency(item.originalPrice)}
          </span>
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="override-price-input"
              className="block text-xs font-medium text-[#57534E] mb-1"
            >
              New Unit Price ($)
            </label>
            <input
              id="override-price-input"
              type="number"
              step="0.01"
              min="0"
              value={priceInput}
              onChange={(e) => {
                setError('');
                setPriceInput(e.target.value);
              }}
              className="w-full px-3.5 py-2 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] font-mono text-sm tabular-nums focus:outline-none focus:border-[#991B1B] focus:bg-white"
              autoFocus
            />
          </div>

          {role !== 'admin' && (
            <div className="p-3.5 rounded-lg bg-[#FAF8F5] border border-[#EAE4DC]">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#991B1B] mb-1.5">
                <Lock className="w-3.5 h-3.5" />
                <span>Admin Authorization Required</span>
              </div>
              <label
                htmlFor="override-admin-pin"
                className="block text-xs text-[#57534E] mb-1.5"
              >
                Enter Admin PIN (1234) to authorize price change
              </label>
              <input
                id="override-admin-pin"
                type="password"
                inputMode="numeric"
                value={adminPin}
                onChange={(e) => {
                  setError('');
                  setAdminPin(e.target.value);
                }}
                placeholder="Admin PIN"
                className="w-full px-3 py-2 rounded-lg border border-[#EAE4DC] bg-white font-mono text-sm focus:outline-none focus:border-[#991B1B]"
              />
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs font-medium text-[#991B1B]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="py-2 px-4 rounded-lg border border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] text-sm font-medium text-[#57534E] whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="py-2 px-4 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-sm font-semibold whitespace-nowrap"
            >
              Apply Override
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
