import React, { useState } from 'react';
import {
  Truck,
  UserCheck,
  Building2,
  Smartphone,
  PlusCircle,
  ArrowRight,
  Delete,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { apiFetch, saveSession } from '../api';
import { APP_I18N, LangCode, getSavedLang, saveLang } from '../i18n';
import { playNotificationChime } from '../utils/sound';

interface AuthPortalProps {
  onLoginSuccess: (session: any) => void;
  onOpenInstallModal: () => void;
}

export const AuthPortal: React.FC<AuthPortalProps> = ({
  onLoginSuccess,
  onOpenInstallModal,
}) => {
  const [lang, setLang] = useState<LangCode>(() => getSavedLang());
  const [activeTab, setActiveTab] = useState<'DRIVER' | 'OWNER' | 'REGISTER'>('DRIVER');
  const [showQuickAccounts, setShowQuickAccounts] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [phone, setPhone] = useState('9876543210');
  const [pin, setPin] = useState('1234');

  const [email, setEmail] = useState('owner@fleet.in');
  const [password, setPassword] = useState('owner123');

  const [regCompany, setRegCompany] = useState('');
  const [regOwnerName, setRegOwnerName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');

  const t = APP_I18N[lang];

  const handleLangChange = (code: LangCode) => {
    setLang(code);
    saveLang(code);
  };

  const handlePinKeyPress = (digit: string) => {
    if (pin.length < 4) {
      setPin((prev) => prev + digit);
    }
  };

  const handlePinBackspace = () => {
    setPin((prev) => prev.slice(0, -1));
  };

  const handleDriverLogin = async (e?: React.FormEvent, customPhone?: string, customPin?: string) => {
    if (e) e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/login-driver', {
        method: 'POST',
        body: JSON.stringify({
          phone: customPhone ?? phone,
          pin: customPin ?? pin,
        }),
      });
      playNotificationChime('SUCCESS');
      saveSession(res.token, res);
      onLoginSuccess(res);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleOwnerLogin = async (e?: React.FormEvent, customEmail?: string, customPassword?: string) => {
    if (e) e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/login-owner', {
        method: 'POST',
        body: JSON.stringify({
          email: customEmail ?? email,
          password: customPassword ?? password,
        }),
      });
      playNotificationChime('SUCCESS');
      saveSession(res.token, res);
      onLoginSuccess(res);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/register-company', {
        method: 'POST',
        body: JSON.stringify({
          company_name: regCompany,
          owner_name: regOwnerName,
          owner_email: regEmail,
          owner_phone: regPhone,
          password: regPassword,
        }),
      });
      playNotificationChime('SUCCESS');
      saveSession(res.token, res);
      onLoginSuccess(res);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/60 via-slate-50 to-slate-100 text-slate-900 flex flex-col justify-between">
      {/* Production Brand Header */}
      <header className="bg-white/90 backdrop-blur border-b border-slate-200 px-4 py-3.5 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 text-white flex items-center justify-center shadow-md shadow-emerald-600/20">
              <Truck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
                  NS tours &amp; travels
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                  <CheckCircle2 className="w-3 h-3" /> Official App
                </span>
              </div>
              <p className="text-xs text-slate-500">{t.appSub}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Language Switcher */}
            <div className="flex rounded-xl bg-slate-100 p-1 border border-slate-200">
              {(['EN', 'HI', 'MR'] as LangCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => handleLangChange(code)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                    lang === code
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {code === 'EN' ? 'English' : code === 'HI' ? 'हिंदी' : 'मराठी'}
                </button>
              ))}
            </div>

            <button
              onClick={onOpenInstallModal}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-sm"
            >
              <Smartphone className="w-4 h-4" />
              <span>{t.downloadApp}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Centered Production Login Card */}
      <main className="flex-1 flex items-center justify-center p-4 py-8">
        <div className="max-w-md w-full space-y-4">
          <div className="bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-7 shadow-xl shadow-slate-200/60">
            {/* Role Tabs */}
            <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-slate-100 mb-6">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('DRIVER');
                  setError('');
                }}
                className={`py-2.5 px-2 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 ${
                  activeTab === 'DRIVER'
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserCheck className="w-4 h-4" />
                <span>{t.driverLoginTab}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('OWNER');
                  setError('');
                }}
                className={`py-2.5 px-2 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 ${
                  activeTab === 'OWNER'
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Building2 className="w-4 h-4" />
                <span>{t.ownerLoginTab}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('REGISTER');
                  setError('');
                }}
                className={`py-2.5 px-2 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 ${
                  activeTab === 'REGISTER'
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <PlusCircle className="w-4 h-4" />
                <span>{t.newCompanyTab}</span>
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                ⚠️ {error}
              </div>
            )}

            {/* TAB 1: DRIVER / ATTACHED OWNER LOGIN */}
            {activeTab === 'DRIVER' && (
              <form onSubmit={(e) => handleDriverLogin(e)} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {t.mobileLabel}
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full px-4 py-3.5 rounded-2xl bg-slate-50 border border-slate-300 text-slate-900 text-base font-extrabold tracking-wide focus:border-emerald-600 focus:bg-white focus:outline-none"
                    required
                  />
                </div>

                {/* Touch 4-Dot PIN Pad */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-slate-700">{t.pinLabel}</span>
                    <div className="flex items-center gap-2">
                      {[0, 1, 2, 3].map((idx) => (
                        <div
                          key={idx}
                          className={`w-8 h-8 rounded-xl border-2 flex items-center justify-center text-sm font-extrabold transition ${
                            pin[idx]
                              ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                              : 'bg-white border-slate-300 text-slate-300'
                          }`}
                        >
                          {pin[idx] ? '●' : '○'}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                      <button
                        type="button"
                        key={digit}
                        onClick={() => handlePinKeyPress(digit)}
                        className="py-2.5 rounded-xl bg-white hover:bg-emerald-50 active:scale-95 border border-slate-200 text-base font-extrabold text-slate-900 shadow-sm transition"
                      >
                        {digit}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setPin('')}
                      className="py-2.5 rounded-xl bg-slate-200/70 hover:bg-slate-200 text-xs font-bold text-slate-700"
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePinKeyPress('0')}
                      className="py-2.5 rounded-xl bg-white hover:bg-emerald-50 active:scale-95 border border-slate-200 text-base font-extrabold text-slate-900 shadow-sm transition"
                    >
                      0
                    </button>
                    <button
                      type="button"
                      onClick={handlePinBackspace}
                      className="py-2.5 rounded-xl bg-slate-200/70 hover:bg-slate-200 text-slate-700 flex items-center justify-center"
                    >
                      <Delete className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading || pin.length < 4}
                  className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-sm transition flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20"
                >
                  <span>{loading ? '...' : t.loginDriverBtn}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}

            {/* TAB 2: FLEET OWNER LOGIN */}
            {activeTab === 'OWNER' && (
              <form onSubmit={(e) => handleOwnerLogin(e)} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Registered Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@fleet.in"
                    className="w-full px-4 py-3.5 rounded-2xl bg-slate-50 border border-slate-300 text-slate-900 text-sm font-semibold focus:border-emerald-600 focus:bg-white focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Password</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-4 py-3.5 rounded-2xl bg-slate-50 border border-slate-300 text-slate-900 text-sm font-semibold focus:border-emerald-600 focus:bg-white focus:outline-none"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm transition flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20"
                >
                  <span>{loading ? '...' : t.loginOwnerBtn}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}

            {/* TAB 3: REGISTER NEW FLEET COMPANY */}
            {activeTab === 'REGISTER' && (
              <form onSubmit={handleRegisterCompany} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Fleet Company Name *
                  </label>
                  <input
                    type="text"
                    value={regCompany}
                    onChange={(e) => setRegCompany(e.target.value)}
                    placeholder="e.g. Metro Cabs Pune"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-xs font-semibold"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Owner Name *
                    </label>
                    <input
                      type="text"
                      value={regOwnerName}
                      onChange={(e) => setRegOwnerName(e.target.value)}
                      placeholder="Rohan Kulkarni"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-xs font-semibold"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Mobile *</label>
                    <input
                      type="tel"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="9800011111"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-xs font-semibold"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Email *</label>
                    <input
                      type="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="owner@metrocabs.in"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-xs font-semibold"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Password *
                    </label>
                    <input
                      type="password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Password"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-xs font-semibold"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm transition flex items-center justify-center gap-2 shadow-md"
                >
                  <span>Create Fleet Account</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}
          </div>

          {/* Collapsible Quick Access Drawer (Clean & Unobtrusive) */}
          <div className="bg-white/80 border border-slate-200 rounded-2xl overflow-hidden text-xs">
            <button
              type="button"
              onClick={() => setShowQuickAccounts(!showQuickAccounts)}
              className="w-full px-4 py-3 flex items-center justify-between font-bold text-slate-600 hover:text-slate-900"
            >
              <span>⚡ Quick Login Accounts (Owner, Driver &amp; Attached)</span>
              {showQuickAccounts ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>

            {showQuickAccounts && (
              <div className="p-3.5 pt-2 space-y-3 border-t border-slate-100">
                {/* 1. SaaS Super Admin */}
                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">
                    1. Platform Owner (You)
                  </div>
                  <button
                    onClick={() => handleOwnerLogin(undefined, 'admin@fleetcare.in', 'admin123')}
                    className="w-full p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-left flex items-center justify-between"
                  >
                    <div>
                      <div>🛡️ SaaS Super Admin (God-Mode Console)</div>
                      <div className="text-[10px] font-normal text-slate-300">
                        Control all 3 Fleet Companies, Lock/Unlock &amp; Impersonate any account
                      </div>
                    </div>
                    <span className="text-amber-300 text-xs">Open →</span>
                  </button>
                </div>

                {/* 2. Dummy Fleet Owners (3 Different Client Companies) */}
                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">
                    2. Dummy Fleet Owners (3 Subscribing Companies)
                  </div>
                  <div className="space-y-1.5">
                    <button
                      onClick={() => handleOwnerLogin(undefined, 'owner@fleet.in', 'owner123')}
                      className="w-full p-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-950 font-bold text-left flex items-center justify-between"
                    >
                      <div>
                        <div>👑 Owner #1: NS tours &amp; travels (Vikram Deshmukh)</div>
                        <div className="text-[10px] font-normal text-emerald-700">
                          owner@fleet.in • 6 Cars • 6 Drivers &amp; Attached Contracts
                        </div>
                      </div>
                      <span className="text-emerald-700">Open →</span>
                    </button>

                    <button
                      onClick={() => handleOwnerLogin(undefined, 'metro@cabs.in', 'owner123')}
                      className="w-full p-2.5 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-950 font-bold text-left flex items-center justify-between"
                    >
                      <div>
                        <div>🏢 Owner #2: Metro Corporate Cabs Pune (Rohan Kulkarni)</div>
                        <div className="text-[10px] font-normal text-teal-700">
                          metro@cabs.in • Separate 11-Tab Company Sheet (CMP-0002)
                        </div>
                      </div>
                      <span className="text-teal-700">Open →</span>
                    </button>

                    <button
                      onClick={() => handleOwnerLogin(undefined, 'starlight@fleet.in', 'owner123')}
                      className="w-full p-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-950 font-bold text-left flex items-center justify-between"
                    >
                      <div>
                        <div>✈️ Owner #3: Starlight Airport Fleet (Sameer Shaikh)</div>
                        <div className="text-[10px] font-normal text-amber-800">
                          starlight@fleet.in • Has Live Super Admin Payment Due Banner (CMP-0003)
                        </div>
                      </div>
                      <span className="text-amber-800">Open →</span>
                    </button>
                  </div>
                </div>

                {/* 3. Dummy Drivers & Attached Vehicle Owners (Different Contract Types) */}
                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">
                    3. Dummy Drivers &amp; Attached Contracts (See How App Buttons Change!)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    <button
                      onClick={() => handleDriverLogin(undefined, '9876543210', '1234')}
                      className="p-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-950 font-bold text-left"
                    >
                      <div>🚛 Ramesh Patil (Company Driver)</div>
                      <div className="text-[10px] font-normal text-blue-700">
                        9876543210 • All 6 Buttons ON (Fuel, Repair, Pay, Toll, Papers)
                      </div>
                    </button>

                    <button
                      onClick={() => handleDriverLogin(undefined, '9876543211', '1234')}
                      className="p-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-950 font-bold text-left"
                    >
                      <div>🚗 Suresh (Attached — Pay Only)</div>
                      <div className="text-[10px] font-normal text-amber-800">
                        9876543211 • NO Fuel &amp; NO Repair buttons (Only Monthly Pay)
                      </div>
                    </button>

                    <button
                      onClick={() => handleDriverLogin(undefined, '9876543212', '1234')}
                      className="p-2.5 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-950 font-bold text-left"
                    >
                      <div>🛣️ Mahesh (Attached — Fuel + Toll)</div>
                      <div className="text-[10px] font-normal text-purple-700">
                        9876543212 • Gets Company Fuel + FASTag Toll + Monthly Pay
                      </div>
                    </button>

                    <button
                      onClick={() => handleDriverLogin(undefined, '9876543214', '1234')}
                      className="p-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-950 font-bold text-left"
                    >
                      <div>⛽ Ganesh (Attached — Fuel + Pay)</div>
                      <div className="text-[10px] font-normal text-indigo-700">
                        9876543214 • Gets Company Fuel + Monthly Pay (No Toll/Repair)
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="py-4 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} NS tours &amp; travels • Android &amp; iOS Fleet App
      </footer>
    </div>
  );
};
