import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, Wrench } from 'lucide-react';
import {
  ORDER_CATEGORY_LABELS,
  PAYMENT_STATUS_LABELS,
  STAGE_LABELS,
  type CurrencyCode,
  type ImageKey,
  type OrderCategory,
  type OrderRecord,
  type OrderStage,
  type PaymentStatus,
} from '../../types';
import {
  currentMonthKey,
  formatDateShort,
  formatMoney,
  formatPct,
  getOrderDirectCost,
  getOrderMargin,
  getOrderProfit,
} from '../../lib/format';
import { type OrderInput } from '../../lib/firestoreOps';
import {
  Button,
  EmptyState,
  Field,
  inputCls,
  Modal,
  Panel,
  ProductThumb,
  stageTextColor,
} from '../ui/Primitives';

interface OrdersViewProps {
  currency: CurrencyCode;
  defaultLabourRate: number;
  orders: OrderRecord[];
  modalOpen: boolean;
  editingOrder: OrderRecord | null;
  onOpenNew: () => void;
  onOpenEdit: (order: OrderRecord) => void;
  onCloseModal: () => void;
  onSaveOrder: (input: OrderInput) => Promise<void>;
  onDeleteOrder: (orderId: string) => Promise<void>;
  onOpenCostLog: (order: OrderRecord) => void;
}

const EMPTY_FORM = (defaultRate: number, count: number): OrderInput => ({
  orderNumber: `TZ-${1050 + count}`,
  customerName: '',
  customerContact: '',
  deliveryAddress: '',
  itemName: '',
  category: 'dining',
  quantity: 1,
  salePrice: 0,
  depositPaid: 0,
  paymentStatus: 'unpaid',
  stage: 'queued',
  assignedCraftsman: '',
  materialCost: 0,
  labourHours: 0,
  labourRate: defaultRate,
  otherDirectCost: 0,
  notes: '',
  dueDate: '',
  deliveryDate: '',
  driverName: '',
  vehicle: '',
  imageKey: 'table',
  orderMonth: currentMonthKey(),
});

