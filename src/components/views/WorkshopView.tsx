import React, { useMemo, useState } from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import {
  STAGE_LABELS,
  WORKSHOP_STAGES,
  type CostLogRecord,
  type CostLogType,
  type CurrencyCode,
  type InventoryItem,
  type OrderRecord,
  type OrderStage,
} from '../../types';
import {
  formatDateShort,
  formatMoney,
  formatPct,
  getOrderMargin,
  todayDateKey,
} from '../../lib/format';
import { type CostLogInput } from '../../lib/firestoreOps';
import { Button, Field, inputCls, Modal, Panel, ProductThumb } from '../ui/Primitives';

interface WorkshopViewProps {
  currency: CurrencyCode;
  defaultLabourRate: number;
  orders: OrderRecord[];
  inventory: InventoryItem[];
  costLogs: CostLogRecord[];
  costLogOrder: OrderRecord | null;
  onOpenCostLog: (order: OrderRecord) => void;
  onCloseCostLog: () => void;
  onAdvanceStage: (order: OrderRecord, nextStage: OrderStage) => Promise<void>;
  onSubmitCostLog: (input: CostLogInput) => Promise<void>;
}

const NEXT_STAGE_MAP: Partial<Record<OrderStage, OrderStage>> = {
  queued: 'milling',
  milling: 'assembly',
  assembly: 'finishing',
  finishing: 'ready',
  ready: 'dispatched',
};

