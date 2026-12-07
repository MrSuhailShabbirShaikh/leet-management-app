import React, { useState, useEffect } from 'react';
import NumberFlow from '@number-flow/react';
import { toast as sonnerToast } from 'sonner';
import {
  ShieldCheck,
  Building2,
  FileSpreadsheet,
  Share2,
  ExternalLink,
  LogOut,
  RefreshCw,
  Lock,
  Unlock,
  Eye,
  Megaphone,
  Plus,
  Trash2,
  KeyRound,
  IndianRupee,
  Activity,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import { apiFetch } from '../api';
import { playNotificationChime } from '../utils/sound';

interface SuperAdminPortalProps {
  onLogout: () => void;
  onImpersonateSession: (newSession: any) => void;
}

export const SuperAdminPortal: React.FC<SuperAdminPortalProps> = ({
  onLogout,
  onImpersonateSession,
}) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [broadcastInput, setBroadcastInput] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingBanner, setEditingBanner] = useState<Record<string, string>>({});
  const [editingPassword, setEditingPassword] = useState<Record<string, string>>({});

  // Create New Company state
  const [newCompName, setNewCompName] = useState('');
  const [newOwnerName, setNewOwnerName] = useState('');
  const [newOwnerEmail, setNewOwnerEmail] = useState('');
  const [newOwnerPhone, setNewOwnerPhone] = useState('');
  const [newOwnerPass, setNewOwnerPass] = useState('owner123');

  const showToast = (msg: string) => {
    sonnerToast(msg);
  };

  const loadOverview = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await apiFetch('/api/super-admin/overview');
      setData(res);
      setLoadError('');
    } catch (err: any) {
      const msg = err?.message || 'Failed to load Super Admin overview.';
      setLoadError(msg);
      if (silent) sonnerToast.error(msg);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleImpersonate = async (
    target_role: 'FLEET_OWNER' | 'DRIVER',
    company_id: string,
    user_id?: string
  ) => {
    try {
      const res = await apiFetch('/api/super-admin/impersonate', {
        method: 'POST',
        body: JSON.stringify({ target_role, company_id, user_id }),
      });
      playNotificationChime('SUCCESS');
      onImpersonateSession(res);
    } catch (err: any) {
      sonnerToast.error(err?.message || 'Failed to open impersonation view.');
    }
  };

  const handleGovernancePatch = async (companyId: string, patch: Record<string, any>, msg?: string) => {
    try {
      await apiFetch('/api/super-admin/governance', {
        method: 'POST',
        body: JSON.stringify({ company_id: companyId, ...patch }),
      });
      playNotificationChime('SUCCESS');
      showToast(msg || `Updated governance rules for ${companyId}`);
      await loadOverview(true);
    } catch (err: any) {
      sonnerToast.error(err?.message || 'Failed to update company rules.');
    }
  };

  const handleBroadcastAll = async (text: string) => {
    try {
      const res = await apiFetch('/api/super-admin/broadcast-banner', {
        method: 'POST',
        body: JSON.stringify({ banner_text: text }),
      });
      setBroadcastInput('');
      playNotificationChime('SUCCESS');
      showToast(
        text
          ? `Broadcast notice sent to all ${res.updated_companies} companies`
          : 'Cleared broadcast notices across all companies.'
      );
      await loadOverview(true);
    } catch (err: any) {
      sonnerToast.error(err?.message || 'Failed to send broadcast notice.');
    }
  };

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/auth/register-company', {
        method: 'POST',
        body: JSON.stringify({
          company_name: newCompName,
          owner_name: newOwnerName,
          owner_email: newOwnerEmail,
          owner_phone: newOwnerPhone,
          password: newOwnerPass,
        }),
      });
      setNewCompName('');
      setNewOwnerName('');
      setNewOwnerEmail('');
      setNewOwnerPhone('');
      setShowCreateModal(false);
      playNotificationChime('SUCCESS');
      showToast('New client company provisioned with dedicated 11-tab sheet');
      await loadOverview(true);
    } catch (err: any) {
      sonnerToast.error(err?.message || 'Failed to create company.');
    }
  };

  const handleDeleteCompany = async (companyId: string, name: string) => {
    try {
      await apiFetch(`/api/super-admin/tenant/${companyId}`, { method: 'DELETE' });
      showToast(`Deleted company ${name}`);
      await loadOverview(true);
    } catch (err: any) {
      sonnerToast.error(err?.message || 'Failed to delete company.');
    }
  };

  const handleShareSheet = async (companyId: string, email: string) => {
    try {
      const res = await apiFetch('/api/super-admin/share-sheet', {
        method: 'POST',
        body: JSON.stringify({ company_id: companyId, target_email: email }),
      });
      playNotificationChime('SUCCESS');
      showToast(res.message);
      await loadOverview(true);
    } catch (err: any) {
      sonnerToast.error(err?.message || 'Failed to share Google Sheet.');
    }
  };

  if (loading && !data) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-800 flex items-center justify-center">
        <RefreshCw className="w-5 h-5 animate-spin text-emerald-600 mr-2" />
        <span className="text-sm font-semibold">Loading SaaS Super Admin Command Center...</span>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-6 text-center space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900">Could not load Super Admin</h2>
            <p className="text-xs text-slate-600">
              {loadError || 'Please check your internet connection and try again.'}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => loadOverview(false)}
              className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition"
            >
              Logout
            </button>
          </div>
        </div>
      </div>
    );
  }

  const kpis = data.kpis || {};
  const tenants = data.tenants || [];
  const globalActivity = data.global_activity || [];

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      {/* Top Command Header */}
      <header className="sticky top-0 z-30 bg-slate-900 text-white px-6 py-4 flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-500 to-amber-500 text-white flex items-center justify-center shadow-lg">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold tracking-tight">
                SaaS Super Admin — Platform God-Mode
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-[10px] font-extrabold uppercase">
                Master Control
              </span>
            </div>
            <p className="text-xs text-slate-400">
              1-Click Impersonation • Feature Kill-Switches • Subscription Locks • Live Broadcasts
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Add Client Company</span>
          </button>

          <button
            onClick={() => loadOverview()}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            onClick={onLogout}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-rose-600 text-white text-xs font-bold flex items-center gap-1.5 transition"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </header>

      <main className="p-6 max-w-7xl w-full mx-auto space-y-6">
        {/* 1. PLATFORM KPI CARDS */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Client Companies
              </div>
              <div className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
                <NumberFlow value={Number(kpis.total_companies || 0)} />
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {kpis.active_companies || 0} active · {kpis.locked_companies || 0} locked
              </div>
            </div>
            <div className="w-9 h-9 rounded-md bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Building2 className="w-4 h-4" strokeWidth={1.75} />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Total Platform Fleet
              </div>
              <div className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
                <NumberFlow value={Number(kpis.total_vehicles || 0)} /> Cars
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {kpis.total_drivers || 0} drivers &amp; attached contracts
              </div>
            </div>
            <div className="w-9 h-9 rounded-md bg-slate-100 text-slate-700 flex items-center justify-center">
              <Truck className="w-4 h-4" strokeWidth={1.75} />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Monthly Revenue
              </div>
              <div className="text-2xl font-semibold text-emerald-700 mt-1 tabular-nums">
                ₹<NumberFlow value={Number(kpis.total_monthly_revenue_inr || 0)} locales="en-IN" />/mo
              </div>
              <div className="text-xs text-slate-500 mt-1 tabular-nums">
                Collected ₹{Number(kpis.collected_revenue_inr || 0).toLocaleString('en-IN')} · Due ₹
                {Number(kpis.due_revenue_inr || 0).toLocaleString('en-IN')}
              </div>
            </div>
            <div className="w-9 h-9 rounded-md bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <IndianRupee className="w-4 h-4" strokeWidth={1.75} />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Activity Pulse
              </div>
              <div className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
                <NumberFlow value={globalActivity.length} /> Events
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Across all client workbooks
              </div>
            </div>
            <div className="w-9 h-9 rounded-md bg-slate-100 text-slate-700 flex items-center justify-center">
              <Activity className="w-4 h-4" strokeWidth={1.75} />
            </div>
          </div>
        </section>

        {/* 2. GLOBAL LIVE BROADCAST BAR */}
        <section className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Megaphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xs font-extrabold text-slate-900">
                📢 Push Global Announcement / Payment Notice to All Fleet Owners
              </h2>
              <p className="text-[11px] text-slate-500">
                Appears immediately at the top of every Fleet Owner&apos;s dashboard
              </p>
            </div>
          </div>

          <div className="flex flex-1 min-w-[280px] items-center gap-2">
            <input
              type="text"
              value={broadcastInput}
              onChange={(e) => setBroadcastInput(e.target.value)}
              placeholder="e.g. ⚠️ Monthly subscription renewal due on 20th (₹2,999). Pay via UPI: admin@upi"
              className="flex-1 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-xs font-semibold"
            />
            <button
              onClick={() => handleBroadcastAll(broadcastInput)}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold shrink-0"
            >
              Push to All
            </button>
            <button
              onClick={() => handleBroadcastAll('')}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold shrink-0"
            >
              Clear All
            </button>
          </div>
        </section>

        {/* 3. PER-COMPANY GOD-MODE DOMINANCE CARDS */}
        <section className="space-y-4">
          <h2 className="text-base font-extrabold text-slate-900">
            🛡️ Client Companies — God-Mode Control ({tenants.length})
          </h2>

          {tenants.map((t: any) => {
            const isLocked = t.status === 'SUSPENDED' || t.payment_status === 'LOCKED_UNPAID';
            return (
              <div
                key={t.company_id}
                className={`bg-white rounded-3xl border-2 p-5 shadow-sm space-y-4 transition ${
                  isLocked ? 'border-red-300 bg-red-50/20' : 'border-slate-200'
                }`}
              >
                {/* Row 1: Company Identity + 1-Click God-Mode Impersonation */}
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-extrabold text-slate-900">
                        {t.company_name}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 font-mono text-xs font-bold text-slate-700">
                        {t.company_id}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                          isLocked
                            ? 'bg-red-100 text-red-800 border border-red-300'
                            : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        }`}
                      >
                        {isLocked ? '🔒 LOCKED (UNPAID / SUSPENDED)' : '🟢 ACTIVE'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      👑 Owner: <strong>{t.owner_name}</strong> • Email:{' '}
                      <strong className="text-emerald-700">{t.owner_email}</strong> • Pass:{' '}
                      <code className="px-1.5 py-0.5 rounded bg-slate-100 font-bold text-slate-900">
                        {t.password_hash}
                      </code>{' '}
                      • Phone: <strong>{t.owner_phone}</strong>
                    </p>
                  </div>

                  {/* God-Mode Action Bar */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => handleImpersonate('FLEET_OWNER', t.company_id)}
                      className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm"
                    >
                      <Eye className="w-4 h-4" />
                      <span>👑 Enter as Owner (God-Mode)</span>
                    </button>

                    <button
                      onClick={() =>
                        handleGovernancePatch(
                          t.company_id,
                          {
                            status: isLocked ? 'ACTIVE' : 'SUSPENDED',
                            payment_status: isLocked ? 'PAID' : 'LOCKED_UNPAID',
                          },
                          isLocked
                            ? `🔓 Unlocked ${t.company_name}`
                            : `🔒 Locked ${t.company_name} for unpaid subscription!`
                        )
                      }
                      className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border ${
                        isLocked
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                          : 'bg-red-50 border-red-200 text-red-700 hover:bg-red-100'
                      }`}
                    >
                      {isLocked ? (
                        <>
                          <Unlock className="w-4 h-4" />
                          <span>Unlock Account</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-4 h-4" />
                          <span>Lock Account (Unpaid)</span>
                        </>
                      )}
                    </button>

                    <a
                      href={`/api/tenant/export-workbook/${t.company_id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                      <span>11-Tab Sheet</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>

                    <button
                      onClick={() => handleShareSheet(t.company_id, t.owner_email)}
                      className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1"
                    >
                      <Share2 className="w-3.5 h-3.5 text-blue-600" />
                      <span>Send Sheet</span>
                    </button>

                    <button
                      onClick={() => handleDeleteCompany(t.company_id, t.company_name)}
                      className="p-2.5 rounded-xl bg-slate-100 hover:bg-red-100 text-slate-500 hover:text-red-700"
                      title="Delete Company"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Row 2: 1-Click Enter as Any Driver in This Company */}
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-blue-600" />
                    <span>
                      📱 1-Click Enter as Driver / Attached Owner ({t.drivers_list?.length || 0} in{' '}
                      {t.company_name}):
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(t.drivers_list || []).map((drv: any) => (
                      <button
                        key={drv.user_id}
                        onClick={() => handleImpersonate('DRIVER', t.company_id, drv.user_id)}
                        className="px-3 py-1.5 rounded-xl bg-white hover:bg-blue-50 border border-slate-300 hover:border-blue-400 text-xs font-bold text-slate-800 flex items-center gap-2 shadow-sm transition"
                      >
                        <span>👤 {drv.full_name}</span>
                        <span className="text-[10px] font-mono bg-slate-100 px-1.5 py-0.5 rounded text-emerald-700">
                          {drv.phone_number} / PIN:{drv.pin_code}
                        </span>
                        <span className="text-blue-600">Enter →</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Row 3: Limits, Billing & Module Kill-Switches */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
                  {/* Left: Limits & Subscription Fee */}
                  <div className="lg:col-span-5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 mb-1">
                        Monthly Fee (₹)
                      </label>
                      <input
                        type="number"
                        defaultValue={t.monthly_fee_inr}
                        onBlur={(e) =>
                          handleGovernancePatch(
                            t.company_id,
                            { monthly_fee_inr: Number(e.target.value) },
                            'Updated monthly subscription fee'
                          )
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 font-extrabold text-emerald-700"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 mb-1">
                        Max Vehicles ({t.vehicles_count} used)
                      </label>
                      <input
                        type="number"
                        defaultValue={t.max_vehicles}
                        onBlur={(e) =>
                          handleGovernancePatch(
                            t.company_id,
                            { max_vehicles: Number(e.target.value) },
                            `Max vehicles limit set to ${e.target.value}`
                          )
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 font-extrabold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 mb-1">
                        Max Drivers ({t.drivers_count} used)
                      </label>
                      <input
                        type="number"
                        defaultValue={t.max_drivers}
                        onBlur={(e) =>
                          handleGovernancePatch(
                            t.company_id,
                            { max_drivers: Number(e.target.value) },
                            `Max drivers limit set to ${e.target.value}`
                          )
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 font-extrabold"
                      />
                    </div>
                  </div>

                  {/* Right: Company Module Kill-Switches */}
                  <div className="lg:col-span-7 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-center">
                    <div className="text-[11px] font-bold text-slate-500 mb-2">
                      ⚡ Company Feature Kill-Switches (Click to Enable / Disable for This Client):
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { key: 'allow_fuel_module', label: '⛽ Fuel & Mileage' },
                        { key: 'allow_maintenance_module', label: '🔧 Repairs Module' },
                        { key: 'allow_voice_notes', label: '🎤 Voice Notes' },
                        { key: 'allow_google_sheet_access', label: '📊 Owner Sheet Tab' },
                      ].map((mod) => {
                        const on = Boolean(t[mod.key]);
                        return (
                          <button
                            key={mod.key}
                            onClick={() =>
                              handleGovernancePatch(
                                t.company_id,
                                { [mod.key]: !on },
                                `${mod.label} turned ${!on ? 'ON' : 'OFF'} for ${t.company_name}`
                              )
                            }
                            className={`px-3 py-1.5 rounded-xl font-extrabold border transition ${
                              on
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'bg-white border-slate-300 text-slate-400 line-through'
                            }`}
                          >
                            {mod.label}: {on ? 'ON' : 'OFF'}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Row 4: Custom Banner Notice & Password Reset */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs pt-1">
                  <div className="lg:col-span-8 flex gap-2">
                    <input
                      type="text"
                      placeholder="Push custom top banner to this Owner (e.g. ⚠️ Subscription Due ₹2,999)..."
                      value={
                        editingBanner[t.company_id] !== undefined
                          ? editingBanner[t.company_id]
                          : t.admin_banner_notice || ''
                      }
                      onChange={(e) =>
                        setEditingBanner({
                          ...editingBanner,
                          [t.company_id]: e.target.value,
                        })
                      }
                      className="flex-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-300"
                    />
                    <button
                      onClick={() =>
                        handleGovernancePatch(
                          t.company_id,
                          {
                            admin_banner_notice:
                              editingBanner[t.company_id] ?? t.admin_banner_notice ?? '',
                          },
                          'Updated Owner dashboard banner!'
                        )
                      }
                      className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold shrink-0"
                    >
                      Set Banner
                    </button>
                  </div>

                  <div className="lg:col-span-4 flex gap-2">
                    <input
                      type="text"
                      placeholder="New Owner Password..."
                      value={editingPassword[t.company_id] || ''}
                      onChange={(e) =>
                        setEditingPassword({
                          ...editingPassword,
                          [t.company_id]: e.target.value,
                        })
                      }
                      className="flex-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-300"
                    />
                    <button
                      onClick={() => {
                        const newPass = editingPassword[t.company_id]?.trim();
                        if (!newPass) return;
                        handleGovernancePatch(
                          t.company_id,
                          { password_hash: newPass },
                          `Reset password for ${t.owner_email}`
                        );
                        setEditingPassword({ ...editingPassword, [t.company_id]: '' });
                      }}
                      className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold flex items-center gap-1 shrink-0"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Reset Pass</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </section>

        {/* 4. GLOBAL CROSS-COMPANY ACTIVITY STREAM */}
        <section className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Activity className="w-4 h-4 text-purple-600" />
            <span>Live Global Activity Monitor (Across All Client Companies)</span>
          </h3>
          <div className="divide-y divide-slate-100 text-xs max-h-64 overflow-y-auto">
            {globalActivity.map((act: any, idx: number) => (
              <div key={idx} className="py-2.5 flex items-center justify-between gap-4">
                <div>
                  <span className="px-2 py-0.5 rounded bg-slate-100 font-bold text-slate-800 mr-2">
                    {act.company_name}
                  </span>
                  <strong className="text-emerald-700">{act.sender_name}:</strong>{' '}
                  <span className="text-slate-700">{act.text_content}</span>
                </div>
                <span className="text-[10px] text-slate-400 shrink-0">
                  {new Date(act.created_at).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Modal: Provision New Client Company */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateCompany}
            className="bg-white border border-slate-200 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-3.5 text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-slate-900">
                ➕ Provision New Client Company
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 rounded-lg bg-slate-100 text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Company Name *</label>
              <input
                type="text"
                value={newCompName}
                onChange={(e) => setNewCompName(e.target.value)}
                placeholder="e.g. Royal Fleet Travels"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Owner Name *</label>
                <input
                  type="text"
                  value={newOwnerName}
                  onChange={(e) => setNewOwnerName(e.target.value)}
                  placeholder="Naveed Sayyad"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300"
                  required
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Owner Mobile *</label>
                <input
                  type="tel"
                  value={newOwnerPhone}
                  onChange={(e) => setNewOwnerPhone(e.target.value)}
                  placeholder="9800022222"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Owner Email *</label>
                <input
                  type="email"
                  value={newOwnerEmail}
                  onChange={(e) => setNewOwnerEmail(e.target.value)}
                  placeholder="owner@royalfleet.in"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300"
                  required
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Initial Password *</label>
                <input
                  type="text"
                  value={newOwnerPass}
                  onChange={(e) => setNewOwnerPass(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm shadow-md"
            >
              ✅ Create Company &amp; 11-Tab Sheet
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
