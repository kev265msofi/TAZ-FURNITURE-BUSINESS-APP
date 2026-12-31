import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Plus, Trash2 } from 'lucide-react';
import {
  EXPENSE_CATEGORY_LABELS,
  ORDER_CATEGORY_LABELS,
  type CurrencyCode,
  type ExpenseCategory,
  type ExpenseRecord,
  type OrderCategory,
  type OrderRecord,
} from '../../types';
import {
  buildMonthlySeries,
  computePnL,
  downloadCsv,
  formatDateShort,
  formatMoney,
  formatMonthLabel,
  formatPct,
  getOrderDirectCost,
  getOrderProfit,
  todayDateKey,
} from '../../lib/format';
import { type ExpenseInput } from '../../lib/firestoreOps';
import { Button, Field, inputCls, Modal, Panel } from '../ui/Primitives';

interface FinancialsViewProps {
  currency: CurrencyCode;
  orders: OrderRecord[];
  expenses: ExpenseRecord[];
  onSaveExpense: (input: ExpenseInput) => Promise<void>;
  onDeleteExpense: (expenseId: string) => Promise<void>;
}

const COST_COLORS = ['#1E3A34', '#4B5563', '#B45309', '#9CA3AF'];

export function FinancialsView({
  currency,
  orders,
  expenses,
  onSaveExpense,
  onDeleteExpense,
}: FinancialsViewProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('rent');
  const [amount, setAmount] = useState(0);
  const [expenseDate, setExpenseDate] = useState(todayDateKey());
  const [vendor, setVendor] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const monthOptions = useMemo(() => {
    const set = new Set<string>();
    orders.forEach((o) => {
      if (o.orderMonth) set.add(o.orderMonth);
    });
    expenses.forEach((e) => {
      if (e.expenseMonth) set.add(e.expenseMonth);
    });
    return Array.from(set).sort().reverse();
  }, [orders, expenses]);

  const scopedOrders = useMemo(
    () =>
      selectedMonth === 'all' ? orders : orders.filter((o) => o.orderMonth === selectedMonth),
    [orders, selectedMonth]
  );

  const scopedExpenses = useMemo(
    () =>
      selectedMonth === 'all'
        ? expenses
        : expenses.filter((e) => e.expenseMonth === selectedMonth),
    [expenses, selectedMonth]
  );

  const pnl = useMemo(() => computePnL(scopedOrders, scopedExpenses), [scopedOrders, scopedExpenses]);
  const monthlySeries = useMemo(() => buildMonthlySeries(orders, expenses), [orders, expenses]);

  const costBreakdown = useMemo(
    () =>
      [
        { name: 'Direct Materials', value: pnl.materialCost },
        { name: 'Direct Labour', value: pnl.labourCost },
        { name: 'Other Direct', value: pnl.otherDirectCost },
        { name: 'Operating Overhead', value: pnl.operatingExpenses },
      ].filter((item) => item.value > 0),
    [pnl]
  );

  const categoryProfit = useMemo(() => {
    const map = new Map<OrderCategory, { category: string; revenue: number; cost: number; profit: number }>();
    for (const o of scopedOrders) {
      if (o.stage === 'quote' || o.stage === 'cancelled') continue;
      const cur = map.get(o.category) || {
        category: ORDER_CATEGORY_LABELS[o.category],
        revenue: 0,
        cost: 0,
        profit: 0,
      };
      cur.revenue += o.salePrice || 0;
      cur.cost += getOrderDirectCost(o);
      cur.profit += getOrderProfit(o);
      map.set(o.category, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.profit - a.profit);
  }, [scopedOrders]);

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || amount <= 0) return;
    setSaving(true);
    try {
      await onSaveExpense({ title, category, amount, expenseDate, vendor, notes });
      setTitle('');
      setAmount(0);
      setVendor('');
      setNotes('');
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleExportPnL = () => {
    downloadCsv(
      `taz-furniture-pnl-${selectedMonth}.csv`,
      ['Line Item', 'Amount', 'Pct of Revenue'],
      [
        ['Recognized Revenue', pnl.revenue.toFixed(2), '100.0%'],
        ['Direct Materials Cost', (-pnl.materialCost).toFixed(2), formatPct(pnl.revenue > 0 ? (pnl.materialCost / pnl.revenue) * 100 : 0)],
        ['Direct Labour Cost', (-pnl.labourCost).toFixed(2), formatPct(pnl.revenue > 0 ? (pnl.labourCost / pnl.revenue) * 100 : 0)],
        ['Other Direct Cost', (-pnl.otherDirectCost).toFixed(2), formatPct(pnl.revenue > 0 ? (pnl.otherDirectCost / pnl.revenue) * 100 : 0)],
        ['Total Cost of Goods Sold (COGS)', (-pnl.totalCOGS).toFixed(2), formatPct(pnl.revenue > 0 ? (pnl.totalCOGS / pnl.revenue) * 100 : 0)],
        ['Gross Profit', pnl.grossProfit.toFixed(2), formatPct(pnl.grossMarginPct)],
        ['Operating Expenses (Overhead)', (-pnl.operatingExpenses).toFixed(2), formatPct(pnl.revenue > 0 ? (pnl.operatingExpenses / pnl.revenue) * 100 : 0)],
        ['Net Profit', pnl.netProfit.toFixed(2), formatPct(pnl.netMarginPct)],
      ]
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="text-xs font-medium text-[#4B5563]">Accounting period:</span>
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3 py-2 text-xs bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:border-[#1E3A34]"
          >
            <option value="all">All Recorded Months</option>
            {monthOptions.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2.5">
          <Button variant="secondary" size="sm" onClick={handleExportPnL}>
            <Download className="w-3.5 h-3.5" />
            Export P&amp;L CSV
          </Button>
          <Button variant="primary" size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            Record Expense
          </Button>
        </div>
      </div>

      {/* P&L Statement + Cost Composition */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <Panel className="xl:col-span-7 overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-[#E5E7EB]">
            <h2 className="text-base font-semibold text-[#111827]">
              Profit &amp; Loss Statement
            </h2>
            <p className="text-xs text-[#6B7280]">
              {selectedMonth === 'all' ? 'All recorded periods' : formatMonthLabel(selectedMonth)} ·
              excludes quotes and cancelled orders
            </p>
          </div>
          <div className="divide-y divide-[#E5E7EB] text-sm flex-1">
            {[
              { label: 'Recognized Sales Revenue', val: pnl.revenue, pct: 100, bold: true },
              {
                label: 'Less: Direct Materials Cost',
                val: -pnl.materialCost,
                pct: pnl.revenue > 0 ? (pnl.materialCost / pnl.revenue) * 100 : 0,
              },
              {
                label: 'Less: Direct Workshop Labour',
                val: -pnl.labourCost,
                pct: pnl.revenue > 0 ? (pnl.labourCost / pnl.revenue) * 100 : 0,
              },
              {
                label: 'Less: Other Direct Job Costs',
                val: -pnl.otherDirectCost,
                pct: pnl.revenue > 0 ? (pnl.otherDirectCost / pnl.revenue) * 100 : 0,
              },
              {
                label: 'Gross Profit (After Materials & Labour)',
                val: pnl.grossProfit,
                pct: pnl.grossMarginPct,
                highlight: true,
              },
              {
                label: 'Less: Operating Expenses (Overhead)',
                val: -pnl.operatingExpenses,
                pct: pnl.revenue > 0 ? (pnl.operatingExpenses / pnl.revenue) * 100 : 0,
              },
              {
                label: 'Net Profit / (Loss)',
                val: pnl.netProfit,
                pct: pnl.netMarginPct,
                total: true,
              },
            ].map((row) => (
              <div
                key={row.label}
                className={`px-6 py-3.5 flex items-center justify-between gap-4 ${
                  row.total
                    ? 'bg-[#F9FAFB] font-semibold'
                    : row.highlight
                    ? 'bg-[#EFF5F3]/60 font-medium'
                    : ''
                }`}
              >
                <span className={row.bold || row.total || row.highlight ? 'text-[#111827]' : 'text-[#4B5563]'}>
                  {row.label}
                </span>
                <div className="flex items-center gap-6 shrink-0 font-mono tabular-nums">
                  <span className="text-xs text-[#6B7280] w-14 text-right">
                    {formatPct(row.pct)}
                  </span>
                  <span
                    className={`w-28 text-right ${
                      row.total || row.highlight
                        ? row.val >= 0
                          ? 'text-[#15803D]'
                          : 'text-[#B91C1C]'
                        : 'text-[#111827]'
                    }`}
                  >
                    {formatMoney(row.val, currency)}
                  </span>
                </div>
              </div>
            ))}
          </div>
          <div className="px-6 py-3 bg-[#F9FAFB] border-t border-[#E5E7EB] flex flex-wrap justify-between gap-4 text-xs text-[#4B5563] tabular-nums">
            <span>Cash Collected: {formatMoney(pnl.collectedCash, currency)}</span>
            <span>Accounts Receivable: {formatMoney(pnl.receivables, currency)}</span>
            <span>Revenue / Labour Hour: {formatMoney(pnl.revenuePerLabourHour, currency)}</span>
          </div>
        </Panel>

        <Panel className="xl:col-span-5 p-6 flex flex-col">
          <h2 className="text-base font-semibold text-[#111827]">Total Cost Breakdown</h2>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Share of direct materials, labour, and operating overhead
          </p>
          <div className="flex-1 min-h-[220px] flex items-center justify-center mt-2">
            {costBreakdown.length === 0 ? (
              <p className="text-sm text-[#6B7280]">No costs logged for this period.</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={costBreakdown}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={88}
                    paddingAngle={2}
                  >
                    {costBreakdown.map((_, idx) => (
                      <Cell key={idx} fill={COST_COLORS[idx % COST_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: unknown) => formatMoney(Number(v ?? 0), currency)} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="space-y-2 mt-2 pt-3 border-t border-[#E5E7EB]">
            {costBreakdown.map((item, idx) => (
              <div key={item.name} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 text-[#4B5563]">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: COST_COLORS[idx % COST_COLORS.length] }}
                    aria-hidden="true"
                  />
                  <span>{item.name}</span>
                </div>
                <span className="font-mono text-[#111827] tabular-nums">
                  {formatMoney(item.value, currency)}
                </span>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      {/* Monthly Profit Trend + Category Profitability */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <Panel className="xl:col-span-7 p-6">
          <h2 className="text-base font-semibold text-[#111827]">Monthly Cost Stack vs Profit</h2>
          <p className="text-xs text-[#6B7280] mt-0.5 mb-5">
            Track margin resilience as materials, labour, and rent shift month to month
          </p>
          {monthlySeries.length === 0 ? (
            <p className="py-12 text-center text-sm text-[#6B7280]">No monthly data yet.</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#6B7280' }} axisLine={{ stroke: '#E5E7EB' }} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#6B7280' }} axisLine={false} tickLine={false} tickFormatter={(v) => formatMoney(Number(v), currency, true)} width={60} />
                <Tooltip formatter={(v: unknown) => formatMoney(Number(v ?? 0), currency)} />
                <Bar dataKey="materials" name="Materials" stackId="c" fill="#1E3A34" />
                <Bar dataKey="labour" name="Labour" stackId="c" fill="#4B5563" />
                <Bar dataKey="overhead" name="Overhead" stackId="c" fill="#9CA3AF" radius={[3, 3, 0, 0]} />
                <Bar dataKey="netProfit" name="Net Profit" fill="#15803D" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Panel>

        <Panel className="xl:col-span-5 overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E5E7EB]">
            <h2 className="text-base font-semibold text-[#111827]">Profit by Product Line</h2>
            <p className="text-xs text-[#6B7280]">Gross margin across furniture categories</p>
          </div>
          {categoryProfit.length === 0 ? (
            <p className="p-6 text-sm text-[#6B7280]">No recognized sales for this period.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-xs font-medium text-[#6B7280]">
                <tr>
                  <th className="text-left px-6 py-2.5">Line</th>
                  <th className="text-right px-4 py-2.5">Revenue</th>
                  <th className="text-right px-6 py-2.5">Gross Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {categoryProfit.map((c) => {
                  const pct = c.revenue > 0 ? (c.profit / c.revenue) * 100 : 0;
                  return (
                    <tr key={c.category}>
                      <td className="px-6 py-3 text-xs font-medium text-[#111827]">{c.category}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-[#4B5563] tabular-nums">
                        {formatMoney(c.revenue, currency)}
                      </td>
                      <td className="px-6 py-3 text-right font-mono text-xs tabular-nums">
                        <span className={c.profit >= 0 ? 'text-[#15803D] font-medium' : 'text-[#B91C1C] font-medium'}>
                          {formatMoney(c.profit, currency)}
                        </span>
                        <span className="text-[#6B7280] ml-1.5">({formatPct(pct)})</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Panel>
      </div>

      {/* Operating Expenses Ledger */}
      <Panel className="overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#111827]">Operating Expenses (Overhead)</h2>
            <p className="text-xs text-[#6B7280]">
              Rent, power, fleet fuel, tooling, and showroom costs deducted from gross profit
            </p>
          </div>
          <span className="font-mono text-sm font-semibold text-[#111827] tabular-nums">
            Total {formatMoney(pnl.operatingExpenses, currency)}
          </span>
        </div>
        {scopedExpenses.length === 0 ? (
          <p className="p-6 text-sm text-[#6B7280]">No operating expenses recorded in this period.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-xs font-medium text-[#6B7280]">
                <tr>
                  <th className="text-left px-6 py-2.5">Date</th>
                  <th className="text-left px-4 py-2.5">Expense</th>
                  <th className="text-left px-4 py-2.5">Category</th>
                  <th className="text-left px-4 py-2.5">Vendor</th>
                  <th className="text-right px-4 py-2.5">Amount</th>
                  <th className="text-right px-6 py-2.5">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {scopedExpenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-[#F9FAFB]">
                    <td className="px-6 py-2.5 text-xs text-[#6B7280] tabular-nums whitespace-nowrap">
                      {formatDateShort(exp.expenseDate)}
                    </td>
                    <td className="px-4 py-2.5 text-xs font-medium text-[#111827]">{exp.title}</td>
                    <td className="px-4 py-2.5 text-xs text-[#4B5563] whitespace-nowrap">
                      {EXPENSE_CATEGORY_LABELS[exp.category]}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-[#6B7280]">{exp.vendor || '—'}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs font-medium text-[#111827] tabular-nums whitespace-nowrap">
                      {formatMoney(exp.amount, currency)}
                    </td>
                    <td className="px-6 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete expense "${exp.title}"?`)) {
                            void onDeleteExpense(exp.id);
                          }
                        }}
                        className="p-1 text-[#6B7280] hover:text-[#B91C1C] rounded hover:bg-[#FEF2F2] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Operating Expense"
        subtitle="Deducted from gross profit to calculate net profit and loss."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveExpense} className="space-y-4">
          <Field label="Expense Title">
            <input
              type="text"
              required
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Monthly Workshop Rent"
              className={inputCls}
            />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Category">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className={inputCls}
              >
                {Object.entries(EXPENSE_CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Amount">
              <input
                type="number"
                required
                min="0.01"
                step="0.01"
                value={amount || ''}
                onChange={(e) => setAmount(Number(e.target.value))}
                className={`${inputCls} font-mono`}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Date">
              <input
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className={inputCls}
              />
            </Field>
            <Field label="Vendor / Payee">
              <input
                type="text"
                maxLength={120}
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                className={inputCls}
              />
            </Field>
          </div>
          <Field label="Notes">
            <textarea
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={inputCls}
            />
          </Field>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Expense'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
