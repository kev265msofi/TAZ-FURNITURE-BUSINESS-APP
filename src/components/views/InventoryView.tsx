import React, { useMemo, useState } from 'react';
import { Minus, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  INVENTORY_CATEGORY_LABELS,
  type CurrencyCode,
  type ImageKey,
  type InventoryCategory,
  type InventoryItem,
} from '../../types';
import { formatMoney } from '../../lib/format';
import { type InventoryInput } from '../../lib/firestoreOps';
import { Button, EmptyState, Field, inputCls, Modal, Panel, ProductThumb } from '../ui/Primitives';

interface InventoryViewProps {
  currency: CurrencyCode;
  inventory: InventoryItem[];
  onSaveItem: (input: InventoryInput) => Promise<void>;
  onAdjustQty: (itemId: string, newQty: number) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
}

const EMPTY_ITEM: InventoryInput = {
  sku: '',
  name: '',
  category: 'timber',
  unit: 'bd ft',
  stockQty: 0,
  reorderLevel: 10,
  unitCost: 0,
  supplier: '',
  location: '',
  imageKey: '',
};

export function InventoryView({
  currency,
  inventory,
  onSaveItem,
  onAdjustQty,
  onDeleteItem,
}: InventoryViewProps) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [onlyLow, setOnlyLow] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [form, setForm] = useState<InventoryInput>(EMPTY_ITEM);
  const [saving, setSaving] = useState(false);

  const openNew = () => {
    setEditing(null);
    setForm({ ...EMPTY_ITEM, sku: `INV-${(inventory.length + 101).toString()}` });
    setModalOpen(true);
  };

  const openEdit = (item: InventoryItem) => {
    setEditing(item);
    setForm({
      id: item.id,
      sku: item.sku,
      name: item.name,
      category: item.category,
      unit: item.unit,
      stockQty: item.stockQty,
      reorderLevel: item.reorderLevel,
      unitCost: item.unitCost,
      supplier: item.supplier,
      location: item.location,
      imageKey: item.imageKey,
    });
    setModalOpen(true);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((item) => {
      if (catFilter !== 'all' && item.category !== catFilter) return false;
      if (onlyLow && item.stockQty > item.reorderLevel) return false;
      if (!q) return true;
      return (
        item.sku.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.supplier.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q)
      );
    });
  }, [inventory, search, catFilter, onlyLow]);

  const totalValue = useMemo(
    () => inventory.reduce((sum, i) => sum + i.stockQty * i.unitCost, 0),
    [inventory]
  );
  const lowCount = useMemo(
    () => inventory.filter((i) => i.stockQty <= i.reorderLevel).length,
    [inventory]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.sku.trim()) return;
    setSaving(true);
    try {
      await onSaveItem(form);
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <Panel className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#E5E7EB]">
        <div className="p-5">
          <div className="text-xs text-[#6B7280]">Total Inventory Valuation</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-[#111827] tabular-nums">
            {formatMoney(totalValue, currency)}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#6B7280]">Tracked SKUs</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-[#111827] tabular-nums">
            {inventory.length}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#6B7280]">Items At or Below Reorder</div>
          <div
            className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
              lowCount > 0 ? 'text-[#B45309]' : 'text-[#15803D]'
            }`}
          >
            {lowCount}
          </div>
        </div>
      </Panel>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU, material, supplier..."
              className="pl-9 pr-3 py-2 text-sm bg-white border border-[#D1D5DB] rounded-md w-60 focus:outline-none focus:border-[#1E3A34]"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:border-[#1E3A34]"
          >
            <option value="all">All categories</option>
            {Object.entries(INVENTORY_CATEGORY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setOnlyLow((v) => !v)}
            className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
              onlyLow
                ? 'bg-[#FFFBEB] text-[#B45309] border-[#FCD34D]'
                : 'bg-white text-[#4B5563] border-[#D1D5DB] hover:bg-[#F9FAFB]'
            }`}
          >
            Low Stock Only ({lowCount})
          </button>
        </div>
        <Button variant="primary" onClick={openNew}>
          <Plus className="w-4 h-4" />
          Add Stock Item
        </Button>
      </div>

      <Panel className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            title="No inventory items found"
            description="Track kiln-dried timber, upholstery fabric, brass hardware, oils, and finished showroom pieces with unit costs and reorder alerts."
            actionLabel="Add First Stock Item"
            onAction={openNew}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-xs font-medium text-[#6B7280]">
                <tr>
                  <th className="text-left px-5 py-3">Item &amp; SKU</th>
                  <th className="text-left px-4 py-3">Category</th>
                  <th className="text-left px-4 py-3">Location</th>
                  <th className="text-right px-4 py-3">Unit Cost</th>
                  <th className="text-right px-4 py-3">On Hand</th>
                  <th className="text-right px-4 py-3">Total Value</th>
                  <th className="text-right px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {filtered.map((item) => {
                  const isLow = item.stockQty <= item.reorderLevel;
                  return (
                    <tr key={item.id} className="hover:bg-[#F9FAFB] transition-colors">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <ProductThumb imageKey={item.imageKey} alt={item.name} />
                          <div>
                            <div className="font-medium text-[#111827]">{item.name}</div>
                            <div className="text-xs text-[#6B7280]">
                              <span className="font-mono">{item.sku}</span>
                              {item.supplier && (
                                <>
                                  <span aria-hidden="true"> · </span>
                                  <span>{item.supplier}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#4B5563] whitespace-nowrap">
                        {INVENTORY_CATEGORY_LABELS[item.category]}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#6B7280] whitespace-nowrap">
                        {item.location || '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-[#111827] tabular-nums whitespace-nowrap">
                        {formatMoney(item.unitCost, currency)} / {item.unit}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void onAdjustQty(item.id, Math.max(0, item.stockQty - 1))}
                            aria-label={`Decrease ${item.name} stock`}
                            className="p-1 text-[#6B7280] hover:text-[#111827] border border-[#E5E7EB] rounded hover:bg-[#F3F4F6] cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span
                            className={`font-mono text-xs font-semibold tabular-nums min-w-[64px] text-center ${
                              isLow ? 'text-[#B45309]' : 'text-[#111827]'
                            }`}
                          >
                            {item.stockQty} {item.unit}
                          </span>
                          <button
                            type="button"
                            onClick={() => void onAdjustQty(item.id, item.stockQty + 1)}
                            aria-label={`Increase ${item.name} stock`}
                            className="p-1 text-[#6B7280] hover:text-[#111827] border border-[#E5E7EB] rounded hover:bg-[#F3F4F6] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        {isLow && (
                          <div className="text-[11px] text-[#B45309]">
                            Low · min {item.reorderLevel}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-[#111827] tabular-nums whitespace-nowrap">
                        {formatMoney(item.stockQty * item.unitCost, currency)}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            title="Edit item"
                            className="p-1.5 text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] rounded cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Delete ${item.name}?`)) {
                                void onDeleteItem(item.id);
                              }
                            }}
                            title="Delete item"
                            className="p-1.5 text-[#6B7280] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.sku}` : 'Add Inventory Item'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="SKU">
              <input
                type="text"
                required
                maxLength={40}
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className={`${inputCls} font-mono`}
              />
            </Field>
            <div className="md:col-span-2">
              <Field label="Material or Product Name">
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className={inputCls}
                />
              </Field>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <Field label="Category">
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as InventoryCategory })}
                className={inputCls}
              >
                {Object.entries(INVENTORY_CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Unit">
              <input
                type="text"
                required
                maxLength={30}
                placeholder="bd ft, m, unit, tin"
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Showroom Photo">
              <select
                value={form.imageKey}
                onChange={(e) => setForm({ ...form, imageKey: e.target.value as ImageKey })}
                className={inputCls}
              >
                <option value="">None</option>
                <option value="table">Dining Table</option>
                <option value="chair">Lounge Chair</option>
                <option value="sideboard">Sideboard</option>
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <Field label="Stock Qty">
              <input
                type="number"
                min={0}
                step="0.1"
                value={form.stockQty}
                onChange={(e) => setForm({ ...form, stockQty: Number(e.target.value) })}
                className={`${inputCls} font-mono`}
              />
            </Field>
            <Field label="Reorder Level">
              <input
                type="number"
                min={0}
                step="0.1"
                value={form.reorderLevel}
                onChange={(e) => setForm({ ...form, reorderLevel: Number(e.target.value) })}
                className={`${inputCls} font-mono`}
              />
            </Field>
            <Field label="Unit Cost">
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.unitCost}
                onChange={(e) => setForm({ ...form, unitCost: Number(e.target.value) })}
                className={`${inputCls} font-mono`}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Field label="Supplier">
              <input
                type="text"
                maxLength={120}
                value={form.supplier}
                onChange={(e) => setForm({ ...form, supplier: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Storage Rack / Bay">
              <input
                type="text"
                maxLength={80}
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className={inputCls}
              />
            </Field>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-[#E5E7EB]">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Item'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
