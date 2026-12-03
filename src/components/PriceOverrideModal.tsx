import React, { useState } from 'react';
import { Lock, ShieldCheck, X } from 'lucide-react';
import { CartItem, Role } from '../types';
import { formatCurrency } from '../utils/posLogic';

interface PriceOverrideModalProps {
  item: CartItem;
  role: Role;
  onConfirm: (itemId: string, newPrice: number, overridePin?: string) => string | undefined;
  onClose: () => void;
}

export const PriceOverrideModal: React.FC<PriceOverrideModalProps> = ({
  item,
  role,
  onConfirm,
  onClose,
}) => {
  const [priceInput, setPriceInput] = useState(item.unitPrice.toFixed(2));
  const [overridePin, setOverridePin] = useState('');
  const [error, setError] = useState('');

  const isManagement = role === 'admin' || role === 'manager';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(priceInput);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setError('Enter a valid non-negative price.');
      return;
    }

    const err = onConfirm(item.itemId, parsed, isManagement ? undefined : overridePin);
    if (err) {
      setError(err);
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="override-price-title"
    >
      <div className="w-full max-w-md bg-white border border-[#EAE4DC] rounded-2xl shadow-xl p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#991B1B]/10 text-[#991B1B] flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 id="override-price-title" className="text-base font-semibold text-[#1C1917]">
                Override Unit Price
              </h3>
              <p className="text-xs text-[#57534E]">
                Collections By Rashi · Lakeville, MN
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close price override dialog"
            className="p-1.5 rounded-lg text-[#57534E] hover:bg-[#FAF8F5]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 p-3 rounded-xl bg-[#FAF8F5] border border-[#EAE4DC]">
          <p className="text-xs font-semibold text-[#1C1917] truncate">{item.name}</p>
          <div className="flex items-center justify-between text-xs text-[#57534E] mt-1">
            <span>Standard Retail Price:</span>
            <span className="font-mono font-semibold text-[#1C1917]">
              {formatCurrency(item.originalPrice)}
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="override-price-input"
              className="block text-xs font-semibold text-[#1C1917] mb-1.5"
            >
              New Override Unit Price ($)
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
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4DC] bg-[#FAF8F5] font-mono text-base tabular-nums text-[#1C1917] focus:outline-none focus:border-[#991B1B] focus:bg-white"
              autoFocus
            />
          </div>

          {!isManagement && (
            <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#EAE4DC] space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#991B1B]">
                <Lock className="w-3.5 h-3.5" />
                <span>Manager or Admin Approval Required</span>
              </div>
              <label
                htmlFor="override-auth-pin"
                className="block text-xs text-[#57534E]"
              >
                Enter authorized Admin or Store Manager PIN:
              </label>
              <input
                id="override-auth-pin"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={overridePin}
                onChange={(e) => {
                  setError('');
                  setOverridePin(e.target.value.replace(/\D/g, ''));
                }}
                placeholder="Enter authorized PIN"
                className="w-full px-3.5 py-2 rounded-xl border border-[#EAE4DC] bg-white font-mono text-sm tracking-widest focus:outline-none focus:border-[#991B1B]"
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
              className="py-2 px-4 rounded-xl border border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] text-xs font-medium text-[#57534E]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="py-2 px-4 rounded-xl bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-semibold"
            >
              Apply Price Override
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
