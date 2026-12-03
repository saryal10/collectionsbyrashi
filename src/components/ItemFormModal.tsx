import React, { useMemo, useState } from 'react';
import { FolderPlus, ImagePlus, Trash2, X } from 'lucide-react';
import { Category, InventoryItem } from '../types';
import { generateUniqueBarcode, generateUniqueSku } from '../utils/barcode';
import { BarcodeSvg } from './BarcodeSvg';
import { ProductImage } from './ProductImage';

interface ItemFormModalProps {
  existingItem?: InventoryItem;
  allItems: InventoryItem[];
  categories: Category[];
  onAddCategory: (newCategory: string) => void;
  onSave: (item: InventoryItem) => void;
  onClose: () => void;
}

export const ItemFormModal: React.FC<ItemFormModalProps> = ({
  existingItem,
  allItems,
  categories,
  onAddCategory,
  onSave,
  onClose,
}) => {
  const [name, setName] = useState(existingItem?.name ?? '');
  const [category, setCategory] = useState<Category>(
    existingItem?.category ?? categories[0] ?? 'Nepali Clothing'
  );
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [retailPrice, setRetailPrice] = useState(
    existingItem ? existingItem.retailPrice.toString() : ''
  );
  const [costPrice, setCostPrice] = useState(
    existingItem ? existingItem.costPrice.toString() : ''
  );
  const [quantity, setQuantity] = useState(
    existingItem ? existingItem.quantity.toString() : '5'
  );
  const [lowStockThreshold, setLowStockThreshold] = useState(
    existingItem ? existingItem.lowStockThreshold.toString() : '3'
  );
  const [imageUrl, setImageUrl] = useState<string | undefined>(existingItem?.imageUrl);
  const [error, setError] = useState('');

  const generatedSku = useMemo(() => {
    if (existingItem) return existingItem.sku;
    return generateUniqueSku(
      category,
      allItems.map((i) => i.sku)
    );
  }, [existingItem, category, allItems]);

  const generatedBarcode = useMemo(() => {
    if (existingItem) return existingItem.barcode;
    return generateUniqueBarcode(allItems.map((i) => i.barcode));
  }, [existingItem, allItems]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      setError('Please select an image smaller than 3MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
        setError('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveNewCategory = () => {
    const clean = newCategoryName.trim();
    if (!clean) {
      setError('Enter a category name to add.');
      return;
    }
    onAddCategory(clean);
    setCategory(clean);
    setNewCategoryName('');
    setIsAddingCategory(false);
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const parsedRetail = Number(retailPrice);
    const parsedCost = Number(costPrice);
    const parsedQty = Number.parseInt(quantity, 10);
    const parsedThreshold = Number.parseInt(lowStockThreshold, 10);

    if (!cleanName) {
      setError('Item Name is required.');
      return;
    }
    if (!Number.isFinite(parsedRetail) || parsedRetail < 0) {
      setError('Enter a valid Customer Retail Price.');
      return;
    }
    if (!Number.isFinite(parsedCost) || parsedCost < 0) {
      setError('Enter a valid Owner Cost Price.');
      return;
    }
    if (!Number.isFinite(parsedQty) || parsedQty < 0) {
      setError('Quantity in stock must be 0 or greater.');
      return;
    }
    if (!Number.isFinite(parsedThreshold) || parsedThreshold < 0) {
      setError('Low-stock threshold must be 0 or greater.');
      return;
    }

    const saved: InventoryItem = {
      id: existingItem?.id ?? `item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      category,
      sku: generatedSku,
      barcode: generatedBarcode,
      retailPrice: Math.round(parsedRetail * 100) / 100,
      costPrice: Math.round(parsedCost * 100) / 100,
      quantity: parsedQty,
      lowStockThreshold: parsedThreshold,
      imageUrl,
      updatedAt: new Date().toISOString(),
    };

    onSave(saved);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-form-title"
    >
      <div className="w-full max-w-2xl bg-white border border-[#EAE4DC] rounded-xl overflow-hidden my-8">
        <div className="px-6 py-4 border-b border-[#EAE4DC] flex items-center justify-between bg-[#FAF8F5]">
          <h3 id="item-form-title" className="text-lg font-semibold text-[#1C1917]">
            {existingItem ? `Edit Item — ${existingItem.name}` : 'Add Boutique Inventory Item'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close item form"
            className="p-1.5 rounded-lg text-[#57534E] hover:bg-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="item-name-input"
                className="block text-xs font-medium text-[#57534E] mb-1"
              >
                Item Name
              </label>
              <input
                id="item-name-input"
                type="text"
                value={name}
                onChange={(e) => {
                  setError('');
                  setName(e.target.value);
                }}
                placeholder="e.g. Handwoven Dhaka Shawl"
                className="w-full px-3.5 py-2 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] text-sm focus:outline-none focus:border-[#991B1B] focus:bg-white"
                autoFocus
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="item-category-select"
                  className="block text-xs font-medium text-[#57534E]"
                >
                  Category
                </label>
                <button
                  type="button"
                  onClick={() => setIsAddingCategory((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#991B1B] hover:underline"
                >
                  <FolderPlus className="w-3 h-3" />
                  <span>{isAddingCategory ? 'Cancel' : '+ New Category'}</span>
                </button>
              </div>

              <select
                id="item-category-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] text-sm focus:outline-none focus:border-[#991B1B] focus:bg-white"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              {isAddingCategory && (
                <div className="mt-2 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="New category name..."
                    aria-label="New category name"
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#EAE4DC] bg-white text-xs focus:outline-none focus:border-[#991B1B]"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSaveNewCategory();
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleSaveNewCategory}
                    className="py-1.5 px-3 rounded-lg bg-[#991B1B] text-white text-xs font-semibold whitespace-nowrap"
                  >
                    Add Category
                  </button>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="item-retail-input"
                className="block text-xs font-medium text-[#57534E] mb-1"
              >
                Customer Retail Price ($)
              </label>
              <input
                id="item-retail-input"
                type="number"
                step="0.01"
                min="0"
                value={retailPrice}
                onChange={(e) => setRetailPrice(e.target.value)}
                placeholder="78.00"
                className="w-full px-3.5 py-2 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] font-mono text-sm tabular-nums focus:outline-none focus:border-[#991B1B] focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="item-cost-input"
                className="block text-xs font-medium text-[#57534E] mb-1"
              >
                Owner Cost Price — Her Own Price ($)
              </label>
              <input
                id="item-cost-input"
                type="number"
                step="0.01"
                min="0"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                placeholder="34.00"
                className="w-full px-3.5 py-2 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] font-mono text-sm tabular-nums focus:outline-none focus:border-[#991B1B] focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="item-qty-input"
                  className="block text-xs font-medium text-[#57534E] mb-1"
                >
                  Stock Qty
                </label>
                <input
                  id="item-qty-input"
                  type="number"
                  min="0"
                  step="1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] font-mono text-sm tabular-nums focus:outline-none focus:border-[#991B1B] focus:bg-white"
                />
              </div>

              <div>
                <label
                  htmlFor="item-threshold-input"
                  className="block text-xs font-medium text-[#57534E] mb-1"
                >
                  Low-Stock Alert
                </label>
                <input
                  id="item-threshold-input"
                  type="number"
                  min="0"
                  step="1"
                  value={lowStockThreshold}
                  onChange={(e) => setLowStockThreshold(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] font-mono text-sm tabular-nums focus:outline-none focus:border-[#991B1B] focus:bg-white"
                />
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#EAE4DC]">
            <div>
              <span className="block text-xs font-medium text-[#57534E] mb-1.5">
                Product Photo
              </span>
              <div className="flex items-center gap-3">
                <div className="w-24 h-18 rounded-lg border border-[#EAE4DC] overflow-hidden shrink-0 bg-[#FAF8F5]">
                  <ProductImage src={imageUrl} alt={name || 'Product preview'} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="cursor-pointer inline-flex items-center gap-1.5 py-1.5 px-3 rounded-lg border border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] text-xs font-medium text-[#1C1917]">
                    <ImagePlus className="w-3.5 h-3.5 text-[#991B1B]" />
                    <span>Upload Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="sr-only"
                    />
                  </label>
                  {imageUrl && (
                    <button
                      type="button"
                      onClick={() => setImageUrl(undefined)}
                      className="inline-flex items-center gap-1 text-xs text-[#57534E] hover:text-[#991B1B]"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Remove photo</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#FAF8F5] border border-[#EAE4DC] flex flex-col items-center justify-center">
              <div className="w-full flex items-center justify-between text-xs text-[#57534E] mb-1.5">
                <span>Auto-Generated SKU</span>
                <span className="font-mono font-semibold text-[#1C1917] tabular-nums">
                  {generatedSku}
                </span>
              </div>
              <BarcodeSvg value={generatedBarcode} height={32} showText className="w-40" />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-[#991B1B]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EAE4DC]">
            <button
              type="button"
              onClick={onClose}
              className="py-2 px-4 rounded-lg border border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] text-sm font-medium text-[#57534E] whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="py-2 px-5 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-sm font-semibold whitespace-nowrap"
            >
              {existingItem ? 'Save Changes' : 'Add to Inventory'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