export function WorkshopView({
  currency,
  defaultLabourRate,
  orders,
  inventory,
  costLogs,
  costLogOrder,
  onOpenCostLog,
  onCloseCostLog,
  onAdvanceStage,
  onSubmitCostLog,
}: WorkshopViewProps) {
  const [craftsmanFilter, setCraftsmanFilter] = useState('all');
  const [logType, setLogType] = useState<CostLogType>('material');
  const [selectedInvId, setSelectedInvId] = useState('');
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [unitCost, setUnitCost] = useState(0);
  const [workerName, setWorkerName] = useState('');
  const [loggedDate, setLoggedDate] = useState(todayDateKey());
  const [deductStock, setDeductStock] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const craftsmen = useMemo(() => {
    const names = new Set<string>();
    orders.forEach((o) => {
      if (o.assignedCraftsman) names.add(o.assignedCraftsman);
    });
    return Array.from(names).sort();
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (!WORKSHOP_STAGES.includes(o.stage)) return false;
      if (craftsmanFilter !== 'all' && o.assignedCraftsman !== craftsmanFilter) return false;
      return true;
    });
  }, [orders, craftsmanFilter]);

  const selectedInv = useMemo(
    () => inventory.find((i) => i.id === selectedInvId),
    [inventory, selectedInvId]
  );

  React.useEffect(() => {
    if (costLogOrder) {
      setLogType('material');
      setSelectedInvId('');
      setDescription('');
      setQuantity(1);
      setUnitCost(0);
      setWorkerName(costLogOrder.assignedCraftsman || '');
      setLoggedDate(todayDateKey());
      setDeductStock(true);
    }
  }, [costLogOrder]);

  const handleTypeChange = (nextType: CostLogType) => {
    setLogType(nextType);
    if (nextType === 'labour') {
      setSelectedInvId('');
      setUnitCost(costLogOrder?.labourRate || defaultLabourRate);
      setDescription('Workshop bench labour');
      setDeductStock(false);
    } else if (nextType === 'material') {
      setUnitCost(selectedInv?.unitCost || 0);
      setDescription(selectedInv ? selectedInv.name : '');
      setDeductStock(true);
    } else {
      setSelectedInvId('');
      setUnitCost(0);
      setDescription('');
      setDeductStock(false);
    }
  };

  const handlePickInventory = (id: string) => {
    setSelectedInvId(id);
    const found = inventory.find((i) => i.id === id);
    if (found) {
      setDescription(found.name);
      setUnitCost(found.unitCost);
    }
  };

  const handleSubmitLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!costLogOrder || !description.trim() || quantity <= 0) return;
    setSubmitting(true);
    try {
      await onSubmitCostLog({
        order: costLogOrder,
        logType,
        description,
        inventoryItem: selectedInv,
        quantity,
        unitCost,
        workerName,
        loggedDate,
        deductInventory: deductStock && !!selectedInv && logType === 'material',
      });
      onCloseCostLog();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="text-xs font-medium text-[#4B5563]">Filter craftsman:</span>
          <select
            value={craftsmanFilter}
            onChange={(e) => setCraftsmanFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:border-[#1E3A34]"
          >
            <option value="all">All craftsmen</option>
            {craftsmen.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <div className="text-xs text-[#6B7280] tabular-nums">
          {filteredOrders.length} active {filteredOrders.length === 1 ? 'job' : 'jobs'} on floor
        </div>
      </div>

      {/* 5-Stage Production Board */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4 items-start">
        {WORKSHOP_STAGES.map((stage) => {
          const stageOrders = filteredOrders.filter((o) => o.stage === stage);
          return (
            <div key={stage} className="bg-[#EEF0F2] border border-[#E5E7EB] rounded-lg p-3 space-y-3 min-h-[220px]">
              <div className="flex items-baseline justify-between px-1">
                <h3 className="text-xs font-semibold text-[#111827]">{STAGE_LABELS[stage]}</h3>
                <span className="font-mono text-xs text-[#6B7280] tabular-nums">
                  {stageOrders.length}
                </span>
              </div>

              {stageOrders.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#9CA3AF]">No jobs</div>
              ) : (
                stageOrders.map((o) => {
                  const nextStage = NEXT_STAGE_MAP[o.stage];
                  const margin = getOrderMargin(o);
                  return (
                    <Panel key={o.id} className="p-3.5 space-y-2.5">
                      <div className="flex items-start gap-2.5">
                        <ProductThumb imageKey={o.imageKey} alt={o.itemName} className="w-9 h-8 rounded object-cover shrink-0 border border-[#E5E7EB]" />
                        <div className="min-w-0">
                          <div className="font-mono text-[11px] text-[#6B7280]">{o.orderNumber}</div>
                          <div className="text-xs font-semibold text-[#111827] leading-snug line-clamp-2">
                            {o.itemName}
                          </div>
                        </div>
                      </div>

                      <div className="text-[11px] text-[#4B5563]">
                        <div>{o.customerName}</div>
                        <div className="text-[#6B7280]">
                          {o.assignedCraftsman || 'Unassigned'} · Due {formatDateShort(o.dueDate)}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[#F3F4F6] flex items-center justify-between text-[11px] font-mono tabular-nums">
                        <span className="text-[#4B5563]">{o.labourHours.toFixed(1)}h</span>
                        <span
                          className={
                            margin >= 30
                              ? 'text-[#15803D] font-medium'
                              : margin >= 15
                              ? 'text-[#B45309] font-medium'
                              : 'text-[#B91C1C] font-medium'
                          }
                        >
                          {formatPct(margin)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => onOpenCostLog(o)}
                          className="flex-1 px-2 py-1.5 text-[11px] font-medium text-[#1E3A34] bg-[#EFF5F3] hover:bg-[#D9E7E3] rounded transition-colors inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-3 h-3" /> Log Cost
                        </button>
                        {nextStage && (
                          <button
                            type="button"
                            onClick={() => void onAdvanceStage(o, nextStage)}
                            title={`Move to ${STAGE_LABELS[nextStage]}`}
                            className="px-2 py-1.5 text-[11px] font-medium text-white bg-[#1E3A34] hover:bg-[#162B26] rounded transition-colors inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                          >
                            Next <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </Panel>
                  );
                })
              )}
            </div>
          );
        })}
      </div>

      {/* Recent Material & Labour Cost Logs */}
      <Panel className="overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5E7EB]">
          <h2 className="text-base font-semibold text-[#111827]">Recent Material &amp; Labour Logs</h2>
          <p className="text-xs text-[#6B7280]">Audit trail feeding directly into job costing and P&amp;L</p>
        </div>
        {costLogs.length === 0 ? (
          <p className="p-6 text-sm text-[#6B7280]">
            No itemized cost logs yet. Click &ldquo;Log Cost&rdquo; on any job card above to record timber, hardware, or labour hours.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-xs font-medium text-[#6B7280]">
                <tr>
                  <th className="text-left px-6 py-2.5">Date</th>
                  <th className="text-left px-4 py-2.5">Order</th>
                  <th className="text-left px-4 py-2.5">Type</th>
                  <th className="text-left px-4 py-2.5">Description</th>
                  <th className="text-right px-4 py-2.5">Qty / Hrs</th>
                  <th className="text-right px-6 py-2.5">Total Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {costLogs.slice(0, 15).map((log) => (
                  <tr key={log.id} className="hover:bg-[#F9FAFB]">
                    <td className="px-6 py-2.5 text-xs text-[#6B7280] tabular-nums whitespace-nowrap">
                      {formatDateShort(log.loggedDate)}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-[#111827] whitespace-nowrap">
                      {log.orderNumber}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-[#4B5563] capitalize whitespace-nowrap">
                      {log.logType}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-[#111827]">
                      {log.description}
                      {log.workerName && (
                        <span className="text-[#6B7280]"> · {log.workerName}</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs text-[#4B5563] tabular-nums whitespace-nowrap">
                      {log.quantity}
                    </td>
                    <td className="px-6 py-2.5 text-right font-mono text-xs font-medium text-[#111827] tabular-nums whitespace-nowrap">
                      {formatMoney(log.totalCost, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {/* Cost Log Modal */}
      <Modal
        open={!!costLogOrder}
        onClose={onCloseCostLog}
        title={costLogOrder ? `Log Cost · ${costLogOrder.orderNumber}` : 'Log Job Cost'}
        subtitle={costLogOrder?.itemName}
        maxWidth="max-w-lg"
      >
        {costLogOrder && (
          <form onSubmit={handleSubmitLog} className="space-y-4">
            <div className="flex items-center gap-1 p-1 bg-[#EAECEF] rounded-md">
              {(['material', 'labour', 'other'] as CostLogType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleTypeChange(t)}
                  className={`flex-1 py-1.5 text-xs font-medium rounded capitalize transition-colors cursor-pointer ${
                    logType === t ? 'bg-white text-[#111827] shadow-xs' : 'text-[#4B5563]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {logType === 'material' && (
              <Field label="Pull from Inventory (optional)">
                <select
                  value={selectedInvId}
                  onChange={(e) => handlePickInventory(e.target.value)}
                  className={inputCls}
                >
                  <option value="">Manual entry (do not deduct stock)</option>
                  {inventory.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.sku} · {item.name} ({item.stockQty} {item.unit} @ {formatMoney(item.unitCost, currency)})
                    </option>
                  ))}
                </select>
              </Field>
            )}

            <Field label="Description">
              <input
                type="text"
                required
                maxLength={180}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={logType === 'labour' ? 'Joinery, sanding & oil finishing' : 'Material or supply name'}
                className={inputCls}
              />
            </Field>

            <div className="grid grid-cols-2 gap-4">
              <Field label={logType === 'labour' ? 'Hours Worked' : 'Quantity'}>
                <input
                  type="number"
                  required
                  min="0.1"
                  step="0.1"
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className={`${inputCls} font-mono`}
                />
              </Field>
              <Field label={logType === 'labour' ? 'Hourly Rate' : 'Unit Cost'}>
                <input
                  type="number"
                  required
                  min={0}
                  step="0.01"
                  value={unitCost}
                  onChange={(e) => setUnitCost(Number(e.target.value))}
                  className={`${inputCls} font-mono`}
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Field label="Craftsman / Staff">
                <input
                  type="text"
                  maxLength={100}
                  value={workerName}
                  onChange={(e) => setWorkerName(e.target.value)}
                  className={inputCls}
                />
              </Field>
              <Field label="Date">
                <input
                  type="date"
                  required
                  value={loggedDate}
                  onChange={(e) => setLoggedDate(e.target.value)}
                  className={inputCls}
                />
              </Field>
            </div>

            {logType === 'material' && selectedInv && (
              <label className="flex items-center gap-2 text-xs text-[#374151] cursor-pointer">
                <input
                  type="checkbox"
                  checked={deductStock}
                  onChange={(e) => setDeductStock(e.target.checked)}
                  className="accent-[#1E3A34]"
                />
                Deduct {quantity} {selectedInv.unit} from {selectedInv.name} stock (currently {selectedInv.stockQty})
              </label>
            )}

            <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-md px-4 py-3 flex items-center justify-between text-xs">
              <span className="text-[#4B5563]">Added to order direct cost</span>
              <span className="font-mono text-sm font-semibold text-[#111827] tabular-nums">
                {formatMoney(Math.max(0, quantity * unitCost), currency)}
              </span>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="secondary" onClick={onCloseCostLog}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting ? 'Logging...' : 'Save Cost Entry'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
