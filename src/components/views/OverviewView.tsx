import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Plus } from 'lucide-react';
import {
  PRODUCT_IMAGES,
  STAGE_LABELS,
  type CurrencyCode,
  type ExpenseRecord,
  type InventoryItem,
  type NavSection,
  type OrderRecord,
} from '../../types';
import {
  buildMonthlySeries,
  computePnL,
  formatDateShort,
  formatMoney,
  formatPct,
  getOrderMargin,
} from '../../lib/format';
import { Button, Panel, ProductThumb, stageTextColor } from '../ui/Primitives';

interface OverviewViewProps {
  currency: CurrencyCode;
  orders: OrderRecord[];
  inventory: InventoryItem[];
  expenses: ExpenseRecord[];
  seeded: boolean;
  seeding: boolean;
  onSeedSampleData: () => void;
  onNavigate: (section: NavSection) => void;
  onNewOrder: () => void;
}

export function OverviewView({
  currency,
  orders,
  inventory,
  expenses,
  seeded,
  seeding,
  onSeedSampleData,
  onNavigate,
  onNewOrder,
}: OverviewViewProps) {
  const pnl = useMemo(() => computePnL(orders, expenses), [orders, expenses]);
  const monthlySeries = useMemo(() => buildMonthlySeries(orders, expenses), [orders, expenses]);

  const activeWorkshopOrders = useMemo(
    () =>
      orders
        .filter((o) => ['queued', 'milling', 'assembly', 'finishing', 'ready'].includes(o.stage))
        .slice(0, 6),
    [orders]
  );

  const upcomingDeliveries = useMemo(
    () =>
      orders
        .filter((o) => ['ready', 'dispatched'].includes(o.stage))
        .sort((a, b) => (a.deliveryDate || '9999').localeCompare(b.deliveryDate || '9999'))
        .slice(0, 5),
    [orders]
  );

  const lowStockItems = useMemo(
    () => inventory.filter((item) => item.stockQty <= item.reorderLevel).slice(0, 5),
    [inventory]
  );

  const hasData = orders.length > 0 || inventory.length > 0 || expenses.length > 0;

  return (
    <div className="space-y-6">
      {!hasData && (
        <Panel className="p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-xl">
            <h2 className="text-xl font-semibold text-[#111827]">
              Set up your Taz Furniture operations board
            </h2>
            <p className="mt-1.5 text-sm text-[#4B5563] leading-relaxed">
              Start adding customer orders and raw materials directly, or load a starter set of
              sample dining tables, lounge chairs, timber stock, and monthly expenses to preview
              real-time workshop, delivery, and P&amp;L analytics.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {!seeded && (
              <Button variant="secondary" onClick={onSeedSampleData} disabled={seeding}>
                {seeding ? 'Loading sample data...' : 'Load Sample Workshop Data'}
              </Button>
            )}
            <Button variant="primary" onClick={onNewOrder}>
              <Plus className="w-4 h-4" />
              New Order
            </Button>
          </div>
        </Panel>
      )}

      {/* Primary KPI strip (full-width single hairline grid, zero nested cards) */}
      <Panel className="grid grid-cols-2 lg:grid-cols-6 divide-y lg:divide-y-0 lg:divide-x divide-[#E5E7EB]">
        <div className="p-5">
          <div className="text-xs text-[#6B7280]">Recognized Revenue</div>
          <div className="mt-2 font-mono text-xl font-semibold text-[#111827] tabular-nums">
            {formatMoney(pnl.revenue, currency, true)}
          </div>
          <div className="mt-1 text-xs text-[#6B7280] tabular-nums">
            {formatMoney(pnl.receivables, currency, true)} due
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#6B7280]">Materials &amp; Labour</div>
          <div className="mt-2 font-mono text-xl font-semibold text-[#111827] tabular-nums">
            {formatMoney(pnl.totalCOGS, currency, true)}
          </div>
          <div className="mt-1 text-xs text-[#6B7280] tabular-nums">
            {pnl.labourHours.toFixed(1)} hrs logged
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#6B7280]">Gross Profit</div>
          <div className="mt-2 font-mono text-xl font-semibold text-[#15803D] tabular-nums">
            {formatMoney(pnl.grossProfit, currency, true)}
          </div>
          <div className="mt-1 text-xs text-[#4B5563] tabular-nums">
            {formatPct(pnl.grossMarginPct)} margin
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#6B7280]">Net Profit (P&amp;L)</div>
          <div
            className={`mt-2 font-mono text-xl font-semibold tabular-nums ${
              pnl.netProfit >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
            }`}
          >
            {formatMoney(pnl.netProfit, currency, true)}
          </div>
          <div className="mt-1 text-xs text-[#4B5563] tabular-nums">
            {formatPct(pnl.netMarginPct)} net
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#6B7280]">Active Workshop Jobs</div>
          <div className="mt-2 font-mono text-xl font-semibold text-[#111827] tabular-nums">
            {pnl.activeOrderCount}
          </div>
          <div className="mt-1 text-xs text-[#6B7280] tabular-nums">
            {pnl.quoteCount} pending quotes
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#6B7280]">Low Stock Alerts</div>
          <div
            className={`mt-2 font-mono text-xl font-semibold tabular-nums ${
              lowStockItems.length > 0 ? 'text-[#B45309]' : 'text-[#111827]'
            }`}
          >
            {lowStockItems.length}
          </div>
          <div className="mt-1 text-xs text-[#6B7280] tabular-nums">
            {inventory.length} tracked SKUs
          </div>
        </div>
      </Panel>

      {/* Main Analytics + Upcoming Deliveries */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <Panel className="xl:col-span-8 p-6 flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-4 mb-6">
            <div>
              <h2 className="text-base font-semibold text-[#111827]">
                Monthly Revenue, Cost &amp; Net Profit
              </h2>
              <p className="mt-0.5 text-xs text-[#6B7280]">
                Direct materials, workshop labour, and overhead expenses vs recognized sales
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('financials')}
              className="text-xs font-medium text-[#1E3A34] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              Open P&amp;L <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 min-h-[260px]">
            {monthlySeries.length === 0 ? (
              <div className="h-full min-h-[240px] flex items-center justify-center text-sm text-[#6B7280]">
                Monthly P&amp;L chart will populate once orders are recorded.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={monthlySeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 12, fill: '#6B7280' }}
                    axisLine={{ stroke: '#E5E7EB' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#6B7280' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => formatMoney(Number(v), currency, true)}
                    width={64}
                  />
                  <Tooltip
                    formatter={(value: unknown) => formatMoney(Number(value ?? 0), currency)}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E5E7EB',
                      borderRadius: '6px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="revenue" name="Revenue" fill="#1E3A34" radius={[3, 3, 0, 0]} />
                  <Bar
                    dataKey="directTotal"
                    name="Materials & Labour"
                    fill="#9CA3AF"
                    radius={[3, 3, 0, 0]}
                  />
                  <Bar dataKey="netProfit" name="Net Profit" fill="#15803D" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Panel>

        <Panel className="xl:col-span-4 flex flex-col">
          <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#111827]">Upcoming Deliveries</h2>
              <p className="text-xs text-[#6B7280]">Ready and dispatched orders</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('deliveries')}
              className="text-xs font-medium text-[#1E3A34] hover:underline cursor-pointer whitespace-nowrap"
            >
              Schedule
            </button>
          </div>
          <div className="divide-y divide-[#E5E7EB] flex-1">
            {upcomingDeliveries.length === 0 ? (
              <p className="p-6 text-sm text-[#6B7280]">No orders awaiting delivery right now.</p>
            ) : (
              upcomingDeliveries.map((o) => (
                <div key={o.id} className="px-6 py-3.5 hover:bg-[#F9FAFB] transition-colors">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-[#111827] truncate">
                      {o.customerName}
                    </span>
                    <span className={`text-xs font-medium shrink-0 ${stageTextColor(o.stage)}`}>
                      {STAGE_LABELS[o.stage]}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-[#6B7280] truncate">
                    <span className="font-mono">{o.orderNumber}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{o.itemName}</span>
                  </div>
                  <div className="mt-1 text-xs text-[#4B5563] tabular-nums">
                    {formatDateShort(o.deliveryDate)}
                    {o.driverName ? ` · ${o.driverName}` : ' · Unassigned driver'}
                  </div>
                </div>
              ))
            )}
          </div>
        </Panel>
      </div>

      {/* Active Workshop Queue + Low Stock Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <Panel className="xl:col-span-8 overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#111827]">Live Workshop Queue</h2>
              <p className="text-xs text-[#6B7280]">Active builds with live cost and margin tracking</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('workshop')}
              className="text-xs font-medium text-[#1E3A34] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              Open Workshop <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto flex-1">
            {activeWorkshopOrders.length === 0 ? (
              <p className="p-6 text-sm text-[#6B7280]">
                No active builds on the workshop floor. Create an order or move a quote to Queued.
              </p>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-xs font-medium text-[#6B7280]">
                  <tr>
                    <th className="text-left px-6 py-2.5">Order</th>
                    <th className="text-left px-4 py-2.5">Stage</th>
                    <th className="text-left px-4 py-2.5">Craftsman</th>
                    <th className="text-right px-4 py-2.5">Sale Value</th>
                    <th className="text-right px-6 py-2.5">Margin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {activeWorkshopOrders.map((o) => {
                    const margin = getOrderMargin(o);
                    return (
                      <tr key={o.id} className="hover:bg-[#F9FAFB] transition-colors">
                        <td className="px-6 py-3">
                          <div className="flex items-center gap-3">
                            <ProductThumb imageKey={o.imageKey} alt={o.itemName} />
                            <div className="min-w-0">
                              <div className="font-medium text-[#111827] truncate max-w-[260px]">
                                {o.itemName}
                              </div>
                              <div className="text-xs text-[#6B7280]">
                                <span className="font-mono">{o.orderNumber}</span>
                                <span aria-hidden="true"> · </span>
                                <span>{o.customerName}</span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className={`px-4 py-3 text-xs font-medium whitespace-nowrap ${stageTextColor(o.stage)}`}>
                          {STAGE_LABELS[o.stage]}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#4B5563] whitespace-nowrap">
                          {o.assignedCraftsman || 'Unassigned'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-[#111827] tabular-nums whitespace-nowrap">
                          {formatMoney(o.salePrice, currency)}
                        </td>
                        <td
                          className={`px-6 py-3 text-right font-mono text-xs font-medium tabular-nums whitespace-nowrap ${
                            margin >= 30
                              ? 'text-[#15803D]'
                              : margin >= 15
                              ? 'text-[#B45309]'
                              : 'text-[#B91C1C]'
                          }`}
                        >
                          {formatPct(margin)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </Panel>

        <Panel className="xl:col-span-4 flex flex-col">
          <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#111827]">Reorder Watchlist</h2>
              <p className="text-xs text-[#6B7280]">Materials at or below threshold</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs font-medium text-[#1E3A34] hover:underline cursor-pointer whitespace-nowrap"
            >
              Inventory
            </button>
          </div>
          <div className="divide-y divide-[#E5E7EB] flex-1">
            {lowStockItems.length === 0 ? (
              <p className="p-6 text-sm text-[#6B7280]">
                All tracked timber, fabric, hardware, and finish stock levels are healthy.
              </p>
            ) : (
              lowStockItems.map((item) => (
                <div key={item.id} className="px-6 py-3.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#111827] truncate">{item.name}</div>
                    <div className="text-xs text-[#6B7280] mt-0.5">
                      <span className="font-mono">{item.sku}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{item.supplier || 'Unassigned supplier'}</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-xs font-semibold text-[#B45309] tabular-nums">
                      {item.stockQty} {item.unit}
                    </div>
                    <div className="text-[11px] text-[#6B7280] tabular-nums">
                      Min {item.reorderLevel}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Panel>
      </div>

      {/* Signature Collection Reference Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          {
            img: PRODUCT_IMAGES.table,
            title: 'Dining & Tables',
            meta: 'Solid walnut · brass joinery',
            count: orders.filter((o) => o.category === 'dining' && o.stage !== 'cancelled').length,
          },
          {
            img: PRODUCT_IMAGES.chair,
            title: 'Seating & Upholstery',
            meta: 'Kiln-dried oak · wool bouclé',
            count: orders.filter((o) => o.category === 'seating' && o.stage !== 'cancelled').length,
          },
          {
            img: PRODUCT_IMAGES.sideboard,
            title: 'Storage & Casework',
            meta: 'Smoked oak · fluted fronts',
            count: orders.filter((o) => o.category === 'storage' && o.stage !== 'cancelled').length,
          },
        ].map((line) => (
          <Panel key={line.title} className="overflow-hidden flex items-stretch">
            <img
              src={line.img}
              alt={line.title}
              referrerPolicy="no-referrer"
              className="w-28 h-24 object-cover shrink-0 bg-[#F3F4F6]"
            />
            <div className="p-4 flex flex-col justify-center min-w-0">
              <div className="text-sm font-semibold text-[#111827] truncate">{line.title}</div>
              <div className="mt-0.5 text-xs text-[#6B7280] truncate">{line.meta}</div>
              <div className="mt-2 font-mono text-xs text-[#1E3A34] tabular-nums">
                {line.count} {line.count === 1 ? 'order' : 'orders'}
              </div>
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}