export function OrdersView({
  currency,
  defaultLabourRate,
  orders,
  modalOpen,
  editingOrder,
  onOpenNew,
  onOpenEdit,
  onCloseModal,
  onSaveOrder,
  onDeleteOrder,
  onOpenCostLog,
}: OrdersViewProps) {
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [form, setForm] = useState<OrderInput>(() => EMPTY_FORM(defaultLabourRate, orders.length));
  const [saving, setSaving] = useState(false);

  const syncFormOnOpen = (target: OrderRecord | null) => {
    if (target) {
      setForm({
        id: target.id,
        orderNumber: target.orderNumber,
        customerName: target.customerName,
        customerContact: target.customerContact,
        deliveryAddress: target.deliveryAddress,
        itemName: target.itemName,
        category: target.category,
        quantity: target.quantity,
        salePrice: target.salePrice,
        depositPaid: target.depositPaid,
        paymentStatus: target.paymentStatus,
        stage: target.stage,
        assignedCraftsman: target.assignedCraftsman,
        materialCost: target.materialCost,
        labourHours: target.labourHours,
        labourRate: target.labourRate,
        otherDirectCost: target.otherDirectCost,
        notes: target.notes,
        dueDate: target.dueDate,
        deliveryDate: target.deliveryDate,
        driverName: target.driverName,
        vehicle: target.vehicle,
        imageKey: target.imageKey,
        orderMonth: target.orderMonth || currentMonthKey(),
      });
    } else {
      setForm(EMPTY_FORM(defaultLabourRate, orders.length));
    }
  };

  React.useEffect(() => {
    if (modalOpen) {
      syncFormOnOpen(editingOrder);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalOpen, editingOrder]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (stageFilter === 'active') {
        if (!['queued', 'milling', 'assembly', 'finishing', 'ready', 'dispatched'].includes(o.stage)) {
          return false;
        }
      } else if (stageFilter !== 'all' && o.stage !== stageFilter) {
        return false;
      }
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.itemName.toLowerCase().includes(q) ||
        o.assignedCraftsman.toLowerCase().includes(q)
      );
    });
  }, [orders, search, stageFilter]);

  const liveLabourCost = Number(((form.labourHours || 0) * (form.labourRate || 0)).toFixed(2));
  const liveDirectCost = (form.materialCost || 0) + liveLabourCost + (form.otherDirectCost || 0);
  const liveProfit = (form.salePrice || 0) - liveDirectCost;
  const liveMargin = form.salePrice > 0 ? (liveProfit / form.salePrice) * 100 : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerName.trim() || !form.itemName.trim()) return;
    setSaving(true);
    try {
      await onSaveOrder(form);
      onCloseModal();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order, customer, item..."
              className="pl-9 pr-3 py-2 text-sm bg-white border border-[#D1D5DB] rounded-md w-64 focus:outline-none focus:border-[#1E3A34]"
            />
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#EAECEF] rounded-md">
            {[
              { id: 'all', label: 'All' },
              { id: 'quote', label: 'Quotes' },
              { id: 'active', label: 'In Progress' },
              { id: 'delivered', label: 'Delivered' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStageFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  stageFilter === tab.id
                    ? 'bg-white text-[#111827] shadow-xs'
                    : 'text-[#4B5563] hover:text-[#111827]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
        <Button variant="primary" onClick={onOpenNew}>
          <Plus className="w-4 h-4" />
          New Order / Quote
        </Button>
      </div>

      <Panel className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            title="No customer orders match this view"
            description="Create a new sales quote or custom furniture order to track production costs, deposits, margins, and delivery schedules."
            actionLabel="Create First Order"
            onAction={onOpenNew}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-xs font-medium text-[#6B7280]">
                <tr>
                  <th className="text-left px-5 py-3">Order &amp; Piece</th>
                  <th className="text-left px-4 py-3">Customer</th>
                  <th className="text-left px-4 py-3">Stage</th>
                  <th className="text-left px-4 py-3">Payment</th>
                  <th className="text-right px-4 py-3">Sale Price</th>
                  <th className="text-right px-4 py-3">Direct Cost</th>
                  <th className="text-right px-4 py-3">Profit</th>
                  <th className="text-right px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {filtered.map((o) => {
                  const direct = getOrderDirectCost(o);
                  const profit = getOrderProfit(o);
                  const margin = getOrderMargin(o);
                  return (
                    <tr key={o.id} className="hover:bg-[#F9FAFB] transition-colors">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <ProductThumb imageKey={o.imageKey} alt={o.itemName} />
                          <div className="min-w-0">
                            <div className="font-medium text-[#111827] truncate max-w-[240px]">
                              {o.itemName}
                            </div>
                            <div className="text-xs text-[#6B7280]">
                              <span className="font-mono">{o.orderNumber}</span>
                              <span aria-hidden="true"> · </span>
                              <span>{ORDER_CATEGORY_LABELS[o.category]}</span>
                              <span aria-hidden="true"> · </span>
                              <span className="tabular-nums">Qty {o.quantity}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-sm text-[#111827] whitespace-nowrap">{o.customerName}</div>
                        <div className="text-xs text-[#6B7280] tabular-nums">
                          Due {formatDateShort(o.dueDate)}
                        </div>
                      </td>
                      <td className={`px-4 py-3 text-xs font-medium whitespace-nowrap ${stageTextColor(o.stage)}`}>
                        {STAGE_LABELS[o.stage]}
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        <span
                          className={
                            o.paymentStatus === 'paid'
                              ? 'text-[#15803D] font-medium'
                              : o.paymentStatus === 'partial'
                              ? 'text-[#B45309] font-medium'
                              : 'text-[#6B7280]'
                          }
                        >
                          {PAYMENT_STATUS_LABELS[o.paymentStatus]}
                        </span>
                        {o.paymentStatus === 'partial' && (
                          <div className="text-[11px] text-[#6B7280] font-mono tabular-nums">
                            {formatMoney(o.depositPaid, currency)} paid
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-[#111827] tabular-nums whitespace-nowrap">
                        {formatMoney(o.salePrice, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-[#4B5563] tabular-nums whitespace-nowrap">
                        <div>{formatMoney(direct, currency)}</div>
                        <div className="text-[11px] text-[#9CA3AF]">
                          M {formatMoney(o.materialCost, currency)} / L {formatMoney(o.labourCost, currency)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        <div className={profit >= 0 ? 'text-[#15803D] font-medium' : 'text-[#B91C1C] font-medium'}>
                          {formatMoney(profit, currency)}
                        </div>
                        <div className="text-[11px] text-[#6B7280]">{formatPct(margin)}</div>
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenCostLog(o)}
                            title="Log material or labour cost"
                            className="p-1.5 text-[#4B5563] hover:text-[#1E3A34] hover:bg-[#EFF5F3] rounded cursor-pointer"
                          >
                            <Wrench className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenEdit(o)}
                            title="Edit order"
                            className="p-1.5 text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] rounded cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Delete order ${o.orderNumber}?`)) {
                                void onDeleteOrder(o.id);
                              }
                            }}
                            title="Delete order"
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
        onClose={onCloseModal}
        title={editingOrder ? `Edit Order ${editingOrder.orderNumber}` : 'New Customer Order / Quote'}
        subtitle="Projected profit and margin calculate automatically from materials and labour."
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Order Number">
              <input
                type="text"
                required
                maxLength={40}
                value={form.orderNumber}
                onChange={(e) => setForm({ ...form, orderNumber: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Stage">
              <select
                value={form.stage}
                onChange={(e) => setForm({ ...form, stage: e.target.value as OrderStage })}
                className={inputCls}
              >
                {Object.entries(STAGE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Recognition Month">
              <input
                type="month"
                required
                value={form.orderMonth}
                onChange={(e) => setForm({ ...form, orderMonth: e.target.value })}
                className={inputCls}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Customer Name">
              <input
                type="text"
                required
                maxLength={120}
                placeholder="e.g. Elena & Marcus Reid"
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Phone or Email">
              <input
                type="text"
                maxLength={120}
                value={form.customerContact}
                onChange={(e) => setForm({ ...form, customerContact: e.target.value })}
                className={inputCls}
              />
            </Field>
          </div>

          <Field label="Delivery Address">
            <input
              type="text"
              maxLength={240}
              value={form.deliveryAddress}
              onChange={(e) => setForm({ ...form, deliveryAddress: e.target.value })}
              className={inputCls}
            />
          </Field>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <Field label="Furniture Piece / Spec">
                <input
                  type="text"
                  required
                  maxLength={160}
                  placeholder="e.g. 8-Seater Solid Walnut Dining Table"
                  value={form.itemName}
                  onChange={(e) => setForm({ ...form, itemName: e.target.value })}
                  className={inputCls}
                />
              </Field>
            </div>
            <Field label="Category">
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as OrderCategory })}
                className={inputCls}
              >
                {Object.entries(ORDER_CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Catalog Visual">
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

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-3 border-t border-[#E5E7EB]">
            <Field label="Quantity">
              <input
                type="number"
                min={1}
                step={1}
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
                className={`${inputCls} font-mono`}
              />
            </Field>
            <Field label="Sale Price">
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.salePrice}
                onChange={(e) => setForm({ ...form, salePrice: Number(e.target.value) })}
                className={`${inputCls} font-mono`}
              />
            </Field>
            <Field label="Deposit Paid">
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.depositPaid}
                onChange={(e) => setForm({ ...form, depositPaid: Number(e.target.value) })}
                className={`${inputCls} font-mono`}
              />
            </Field>
            <Field label="Payment Status">
              <select
                value={form.paymentStatus}
                onChange={(e) => setForm({ ...form, paymentStatus: e.target.value as PaymentStatus })}
                className={inputCls}
              >
                {Object.entries(PAYMENT_STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-3 border-t border-[#E5E7EB]">
            <Field label="Materials Cost">
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.materialCost}
                onChange={(e) => setForm({ ...form, materialCost: Number(e.target.value) })}
                className={`${inputCls} font-mono`}
              />
            </Field>
            <Field label="Labour Hours">
              <input
                type="number"
                min={0}
                step="0.5"
                value={form.labourHours}
                onChange={(e) => setForm({ ...form, labourHours: Number(e.target.value) })}
                className={`${inputCls} font-mono`}
              />
            </Field>
            <Field label="Labour Rate / hr">
              <input
                type="number"
                min={0}
                step="0.5"
                value={form.labourRate}
                onChange={(e) => setForm({ ...form, labourRate: Number(e.target.value) })}
                className={`${inputCls} font-mono`}
              />
            </Field>
            <Field label="Other Direct Cost">
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.otherDirectCost}
                onChange={(e) => setForm({ ...form, otherDirectCost: Number(e.target.value) })}
                className={`${inputCls} font-mono`}
              />
            </Field>
          </div>

          <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-md px-4 py-3 grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
            <div>
              <div className="text-[#6B7280]">Computed Labour</div>
              <div className="font-mono text-sm font-medium text-[#111827] tabular-nums mt-0.5">
                {formatMoney(liveLabourCost, currency)}
              </div>
            </div>
            <div>
              <div className="text-[#6B7280]">Total Direct Cost</div>
              <div className="font-mono text-sm font-medium text-[#111827] tabular-nums mt-0.5">
                {formatMoney(liveDirectCost, currency)}
              </div>
            </div>
            <div>
              <div className="text-[#6B7280]">Projected Gross Profit</div>
              <div
                className={`font-mono text-sm font-semibold tabular-nums mt-0.5 ${
                  liveProfit >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                }`}
              >
                {formatMoney(liveProfit, currency)}
              </div>
            </div>
            <div>
              <div className="text-[#6B7280]">Gross Margin</div>
              <div
                className={`font-mono text-sm font-semibold tabular-nums mt-0.5 ${
                  liveMargin >= 30
                    ? 'text-[#15803D]'
                    : liveMargin >= 15
                    ? 'text-[#B45309]'
                    : 'text-[#B91C1C]'
                }`}
              >
                {formatPct(liveMargin)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Assigned Craftsman">
              <input
                type="text"
                maxLength={100}
                value={form.assignedCraftsman}
                onChange={(e) => setForm({ ...form, assignedCraftsman: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Workshop Due Date">
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Scheduled Delivery">
              <input
                type="date"
                value={form.deliveryDate}
                onChange={(e) => setForm({ ...form, deliveryDate: e.target.value })}
                className={inputCls}
              />
            </Field>
          </div>

          <Field label="Build Notes & Customer Specifications">
            <textarea
              rows={2}
              maxLength={1000}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className={inputCls}
            />
          </Field>

          <div className="flex justify-end gap-3 pt-3 border-t border-[#E5E7EB]">
            <Button type="button" variant="secondary" onClick={onCloseModal}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : editingOrder ? 'Save Changes' : 'Create Order'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
