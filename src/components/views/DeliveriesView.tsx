import React, { useMemo, useState } from 'react';
import { Check, Truck } from 'lucide-react';
import { STAGE_LABELS, type OrderRecord, type OrderStage } from '../../types';
import { formatDateShort } from '../../lib/format';
import { Button, Field, inputCls, Modal, Panel, stageTextColor } from '../ui/Primitives';

interface DeliveriesViewProps {
  orders: OrderRecord[];
  onUpdateDelivery: (orderId: string, fields: Partial<OrderRecord>) => Promise<void>;
}

export function DeliveriesView({ orders, onUpdateDelivery }: DeliveriesViewProps) {
  const [tab, setTab] = useState<'upcoming' | 'delivered'>('upcoming');
  const [editing, setEditing] = useState<OrderRecord | null>(null);
  const [deliveryDate, setDeliveryDate] = useState('');
  const [driverName, setDriverName] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [stage, setStage] = useState<OrderStage>('ready');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const upcoming = useMemo(
    () =>
      orders
        .filter((o) => ['ready', 'dispatched', 'finishing'].includes(o.stage))
        .sort((a, b) => (a.deliveryDate || '9999').localeCompare(b.deliveryDate || '9999')),
    [orders]
  );

  const delivered = useMemo(
    () =>
      orders
        .filter((o) => o.stage === 'delivered')
        .sort((a, b) => (b.deliveryDate || '').localeCompare(a.deliveryDate || '')),
    [orders]
  );

  const list = tab === 'upcoming' ? upcoming : delivered;

  const openSchedule = (o: OrderRecord) => {
    setEditing(o);
    setDeliveryDate(o.deliveryDate || '');
    setDriverName(o.driverName || '');
    setVehicle(o.vehicle || '');
    setStage(o.stage);
    setNotes(o.notes || '');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await onUpdateDelivery(editing.id, {
        deliveryDate,
        driverName,
        vehicle,
        stage,
        notes,
      });
      setEditing(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-[#EAECEF] rounded-md">
          <button
            type="button"
            onClick={() => setTab('upcoming')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'upcoming' ? 'bg-white text-[#111827] shadow-xs' : 'text-[#4B5563]'
            }`}
          >
            Upcoming &amp; Dispatched ({upcoming.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('delivered')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'delivered' ? 'bg-white text-[#111827] shadow-xs' : 'text-[#4B5563]'
            }`}
          >
            Completed Deliveries ({delivered.length})
          </button>
        </div>
        <div className="text-xs text-[#6B7280]">
          Includes orders in Finishing, Ready for Delivery, and Dispatched stages
        </div>
      </div>

      <Panel className="overflow-hidden">
        {list.length === 0 ? (
          <p className="p-10 text-center text-sm text-[#6B7280]">
            {tab === 'upcoming'
              ? 'No orders are currently awaiting dispatch or delivery.'
              : 'No completed deliveries recorded yet.'}
          </p>
        ) : (
          <div className="divide-y divide-[#E5E7EB]">
            {list.map((o) => (
              <div
                key={o.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#F9FAFB] transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-mono text-xs text-[#6B7280]">{o.orderNumber}</span>
                    <span aria-hidden="true" className="text-[#D1D5DB]">·</span>
                    <span className="text-sm font-semibold text-[#111827]">{o.customerName}</span>
                    <span aria-hidden="true" className="text-[#D1D5DB]">·</span>
                    <span className={`text-xs font-medium ${stageTextColor(o.stage)}`}>
                      {STAGE_LABELS[o.stage]}
                    </span>
                  </div>
                  <div className="text-sm text-[#374151]">{o.itemName}</div>
                  <div className="text-xs text-[#6B7280]">
                    {o.deliveryAddress || 'No address listed'}
                    {o.customerContact ? ` · ${o.customerContact}` : ''}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-6 shrink-0">
                  <div className="text-xs">
                    <div className="text-[#6B7280]">Delivery Date</div>
                    <div className="font-mono font-medium text-[#111827] tabular-nums mt-0.5">
                      {formatDateShort(o.deliveryDate)}
                    </div>
                  </div>
                  <div className="text-xs min-w-[140px]">
                    <div className="text-[#6B7280]">Driver &amp; Van</div>
                    <div className="font-medium text-[#111827] mt-0.5">
                      {o.driverName || 'Unassigned'}
                      {o.vehicle ? ` · ${o.vehicle}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="secondary" onClick={() => openSchedule(o)}>
                      {o.stage === 'delivered' ? 'Details' : 'Schedule'}
                    </Button>
                    {o.stage === 'ready' && (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => void onUpdateDelivery(o.id, { stage: 'dispatched' })}
                      >
                        <Truck className="w-3.5 h-3.5" />
                        Dispatch
                      </Button>
                    )}
                    {o.stage === 'dispatched' && (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => void onUpdateDelivery(o.id, { stage: 'delivered' })}
                      >
                        <Check className="w-3.5 h-3.5" />
                        Delivered
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing ? `Delivery Schedule · ${editing.orderNumber}` : 'Schedule Delivery'}
        subtitle={editing?.customerName}
        maxWidth="max-w-lg"
      >
        {editing && (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Delivery Date">
                <input
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className={inputCls}
                />
              </Field>
              <Field label="Status">
                <select
                  value={stage}
                  onChange={(e) => setStage(e.target.value as OrderStage)}
                  className={inputCls}
                >
                  <option value="finishing">Finishing</option>
                  <option value="ready">Ready for Delivery</option>
                  <option value="dispatched">Dispatched</option>
                  <option value="delivered">Delivered</option>
                </select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Driver Name">
                <input
                  type="text"
                  maxLength={100}
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  placeholder="e.g. Daniel Banda"
                  className={inputCls}
                />
              </Field>
              <Field label="Vehicle">
                <input
                  type="text"
                  maxLength={80}
                  value={vehicle}
                  onChange={(e) => setVehicle(e.target.value)}
                  placeholder="e.g. Isuzu NPR Box Van"
                  className={inputCls}
                />
              </Field>
            </div>
            <Field label="Delivery Instructions">
              <textarea
                rows={3}
                maxLength={1000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className={inputCls}
              />
            </Field>
            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Schedule'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
