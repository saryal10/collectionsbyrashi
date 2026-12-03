import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Barcode,
  Edit3,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { Category, InventoryItem, LabelPrinterLanguage, Role } from '../types';
import {
  canModifyInventory,
  canViewCostAndProfit,
  formatCurrency,
  getLowStockItems,
} from '../utils/posLogic';
import { downloadInventoryExcelCsv } from '../utils/googleSheets';
import { BarcodeSvg } from './BarcodeSvg';
import { ProductImage } from './ProductImage';
import { ItemFormModal } from './ItemFormModal';
import { BarcodeLabelModal } from './BarcodeLabelModal';

interface InventoryViewProps {
  inventory: InventoryItem[];
  categories: Category[];
  role: Role;
  labelLang: LabelPrinterLanguage;
  onSaveItem: (item: InventoryItem) => void;
  onDeleteItem: (itemId: string) => void;
  onQuickRestock: (itemId: string, delta: number) => void;
  onAddCategory: (newCategory: string) => void;
  onOpenPrinterSetup: () => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  inventory,
  categories,
  role,
  labelLang,
  onSaveItem,
  onDeleteItem,
  onQuickRestock,
  onAddCategory,
  onOpenPrinterSetup,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | Category>('All');
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);

  const [editingItem, setEditingItem] = useState<InventoryItem | undefined>(undefined);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [labelItem, setLabelItem] = useState<InventoryItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const isAdmin = canModifyInventory(role);
  const showCosts = canViewCostAndProfit(role);

  const lowStockItems = useMemo(() => getLowStockItems(inventory), [inventory]);

  const filteredInventory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (showLowStockOnly && item.quantity > item.lowStockThreshold) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.barcode.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [inventory, categoryFilter, showLowStockOnly, search]);

  return (
    <div className="space-y-6">
      {/* Low Stock / Restock Needed Panel */}
      {lowStockItems.length > 0 && (
        <section
          aria-label="Low Stock / Restock Needed"
          className="bg-white border border-[#D97706]/40 rounded-xl p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EAE4DC]">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#B45309]" />
              <h2 className="text-base font-semibold text-[#1C1917]">
                Low Stock / Restock Needed ({lowStockItems.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowLowStockOnly((prev) => !prev)}
              className="text-xs font-medium text-[#991B1B] hover:underline"
            >
              {showLowStockOnly ? 'Show All Inventory' : 'Filter Table to Low Stock'}
            </button>
          </div>

          <div className="mt-3 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {lowStockItems.map((item) => {
              const outOfStock = item.quantity === 0;
              return (
                <div
                  key={item.id}
                  className={`p-3.5 rounded-lg flex items-center justify-between gap-3 ${
                    outOfStock ? 'bg-[#991B1B]/8' : 'bg-[#B45309]/8'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1C1917] truncate">{item.name}</p>
                    <p
                      className={`text-xs font-medium mt-0.5 tabular-nums ${
                        outOfStock ? 'text-[#991B1B]' : 'text-[#B45309]'
                      }`}
                    >
                      {outOfStock ? 'Out of stock' : 'Low stock'} · {item.quantity} left (Alert at{' '}
                      {item.lowStockThreshold})
                    </p>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => onQuickRestock(item.id, 5)}
                      className="px-2.5 py-1.5 rounded-md bg-white border border-[#EAE4DC] hover:border-[#991B1B] text-xs font-semibold text-[#1C1917] whitespace-nowrap shrink-0"
                    >
                      +5 Stock
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Inventory Controls Toolbar */}
      <div className="bg-white border border-[#EAE4DC] rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search inventory by name, SKU, or barcode..."
              aria-label="Search inventory"
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] text-sm focus:outline-none focus:border-[#991B1B] focus:bg-white"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'All' | Category)}
            aria-label="Filter by category"
            className="px-3 py-2 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] text-sm text-[#1C1917] focus:outline-none focus:border-[#991B1B]"
          >
            <option value="All">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowLowStockOnly((prev) => !prev)}
            className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
              showLowStockOnly
                ? 'border-[#B45309] bg-[#B45309]/10 text-[#B45309]'
                : 'border-[#EAE4DC] bg-[#FAF8F5] text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            Low Stock Only ({lowStockItems.length})
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => downloadInventoryExcelCsv(inventory, isAdmin)}
            className="inline-flex items-center justify-center gap-1.5 py-2 px-3.5 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] hover:bg-[#F3EFE9] text-[#1C1917] text-xs font-semibold whitespace-nowrap"
            title="Download full inventory formatted for Microsoft Excel (.csv)"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#16A34A]" />
            <span>Export to Excel</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setIsAddOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-sm font-semibold whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Item</span>
            </button>
          )}
        </div>
      </div>

      {/* Inventory Table */}
      <div className="bg-white border border-[#EAE4DC] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#EAE4DC] bg-[#FAF8F5] text-xs font-semibold text-[#57534E]">
                <th className="py-3 px-4">Item</th>
                <th className="py-3 px-4">SKU &amp; Code-128</th>
                <th className="py-3 px-4 text-right">Retail Price</th>
                {showCosts && <th className="py-3 px-4 text-right">Owner Cost</th>}
                {showCosts && <th className="py-3 px-4 text-right">Margin</th>}
                <th className="py-3 px-4 text-right">Stock</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3EFE9] text-sm">
              {filteredInventory.length === 0 ? (
                <tr>
                  <td
                    colSpan={showCosts ? 7 : 5}
                    className="py-10 text-center text-sm text-[#57534E]"
                  >
                    No inventory items match the selected filter.
                  </td>
                </tr>
              ) : (
                filteredInventory.map((item) => {
                  const isOut = item.quantity <= 0;
                  const isLow = item.quantity <= item.lowStockThreshold;
                  const unitProfit = item.retailPrice - item.costPrice;
                  const marginPct =
                    item.retailPrice > 0
                      ? Math.round((unitProfit / item.retailPrice) * 100)
                      : 0;

                  return (
                    <tr
                      key={item.id}
                      className={`hover:bg-[#FAF8F5]/70 transition-colors ${
                        isOut ? 'bg-[#991B1B]/[0.03]' : isLow ? 'bg-[#B45309]/[0.03]' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-10 rounded-md border border-[#EAE4DC] overflow-hidden shrink-0 bg-[#F3EFE9]">
                            <ProductImage src={item.imageUrl} alt={item.name} />
                          </div>
                          <div>
                            <p className="font-semibold text-[#1C1917]">{item.name}</p>
                            <p className="text-xs text-[#78716C]">{item.category}</p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex flex-col items-start gap-1">
                          <span className="font-mono text-xs text-[#57534E] tabular-nums">
                            {item.sku}
                          </span>
                          <BarcodeSvg
                            value={item.barcode}
                            height={22}
                            showText={false}
                            className="w-28"
                          />
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-[#1C1917] tabular-nums">
                        {formatCurrency(item.retailPrice)}
                      </td>

                      {showCosts && (
                        <td className="py-3.5 px-4 text-right font-mono text-[#57534E] tabular-nums">
                          {formatCurrency(item.costPrice)}
                        </td>
                      )}

                      {showCosts && (
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                          <span className="text-[#15803D] font-medium">
                            {formatCurrency(unitProfit)}
                          </span>
                          <span className="text-xs text-[#78716C] ml-1">({marginPct}%)</span>
                        </td>
                      )}

                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex flex-col items-end">
                          <span
                            className={`font-mono font-semibold tabular-nums ${
                              isOut
                                ? 'text-[#991B1B]'
                                : isLow
                                  ? 'text-[#B45309]'
                                  : 'text-[#1C1917]'
                            }`}
                          >
                            {item.quantity}
                          </span>
                          <span
                            className={`text-[11px] font-medium ${
                              isOut
                                ? 'text-[#991B1B]'
                                : isLow
                                  ? 'text-[#B45309]'
                                  : 'text-[#78716C]'
                            }`}
                          >
                            {isOut
                              ? 'Out of stock'
                              : isLow
                                ? `Low (≤${item.lowStockThreshold})`
                                : `Alert ≤${item.lowStockThreshold}`}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setLabelItem(item)}
                            aria-label={`Print Barcode Label for ${item.name}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] text-xs font-medium text-[#1C1917] whitespace-nowrap"
                          >
                            <Barcode className="w-3.5 h-3.5 text-[#991B1B]" />
                            <span>Print Label</span>
                          </button>

                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => setEditingItem(item)}
                                aria-label={`Edit ${item.name}`}
                                className="p-1.5 rounded-lg border border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] text-[#57534E] hover:text-[#1C1917]"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>

                              {confirmDeleteId === item.id ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteItem(item.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#991B1B] text-white text-xs font-semibold whitespace-nowrap"
                                >
                                  Confirm Delete
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(item.id)}
                                  aria-label={`Delete ${item.name}`}
                                  className="p-1.5 rounded-lg border border-[#EAE4DC] bg-white hover:bg-[#991B1B]/10 text-[#57534E] hover:text-[#991B1B]"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {(isAddOpen || editingItem) && isAdmin && (
        <ItemFormModal
          existingItem={editingItem}
          allItems={inventory}
          categories={categories}
          onAddCategory={onAddCategory}
          onSave={(saved) => {
            onSaveItem(saved);
            setIsAddOpen(false);
            setEditingItem(undefined);
          }}
          onClose={() => {
            setIsAddOpen(false);
            setEditingItem(undefined);
          }}
        />
      )}

      {labelItem && (
        <BarcodeLabelModal
          item={labelItem}
          labelLang={labelLang}
          onOpenPrinterSetup={onOpenPrinterSetup}
          onClose={() => setLabelItem(null)}
        />
      )}
    </div>
  );
};
