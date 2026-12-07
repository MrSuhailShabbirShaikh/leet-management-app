import React, { useState, useEffect, useRef } from 'react';
import { toast as sonnerToast } from 'sonner';
import {
  Truck,
  Fuel,
  Wrench,
  AlertTriangle,
  Wallet,
  Receipt,
  FileText,
  Send,
  Camera,
  LogOut,
  RefreshCw,
  Upload,
  X,
  MessageSquare,
  Home,
  Printer,
  Power,
  CheckCircle2,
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
import { ProfileAvatarButton } from '../components/ProfileAvatarButton';
import { playNotificationChime } from '../utils/sound';

interface DriverPortalProps {
  onLogout: () => void;
  onOpenInstallModal: () => void;
}

export const DriverPortal: React.FC<DriverPortalProps> = ({ onLogout }) => {
  const [data, setData] = useState<any>(null);
  const [lang, setLang] = useState<LangCode>(() => getSavedLang());
  const [bottomTab, setBottomTab] = useState<'HOME' | 'CHAT' | 'HISAAB'>('HOME');
  const [loading, setLoading] = useState(true);
  const [activeModal, setActiveModal] = useState<
    null | 'FUEL' | 'MAINTENANCE' | 'EMERGENCY' | 'SALARY' | 'TOLL' | 'DOCS'
  >(null);
  const [slipModalOpen, setSlipModalOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Chat composer
  const [chatText, setChatText] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // 1-Tap Preset Form States
  const [fuelOdo, setFuelOdo] = useState('');
  const [fuelAmount, setFuelAmount] = useState('1500');
  const [fuelPhoto, setFuelPhoto] = useState('');

  const [maintCat, setMaintCat] = useState('🛞 Tyre Puncture / Air');
  const [maintCost, setMaintCost] = useState('400');
  const [maintPhoto, setMaintPhoto] = useState('');

  const [emgType, setEmgType] = useState('🛞 Flat Tyre / Stepney');
  const [emgLocation, setEmgLocation] = useState('Mumbai-Pune Highway');
  const [emgPhoto, setEmgPhoto] = useState('');

  const [tollPlaza, setTollPlaza] = useState('Khalapur Toll Plaza');
  const [tollAmount, setTollAmount] = useState('320');
  const [tollPhoto, setTollPhoto] = useState('');

  const [advAmount, setAdvAmount] = useState('2000');
  const [advReason, setAdvReason] = useState('🏠 Family / Home');

  const showToast = (msg: string) => {
    sonnerToast(msg);
  };

  const loadProfile = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await apiFetch('/api/driver/me');
      setData(res);
      if (!fuelOdo && (res.vehicle_gps?.gps_odometer_km || res.vehicle?.current_odometer)) {
        setFuelOdo(String(Number(res.vehicle_gps?.gps_odometer_km || res.vehicle?.current_odometer) + 250));
      }
      if (res.vehicle_gps?.location_name) {
        setEmgLocation(res.vehicle_gps.location_name);
      }
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
    const interval = setInterval(() => loadProfile(true), 5000);
    return () => clearInterval(interval);
  }, []);

  const handleLanguageSwitch = async (newLang: LangCode) => {
    setLang(newLang);
    saveLang(newLang);
    try {
      await apiFetch('/api/driver/language', {
        method: 'POST',
        body: JSON.stringify({ language: newLang }),
      });
    } catch {
      // ignore
    }
  };

  const handleToggleDuty = async () => {
    const current = data?.driver?.duty_status || 'ON_DUTY';
    const next = current === 'ON_DUTY' ? 'OFF_DUTY' : 'ON_DUTY';
    try {
      await apiFetch('/api/driver/duty', {
        method: 'POST',
        body: JSON.stringify({ duty_status: next }),
      });
      playNotificationChime('SUCCESS');
      showToast(next === 'ON_DUTY' ? '🟢 Duty Started!' : '🔴 Duty Ended!');
      await loadProfile(true);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    setSendingChat(true);
    try {
      await apiFetch('/api/driver/chat', {
        method: 'POST',
        body: JSON.stringify({
          message_type: 'TEXT',
          text_content: chatText.trim(),
        }),
      });
      setChatText('');
      playNotificationChime('REQUEST');
      await loadProfile(true);
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setSendingChat(false);
    }
  };

  const handleSendVoiceNote = async (dataUrl: string, durationSec: number) => {
    try {
      await apiFetch('/api/driver/chat', {
        method: 'POST',
        body: JSON.stringify({
          message_type: 'VOICE_NOTE',
          text_content: `🎤 Voice Note (${durationSec}s)`,
          media_data_url: dataUrl,
          voice_duration_sec: durationSec,
        }),
      });
      playNotificationChime('REQUEST');
      showToast('🎤 Voice note sent to Owner!');
      await loadProfile(true);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleSendChatPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file);
      await apiFetch('/api/driver/chat', {
        method: 'POST',
        body: JSON.stringify({
          message_type: 'IMAGE',
          text_content: `📷 Photo Sent`,
          media_data_url: dataUrl,
        }),
      });
      playNotificationChime('REQUEST');
      showToast('📷 Photo sent!');
      await loadProfile(true);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleSubmitFuel = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const amt = Number(fuelAmount || 1000);
    const estLitres = Math.max(5, Math.round((amt / 90) * 10) / 10);
    try {
      await apiFetch('/api/driver/fuel', {
        method: 'POST',
        body: JSON.stringify({
          odometer_km: Number(fuelOdo || (data?.vehicle?.current_odometer || 40000) + 250),
          litres_or_kg: estLitres,
          requested_amount: amt,
          odometer_photo_data_url: fuelPhoto,
        }),
      });
      setActiveModal(null);
      setFuelPhoto('');
      playNotificationChime('REQUEST');
      showToast('⛽ Fuel request sent to Owner!');
      await loadProfile(true);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleSubmitMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      const res = await apiFetch('/api/driver/maintenance', {
        method: 'POST',
        body: JSON.stringify({
          category: maintCat,
          description: maintCat,
          estimated_cost: Number(maintCost || 400),
          estimate_photo_data_url: maintPhoto,
        }),
      });
      setActiveModal(null);
      setMaintPhoto('');
      playNotificationChime(res.record?.auto_approved_500_rule === 'YES' ? 'SUCCESS' : 'REQUEST');
      showToast(
        res.record?.auto_approved_500_rule === 'YES'
          ? '🟢 Repair ≤ ₹500 Approved Automatically!'
          : '🟡 Repair sent to Owner for approval!'
      );
      await loadProfile(true);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleSubmitEmergency = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      await apiFetch('/api/driver/emergency', {
        method: 'POST',
        body: JSON.stringify({
          emergency_type: emgType,
          location_text: emgLocation,
          description: emgType,
          photo_data_url: emgPhoto,
        }),
      });
      setActiveModal(null);
      setEmgPhoto('');
      playNotificationChime('REQUEST');
      showToast('🚨 Urgent breakdown alert sent to Owner!');
      await loadProfile(true);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleSubmitToll = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      await apiFetch('/api/driver/toll', {
        method: 'POST',
        body: JSON.stringify({
          toll_plaza_name: tollPlaza,
          trip_route: tollPlaza,
          amount: Number(tollAmount || 200),
          receipt_photo_data_url: tollPhoto,
        }),
      });
      setActiveModal(null);
      setTollPhoto('');
      playNotificationChime('REQUEST');
      showToast('🛣️ Toll receipt sent!');
      await loadProfile(true);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleSubmitAdvance = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      await apiFetch('/api/driver/advance', {
        method: 'POST',
        body: JSON.stringify({
          requested_amount: Number(advAmount || 1000),
          reason: advReason,
        }),
      });
      setActiveModal(null);
      playNotificationChime('REQUEST');
      showToast('💵 Advance request sent to Owner!');
      await loadProfile(true);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleBillUpload = async (
    recordType: 'FUEL' | 'MAINTENANCE',
    recordId: string,
    file?: File
  ) => {
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file);
      await apiFetch('/api/driver/upload-bill', {
        method: 'POST',
        body: JSON.stringify({
          record_type: recordType,
          record_id: recordId,
          bill_photo_data_url: dataUrl,
        }),
      });
      playNotificationChime('SUCCESS');
      showToast(`✅ Bill photo saved!`);
      await loadProfile(true);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  if (loading && !data) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-800 flex items-center justify-center p-6">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <RefreshCw className="w-5 h-5 animate-spin text-emerald-600" />
          <span>Opening App...</span>
        </div>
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
            <h2 className="text-base font-bold text-slate-900">Could not load your profile</h2>
            <p className="text-xs text-slate-600">
              {errorMsg || 'Please check your internet connection and try again.'}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setErrorMsg('');
                loadProfile(false);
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

  const t = APP_I18N[lang];
  const driver = data.driver;
  const vehicle = data.vehicle;
  const settlement = data.settlement;
  const messages = data.chat_messages || [];
  const isOnDuty = (driver.duty_status || 'ON_DUTY') === 'ON_DUTY';

  const enabledCards = [
    driver.enable_fuel_card && {
      key: 'FUEL' as const,
      title: t.fuelCard,
      sub: t.fuelSub,
      icon: Fuel,
      bg: 'bg-white hover:bg-emerald-50/40 border-slate-200 text-slate-900',
      iconBg: 'bg-emerald-50 text-emerald-700',
    },
    driver.enable_maintenance_card && {
      key: 'MAINTENANCE' as const,
      title: t.maintCard,
      sub: t.maintSub,
      icon: Wrench,
      bg: 'bg-white hover:bg-emerald-50/40 border-slate-200 text-slate-900',
      iconBg: 'bg-slate-100 text-slate-700',
    },
    driver.enable_emergency_card && {
      key: 'EMERGENCY' as const,
      title: t.emergencyCard,
      sub: t.emergencySub,
      icon: AlertTriangle,
      bg: 'bg-red-50/70 hover:bg-red-50 border-red-200 text-red-950',
      iconBg: 'bg-red-600 text-white',
    },
    driver.enable_salary_settlement_card && {
      key: 'SALARY' as const,
      title: t.salaryCard,
      sub: `₹${Number(settlement?.net_payable_on_10th || driver.monthly_fixed_pay).toLocaleString('en-IN')}`,
      icon: Wallet,
      bg: 'bg-white hover:bg-emerald-50/40 border-slate-200 text-slate-900',
      iconBg: 'bg-emerald-50 text-emerald-700',
    },
    driver.enable_fastag_toll_card && {
      key: 'TOLL' as const,
      title: t.tollCard,
      sub: t.tollSub,
      icon: Receipt,
      bg: 'bg-white hover:bg-emerald-50/40 border-slate-200 text-slate-900',
      iconBg: 'bg-slate-100 text-slate-700',
    },
    driver.enable_documents_card && {
      key: 'DOCS' as const,
      title: t.docsCard,
      sub: t.docsSub,
      icon: FileText,
      bg: 'bg-white hover:bg-emerald-50/40 border-slate-200 text-slate-900',
      iconBg: 'bg-slate-100 text-slate-700',
    },
  ].filter(Boolean) as any[];

  const latestActionCards = [...messages]
    .reverse()
    .filter((m: any) => m.message_type === 'ACTION_CARD')
    .slice(0, 3);

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-slate-900 flex flex-col max-w-lg mx-auto border-x border-slate-200 pb-20">
      {/* Top App Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 w-full">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <ProfileAvatarButton
            name={driver.full_name || 'Driver'}
            photoUrl={driver.profile_photo_url}
            onPhotoUpdated={(url) =>
              setData((prev: any) =>
                prev ? { ...prev, driver: { ...prev.driver, profile_photo_url: url } } : prev
              )
            }
          />
          <div className="min-w-0">
            <img
              src="/logo.png"
              alt="NS Tours & Travels"
              className="h-5 w-auto object-contain"
            />
            <p className="text-[11px] font-medium text-slate-500 truncate mt-0.5">
              {driver.full_name}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {/* Language Switcher */}
          <div className="flex rounded-xl bg-slate-100 p-0.5 border border-slate-200">
            {(['EN', 'HI', 'MR'] as LangCode[]).map((code) => (
              <button
                key={code}
                onClick={() => handleLanguageSwitch(code)}
                className={`px-1.5 sm:px-2 py-1 rounded-lg text-[10px] sm:text-[11px] font-semibold transition ${
                  lang === code
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {code === 'EN' ? 'EN' : code === 'HI' ? 'हिंदी' : 'मराठी'}
              </button>
            ))}
          </div>

          <button
            onClick={onLogout}
            className="p-2 rounded-xl bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-600 transition shrink-0"
            aria-label="Logout"
            title="Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {errorMsg && (
        <div className="mx-3 mt-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg('')} aria-label="Dismiss error">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* =====================================================================
          TAB 1: 🏠 HOME (HERO VEHICLE CARD + BIG ACTION BUTTONS + RECENT STATUS)
         ===================================================================== */}
      {bottomTab === 'HOME' && (
        <main className="flex-1 p-3.5 space-y-4 overflow-y-auto pb-20">
          {/* Vehicle & Duty Hero Card */}
          <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] text-emerald-300 font-semibold uppercase tracking-wider">
                  Assigned Vehicle
                </div>
                <div className="text-lg sm:text-xl font-bold tracking-tight mt-0.5">
                  {vehicle?.registration_no || driver.assigned_vehicle_reg}
                </div>
                <div className="text-xs text-slate-300">
                  {vehicle?.model_name || 'Fleet Vehicle'} · {vehicle?.fuel_type || 'CNG'} ·{' '}
                  {vehicle?.current_odometer || 0} km
                </div>
              </div>

              <button
                onClick={handleToggleDuty}
                className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition shrink-0 ${
                  isOnDuty
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-800 text-slate-200 border border-slate-700'
                }`}
              >
                <Power className="w-4 h-4 shrink-0" />
                <span>
                  {isOnDuty
                    ? lang === 'HI'
                      ? 'ड्यूटी चालू'
                      : lang === 'MR'
                      ? 'ड्युटी सुरू'
                      : 'On Duty'
                    : lang === 'HI'
                    ? 'ड्यूटी बंद'
                    : lang === 'MR'
                    ? 'ड्युटी बंद'
                    : 'Off Duty'}
                </span>
              </button>
            </div>

            <div className="pt-2.5 border-t border-white/10 flex items-center justify-between text-xs">
              <span className="text-slate-300">10th Net Payable Hisaab:</span>
              <button
                onClick={() => setSlipModalOpen(true)}
                className="font-extrabold text-emerald-400 hover:underline flex items-center gap-1"
              >
                <span>
                  ₹{Number(settlement?.net_payable_on_10th || driver.monthly_fixed_pay).toLocaleString('en-IN')}
                </span>
                <span className="text-[11px] bg-white/10 px-2 py-0.5 rounded-lg text-white">
                  View Slip →
                </span>
              </button>
            </div>
          </div>

          {/* Dynamic 1-Tap Action Cards Grid */}
          <div className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-sm">
            <div className="text-xs font-extrabold text-slate-700 mb-3">{t.tapAnyButton}</div>
            <div className="grid grid-cols-2 gap-2.5">
              {enabledCards.map((card) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.key}
                    onClick={() => {
                      setErrorMsg('');
                      setActiveModal(card.key);
                    }}
                    className={`p-4 rounded-2xl border ${card.bg} text-left transition active:scale-95 flex flex-col justify-between shadow-sm`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl ${card.iconBg} flex items-center justify-center mb-2.5 shadow-sm`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="text-sm font-extrabold">{card.title}</div>
                    <div className="text-[11px] opacity-80 font-semibold mt-0.5">{card.sub}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recent Requests Status Strip */}
          <div className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-800">
                📋 Recent Requests Status
              </span>
              <button
                onClick={() => setBottomTab('CHAT')}
                className="text-xs font-bold text-emerald-700 hover:underline"
              >
                Open Full Chat →
              </button>
            </div>

            {latestActionCards.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">No requests submitted yet.</p>
            ) : (
              latestActionCards.map((m: any) => {
                let cardPayload: any = null;
                try {
                  cardPayload = JSON.parse(m.card_payload_json);
                } catch {
                  cardPayload = null;
                }
                if (!cardPayload) return null;
                const statusBadge = formatSimpleStatus(cardPayload.status, lang);

                return (
                  <div
                    key={m.message_id}
                    className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-900">
                        {cardPayload.title}
                      </span>
                      {cardPayload.amount > 0 && (
                        <span className="text-sm font-extrabold text-emerald-700">
                          ₹{Number(cardPayload.amount).toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>
                    <div
                      className={`p-2 rounded-xl border text-xs font-extrabold text-center ${statusBadge.colorClass}`}
                    >
                      {statusBadge.label}
                    </div>
                    {(m.linked_record_type === 'FUEL' || m.linked_record_type === 'MAINTENANCE') &&
                      (cardPayload.status === 'APPROVED' ||
                        cardPayload.status === 'AUTO_APPROVED_UNDER_500') && (
                        <label className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer">
                          <Upload className="w-4 h-4" />
                          <span>{t.uploadBill}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) =>
                              handleBillUpload(
                                m.linked_record_type,
                                m.linked_record_id,
                                e.target.files?.[0]
                              )
                            }
                          />
                        </label>
                      )}
                  </div>
                );
              })
            )}
          </div>
        </main>
      )}

      {/* =====================================================================
          TAB 2: 💬 OWNER CHAT (FULL WHATSAPP-STYLE VOICE & CARD THREAD)
         ===================================================================== */}
      {bottomTab === 'CHAT' && (
        <div className="flex-1 flex flex-col overflow-hidden pb-16">
          <section className="flex-1 p-3.5 space-y-3 overflow-y-auto bg-slate-100">
            {messages.map((m: any) => {
              const isDriver = m.sender_role === 'DRIVER';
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
                  className={`flex flex-col ${isDriver ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl p-3.5 shadow-sm border ${
                      isDriver
                        ? 'bg-emerald-50 border-emerald-200 text-slate-900 rounded-br-none'
                        : 'bg-white border-slate-200 text-slate-900 rounded-bl-none'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 mb-1">
                      <span className="text-[11px] font-extrabold text-emerald-800">
                        {isDriver ? '👤 You' : '👑 Fleet Owner'}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {new Date(m.created_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    {cardPayload && statusBadge ? (
                      <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
                        <div className="flex items-center justify-between gap-2">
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

                        {(m.linked_record_type === 'FUEL' ||
                          m.linked_record_type === 'MAINTENANCE') &&
                          (cardPayload.status === 'APPROVED' ||
                            cardPayload.status === 'AUTO_APPROVED_UNDER_500') && (
                            <label className="mt-2 w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-sm">
                              <Upload className="w-4 h-4" />
                              <span>{t.uploadBill}</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) =>
                                  handleBillUpload(
                                    m.linked_record_type,
                                    m.linked_record_id,
                                    e.target.files?.[0]
                                  )
                                }
                              />
                            </label>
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
                      <a
                        href={m.media_url}
                        target="_blank"
                        rel="noreferrer"
                        className="block mt-2"
                      >
                        <img
                          src={m.media_url}
                          alt="Uploaded"
                          className="max-h-44 rounded-xl border border-slate-200"
                        />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={chatEndRef} />
          </section>

          <form
            onSubmit={handleSendText}
            className="bg-white border-t border-slate-200 p-2.5 flex items-center gap-2"
          >
            <label
              className="p-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer shrink-0"
              title="Take Photo"
            >
              <Camera className="w-5 h-5" />
              <input type="file" accept="image/*" className="hidden" onChange={handleSendChatPhoto} />
            </label>

            <VoiceRecorderButton
              onSendVoiceNote={handleSendVoiceNote}
              labelRecord={t.recordVoice}
              labelStop={t.recording}
            />

            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder={t.typeMessage}
              className="flex-1 min-w-0 px-3 sm:px-3.5 py-2.5 sm:py-3 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
            />

            <button
              type="submit"
              aria-label={t.sendBtn}
              title={t.sendBtn}
              disabled={sendingChat || !chatText.trim()}
              className="p-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-semibold shrink-0 transition"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* =====================================================================
          TAB 3: 📒 MY HISAAB & VEHICLE PAPERS WALLET
         ===================================================================== */}
      {bottomTab === 'HISAAB' && (
        <main className="flex-1 p-3.5 space-y-4 overflow-y-auto pb-20 text-xs">
          {/* 10th Monthly Hisaab Card */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                📒 10th Monthly Hisaab ({settlement?.month_key})
              </h3>
              <button
                onClick={() => setSlipModalOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold flex items-center gap-1"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Slip</span>
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-600">Monthly Fixed Pay:</span>
                <strong>₹{Number(driver.monthly_fixed_pay || 0).toLocaleString('en-IN')}</strong>
              </div>
              {driver.enable_fastag_toll_card && (
                <div className="flex justify-between text-emerald-700">
                  <span>+ FASTag Toll Added:</span>
                  <strong>
                    +₹{Number(settlement?.approved_toll_reimbursement || 0).toLocaleString('en-IN')}
                  </strong>
                </div>
              )}
              <div className="flex justify-between text-red-600">
                <span>- Advances Deducted:</span>
                <strong>
                  -₹{Number(settlement?.approved_advances_deducted || 0).toLocaleString('en-IN')}
                </strong>
              </div>
              <div className="pt-2.5 border-t border-slate-200 flex justify-between text-base font-extrabold text-emerald-800">
                <span>Net Payable on 10th:</span>
                <span>₹{Number(settlement?.net_payable_on_10th || 0).toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          {/* Vehicle Documents Digital Wallet */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900">
              📄 Vehicle Papers ({vehicle?.registration_no})
            </h3>
            {(data.vehicle_documents || []).map((doc: any) => (
              <div
                key={doc.doc_id}
                className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between"
              >
                <div>
                  <div className="font-extrabold text-slate-900">{doc.doc_type}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    No: {doc.document_number} • Exp: {doc.expiry_date}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-extrabold inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Valid
                </span>
              </div>
            ))}
          </div>
        </main>
      )}

      {/* Native Mobile Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 max-w-lg mx-auto z-30 bg-white border-t border-slate-200 px-3 py-2 grid grid-cols-3 gap-2 shadow-lg">
        <button
          onClick={() => setBottomTab('HOME')}
          className={`py-2 rounded-2xl flex flex-col items-center gap-0.5 text-[11px] font-extrabold transition ${
            bottomTab === 'HOME'
              ? 'bg-emerald-50 text-emerald-700'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Home className="w-5 h-5" />
          <span>{t.tabActions}</span>
        </button>

        <button
          onClick={() => setBottomTab('CHAT')}
          className={`py-2 rounded-2xl flex flex-col items-center gap-0.5 text-[11px] font-extrabold transition ${
            bottomTab === 'CHAT'
              ? 'bg-emerald-50 text-emerald-700'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <MessageSquare className="w-5 h-5" />
          <span>{t.tabChat}</span>
        </button>

        <button
          onClick={() => setBottomTab('HISAAB')}
          className={`py-2 rounded-2xl flex flex-col items-center gap-0.5 text-[11px] font-extrabold transition ${
            bottomTab === 'HISAAB'
              ? 'bg-emerald-50 text-emerald-700'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Wallet className="w-5 h-5" />
          <span>Hisaab &amp; Papers</span>
        </button>
      </nav>

      {/* ZERO-TYPING 1-TAP PRESET MODALS */}
      {activeModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-slate-900">
                {activeModal === 'FUEL' && t.fuelCard}
                {activeModal === 'MAINTENANCE' && t.maintCard}
                {activeModal === 'EMERGENCY' && t.emergencyCard}
                {activeModal === 'SALARY' && t.salaryCard}
                {activeModal === 'TOLL' && t.tollCard}
                {activeModal === 'DOCS' && t.docsCard}
              </h3>
              <button
                onClick={() => setActiveModal(null)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeModal === 'FUEL' && (
              <form onSubmit={handleSubmitFuel} className="space-y-4 text-xs">
                {data.vehicle_gps && (
                  <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-1">
                    <div className="font-extrabold flex items-center justify-between">
                      <span>🛰️ LetsTrack GPS Connected</span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px]">
                        Auto-Verified
                      </span>
                    </div>
                    <div className="text-[11px]">
                      📍 <strong>{data.vehicle_gps.nearest_fuel_pump}</strong> • Odometer Auto-Filled
                    </div>
                  </div>
                )}
                <div>
                  <label className="block font-extrabold text-slate-800 mb-2">
                    {t.tapAmount}
                  </label>
                  <div className="grid grid-cols-3 gap-2 mb-2">
                    {['500', '1000', '1500', '2000', '2500', '3000'].map((amt) => (
                      <button
                        type="button"
                        key={amt}
                        onClick={() => setFuelAmount(amt)}
                        className={`py-3 rounded-xl font-extrabold text-sm border-2 transition ${
                          fuelAmount === amt
                            ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                            : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-emerald-50'
                        }`}
                      >
                        ₹{amt}
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    value={fuelAmount}
                    onChange={(e) => setFuelAmount(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base font-extrabold text-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-extrabold text-slate-800 mb-1.5">
                    2. Odometer Reading (km) — Last: {vehicle?.current_odometer} km
                  </label>
                  <div className="grid grid-cols-3 gap-2 mb-2">
                    {[150, 250, 400].map((addKm) => {
                      const val = String(Number(vehicle?.current_odometer || 45000) + addKm);
                      return (
                        <button
                          type="button"
                          key={addKm}
                          onClick={() => setFuelOdo(val)}
                          className={`py-2 rounded-xl font-bold text-xs border ${
                            fuelOdo === val
                              ? 'bg-blue-600 border-blue-600 text-white'
                              : 'bg-slate-50 border-slate-200 text-slate-700'
                          }`}
                        >
                          +{addKm} km ({val})
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="number"
                    value={fuelOdo}
                    onChange={(e) => setFuelOdo(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm font-bold text-slate-900"
                  />
                </div>

                <label className="w-full py-3 px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 font-bold flex items-center justify-center gap-2 cursor-pointer">
                  <Camera className="w-4 h-4 text-emerald-600" />
                  <span>
                    {fuelPhoto
                      ? '✅ Odometer / Pump QR Photo Attached'
                      : '📷 Snap Odometer or Petrol Pump QR Photo'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) setFuelPhoto(await fileToDataUrl(f));
                    }}
                  />
                </label>

                <button
                  type="submit"
                  className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-base shadow-md"
                >
                  {t.submitNow} (₹{fuelAmount})
                </button>
              </form>
            )}

            {activeModal === 'MAINTENANCE' && (
              <form onSubmit={handleSubmitMaintenance} className="space-y-4 text-xs">
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold text-center">
                  🟢 Up to ₹500 is Approved Automatically!
                </div>

                <div>
                  <label className="block font-extrabold text-slate-800 mb-2">
                    {t.tapProblem}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      '🛞 Tyre Puncture / Air',
                      '🛢️ Engine Oil / Coolant',
                      '🛑 Brake / Clutch Work',
                      '❄️ AC / Battery / Light',
                    ].map((cat) => (
                      <button
                        type="button"
                        key={cat}
                        onClick={() => setMaintCat(cat)}
                        className={`p-3 rounded-xl font-bold text-left border-2 transition ${
                          maintCat === cat
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-800'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-extrabold text-slate-800 mb-2">
                    2. Tap Cost (₹):
                  </label>
                  <div className="grid grid-cols-3 gap-2 mb-2">
                    {['200', '400', '500', '1000', '1500', '2500'].map((c) => (
                      <button
                        type="button"
                        key={c}
                        onClick={() => setMaintCost(c)}
                        className={`py-2.5 rounded-xl font-extrabold text-sm border-2 ${
                          maintCost === c
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-800'
                        }`}
                      >
                        ₹{c}
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    value={maintCost}
                    onChange={(e) => setMaintCost(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base font-extrabold"
                  />
                </div>

                <label className="w-full py-3 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 font-bold flex items-center justify-center gap-2 cursor-pointer">
                  <Camera className="w-4 h-4 text-blue-600" />
                  <span>{maintPhoto ? '✅ Photo Selected' : t.takePhotoOptional}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) setMaintPhoto(await fileToDataUrl(f));
                    }}
                  />
                </label>

                <button
                  type="submit"
                  className="w-full py-4 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-base shadow-md"
                >
                  {t.submitNow} (₹{maintCost})
                </button>
              </form>
            )}

            {activeModal === 'EMERGENCY' && (
              <form onSubmit={handleSubmitEmergency} className="space-y-4 text-xs">
                <div>
                  <label className="block font-extrabold text-slate-800 mb-2">
                    {t.tapProblem}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      '🛞 Flat Tyre / Stepney',
                      '🔋 Battery Dead',
                      '🔥 Engine Breakdown',
                      '🚓 Accident / Urgent Help',
                    ].map((item) => (
                      <button
                        type="button"
                        key={item}
                        onClick={() => setEmgType(item)}
                        className={`p-3 rounded-xl font-bold text-left border-2 ${
                          emgType === item
                            ? 'bg-red-600 border-red-600 text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-800'
                        }`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-extrabold text-slate-800 mb-2">
                    2. Where is the vehicle?
                  </label>
                  <div className="grid grid-cols-2 gap-2 mb-2">
                    {[
                      'Mumbai-Pune Highway',
                      'City Duty Route',
                      'Airport Road',
                      'Near Toll Plaza',
                    ].map((loc) => (
                      <button
                        type="button"
                        key={loc}
                        onClick={() => setEmgLocation(loc)}
                        className={`p-2 rounded-xl font-bold border ${
                          emgLocation === loc
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        📍 {loc}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={emgLocation}
                    onChange={(e) => setEmgLocation(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 font-bold"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-4 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-base shadow-md"
                >
                  🚨 {t.submitNow}
                </button>
              </form>
            )}

            {activeModal === 'SALARY' && (
              <div className="space-y-4 text-xs">
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-amber-900 text-sm">
                      📒 10th Monthly Hisaab
                    </span>
                    <button
                      type="button"
                      onClick={() => setSlipModalOpen(true)}
                      className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-bold flex items-center gap-1"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>View Slip</span>
                    </button>
                  </div>
                  <div className="flex justify-between">
                    <span>Monthly Fixed Pay:</span>
                    <strong>₹{Number(driver.monthly_fixed_pay || 0).toLocaleString('en-IN')}</strong>
                  </div>
                  {driver.enable_fastag_toll_card && (
                    <div className="flex justify-between text-emerald-700">
                      <span>+ FASTag Toll Added:</span>
                      <strong>
                        +₹{Number(settlement?.approved_toll_reimbursement || 0).toLocaleString('en-IN')}
                      </strong>
                    </div>
                  )}
                  <div className="flex justify-between text-red-600">
                    <span>- Advances Taken:</span>
                    <strong>
                      -₹{Number(settlement?.approved_advances_deducted || 0).toLocaleString('en-IN')}
                    </strong>
                  </div>
                  <div className="pt-2 border-t border-amber-300 flex justify-between text-base font-extrabold text-emerald-800">
                    <span>Net Pay on 10th:</span>
                    <span>₹{Number(settlement?.net_payable_on_10th || 0).toLocaleString('en-IN')}</span>
                  </div>
                </div>

                <form onSubmit={handleSubmitAdvance} className="space-y-3 pt-2 border-t border-slate-200">
                  <label className="block font-extrabold text-slate-800">
                    {t.tapAmount}
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {['500', '1000', '2000', '3000'].map((amt) => (
                      <button
                        type="button"
                        key={amt}
                        onClick={() => setAdvAmount(amt)}
                        className={`py-2.5 rounded-xl font-extrabold text-sm border-2 ${
                          advAmount === amt
                            ? 'bg-amber-600 border-amber-600 text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-800'
                        }`}
                      >
                        ₹{amt}
                      </button>
                    ))}
                  </div>

                  <label className="block font-extrabold text-slate-800">
                    {t.tapReason}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {['🏠 Family / Home', '🏥 Medical / Doctor', '🍲 Route Expense', '📚 School Fees'].map(
                      (r) => (
                        <button
                          type="button"
                          key={r}
                          onClick={() => setAdvReason(r)}
                          className={`p-2.5 rounded-xl font-bold border ${
                            advReason === r
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-50 border-slate-200 text-slate-700'
                          }`}
                        >
                          {r}
                        </button>
                      )
                    )}
                  </div>

                  <button
                    type="submit"
                    className="w-full py-4 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-base shadow-md"
                  >
                    {t.submitNow} (₹{advAmount})
                  </button>
                </form>
              </div>
            )}

            {activeModal === 'TOLL' && (
              <form onSubmit={handleSubmitToll} className="space-y-4 text-xs">
                <div>
                  <label className="block font-extrabold text-slate-800 mb-2">
                    1. Tap Toll Plaza:
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      'Khalapur Toll Plaza',
                      'Talegaon Toll Plaza',
                      'Bandra-Worli Sea Link',
                      'Vashi / Mulund Toll',
                    ].map((plaza) => (
                      <button
                        type="button"
                        key={plaza}
                        onClick={() => setTollPlaza(plaza)}
                        className={`p-2.5 rounded-xl font-bold border-2 text-left ${
                          tollPlaza === plaza
                            ? 'bg-purple-600 border-purple-600 text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-800'
                        }`}
                      >
                        🛣️ {plaza}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-extrabold text-slate-800 mb-2">
                    2. Tap Toll Amount (₹):
                  </label>
                  <div className="grid grid-cols-4 gap-2 mb-2">
                    {['85', '150', '240', '320'].map((amt) => (
                      <button
                        type="button"
                        key={amt}
                        onClick={() => setTollAmount(amt)}
                        className={`py-2.5 rounded-xl font-extrabold text-sm border-2 ${
                          tollAmount === amt
                            ? 'bg-purple-600 border-purple-600 text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-800'
                        }`}
                      >
                        ₹{amt}
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    value={tollAmount}
                    onChange={(e) => setTollAmount(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 font-extrabold text-base"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-4 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold text-base shadow-md"
                >
                  {t.submitNow} (₹{tollAmount})
                </button>
              </form>
            )}

            {activeModal === 'DOCS' && (
              <div className="space-y-2.5 text-xs">
                {(data.vehicle_documents || []).map((doc: any) => (
                  <div
                    key={doc.doc_id}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-extrabold text-slate-900 text-sm">{doc.doc_type}</div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        No: {doc.document_number} • Valid till: {doc.expiry_date}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                      Valid
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Printable 10th Monthly Hisaab Voucher Modal */}
      <HisaabSlipModal
        open={slipModalOpen}
        onClose={() => setSlipModalOpen(false)}
        companyName={data.company?.company_name || 'NS tours & travels'}
        settlement={settlement}
      />
    </div>
  );
};
