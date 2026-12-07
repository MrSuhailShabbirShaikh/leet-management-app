import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { toast as sonnerToast } from 'sonner';
import {
  Truck,
  MessageSquare,
  Users,
  Wallet,
  FileSpreadsheet,
  LogOut,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Send,
  Camera,
  Smartphone,
  Plus,
  ExternalLink,
  Share2,
  Printer,
  IndianRupee,
  AlertTriangle,
  Eye,
  X,
  Settings,
  Download,
  Search,
  Trash2,
  ChevronDown,
} from 'lucide-react';
import { apiFetch, fileToDataUrl } from '../api';
import {
  APP_I18N,
  LangCode,
  formatSimpleStatus,
  getSavedLang,
  saveLang,
} from '../i18n';
import { VoiceRecorderButton } from '../components/VoiceRecorderButton';
import { HisaabSlipModal } from '../components/HisaabSlipModal';
import { UpiAppPickerModal, UpiPaymentRequest } from '../components/UpiAppPickerModal';
import { playNotificationChime } from '../utils/sound';

interface OwnerPortalProps {
  onLogout: () => void;
  onOpenInstallModal: () => void;
}

type SimpleOwnerTab =
  | 'CHAT_APPROVALS'
  | 'LIVE_GPS'
  | 'DRIVERS_VEHICLES'
  | 'HISAAB_REPORTS'
  | 'GOOGLE_SHEET';

