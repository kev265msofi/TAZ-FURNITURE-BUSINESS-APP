import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import {
  CURRENCY_SYMBOLS,
  ROLE_LABELS,
  type CurrencyCode,
  type UserRole,
  type Workspace,
  type WorkspaceMember,
} from '../../types';
import { Button, Field, inputCls, Panel } from '../ui/Primitives';

interface SettingsViewProps {
  workspace: Workspace;
  members: WorkspaceMember[];
  seeding: boolean;
  onSaveSettings: (updates: Pick<Workspace, 'name' | 'currency' | 'defaultLabourRate' | 'monthlyOverhead'>) => Promise<void>;
  onSeedSampleData: () => void;
  onSaveMember: (member: { uid: string; email: string; displayName: string; role: UserRole; active: boolean }, isUpdate: boolean) => Promise<void>;
  onDeleteMember: (memberUid: string) => Promise<void>;
}

export function SettingsView({
  workspace,
  members,
  seeding,
  onSaveSettings,
  onSeedSampleData,
  onSaveMember,
  onDeleteMember,
}: SettingsViewProps) {
  const [name, setName] = useState(workspace.name);
  const [currency, setCurrency] = useState<CurrencyCode>(workspace.currency);
  const [defaultLabourRate, setDefaultLabourRate] = useState(workspace.defaultLabourRate);
  const [monthlyOverhead, setMonthlyOverhead] = useState(workspace.monthlyOverhead);
  const [saving, setSaving] = useState(false);

  const [mUid, setMUid] = useState('');
  const [mEmail, setMEmail] = useState('');
  const [mName, setMName] = useState('');
  const [mRole, setMRole] = useState<UserRole>('workshop');
  const [addingMember, setAddingMember] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSettings({ name, currency, defaultLabourRate, monthlyOverhead });
    } finally {
      setSaving(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mUid.trim() || !mEmail.trim() || !mName.trim()) return;
    setAddingMember(true);
    try {
      await onSaveMember(
        { uid: mUid.trim(), email: mEmail.trim(), displayName: mName.trim(), role: mRole, active: true },
        false
      );
      setMUid('');
      setMEmail('');
      setMName('');
    } finally {
      setAddingMember(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <Panel className="p-6">
        <h2 className="text-base font-semibold text-[#111827]">Workspace &amp; Costing Defaults</h2>
        <p className="text-xs text-[#6B7280] mt-0.5">
          Configure currency, default hourly workshop labour rate, and monthly overhead target
        </p>
        <form onSubmit={handleSave} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Business Name">
              <input
                type="text"
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputCls}
              />
            </Field>
            <Field label="Currency">
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className={inputCls}
              >
                {Object.entries(CURRENCY_SYMBOLS).map(([code, sym]) => (
                  <option key={code} value={code}>
                    {code} ({sym.trim()})
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Default Workshop Labour Rate / hr">
              <input
                type="number"
                min={0}
                step="0.5"
                value={defaultLabourRate}
                onChange={(e) => setDefaultLabourRate(Number(e.target.value))}
                className={`${inputCls} font-mono`}
              />
            </Field>
            <Field label="Monthly Overhead Benchmark">
              <input
                type="number"
                min={0}
                step="10"
                value={monthlyOverhead}
                onChange={(e) => setMonthlyOverhead(Number(e.target.value))}
                className={`${inputCls} font-mono`}
              />
            </Field>
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-[#E5E7EB]">
            <div>
              {!workspace.seeded && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={onSeedSampleData}
                  disabled={seeding}
                >
                  {seeding ? 'Loading sample data...' : 'Load Sample Workshop Data'}
                </Button>
              )}
            </div>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Settings'}
            </Button>
          </div>
        </form>
      </Panel>

      <Panel className="overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5E7EB]">
          <h2 className="text-base font-semibold text-[#111827]">Team Access &amp; Roles</h2>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Grant sales, workshop, delivery, or admin access by Firebase user UID
          </p>
        </div>

        <div className="divide-y divide-[#E5E7EB]">
          {members.length === 0 ? (
            <p className="p-6 text-sm text-[#6B7280]">
              Only the workspace owner currently has access. Add team members below to collaborate in real time.
            </p>
          ) : (
            members.map((m) => (
              <div key={m.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-[#111827]">{m.displayName}</div>
                  <div className="text-xs text-[#6B7280]">
                    {m.email} · <span className="font-mono">{m.uid}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-medium text-[#1E3A34]">{ROLE_LABELS[m.role]}</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Remove ${m.displayName}?`)) {
                        void onDeleteMember(m.uid);
                      }
                    }}
                    className="p-1.5 text-[#6B7280] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleAddMember} className="p-6 bg-[#F9FAFB] border-t border-[#E5E7EB] space-y-4">
          <div className="text-xs font-semibold text-[#111827]">Add Team Member</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="User UID">
              <input
                type="text"
                required
                placeholder="Firebase Auth UID"
                value={mUid}
                onChange={(e) => setMUid(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </Field>
            <Field label="Full Name">
              <input
                type="text"
                required
                value={mName}
                onChange={(e) => setMName(e.target.value)}
                className={inputCls}
              />
            </Field>
            <Field label="Email">
              <input
                type="email"
                required
                value={mEmail}
                onChange={(e) => setMEmail(e.target.value)}
                className={inputCls}
              />
            </Field>
            <Field label="Role">
              <select
                value={mRole}
                onChange={(e) => setMRole(e.target.value as UserRole)}
                className={inputCls}
              >
                {Object.entries(ROLE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="primary" size="sm" disabled={addingMember}>
              {addingMember ? 'Adding...' : 'Add Member'}
            </Button>
          </div>
        </form>
      </Panel>
    </div>
  );
}
