import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import {
  INVENTORY_CATEGORY_LABELS,
  STAGE_LABELS,
  type CostLogRecord,
  type CurrencyCode,
  type ExpenseRecord,
  type InventoryItem,
  type OrderRecord,
} from '../../types';
import {
  computePnL,
  downloadCsv,
  formatDateShort,
  formatMoney,
  formatPct,
  getOrderDirectCost,
  getOrderMargin,
  getOrderProfit,
} from '../../lib/format';
import { Button, Panel } from '../ui/Primitives';

interface ReportsViewProps {
  workspaceName: string;
  currency: CurrencyCode;
  orders: OrderRecord[];
  inventory: InventoryItem[];
  costLogs: CostLogRecord[];
  expenses: ExpenseRecord[];
}

type ReportTab = 'jobs' | 'inventory' | 'labour' | 'deliveries';

export function ReportsView({
  workspaceName,
  currency,
  orders,
  inventory,
  costLogs,
  expenses,
}: ReportsViewProps) {
  const [tab, setTab] = useState<ReportTab>('jobs');

  const pnl = useMemo(() => computePnL(orders, expenses), [orders, expenses]);
  const recognizedOrders = useMemo(
    () => orders.filter((o) => o.stage !== 'quote' && o.stage !== 'cancelled'),
    [orders]
  );

  const exportCurrentCsv = () => {
    if (tab === 'jobs') {
      downloadCsv(
        'taz-job-profitability-report.csv',
        ['Order', 'Customer', 'Piece', 'Stage', 'Revenue', 'Materials', 'Labour Hours', 'Labour Cost', 'Other Direct', 'Gross Profit', 'Margin %'],
        recognizedOrders.map((o) => [
          o.orderNumber,
          o.customerName,
          o.itemName,
          STAGE_LABELS[o.stage],
          o.salePrice,
          o.materialCost,
          o.labourHours,
          o.labourCost,
          o.otherDirectCost,
          getOrderProfit(o),
          getOrderMargin(o).toFixed(1),
        ])
      );
    } else if (tab === 'inventory') {
      downloadCsv(
        'taz-inventory-valuation.csv',
        ['SKU', 'Name', 'Category', 'Qty', 'Unit', 'Unit Cost', 'Total Value', 'Reorder Level'],
        inventory.map((i) => [
          i.sku,
          i.name,
          INVENTORY_CATEGORY_LABELS[i.category],
          i.stockQty,
          i.unit,
          i.unitCost,
          (i.stockQty * i.unitCost).toFixed(2),
          i.reorderLevel,
        ])
      );
    } else if (tab === 'labour') {
      downloadCsv(
        'taz-cost-audit-log.csv',
        ['Date', 'Order', 'Type', 'Description', 'Craftsman', 'Qty/Hrs', 'Unit Cost', 'Total Cost'],
        costLogs.map((l) => [
          l.loggedDate,
          l.orderNumber,
          l.logType,
          l.description,
          l.workerName,
          l.quantity,
          l.unitCost,
          l.totalCost,
        ])
      );
    } else {
      downloadCsv(
        'taz-delivery-performance.csv',
        ['Order', 'Customer', 'Address', 'Stage', 'Delivery Date', 'Driver', 'Vehicle'],
        orders
          .filter((o) => ['ready', 'dispatched', 'delivered'].includes(o.stage))
          .map((o) => [
            o.orderNumber,
            o.customerName,
            o.deliveryAddress,
            STAGE_LABELS[o.stage],
            o.deliveryDate,
            o.driverName,
            o.vehicle,
          ])
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EAECEF] rounded-md">
          {[
            { id: 'jobs' as const, label: 'Job Profitability' },
            { id: 'inventory' as const, label: 'Inventory Valuation' },
            { id: 'labour' as const, label: 'Cost Log Audit' },
            { id: 'deliveries' as const, label: 'Delivery Log' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                tab === item.id ? 'bg-white text-[#111827] shadow-xs' : 'text-[#4B5563]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="secondary" size="sm" onClick={exportCurrentCsv}>
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </Button>
          <Button variant="primary" size="sm" onClick={() => window.print()}>
            <Printer className="w-3.5 h-3.5" />
            Print Report
          </Button>
        </div>
      </div>

      <Panel className="overflow-hidden">
        <div className="px-6 py-5 border-b border-[#E5E7EB] flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-[#111827]">
              {workspaceName} —{' '}
              {tab === 'jobs'
                ? 'Job Profitability Audit'
                : tab === 'inventory'
                ? 'Inventory Valuation Report'
                : tab === 'labour'
                ? 'Material & Labour Audit Trail'
                : 'Delivery Performance Log'}
            </h2>
            <p className="text-xs text-[#6B7280] mt-0.5 tabular-nums">
              Generated {new Date().toLocaleDateString('en-US', { dateStyle: 'medium' })} · Revenue{' '}
              {formatMoney(pnl.revenue, currency)} · Net Profit{' '}
              {formatMoney(pnl.netProfit, currency)} ({formatPct(pnl.netMarginPct)})
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          {tab === 'jobs' && (
            <table className="w-full text-sm">
              <thead className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-xs font-medium text-[#6B7280]">
                <tr>
                  <th className="text-left px-6 py-3">Order</th>
                  <th className="text-left px-4 py-3">Piece</th>
                  <th className="text-right px-4 py-3">Revenue</th>
                  <th className="text-right px-4 py-3">Materials</th>
                  <th className="text-right px-4 py-3">Labour</th>
                  <th className="text-right px-4 py-3">Total Cost</th>
                  <th className="text-right px-4 py-3">Profit</th>
                  <th className="text-right px-6 py-3">Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {recognizedOrders.map((o) => {
                  const direct = getOrderDirectCost(o);
                  const profit = getOrderProfit(o);
                  const margin = getOrderMargin(o);
                  return (
                    <tr key={o.id}>
                      <td className="px-6 py-2.5 font-mono text-xs text-[#111827] whitespace-nowrap">
                        {o.orderNumber}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-[#111827]">
                        {o.itemName}
                        <span className="text-[#6B7280]"> · {o.customerName}</span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                        {formatMoney(o.salePrice, currency)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs text-[#4B5563] tabular-nums">
                        {formatMoney(o.materialCost, currency)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs text-[#4B5563] tabular-nums">
                        {formatMoney(o.labourCost, currency)} ({o.labourHours}h)
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs text-[#111827] tabular-nums">
                        {formatMoney(direct, currency)}
                      </td>
                      <td
                        className={`px-4 py-2.5 text-right font-mono text-xs font-medium tabular-nums ${
                          profit >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {formatMoney(profit, currency)}
                      </td>
                      <td className="px-6 py-2.5 text-right font-mono text-xs tabular-nums">
                        {formatPct(margin)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-[#F9FAFB] border-t border-[#E5E7EB] font-semibold text-xs font-mono tabular-nums">
                <tr>
                  <td colSpan={2} className="px-6 py-3 font-sans text-[#111827]">
                    Total Recognized ({recognizedOrders.length} orders)
                  </td>
                  <td className="px-4 py-3 text-right">{formatMoney(pnl.revenue, currency)}</td>
                  <td className="px-4 py-3 text-right">{formatMoney(pnl.materialCost, currency)}</td>
                  <td className="px-4 py-3 text-right">{formatMoney(pnl.labourCost, currency)}</td>
                  <td className="px-4 py-3 text-right">{formatMoney(pnl.totalCOGS, currency)}</td>
                  <td className="px-4 py-3 text-right text-[#15803D]">
                    {formatMoney(pnl.grossProfit, currency)}
                  </td>
                  <td className="px-6 py-3 text-right">{formatPct(pnl.grossMarginPct)}</td>
                </tr>
              </tfoot>
            </table>
          )}

          {tab === 'inventory' && (
            <table className="w-full text-sm">
              <thead className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-xs font-medium text-[#6B7280]">
                <tr>
                  <th className="text-left px-6 py-3">SKU</th>
                  <th className="text-left px-4 py-3">Material / Piece</th>
                  <th className="text-left px-4 py-3">Category</th>
                  <th className="text-right px-4 py-3">Qty</th>
                  <th className="text-right px-4 py-3">Unit Cost</th>
                  <th className="text-right px-6 py-3">Stock Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {inventory.map((i) => (
                  <tr key={i.id}>
                    <td className="px-6 py-2.5 font-mono text-xs">{i.sku}</td>
                    <td className="px-4 py-2.5 text-xs font-medium text-[#111827]">{i.name}</td>
                    <td className="px-4 py-2.5 text-xs text-[#4B5563]">
                      {INVENTORY_CATEGORY_LABELS[i.category]}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                      {i.stockQty} {i.unit}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                      {formatMoney(i.unitCost, currency)}
                    </td>
                    <td className="px-6 py-2.5 text-right font-mono text-xs font-medium tabular-nums">
                      {formatMoney(i.stockQty * i.unitCost, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'labour' && (
            <table className="w-full text-sm">
              <thead className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-xs font-medium text-[#6B7280]">
                <tr>
                  <th className="text-left px-6 py-3">Date</th>
                  <th className="text-left px-4 py-3">Order</th>
                  <th className="text-left px-4 py-3">Type</th>
                  <th className="text-left px-4 py-3">Description</th>
                  <th className="text-left px-4 py-3">Staff</th>
                  <th className="text-right px-6 py-3">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {costLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-sm text-[#6B7280]">
                      No itemized cost logs recorded yet.
                    </td>
                  </tr>
                ) : (
                  costLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-6 py-2.5 text-xs tabular-nums">{formatDateShort(l.loggedDate)}</td>
                      <td className="px-4 py-2.5 font-mono text-xs">{l.orderNumber}</td>
                      <td className="px-4 py-2.5 text-xs capitalize">{l.logType}</td>
                      <td className="px-4 py-2.5 text-xs">{l.description}</td>
                      <td className="px-4 py-2.5 text-xs text-[#6B7280]">{l.workerName || '—'}</td>
                      <td className="px-6 py-2.5 text-right font-mono text-xs tabular-nums">
                        {formatMoney(l.totalCost, currency)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {tab === 'deliveries' && (
            <table className="w-full text-sm">
              <thead className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-xs font-medium text-[#6B7280]">
                <tr>
                  <th className="text-left px-6 py-3">Order</th>
                  <th className="text-left px-4 py-3">Customer</th>
                  <th className="text-left px-4 py-3">Address</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-left px-4 py-3">Delivery Date</th>
                  <th className="text-left px-6 py-3">Driver</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {orders
                  .filter((o) => ['ready', 'dispatched', 'delivered'].includes(o.stage))
                  .map((o) => (
                    <tr key={o.id}>
                      <td className="px-6 py-2.5 font-mono text-xs">{o.orderNumber}</td>
                      <td className="px-4 py-2.5 text-xs font-medium">{o.customerName}</td>
                      <td className="px-4 py-2.5 text-xs text-[#4B5563]">{o.deliveryAddress || '—'}</td>
                      <td className="px-4 py-2.5 text-xs">{STAGE_LABELS[o.stage]}</td>
                      <td className="px-4 py-2.5 text-xs tabular-nums">{formatDateShort(o.deliveryDate)}</td>
                      <td className="px-6 py-2.5 text-xs">{o.driverName || 'Unassigned'}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </div>
      </Panel>
    </div>
  );
}