export const OwnerPortal: React.FC<OwnerPortalProps> = ({
  onLogout,
  onOpenInstallModal,
}) => {
  const [lang, setLang] = useState<LangCode>(() => getSavedLang());
  const [activeTab, setActiveTab] = useState<SimpleOwnerTab | null>(null);
  const [activeQuickPanel, setActiveQuickPanel] = useState<
    'ON_DUTY' | 'PENDING_APPROVALS' | 'EXPIRING_PAPERS' | null
  >(null);
  const [hisaabSubTab, setHisaabSubTab] = useState<'SETTLEMENTS' | 'FUEL' | 'REPAIRS' | 'PAPERS'>('SETTLEMENTS');
  const [showAddDriverForm, setShowAddDriverForm] = useState(false);
  const [showAddVehicleForm, setShowAddVehicleForm] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [upiPaymentModal, setUpiPaymentModal] = useState<UpiPaymentRequest | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [selectedSlip, setSelectedSlip] = useState<any>(null);
  const [zoomImageUrl, setZoomImageUrl] = useState<string>('');
  const [activeLetsTrackModal, setActiveLetsTrackModal] = useState<any>(null);
  const [editingGpsLink, setEditingGpsLink] = useState<Record<string, string>>({});
  const [toast, setToast] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [chatInput, setChatInput] = useState('');
  const [upiInputs, setUpiInputs] = useState<Record<string, string>>({});

  // Company Settings state
  const [autoApproveLimit, setAutoApproveLimit] = useState('500');
  const [companyUpiId, setCompanyUpiId] = useState('nstours@upi');
  const [settlementDay, setSettlementDay] = useState('10');
  const [letstrackToken, setLetstrackToken] = useState('');

  // New Contract form
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cPin, setCPin] = useState('1234');
  const [cRoleType, setCRoleType] = useState<'COMPANY_DRIVER' | 'ATTACHED_VEHICLE_OWNER'>(
    'ATTACHED_VEHICLE_OWNER'
  );
  const [cPreset, setCPreset] = useState('ATTACHED_MONTHLY_ONLY');
  const [cVehicleId, setCVehicleId] = useState('');
  const [cMonthlyPay, setCMonthlyPay] = useState('35000');
  const [cFlags, setCFlags] = useState({
    enable_fuel_card: false,
    enable_maintenance_card: false,
    enable_emergency_card: false,
    enable_salary_settlement_card: true,
    enable_fastag_toll_card: false,
    enable_documents_card: true,
  });

  // New Vehicle form
  const [vReg, setVReg] = useState('');
  const [vModel, setVModel] = useState('');
  const [vOwnership, setVOwnership] = useState<'COMPANY' | 'ATTACHED'>('COMPANY');
  const [vFuelType, setVFuelType] = useState('CNG');

  // Sheet share
  const [shareEmail, setShareEmail] = useState('');

  const t = APP_I18N[lang];

  const handleLangChange = (code: LangCode) => {
    setLang(code);
    saveLang(code);
  };

  const showToast = (msg: string) => {
    sonnerToast(msg);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (zoomImageUrl) setZoomImageUrl('');
        else if (settingsOpen) setSettingsOpen(false);
        else if (activeLetsTrackModal) setActiveLetsTrackModal(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomImageUrl, settingsOpen, activeLetsTrackModal]);

  const loadDashboard = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await apiFetch('/api/owner/dashboard');
      setData(res);
      if (!selectedUserId && res.contracts?.length > 0) {
        setSelectedUserId(res.contracts[0].user_id);
      }
      if (!shareEmail && res.tenant?.owner_email) {
        setShareEmail(res.tenant.owner_email);
      }
      if (!silent && res.company_settings) {
        const limitRow = res.company_settings.find(
          (s: any) => s.setting_key === 'MAINTENANCE_AUTO_APPROVE_LIMIT_INR'
        );
        const upiRow = res.company_settings.find((s: any) => s.setting_key === 'COMPANY_UPI_ID');
        const dayRow = res.company_settings.find(
          (s: any) => s.setting_key === 'MONTHLY_SETTLEMENT_DAY'
        );
        const gpsRow = res.company_settings.find(
          (s: any) => s.setting_key === 'LETSTRACK_API_TOKEN'
        );
        if (limitRow) setAutoApproveLimit(limitRow.setting_value);
        if (upiRow) setCompanyUpiId(upiRow.setting_value);
        if (dayRow) setSettlementDay(dayRow.setting_value);
        if (gpsRow) setLetstrackToken(gpsRow.setting_value);
      }
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    const interval = setInterval(() => loadDashboard(true), 5000);
    return () => clearInterval(interval);
  }, []);

  const handlePresetChange = (presetKey: string) => {
    setCPreset(presetKey);
    const presets = data?.contract_presets || {};
    const p = presets[presetKey];
    if (p) {
      setCRoleType(p.roleType);
      setCFlags({ ...p.flags });
    }
  };

  const handleSaveContract = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      await apiFetch('/api/owner/contracts', {
        method: 'POST',
        body: JSON.stringify({
          full_name: cName,
          phone_number: cPhone,
          pin_code: cPin,
          role_type: cRoleType,
          contract_preset: cPreset,
          preferred_language: lang,
          assigned_vehicle_id: cVehicleId,
          monthly_fixed_pay: Number(cMonthlyPay),
          advance_limit_pct: 50,
          ...cFlags,
        }),
      });
      setCName('');
      setCPhone('');
      setShowAddDriverForm(false);
      playNotificationChime('SUCCESS');
      showToast('✅ Saved! Their phone app buttons are ready.');
      await loadDashboard(true);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleDeleteContract = async (userId: string, name: string) => {
    try {
      await apiFetch(`/api/owner/contracts/${userId}`, { method: 'DELETE' });
      showToast(`Removed ${name}`);
      await loadDashboard(true);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleQuickToggleContractFlag = async (user: any, flagName: string) => {
    try {
      await apiFetch('/api/owner/contracts', {
        method: 'POST',
        body: JSON.stringify({
          ...user,
          contract_preset: 'CUSTOM',
          [flagName]: !user[flagName],
        }),
      });
      playNotificationChime('SUCCESS');
      showToast(`✅ Updated ${user.full_name}'s app buttons!`);
      await loadDashboard(true);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleSaveVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/owner/vehicles', {
        method: 'POST',
        body: JSON.stringify({
          registration_no: vReg,
          model_name: vModel,
          ownership_type: vOwnership,
          fuel_type: vFuelType,
          current_odometer: 25000,
          expected_kmpl: 18,
        }),
      });
      setVReg('');
      setVModel('');
      setShowAddVehicleForm(false);
      playNotificationChime('SUCCESS');
      showToast('🚛 Vehicle saved!');
      await loadDashboard(true);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleDeleteVehicle = async (vehicleId: string, reg: string) => {
    try {
      await apiFetch(`/api/owner/vehicles/${vehicleId}`, { method: 'DELETE' });
      showToast(`Removed vehicle ${reg}`);
      await loadDashboard(true);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/owner/settings', {
        method: 'POST',
        body: JSON.stringify({
          MAINTENANCE_AUTO_APPROVE_LIMIT_INR: autoApproveLimit,
          COMPANY_UPI_ID: companyUpiId,
          MONTHLY_SETTLEMENT_DAY: settlementDay,
          LETSTRACK_API_TOKEN: letstrackToken,
        }),
      });
      setSettingsOpen(false);
      playNotificationChime('SUCCESS');
      showToast('⚙️ Fleet Rules, UPI & LetsTrack GPS Settings saved!');
      await loadDashboard(true);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleToggleImmobilizer = async (vehicleId: string, regNo: string, immobilize: boolean) => {
    try {
      await apiFetch('/api/owner/gps/immobilize', {
        method: 'POST',
        body: JSON.stringify({ vehicle_id: vehicleId, immobilize }),
      });
      playNotificationChime('SUCCESS');
      showToast(
        immobilize
          ? `🔒 Remote Engine Cut-Off activated for ${regNo} via LetsTrack GPS!`
          : `🔓 Engine restored for ${regNo} via LetsTrack GPS!`
      );
      await loadDashboard(true);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleSaveVehicleGpsLink = async (vehicleId: string, regNo: string, linkUrl: string) => {
    try {
      await apiFetch('/api/owner/gps/link', {
        method: 'POST',
        body: JSON.stringify({
          vehicle_id: vehicleId,
          letstrack_share_url: linkUrl,
        }),
      });
      playNotificationChime('SUCCESS');
      showToast(`🛰️ Saved LetsTrack Live Tracking Link for ${regNo}!`);
      await loadDashboard(true);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleDownloadCsv = (rows: Record<string, any>[], fileName: string) => {
    if (!rows || rows.length === 0) return;
    const headers = Object.keys(rows[0]);
    const csvContent = [
      headers.join(','),
      ...rows.map((r) =>
        headers.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(',')
      ),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${fileName}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDecide = async (
    recordType: 'FUEL' | 'MAINTENANCE' | 'EMERGENCY' | 'TOLL' | 'ADVANCE',
    recordId: string,
    decision: 'APPROVED' | 'REJECTED' | 'RESOLVED'
  ) => {
    try {
      const upi =
        upiInputs[recordId] ||
        (decision === 'APPROVED' ? `UPI-${Date.now().toString().slice(-6)}` : '');
      await apiFetch('/api/owner/decide', {
        method: 'POST',
        body: JSON.stringify({
          record_type: recordType,
          record_id: recordId,
          decision,
          upi_reference: upi,
        }),
      });
      playNotificationChime('SUCCESS');
      showToast(`✅ ${recordType} #${recordId} ${decision}!`);
      await loadDashboard(true);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleSendOwnerChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !selectedUserId) return;
    const targetUser = (data.contracts || []).find((u: any) => u.user_id === selectedUserId);
    try {
      await apiFetch('/api/owner/chat', {
        method: 'POST',
        body: JSON.stringify({
          thread_user_id: selectedUserId,
          thread_user_name: targetUser?.full_name || 'Driver',
          message_type: 'TEXT',
          text_content: chatInput.trim(),
        }),
      });
      setChatInput('');
      playNotificationChime('REQUEST');
      await loadDashboard(true);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleSendOwnerVoice = async (dataUrl: string, durationSec: number) => {
    if (!selectedUserId) return;
    const targetUser = (data.contracts || []).find((u: any) => u.user_id === selectedUserId);
    try {
      await apiFetch('/api/owner/chat', {
        method: 'POST',
        body: JSON.stringify({
          thread_user_id: selectedUserId,
          thread_user_name: targetUser?.full_name || 'Driver',
          message_type: 'VOICE_NOTE',
          text_content: `🎤 Voice Note (${durationSec}s)`,
          media_data_url: dataUrl,
          voice_duration_sec: durationSec,
        }),
      });
      playNotificationChime('REQUEST');
      showToast('🎤 Voice note sent!');
      await loadDashboard(true);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleSendOwnerPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedUserId) return;
    const targetUser = (data.contracts || []).find((u: any) => u.user_id === selectedUserId);
    try {
      const dataUrl = await fileToDataUrl(file);
      await apiFetch('/api/owner/chat', {
        method: 'POST',
        body: JSON.stringify({
          thread_user_id: selectedUserId,
          thread_user_name: targetUser?.full_name || 'Driver',
          message_type: 'IMAGE',
          text_content: `📷 Photo`,
          media_data_url: dataUrl,
        }),
      });
      playNotificationChime('REQUEST');
      showToast('📷 Photo sent!');
      await loadDashboard(true);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleRequestGoogleSheet = async () => {
    try {
      const res = await apiFetch('/api/owner/request-sheet', {
        method: 'POST',
        body: JSON.stringify({ email: shareEmail }),
      });
      playNotificationChime('SUCCESS');
      showToast(`📊 ${res.message}`);
      await loadDashboard(true);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  if (loading && !data) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-800 flex items-center justify-center">
        <RefreshCw className="w-5 h-5 animate-spin text-emerald-600 mr-2" />
        <span className="text-sm font-semibold">Opening Owner Dashboard...</span>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-6 text-center space-y-4">
          <div className="w-11 h-11 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900">Could not load dashboard</h2>
            <p className="text-xs text-slate-600">
              {errorMsg || 'Please check your internet connection and try again.'}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setErrorMsg('');
                loadDashboard(false);
              }}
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

  const tenant = data.tenant;
  const contracts = data.contracts || [];
  const vehicles = data.vehicles || [];
  const selectedUser = contracts.find((u: any) => u.user_id === selectedUserId) || contracts[0];
  const threadMessages = (data.chat_messages || []).filter(
    (m: any) => m.thread_user_id === selectedUser?.user_id
  );

  // Filtered contracts for search
  const filteredContracts = contracts.filter(
    (u: any) =>
      !searchQuery.trim() ||
      u.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(u.phone_number).includes(searchQuery) ||
      String(u.assigned_vehicle_reg).toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Collect all pending approvals WITH photo URLs
  const pendingItems: {
    type: 'FUEL' | 'MAINTENANCE' | 'ADVANCE' | 'TOLL';
    id: string;
    title: string;
    user: string;
    vehicle: string;
    amount: number;
    photoUrl?: string;
  }[] = [
    ...(data.fuel_transactions || [])
      .filter((f: any) => f.status === 'PENDING_APPROVAL')
      .map((f: any) => ({
        type: 'FUEL' as const,
        id: f.fuel_id,
        title: `Fuel (${f.calculated_mileage} km/unit)`,
        user: f.user_name,
        vehicle: f.registration_no,
        amount: Number(f.requested_amount),
        photoUrl: f.odometer_photo_url || '',
      })),
    ...(data.maintenance_tickets || [])
      .filter((m: any) => m.status === 'PENDING_APPROVAL')
      .map((m: any) => ({
        type: 'MAINTENANCE' as const,
        id: m.ticket_id,
        title: `Repair · ${m.category}`,
        user: m.user_name,
        vehicle: m.registration_no,
        amount: Number(m.estimated_cost),
        photoUrl: m.estimate_photo_url || '',
      })),
    ...(data.salary_advances || [])
      .filter((a: any) => a.status === 'PENDING_APPROVAL')
      .map((a: any) => ({
        type: 'ADVANCE' as const,
        id: a.advance_id,
        title: `Advance · ${a.reason}`,
        user: a.user_name,
        vehicle: '',
        amount: Number(a.requested_amount),
        photoUrl: '',
      })),
    ...(data.fastag_tolls || [])
      .filter((tl: any) => tl.status === 'PENDING_APPROVAL')
      .map((tl: any) => ({
        type: 'TOLL' as const,
        id: tl.toll_id,
        title: `Toll · ${tl.toll_plaza_name}`,
        user: tl.user_name,
        vehicle: tl.registration_no,
        amount: Number(tl.amount),
        photoUrl: tl.receipt_photo_url || '',
      })),
  ];

  // Calculate Top Summary KPIs
  const onDutyCount = contracts.filter((c: any) => (c.duty_status || 'ON_DUTY') === 'ON_DUTY').length;
  const pendingTotalAmount = pendingItems.reduce((s, i) => s + i.amount, 0);
  const approvedFuelSpend = (data.fuel_transactions || [])
    .filter((f: any) => f.status === 'APPROVED' || f.status === 'BILL_VERIFIED')
    .reduce((s: number, f: any) => s + Number(f.requested_amount || 0), 0);
  const approvedMaintSpend = (data.maintenance_tickets || [])
    .filter((m: any) => m.status.includes('APPROVED') || m.status === 'BILL_VERIFIED')
    .reduce((s: number, m: any) => s + Number(m.estimated_cost || 0), 0);
  const totalNetHisaab = (data.monthly_settlements || []).reduce(
    (s: number, item: any) => s + Number(item.net_payable_on_10th || 0),
    0
  );
  const expiringDocsCount = (data.vehicle_documents || []).filter(
    (d: any) => d.alert_status !== 'VALID'
  ).length;

  const navItems: { id: SimpleOwnerTab; label: string; icon: any; badge?: number }[] = [
    {
      id: 'CHAT_APPROVALS',
      label: t.ownerTab1,
      icon: MessageSquare,
      badge: pendingItems.length,
    },
    {
      id: 'LIVE_GPS',
      label: 'Live GPS',
      icon: Truck,
      badge: (data.letstrack_gps?.vehicles || []).length,
    },
    {
      id: 'DRIVERS_VEHICLES',
      label: t.ownerTab2,
      icon: Users,
      badge: contracts.length,
    },
    {
      id: 'HISAAB_REPORTS',
      label: t.ownerTab3,
      icon: Wallet,
    },
    ...(tenant.allow_google_sheet_access !== false
      ? [
          {
            id: 'GOOGLE_SHEET' as SimpleOwnerTab,
            label: t.ownerTab4,
            icon: FileSpreadsheet,
          },
        ]
      : []),
  ];

  // If Super Admin locked this company for unpaid subscription, show the Subscription Lock Screen
  if (tenant.status === 'SUSPENDED' || tenant.payment_status === 'LOCKED_UNPAID') {
    const fee = Number(tenant.monthly_fee_inr || 2999);
    const adminUpi = tenant.admin_upi_id || 'admin.nsfleet@upi';

    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white border-2 border-red-300 rounded-3xl max-w-md w-full p-7 shadow-2xl text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">
            🔒 Account Locked — Subscription Due
          </h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            Your fleet account (<strong>{tenant.company_name}</strong>) has been temporarily locked by the Platform Super Admin due to pending monthly subscription renewal.
          </p>
          {tenant.admin_banner_notice && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">
              📢 {tenant.admin_banner_notice}
            </div>
          )}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Monthly Plan Fee:</span>
              <strong className="text-base text-emerald-700">
                ₹{fee.toLocaleString('en-IN')}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Pay to UPI ID:</span>
              <code className="font-bold text-slate-900">{adminUpi}</code>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              setUpiPaymentModal({
                upiId: adminUpi,
                payeeName: 'Platform Super Admin',
                amount: fee,
                note: `${tenant.company_name} monthly subscription`,
              })
            }
            className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition"
          >
            <IndianRupee className="w-4 h-4" />
            <span>Pay ₹{fee.toLocaleString('en-IN')} via UPI App</span>
          </button>
          <button
            onClick={onLogout}
            className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
          >
            Logout
          </button>
        </div>
        <UpiAppPickerModal
          open={Boolean(upiPaymentModal)}
          payment={upiPaymentModal}
          onClose={() => setUpiPaymentModal(null)}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-3 sm:px-4 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {String(tenant.company_name || '').toLowerCase().includes('ns tours') ? (
            <div className="flex items-center min-w-0">
              <img
                src="/ns-logo.png"
                alt={tenant.company_name}
                className="h-8 sm:h-9 w-auto object-contain object-left"
              />
            </div>
          ) : (
            <>
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Truck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-bold tracking-tight text-slate-900 truncate">
                  {tenant.company_name}
                </h1>
                <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                  {tenant.owner_name}
                </p>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2 w-full sm:w-auto">
          <div className="flex rounded-md bg-slate-100 p-0.5 border border-slate-200 shrink-0">
            {(['EN', 'HI', 'MR'] as LangCode[]).map((code) => (
              <button
                key={code}
                onClick={() => handleLangChange(code)}
                className={`px-2 sm:px-2.5 py-1 rounded text-[11px] sm:text-xs font-medium transition ${
                  lang === code
                    ? 'bg-white text-slate-900 border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {code === 'EN' ? 'EN' : code === 'HI' ? 'हिंदी' : 'मराठी'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setSettingsOpen(true)}
              className="p-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition"
              aria-label="Fleet Rules & UPI Settings"
              title="Fleet Rules & UPI Settings"
            >
              <Settings className="w-4 h-4" strokeWidth={1.75} />
            </button>

            <button
              onClick={onOpenInstallModal}
              className="px-2.5 sm:px-3 py-1.5 rounded-md bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-medium flex items-center gap-1.5 transition"
            >
              <Smartphone className="w-3.5 h-3.5 text-emerald-600 shrink-0" strokeWidth={1.75} />
              <span className="hidden sm:inline">{t.downloadApp}</span>
            </button>

            <button
              onClick={onLogout}
              aria-label="Logout"
              title="Logout"
              className="px-2.5 sm:px-3 py-2 rounded-md border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200 text-slate-700 hover:text-red-700 text-xs font-medium flex items-center gap-1.5 transition"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </header>

      {/* Top Fleet Summary Cards — Flat Hairline & Status Dots */}
      {tenant.admin_banner_notice && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-950 px-4 py-2 text-xs font-medium text-center">
          Notice from Platform Administration: {tenant.admin_banner_notice}
        </div>
      )}
      <section className="bg-[var(--surface-canvas)] border-b border-slate-200 px-3 sm:px-4 lg:px-8 py-4">
        <div className="max-w-6xl mx-auto grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() =>
              setActiveQuickPanel((prev) => (prev === 'ON_DUTY' ? null : 'ON_DUTY'))
            }
            className={`p-3.5 sm:p-4 rounded-lg bg-white border text-left flex items-center justify-between gap-2 min-w-0 transition ${
              activeQuickPanel === 'ON_DUTY'
                ? 'border-emerald-600 ring-1 ring-emerald-600/30'
                : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />
                <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 truncate">
                  On Duty Today
                </span>
              </div>
              <div className="text-base sm:text-lg font-semibold text-slate-900 mt-1 tabular-nums">
                {onDutyCount} / {contracts.length}
              </div>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                activeQuickPanel === 'ON_DUTY' ? 'rotate-180 text-emerald-600' : ''
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() =>
              setActiveQuickPanel((prev) =>
                prev === 'PENDING_APPROVALS' ? null : 'PENDING_APPROVALS'
              )
            }
            className={`p-3.5 sm:p-4 rounded-lg bg-white border text-left flex items-center justify-between gap-2 min-w-0 transition ${
              activeQuickPanel === 'PENDING_APPROVALS'
                ? 'border-emerald-600 ring-1 ring-emerald-600/30'
                : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 truncate">
                  Pending Approvals
                </span>
              </div>
              <div className="text-base sm:text-lg font-semibold text-slate-900 mt-1 tabular-nums truncate">
                {pendingItems.length} · ₹{pendingTotalAmount.toLocaleString('en-IN')}
              </div>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                activeQuickPanel === 'PENDING_APPROVALS' ? 'rotate-180 text-emerald-600' : ''
              }`}
            />
          </button>

          <div className="p-3.5 sm:p-4 rounded-lg bg-white border border-slate-200 flex items-center justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500 truncate">
                Approved Spend
              </div>
              <div className="text-base sm:text-lg font-semibold text-slate-900 mt-1 tabular-nums">
                ₹<NumberFlow value={approvedFuelSpend + approvedMaintSpend} locales="en-IN" />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              setActiveQuickPanel((prev) =>
                prev === 'EXPIRING_PAPERS' ? null : 'EXPIRING_PAPERS'
              )
            }
            className={`p-3.5 sm:p-4 rounded-lg bg-white border text-left flex items-center justify-between gap-2 min-w-0 transition ${
              activeQuickPanel === 'EXPIRING_PAPERS'
                ? 'border-emerald-600 ring-1 ring-emerald-600/30'
                : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-red-600 shrink-0" />
                <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 truncate">
                  Expiring Papers
                </span>
              </div>
              <div className="text-base sm:text-lg font-semibold text-slate-900 mt-1 tabular-nums">
                <NumberFlow value={expiringDocsCount} /> Alerts
              </div>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                activeQuickPanel === 'EXPIRING_PAPERS' ? 'rotate-180 text-emerald-600' : ''
              }`}
            />
          </button>
        </div>
      </section>

      {/* Classic Horizontal Underline Navigation Tabs */}
      <nav className="bg-white border-b border-slate-200 px-3 sm:px-4 lg:px-8">
        <div className="max-w-6xl mx-auto flex items-center gap-1 sm:gap-2 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab((prev) => (prev === item.id ? null : item.id));
                  setActiveQuickPanel(null);
                }}
                aria-expanded={active}
                className={`relative py-3 px-3 sm:px-3.5 text-xs sm:text-sm font-medium whitespace-nowrap transition flex items-center gap-2 shrink-0 ${
                  active ? 'text-emerald-700 font-semibold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>{item.label}</span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[11px] font-semibold tabular-nums ${
                      active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                    active ? 'rotate-180 text-emerald-700' : 'text-slate-400'
                  }`}
                />
                {active && (
                  <motion.span
                    layoutId="owner-active-underline"
                    transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600"
                  />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {errorMsg && (
        <div className="max-w-6xl w-full mx-auto px-4 mt-3">
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold">
            {errorMsg}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 p-4 lg:p-6 max-w-6xl w-full mx-auto space-y-5">
        {/* KPI QUICK PANEL 1: ON DUTY DRIVERS */}
        {activeQuickPanel === 'ON_DUTY' && (
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Drivers On Duty ({onDutyCount} / {contracts.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Active drivers and attached vehicles currently on shift
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveQuickPanel(null)}
                aria-label="Minimize On Duty list"
                className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition"
              >
                Minimize
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {contracts
                .filter((u: any) => (u.duty_status || 'ON_DUTY') === 'ON_DUTY')
                .map((u: any) => (
                  <div
                    key={u.user_id}
                    className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />
                        <span className="text-sm font-medium text-slate-900 truncate">
                          {u.full_name}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 tabular-nums truncate">
                        {u.assigned_vehicle_reg || 'Unassigned'} · {u.phone_number}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedUserId(u.user_id);
                        setActiveQuickPanel(null);
                        setActiveTab('CHAT_APPROVALS');
                      }}
                      className="px-3 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium shrink-0 transition"
                    >
                      Message
                    </button>
                  </div>
                ))}
            </div>

            {contracts.some((u: any) => u.duty_status === 'OFF_DUTY') && (
              <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 text-xs text-slate-500">
                Off duty:{' '}
                {contracts
                  .filter((u: any) => u.duty_status === 'OFF_DUTY')
                  .map((u: any) => u.full_name)
                  .join(', ')}
              </div>
            )}
          </section>
        )}

        {/* KPI QUICK PANEL 2: PENDING APPROVALS */}
        {activeQuickPanel === 'PENDING_APPROVALS' && (
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                {t.pendingApprovalsTitle} ({pendingItems.length})
              </h2>
              <button
                type="button"
                onClick={() => setActiveQuickPanel(null)}
                aria-label="Minimize Pending Approvals"
                className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition"
              >
                Minimize
              </button>
            </div>

            {pendingItems.length === 0 ? (
              <p className="p-4 text-xs text-slate-500">{t.noPending}</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {pendingItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {item.photoUrl && (
                        <button
                          type="button"
                          onClick={() => setZoomImageUrl(item.photoUrl!)}
                          className="shrink-0 rounded-md overflow-hidden border border-slate-200 w-11 h-11 bg-slate-50"
                          title="View receipt photo"
                        >
                          <img src={item.photoUrl} alt="Proof" className="w-full h-full object-cover" />
                        </button>
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 flex items-center gap-2 flex-wrap">
                          <span>{item.title}</span>
                          <span className="text-slate-900 font-bold tabular-nums">
                            ₹{item.amount.toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {item.user} {item.vehicle ? `· ${item.vehicle}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setUpiPaymentModal({
                            upiId: companyUpiId,
                            payeeName: item.user,
                            amount: item.amount,
                            note: `${item.title}${item.vehicle ? ` (${item.vehicle})` : ''}`,
                          })
                        }
                        className="w-full sm:w-auto px-3 py-2 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs flex items-center justify-center gap-1 transition"
                      >
                        <IndianRupee className="w-3.5 h-3.5 shrink-0" />
                        <span>Pay ₹{item.amount.toLocaleString('en-IN')} on UPI</span>
                      </button>

                      <button
                        onClick={() => handleDecide(item.type, item.id, 'APPROVED')}
                        className="flex-1 sm:flex-none px-3.5 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs text-center transition"
                      >
                        {t.approveBtn}
                      </button>

                      <button
                        onClick={() => handleDecide(item.type, item.id, 'REJECTED')}
                        className="flex-1 sm:flex-none px-3 py-2 rounded-md bg-white hover:bg-red-50 border border-slate-200 hover:border-red-200 text-slate-700 hover:text-red-700 font-medium text-xs text-center transition"
                      >
                        {t.rejectBtn}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* KPI QUICK PANEL 3: EXPIRING VEHICLE PAPERS */}
        {activeQuickPanel === 'EXPIRING_PAPERS' && (
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Expiring Vehicle Documents ({expiringDocsCount})
                </h2>
                <p className="text-xs text-slate-500">
                  PUC, Insurance, Permit &amp; Fitness records requiring renewal
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveQuickPanel(null)}
                aria-label="Minimize Expiring Papers"
                className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition"
              >
                Minimize
              </button>
            </div>

            {expiringDocsCount === 0 ? (
              <p className="p-4 text-xs text-slate-500">
                All vehicle documents are current.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {(data.vehicle_documents || [])
                  .filter((d: any) => d.alert_status !== 'VALID')
                  .map((doc: any) => (
                    <div
                      key={doc.doc_id}
                      className="px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {doc.registration_no} · {doc.doc_type}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 tabular-nums truncate">
                          No: {doc.document_number || '—'} · Expires: {doc.expiry_date}
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-red-200 bg-red-50 text-red-700 text-[11px] font-medium shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-600" />
                        {doc.alert_status === 'EXPIRED' ? 'Expired' : 'Expiring Soon'}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </section>
        )}

        {/* QUIET OVERVIEW STATE WHEN ALL SECTIONS ARE MINIMIZED */}
        {!activeTab && !activeQuickPanel && (
          <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-1">
            <p className="text-sm font-medium text-slate-900">
              Select a summary metric or navigation tab above
            </p>
            <p className="text-xs text-slate-500">
              Click any active section again to minimize it.
            </p>
          </div>
        )}

        {/* =================================================================
            TAB 1: CHAT & 1-CLICK APPROVALS
           ================================================================= */}
        {activeTab === 'CHAT_APPROVALS' && (
          <div className="space-y-5">
            {/* Top 1-Click Pending Approvals Box */}
            <div className="bg-white border-2 border-amber-200 rounded-2xl p-4 shadow-sm">
              <h2 className="text-sm font-extrabold text-slate-900 mb-3">
                {t.pendingApprovalsTitle} ({pendingItems.length})
              </h2>

              {pendingItems.length === 0 ? (
                <p className="text-xs font-bold text-emerald-700 bg-emerald-50 p-3 rounded-xl">
                  {t.noPending}
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {pendingItems.map((item) => {
                    return (
                      <div
                        key={item.id}
                        className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-extrabold text-slate-900">
                              {item.title} —{' '}
                              <span className="text-emerald-700 text-base">
                                ₹{item.amount.toLocaleString('en-IN')}
                              </span>
                            </div>
                            <div className="text-xs text-slate-600 font-medium mt-0.5">
                              {item.user} {item.vehicle ? `· ${item.vehicle}` : ''}
                            </div>
                            {item.type === 'FUEL' && (
                              <div className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-semibold">
                                <span>GPS Verified · At Fuel Station · Odometer Match</span>
                              </div>
                            )}
                          </div>

                          {item.photoUrl && (
                            <button
                              type="button"
                              onClick={() => setZoomImageUrl(item.photoUrl!)}
                              className="shrink-0 relative group rounded-xl overflow-hidden border-2 border-emerald-400 w-14 h-14 bg-white"
                              title="Tap to zoom photo"
                            >
                              <img
                                src={item.photoUrl}
                                alt="Proof"
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute inset-0 bg-black/40 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                                <Eye className="w-4 h-4" />
                              </span>
                            </button>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-amber-200/80">
                          <button
                            type="button"
                            onClick={() =>
                              setUpiPaymentModal({
                                upiId: companyUpiId,
                                payeeName: item.user,
                                amount: item.amount,
                                note: `${item.title}${item.vehicle ? ` (${item.vehicle})` : ''}`,
                              })
                            }
                            className="w-full sm:w-auto px-3 py-2.5 sm:py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs flex items-center justify-center gap-1 transition"
                          >
                            <IndianRupee className="w-3.5 h-3.5 shrink-0" />
                            <span>Pay ₹{item.amount.toLocaleString('en-IN')} on UPI</span>
                          </button>

                          <button
                            onClick={() => handleDecide(item.type, item.id, 'APPROVED')}
                            className="flex-1 sm:flex-none px-4 py-2.5 sm:py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs text-center transition"
                          >
                            {t.approveBtn}
                          </button>

                          <button
                            onClick={() => handleDecide(item.type, item.id, 'REJECTED')}
                            className="flex-1 sm:flex-none px-3 py-2.5 sm:py-2 rounded-xl bg-white hover:bg-red-50 border border-red-200 text-red-700 font-semibold text-xs text-center transition"
                          >
                            {t.rejectBtn}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Driver Chat & Voice Note Inbox */}
            <div className="grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm min-h-[520px]">
              <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col">
                <div className="p-3.5 border-b border-slate-200 bg-slate-50 font-extrabold text-xs text-slate-800">
                  👥 Select Driver ({contracts.length})
                </div>
                <div className="divide-y divide-slate-100 overflow-y-auto">
                  {contracts.map((u: any) => {
                    const isSelected = u.user_id === selectedUser?.user_id;
                    const isOnDuty = (u.duty_status || 'ON_DUTY') === 'ON_DUTY';
                    return (
                      <button
                        key={u.user_id}
                        onClick={() => setSelectedUserId(u.user_id)}
                        className={`w-full p-3.5 text-left transition flex items-center justify-between ${
                          isSelected
                            ? 'bg-emerald-50 border-l-4 border-emerald-600'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`w-2.5 h-2.5 rounded-full ${
                                isOnDuty ? 'bg-emerald-500' : 'bg-slate-300'
                              }`}
                            />
                            <span className="text-sm font-extrabold text-slate-900">
                              {u.full_name}
                            </span>
                          </div>
                          <div className="text-xs text-slate-600 font-semibold mt-0.5">
                            🚗 <span className="text-emerald-700">{u.assigned_vehicle_reg}</span> •{' '}
                            {isOnDuty ? '🟢 On Duty' : '⚪ Off Duty'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-8 flex flex-col justify-between bg-slate-100">
                {selectedUser ? (
                  <>
                    <div className="p-3.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-extrabold text-slate-900">
                          {selectedUser.full_name}
                        </h3>
                        <p className="text-xs text-slate-600">
                          <strong>{selectedUser.phone_number}</strong> · PIN:{' '}
                          <strong>{selectedUser.pin_code}</strong> ·{' '}
                          <strong className="text-emerald-700">
                            {selectedUser.assigned_vehicle_reg}
                          </strong>
                        </p>
                      </div>
                    </div>

                    <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[420px]">
                      {threadMessages.map((m: any) => {
                        const isOwner = m.sender_role === 'OWNER';
                        let cardPayload: any = null;
                        if (m.message_type === 'ACTION_CARD' && m.card_payload_json) {
                          try {
                            cardPayload = JSON.parse(m.card_payload_json);
                          } catch {
                            cardPayload = null;
                          }
                        }
                        const statusBadge = cardPayload
                          ? formatSimpleStatus(cardPayload.status, lang)
                          : null;

                        return (
                          <div
                            key={m.message_id}
                            className={`flex flex-col ${isOwner ? 'items-end' : 'items-start'}`}
                          >
                            <div
                              className={`max-w-[86%] rounded-2xl p-3.5 shadow-sm border ${
                                isOwner
                                  ? 'bg-emerald-50 border-emerald-200 text-slate-900'
                                  : 'bg-white border-slate-200 text-slate-900'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-4 mb-1">
                                <span className="text-[11px] font-extrabold text-emerald-800">
                                  {isOwner ? '👑 You (Owner)' : m.sender_name}
                                </span>
                                <span className="text-[10px] text-slate-400">
                                  {new Date(m.created_at).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>

                              {cardPayload && statusBadge ? (
                                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                                  <div className="flex items-center justify-between gap-3">
                                    <span className="text-sm font-extrabold text-slate-900">
                                      {cardPayload.title}
                                    </span>
                                    {cardPayload.amount > 0 && (
                                      <span className="text-base font-extrabold text-emerald-700">
                                        ₹{Number(cardPayload.amount).toLocaleString('en-IN')}
                                      </span>
                                    )}
                                  </div>

                                  <div
                                    className={`p-2 rounded-xl border text-xs font-extrabold text-center ${statusBadge.colorClass}`}
                                  >
                                    {statusBadge.label}
                                  </div>

                                  {(cardPayload.status === 'PENDING_APPROVAL' ||
                                    cardPayload.status === 'URGENT_OPEN') &&
                                    m.linked_record_id && (
                                      <div className="pt-2 flex flex-wrap items-center gap-2">
                                        <input
                                          type="text"
                                          placeholder="UPI Ref (Optional)"
                                          value={upiInputs[m.linked_record_id] || ''}
                                          onChange={(e) =>
                                            setUpiInputs({
                                              ...upiInputs,
                                              [m.linked_record_id]: e.target.value,
                                            })
                                          }
                                          className="flex-1 min-w-[120px] px-2.5 py-2 rounded-xl bg-white border border-slate-300 text-xs"
                                        />
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleDecide(
                                              m.linked_record_type,
                                              m.linked_record_id,
                                              m.linked_record_type === 'EMERGENCY'
                                                ? 'RESOLVED'
                                                : 'APPROVED'
                                            )
                                          }
                                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs flex items-center gap-1"
                                        >
                                          <CheckCircle2 className="w-4 h-4" />
                                          {t.approveBtn}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleDecide(
                                              m.linked_record_type,
                                              m.linked_record_id,
                                              'REJECTED'
                                            )
                                          }
                                          className="px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-bold text-xs flex items-center gap-1"
                                        >
                                          <XCircle className="w-4 h-4" />
                                          {t.rejectBtn}
                                        </button>
                                      </div>
                                    )}
                                </div>
                              ) : (
                                <p className="text-sm font-medium text-slate-800 whitespace-pre-wrap">
                                  {m.text_content}
                                </p>
                              )}

                              {m.message_type === 'VOICE_NOTE' && m.media_url && (
                                <div className="mt-2">
                                  <audio controls src={m.media_url} className="h-10 w-60" />
                                </div>
                              )}

                              {m.media_url && m.message_type !== 'VOICE_NOTE' && (
                                <button
                                  type="button"
                                  onClick={() => setZoomImageUrl(m.media_url)}
                                  className="block mt-2"
                                >
                                  <img
                                    src={m.media_url}
                                    alt="Attachment"
                                    className="max-h-40 rounded-lg border border-slate-200"
                                  />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <form
                      onSubmit={handleSendOwnerChat}
                      className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
                    >
                      <label className="p-2.5 sm:p-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer shrink-0">
                        <Camera className="w-5 h-5" />
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleSendOwnerPhoto}
                        />
                      </label>

                      <VoiceRecorderButton
                        onSendVoiceNote={handleSendOwnerVoice}
                        labelRecord={t.recordVoice}
                        labelStop={t.recording}
                      />

                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder={t.typeMessage}
                        className="flex-1 min-w-0 px-3 sm:px-3.5 py-2.5 sm:py-3 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                      />

                      <button
                        type="submit"
                        aria-label={t.sendBtn}
                        title={t.sendBtn}
                        className="p-3 sm:px-4 sm:py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center justify-center gap-1.5 shrink-0 transition"
                      >
                        <Send className="w-4 h-4 shrink-0" />
                        <span className="hidden sm:inline">{t.sendBtn}</span>
                      </button>
                    </form>
                  </>
                ) : null}
              </div>
            </div>
          </div>
        )}

        {/* =================================================================
            TAB 2: LIVE LETSTRACK GPS
           ================================================================= */}
        {activeTab === 'LIVE_GPS' && (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold text-slate-900">
                      LetsTrack Live GPS Fleet Tracker ({data.letstrack_gps?.vehicles?.length || 0} Cars)
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      Live Hardware Connected (MH12VL7936)
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pulling real-time telemetry directly from your LetsTrack ShareWebLink (Device ID: 173897 • IMEI: 863014538459092)
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => loadDashboard()}
                    className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-extrabold flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Refresh Live GPS</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                {(data.letstrack_gps?.vehicles || []).map((gps: any) => {
                  const isMoving = gps.ignition_status === 'MOVING';
                  const isIdling = gps.ignition_status === 'IDLING';
                  const isReal = Boolean(gps.is_real_live_gps);
                  return (
                    <div
                      key={gps.vehicle_id}
                      className={`p-4 rounded-2xl border-2 space-y-2.5 transition ${
                        isReal
                          ? 'bg-emerald-50/70 border-emerald-500 shadow-md'
                          : gps.engine_immobilized
                          ? 'bg-red-50/70 border-red-300'
                          : isMoving
                          ? 'bg-emerald-50/30 border-emerald-200'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-base font-extrabold text-slate-900">
                              {gps.registration_no}
                            </span>
                            {isReal && (
                              <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[9px] font-extrabold">
                                REAL GPS
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            IMEI: {gps.gps_device_imei} • 🔋 {gps.battery_percent ?? 100}%
                          </div>
                        </div>

                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold ${
                            gps.engine_immobilized
                              ? 'bg-red-600 text-white'
                              : isMoving
                              ? 'bg-emerald-600 text-white'
                              : isIdling
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-slate-200 text-slate-800'
                          }`}
                        >
                          {gps.engine_immobilized
                            ? '🔒 ENGINE LOCKED'
                            : isMoving
                            ? `🟢 ${gps.speed_kmph} km/h`
                            : `🔴 Standing (${gps.speed_kmph} km/h)`}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-white border border-slate-200/80 space-y-1">
                        <div className="font-bold text-slate-900 leading-snug">
                          📍 {gps.location_name}
                        </div>
                        <div className="text-[11px] text-slate-500 flex justify-between pt-1 border-t border-slate-100">
                          <span>🕒 {gps.last_ping_at}</span>
                          <strong className="text-emerald-700">
                            Lat: {Number(gps.latitude).toFixed(4)}, Lng: {Number(gps.longitude).toFixed(4)}
                          </strong>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setActiveLetsTrackModal(gps)}
                          className="flex-1 py-2.5 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs flex items-center justify-center gap-1 shadow-sm"
                        >
                          <span>🗺️ Live Pin Map</span>
                        </button>

                        <a
                          href={gps.letstrack_share_url}
                          target="_blank"
                          rel="noreferrer"
                          className="py-2.5 px-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs flex items-center gap-1"
                        >
                          <span>LetsTrack</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>

                        <button
                          onClick={() =>
                            handleToggleImmobilizer(
                              gps.vehicle_id,
                              gps.registration_no,
                              !gps.engine_immobilized
                            )
                          }
                          className={`py-2.5 px-2.5 rounded-xl font-extrabold text-[11px] transition ${
                            gps.engine_immobilized
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : 'bg-red-100 hover:bg-red-200 text-red-800'
                          }`}
                        >
                          {gps.engine_immobilized ? '🔓' : '🔒'}
                        </button>
                      </div>

                      {/* Paste Per-Vehicle LetsTrack ShareWebLink */}
                      <div className="pt-1.5 border-t border-slate-200/70 flex gap-1.5">
                        <input
                          type="text"
                          value={
                            editingGpsLink[gps.vehicle_id] !== undefined
                              ? editingGpsLink[gps.vehicle_id]
                              : gps.letstrack_share_url || ''
                          }
                          onChange={(e) =>
                            setEditingGpsLink({
                              ...editingGpsLink,
                              [gps.vehicle_id]: e.target.value,
                            })
                          }
                          placeholder="Paste LetsTrack ShareWebLink..."
                          className="flex-1 px-2 py-1 rounded-lg bg-white border border-slate-300 text-[10px] font-mono text-slate-700"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleSaveVehicleGpsLink(
                              gps.vehicle_id,
                              gps.registration_no,
                              editingGpsLink[gps.vehicle_id] ?? gps.letstrack_share_url ?? ''
                            )
                          }
                          className="px-2 py-1 rounded-lg bg-slate-900 text-white text-[10px] font-bold"
                        >
                          Save Link
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* =================================================================
            TAB 3: DRIVERS & VEHICLES
           ================================================================= */}
        {activeTab === 'DRIVERS_VEHICLES' && (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Drivers &amp; Attached Vehicle Owners ({contracts.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Tap any green <strong className="text-emerald-700">ON</strong> or gray{' '}
                    <strong>OFF</strong> button below to change which buttons appear on their phone!
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search name, phone, car..."
                      className="pl-8 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                    />
                  </div>
                  <button
                    onClick={() => setShowAddDriverForm(!showAddDriverForm)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Person</span>
                  </button>
                </div>
              </div>

              {showAddDriverForm && (
                <form
                  onSubmit={handleSaveContract}
                  className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-3 text-xs"
                >
                  <div className="font-bold text-sm text-emerald-950">
                    Add New Driver or Attached Vehicle Owner
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        1. Choose Contract Type
                      </label>
                      <select
                        value={cPreset}
                        onChange={(e) => handlePresetChange(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-white border border-slate-300 font-bold"
                      >
                        {Object.entries(data.contract_presets || {}).map(
                          ([key, val]: [string, any]) => (
                            <option key={key} value={key}>
                              {val.label}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Full Name *</label>
                      <input
                        type="text"
                        value={cName}
                        onChange={(e) => setCName(e.target.value)}
                        placeholder="e.g. Zaid Shaikh"
                        className="w-full px-3 py-2.5 rounded-xl bg-white border border-slate-300"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">10-Digit Mobile *</label>
                      <input
                        type="tel"
                        value={cPhone}
                        onChange={(e) => setCPhone(e.target.value)}
                        placeholder="9876500001"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300"
                        required
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">4-Digit PIN *</label>
                      <input
                        type="text"
                        value={cPin}
                        onChange={(e) => setCPin(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300"
                        required
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Vehicle</label>
                      <select
                        value={cVehicleId}
                        onChange={(e) => setCVehicleId(e.target.value)}
                        className="w-full px-2 py-2 rounded-xl bg-white border border-slate-300"
                      >
                        <option value="">-- Select --</option>
                        {vehicles.map((v: any) => (
                          <option key={v.vehicle_id} value={v.vehicle_id}>
                            {v.registration_no}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Monthly Pay (₹)</label>
                      <input
                        type="number"
                        value={cMonthlyPay}
                        onChange={(e) => setCMonthlyPay(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300"
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm"
                  >
                    ✅ Save Person
                  </button>
                </form>
              )}

              <div className="space-y-3">
                {filteredContracts.map((u: any) => {
                  const isOnDuty = (u.duty_status || 'ON_DUTY') === 'ON_DUTY';
                  return (
                    <div
                      key={u.user_id}
                      className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-extrabold text-slate-900">
                              {u.full_name}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                isOnDuty
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {isOnDuty ? '🟢 ON DUTY' : '⚪ OFF DUTY'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 font-semibold mt-0.5">
                            📱 Mobile: <strong className="text-emerald-700">{u.phone_number}</strong> •
                            PIN: <strong>{u.pin_code}</strong> • 🚗 Vehicle:{' '}
                            <strong>{u.assigned_vehicle_reg}</strong> • Pay:{' '}
                            <strong>₹{Number(u.monthly_fixed_pay).toLocaleString('en-IN')}/mo</strong>
                          </p>
                        </div>

                        <button
                          onClick={() => handleDeleteContract(u.user_id, u.full_name)}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                          title="Remove Person"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200">
                        {[
                          { key: 'enable_fuel_card', label: '⛽ Fuel' },
                          { key: 'enable_maintenance_card', label: '🔧 Repair' },
                          { key: 'enable_emergency_card', label: '🚨 Breakdown' },
                          { key: 'enable_salary_settlement_card', label: '💵 Monthly Pay' },
                          { key: 'enable_fastag_toll_card', label: '🛣️ FASTag Toll' },
                          { key: 'enable_documents_card', label: '📄 Papers' },
                        ].map((f) => {
                          const on = Boolean(u[f.key]);
                          return (
                            <button
                              key={f.key}
                              onClick={() => handleQuickToggleContractFlag(u, f.key)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition border ${
                                on
                                  ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                                  : 'bg-white border-slate-300 text-slate-400 line-through'
                              }`}
                            >
                              {f.label} {on ? 'ON' : 'OFF'}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Vehicles Section */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-slate-900">
                  🚛 Fleet Vehicles ({vehicles.length})
                </h3>
                <button
                  onClick={() => setShowAddVehicleForm(!showAddVehicleForm)}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Vehicle</span>
                </button>
              </div>

              {showAddVehicleForm && (
                <form
                  onSubmit={handleSaveVehicle}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs items-end"
                >
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Vehicle Number *</label>
                    <input
                      type="text"
                      value={vReg}
                      onChange={(e) => setVReg(e.target.value)}
                      placeholder="MH-12-PQ-5555"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Car Model *</label>
                    <input
                      type="text"
                      value={vModel}
                      onChange={(e) => setVModel(e.target.value)}
                      placeholder="Maruti Ertiga CNG"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Ownership &amp; Fuel</label>
                    <div className="flex gap-2">
                      <select
                        value={vOwnership}
                        onChange={(e) => setVOwnership(e.target.value as any)}
                        className="w-full px-2 py-2 rounded-xl bg-white border border-slate-300"
                      >
                        <option value="COMPANY">Company</option>
                        <option value="ATTACHED">Attached</option>
                      </select>
                      <select
                        value={vFuelType}
                        onChange={(e) => setVFuelType(e.target.value)}
                        className="w-full px-2 py-2 rounded-xl bg-white border border-slate-300"
                      >
                        <option value="CNG">CNG</option>
                        <option value="DIESEL">DIESEL</option>
                      </select>
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="py-2.5 px-4 rounded-xl bg-emerald-600 text-white font-extrabold"
                  >
                    ✅ Save Car
                  </button>
                </form>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {vehicles.map((v: any) => (
                  <div
                    key={v.vehicle_id}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between"
                  >
                    <div>
                      <div className="text-sm font-extrabold text-slate-900">{v.registration_no}</div>
                      <div className="text-xs text-slate-600">
                        {v.model_name} • {v.fuel_type}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          v.ownership_type === 'ATTACHED'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {v.ownership_type}
                      </span>
                      <button
                        onClick={() => handleDeleteVehicle(v.vehicle_id, v.registration_no)}
                        className="p-1 text-slate-400 hover:text-red-600"
                        title="Remove Vehicle"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* =================================================================
            TAB 3: 📒 MONTHLY HISAAB & LOGS (WITH CSV EXPORT + EXPENSE BARS)
           ================================================================= */}
        {activeTab === 'HISAAB_REPORTS' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-5">
            {/* Visual Monthly Financial Overview Bar */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <span className="text-slate-500 font-semibold">10th Net Settlements Due:</span>
                <div className="text-lg font-extrabold text-emerald-700 mt-0.5">
                  ₹{totalNetHisaab.toLocaleString('en-IN')}
                </div>
              </div>
              <div>
                <span className="text-slate-500 font-semibold">Approved Fuel Spend:</span>
                <div className="text-lg font-extrabold text-blue-700 mt-0.5">
                  ₹{approvedFuelSpend.toLocaleString('en-IN')}
                </div>
              </div>
              <div>
                <span className="text-slate-500 font-semibold">Approved Maintenance Spend:</span>
                <div className="text-lg font-extrabold text-amber-700 mt-0.5">
                  ₹{approvedMaintSpend.toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'SETTLEMENTS', label: `💵 ${settlementDay}th Monthly Hisaab` },
                  { id: 'FUEL', label: '⛽ Fuel & Mileage Log' },
                  { id: 'REPAIRS', label: `🔧 Repairs (≤ ₹${autoApproveLimit} Auto)` },
                  { id: 'PAPERS', label: '📄 Vehicle Papers & Expiry' },
                ].map((sub) => (
                  <button
                    key={sub.id}
                    onClick={() => setHisaabSubTab(sub.id as any)}
                    className={`px-4 py-2 rounded-xl text-xs font-extrabold transition ${
                      hisaabSubTab === sub.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>

              <button
                onClick={() => {
                  const map: Record<string, any[]> = {
                    SETTLEMENTS: data.monthly_settlements || [],
                    FUEL: data.fuel_transactions || [],
                    REPAIRS: data.maintenance_tickets || [],
                    PAPERS: data.vehicle_documents || [],
                  };
                  handleDownloadCsv(map[hisaabSubTab], `NS_Tours_${hisaabSubTab}`);
                }}
                className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Excel / CSV</span>
              </button>
            </div>

            {hisaabSubTab === 'SETTLEMENTS' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 px-3">Name</th>
                      <th className="py-2.5 px-3">Vehicle</th>
                      <th className="py-2.5 px-3">Contract Buttons</th>
                      <th className="py-2.5 px-3">Monthly Pay</th>
                      <th className="py-2.5 px-3">+ Toll</th>
                      <th className="py-2.5 px-3">- Advance</th>
                      <th className="py-2.5 px-3">Net Payable ({settlementDay}th)</th>
                      <th className="py-2.5 px-3">Hisaab Slip</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data.monthly_settlements || []).map((s: any) => (
                      <tr key={s.settlement_id}>
                        <td className="py-3 px-3 font-extrabold text-slate-900">{s.user_name}</td>
                        <td className="py-3 px-3 font-bold text-emerald-700">{s.vehicle_reg}</td>
                        <td className="py-3 px-3 text-slate-600">{s.enabled_contract_summary}</td>
                        <td className="py-3 px-3 font-bold">
                          ₹{Number(s.base_monthly_pay).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3 text-emerald-700 font-bold">
                          +₹{Number(s.approved_toll_reimbursement).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3 text-red-600 font-bold">
                          -₹{Number(s.approved_advances_deducted).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3 text-sm font-extrabold text-emerald-700">
                          ₹{Number(s.net_payable_on_10th).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3">
                          <button
                            onClick={() => setSelectedSlip(s)}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1 shadow-sm"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>🧾 Slip</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {hisaabSubTab === 'FUEL' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 px-3">Vehicle</th>
                      <th className="py-2.5 px-3">Driver</th>
                      <th className="py-2.5 px-3">Odometer</th>
                      <th className="py-2.5 px-3">Mileage</th>
                      <th className="py-2.5 px-3">Amount</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data.fuel_transactions || []).map((f: any) => {
                      const st = formatSimpleStatus(f.status, lang);
                      return (
                        <tr key={f.fuel_id}>
                          <td className="py-3 px-3 font-bold text-slate-900">{f.registration_no}</td>
                          <td className="py-3 px-3">{f.user_name}</td>
                          <td className="py-3 px-3">{f.odometer_km} km</td>
                          <td className="py-3 px-3 font-bold text-emerald-700">
                            {f.calculated_mileage} km/{f.fuel_type === 'CNG' ? 'kg' : 'L'}
                          </td>
                          <td className="py-3 px-3 font-extrabold">₹{f.requested_amount}</td>
                          <td className="py-3 px-3">
                            <span className={`px-2 py-1 rounded-lg text-[11px] font-bold ${st.colorClass}`}>
                              {st.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {hisaabSubTab === 'REPAIRS' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 px-3">Vehicle</th>
                      <th className="py-2.5 px-3">Work</th>
                      <th className="py-2.5 px-3">Cost</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data.maintenance_tickets || []).map((m: any) => {
                      const st = formatSimpleStatus(m.status, lang);
                      return (
                        <tr key={m.ticket_id}>
                          <td className="py-3 px-3 font-bold">{m.registration_no}</td>
                          <td className="py-3 px-3 font-semibold">{m.category}</td>
                          <td className="py-3 px-3 font-extrabold">₹{m.estimated_cost}</td>
                          <td className="py-3 px-3">
                            <span className={`px-2 py-1 rounded-lg text-[11px] font-bold ${st.colorClass}`}>
                              {st.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {hisaabSubTab === 'PAPERS' && (
              <div className="space-y-2.5 text-xs">
                {(data.vehicle_documents || []).map((doc: any) => (
                  <div
                    key={doc.doc_id}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-extrabold text-slate-900">
                        {doc.registration_no} — {doc.doc_type}
                      </div>
                      <div className="text-slate-600">
                        No: {doc.document_number} • Expiry: {doc.expiry_date}
                      </div>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full font-bold ${
                        doc.alert_status === 'VALID'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {doc.days_remaining} days left
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* =================================================================
            TAB 4: 📊 GOOGLE SHEET
           ================================================================= */}
        {activeTab === 'GOOGLE_SHEET' && (
          <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                📊 {tenant.company_name} — Company Google Sheet
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Open your 11-tab company sheet or send it to your email anytime:
              </p>
            </div>

            <a
              href={`/api/tenant/export-workbook/${tenant.company_id}`}
              target="_blank"
              rel="noreferrer"
              className="w-full py-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm"
            >
              <FileSpreadsheet className="w-5 h-5" />
              <span>Open My 11-Tab Company Sheet</span>
              <ExternalLink className="w-4 h-4" />
            </a>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                <Share2 className="w-4 h-4 text-emerald-600" />
                Send Sheet to My Email
              </div>
              <div className="flex gap-2">
                <input
                  type="email"
                  value={shareEmail}
                  onChange={(e) => setShareEmail(e.target.value)}
                  className="flex-1 px-3 py-2.5 rounded-xl bg-white border border-slate-300"
                />
                <button
                  onClick={handleRequestGoogleSheet}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold"
                >
                  Send Sheet
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Company Rules & UPI Settings Modal */}
      {settingsOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setSettingsOpen(false);
          }}
          className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveSettings}
            className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Settings className="w-5 h-5 text-emerald-600" />
                <span>Fleet Rules &amp; UPI Settings</span>
              </h3>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Company Default UPI ID (For 1-Tap Payments)
              </label>
              <input
                type="text"
                value={companyUpiId}
                onChange={(e) => setCompanyUpiId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 font-bold"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Auto-Approve Garage Repair Limit (₹)
              </label>
              <input
                type="number"
                value={autoApproveLimit}
                onChange={(e) => setAutoApproveLimit(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 font-bold"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Repairs up to this amount are approved automatically without waiting for you.
              </p>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Monthly Settlement / Hisaab Date
              </label>
              <input
                type="number"
                min="1"
                max="28"
                value={settlementDay}
                onChange={(e) => setSettlementDay(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 font-bold"
              />
            </div>

            <div className="pt-2 border-t border-slate-200">
              <label className="block font-extrabold text-emerald-800 mb-1">
                🛰️ LetsTrack GPS API Token / Key (Optional)
              </label>
              <input
                type="text"
                value={letstrackToken}
                onChange={(e) => setLetstrackToken(e.target.value)}
                placeholder="Paste your LetsTrack LT-Customize API Token..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-emerald-50/50 border border-emerald-300 font-mono text-xs"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Ask LetsTrack Support for your free B2B Pull API Token and paste it here. Leave blank to use the built-in Smart GPS Telemetry mode.
              </p>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm shadow-md"
            >
              ✅ Save Settings
            </button>
          </form>
        </div>
      )}

      {/* Printable 10th Monthly Hisaab Voucher Modal */}
      <HisaabSlipModal
        open={Boolean(selectedSlip)}
        onClose={() => setSelectedSlip(null)}
        companyName={tenant.company_name}
        settlement={selectedSlip}
      />

      {/* Full-Screen Photo Lightbox Modal */}
      {zoomImageUrl && (
        <div
          onClick={() => setZoomImageUrl('')}
          className="fixed inset-0 z-50 bg-slate-900/75 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-lg w-full bg-white p-3 rounded-2xl shadow-xl border border-slate-200"
          >
            <button
              type="button"
              onClick={() => setZoomImageUrl('')}
              aria-label="Close photo preview"
              className="absolute top-5 right-5 p-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={zoomImageUrl}
              alt="Zoomed Proof"
              className="w-full max-h-[80vh] object-contain rounded-xl"
            />
          </div>
        </div>
      )}

      {/* 🛰️ In-App Live OpenStreetMap Pin + LetsTrack ShareWebLink Modal */}
      {activeLetsTrackModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
          <div className="bg-white border border-slate-200 rounded-3xl max-w-5xl w-full h-[86vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="bg-slate-900 text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold">
                    🛰️ Live GPS Pin — {activeLetsTrackModal.registration_no} (IMEI: {activeLetsTrackModal.gps_device_imei})
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                    🔋 Battery: {activeLetsTrackModal.battery_percent ?? 100}% • {activeLetsTrackModal.speed_kmph} km/h
                  </span>
                </div>
                <p className="text-xs text-emerald-300 mt-0.5">
                  📍 {activeLetsTrackModal.location_name} (Last Ping: {activeLetsTrackModal.last_ping_at})
                </p>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={activeLetsTrackModal.letstrack_share_url}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs flex items-center gap-1"
                >
                  <span>Open LetsTrack Portal</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <a
                  href={activeLetsTrackModal.google_maps_url}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-xl bg-blue-500 hover:bg-blue-400 text-white font-extrabold text-xs flex items-center gap-1"
                >
                  <span>Google Maps</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  onClick={() => setActiveLetsTrackModal(null)}
                  className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-slate-100 relative flex flex-col">
              <div className="p-3 bg-amber-50 border-b border-amber-200 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <strong>📍 Live Pin Coordinates:</strong> {Number(activeLetsTrackModal.latitude).toFixed(6)}, {Number(activeLetsTrackModal.longitude).toFixed(6)}
                  <span className="ml-2 text-slate-500">({activeLetsTrackModal.location_name})</span>
                </div>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${activeLetsTrackModal.latitude},${activeLetsTrackModal.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-extrabold flex items-center gap-1 shadow-sm"
                >
                  <span>Open Full Screen in Google Maps</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <iframe
                src={`https://maps.google.com/maps?q=${activeLetsTrackModal.latitude},${activeLetsTrackModal.longitude}&hl=en&z=16&output=embed`}
                title={`Live GPS Pin ${activeLetsTrackModal.registration_no}`}
                className="w-full flex-1 border-0"
                loading="lazy"
              />
            </div>
          </div>
        </div>
      )}

      <UpiAppPickerModal
        open={Boolean(upiPaymentModal)}
        payment={upiPaymentModal}
        onClose={() => setUpiPaymentModal(null)}
      />
    </div>
  );
};
