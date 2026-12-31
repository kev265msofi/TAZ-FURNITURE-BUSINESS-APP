import { format, parseISO } from 'date-fns';
import {
  CURRENCY_SYMBOLS,
  type CurrencyCode,
  type ExpenseRecord,
  type OrderRecord,
} from '../types';

export function formatMoney(amount: number, currency: CurrencyCode = 'USD', compact = false): string {
  const sym = CURRENCY_SYMBOLS[currency] ?? '$';
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (compact && abs >= 1000) {
    if (abs >= 1_000_000) {
      return `${sign}${sym}${(abs / 1_000_000).toFixed(1)}M`;
    }
    return `${sign}${sym}${(abs / 1000).toFixed(1)}k`;
  }
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${sign}${sym}${formatted}`;
}

export function formatPct(value: number): string {
  if (!Number.isFinite(value)) return '0.0%';
  return `${value.toFixed(1)}%`;
}

export function formatDateShort(dateStr: string): string {
  if (!dateStr) return 'Unscheduled';
  try {
    return format(parseISO(dateStr), 'MMM d, yyyy');
  } catch {
    return dateStr;
  }
}

export function formatMonthLabel(monthKey: string): string {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return monthKey;
  try {
    return format(parseISO(`${monthKey}-01`), 'MMM yyyy');
  } catch {
    return monthKey;
  }
}

export function currentMonthKey(): string {
  return format(new Date(), 'yyyy-MM');
}

export function todayDateKey(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function getOrderDirectCost(order: OrderRecord): number {
  return (order.materialCost || 0) + (order.labourCost || 0) + (order.otherDirectCost || 0);
}

export function getOrderProfit(order: OrderRecord): number {
  return (order.salePrice || 0) - getOrderDirectCost(order);
}

export function getOrderMargin(order: OrderRecord): number {
  if (!order.salePrice || order.salePrice <= 0) return 0;
  return (getOrderProfit(order) / order.salePrice) * 100;
}

export interface PnLSummary {
  revenue: number;
  collectedCash: number;
  receivables: number;
  materialCost: number;
  labourCost: number;
  otherDirectCost: number;
  totalCOGS: number;
  grossProfit: number;
  grossMarginPct: number;
  operatingExpenses: number;
  netProfit: number;
  netMarginPct: number;
  activeOrderCount: number;
  quoteCount: number;
  deliveredCount: number;
  labourHours: number;
  revenuePerLabourHour: number;
}

export function computePnL(orders: OrderRecord[], expenses: ExpenseRecord[]): PnLSummary {
  const recognized = orders.filter((o) => o.stage !== 'quote' && o.stage !== 'cancelled');
  const quotes = orders.filter((o) => o.stage === 'quote');
  const delivered = recognized.filter((o) => o.stage === 'delivered');

  const revenue = recognized.reduce((sum, o) => sum + (o.salePrice || 0), 0);
  const collectedCash = recognized.reduce(
    (sum, o) => sum + (o.paymentStatus === 'paid' ? o.salePrice || 0 : Math.min(o.depositPaid || 0, o.salePrice || 0)),
    0
  );
  const materialCost = recognized.reduce((sum, o) => sum + (o.materialCost || 0), 0);
  const labourCost = recognized.reduce((sum, o) => sum + (o.labourCost || 0), 0);
  const otherDirectCost = recognized.reduce((sum, o) => sum + (o.otherDirectCost || 0), 0);
  const labourHours = recognized.reduce((sum, o) => sum + (o.labourHours || 0), 0);

  const totalCOGS = materialCost + labourCost + otherDirectCost;
  const grossProfit = revenue - totalCOGS;
  const operatingExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  const netProfit = grossProfit - operatingExpenses;

  return {
    revenue,
    collectedCash,
    receivables: Math.max(0, revenue - collectedCash),
    materialCost,
    labourCost,
    otherDirectCost,
    totalCOGS,
    grossProfit,
    grossMarginPct: revenue > 0 ? (grossProfit / revenue) * 100 : 0,
    operatingExpenses,
    netProfit,
    netMarginPct: revenue > 0 ? (netProfit / revenue) * 100 : 0,
    activeOrderCount: recognized.filter((o) => o.stage !== 'delivered').length,
    quoteCount: quotes.length,
    deliveredCount: delivered.length,
    labourHours,
    revenuePerLabourHour: labourHours > 0 ? revenue / labourHours : 0,
  };
}

export interface MonthlySeriesPoint {
  month: string;
  label: string;
  revenue: number;
  materials: number;
  labour: number;
  overhead: number;
  directTotal: number;
  grossProfit: number;
  netProfit: number;
}

export function buildMonthlySeries(
  orders: OrderRecord[],
  expenses: ExpenseRecord[]
): MonthlySeriesPoint[] {
  const buckets = new Map<string, MonthlySeriesPoint>();
  const ensure = (month: string) => {
    if (!buckets.has(month)) {
      buckets.set(month, {
        month,
        label: formatMonthLabel(month),
        revenue: 0,
        materials: 0,
        labour: 0,
        overhead: 0,
        directTotal: 0,
        grossProfit: 0,
        netProfit: 0,
      });
    }
    return buckets.get(month)!;
  };

  for (const o of orders) {
    if (o.stage === 'quote' || o.stage === 'cancelled') continue;
    const b = ensure(o.orderMonth || currentMonthKey());
    b.revenue += o.salePrice || 0;
    b.materials += o.materialCost || 0;
    b.labour += o.labourCost || 0;
    b.directTotal += getOrderDirectCost(o);
  }

  for (const e of expenses) {
    const b = ensure(e.expenseMonth || currentMonthKey());
    b.overhead += e.amount || 0;
  }

  return Array.from(buckets.values())
    .map((b) => ({
      ...b,
      grossProfit: b.revenue - b.directTotal,
      netProfit: b.revenue - b.directTotal - b.overhead,
    }))
    .sort((a, b) => a.month.localeCompare(b.month));
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
