import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Truck,
  UserCheck,
  Building2,
  Smartphone,
  PlusCircle,
  ArrowRight,
  Eye,
  EyeOff,
  AlertCircle,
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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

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

  const handleDriverLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/login-driver', {
        method: 'POST',
        body: JSON.stringify({
          phone: phone.trim(),
          pin: pin.trim(),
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

  const handleOwnerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/login-owner', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          password,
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
          company_name: regCompany.trim(),
          owner_name: regOwnerName.trim(),
          owner_email: regEmail.trim(),
          owner_phone: regPhone.trim(),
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
    <div className="min-h-screen bg-[var(--surface-canvas)] text-slate-900 flex flex-col justify-between">
      {/* Clean Solid Header (No Glass, No Extra Badges) */}
      <header className="bg-white border-b border-slate-200 px-4 py-4 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900">
                NS tours &amp; travels
              </h1>
              <p className="text-xs text-slate-500">{t.appSub}</p>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
            <div className="flex rounded-xl bg-slate-100 p-1 border border-slate-200 shrink-0">
              {(['EN', 'HI', 'MR'] as LangCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => handleLangChange(code)}
                  className={`px-2 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-semibold transition ${
                    lang === code
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {code === 'EN' ? 'EN' : code === 'HI' ? 'हिंदी' : 'मराठी'}
                </button>
              ))}
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={onOpenInstallModal}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold transition shrink-0"
            >
              <Smartphone className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{t.downloadApp}</span>
            </motion.button>
          </div>
        </div>
      </header>

      {/* Spacious Centered Login Workspace */}
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Run your entire fleet from one screen
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Approve fuel and repairs, track live vehicle GPS, and settle driver pay every 10th of the month.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            {/* Role Tabs with Motion layoutId */}
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 mb-6">
              {(
                [
                  { id: 'DRIVER', label: t.driverLoginTab, icon: UserCheck },
                  { id: 'OWNER', label: t.ownerLoginTab, icon: Building2 },
                  { id: 'REGISTER', label: t.newCompanyTab, icon: PlusCircle },
                ] as const
              ).map((tab) => {
                const TabIcon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setError('');
                    }}
                    className={`relative py-2.5 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                      isActive ? 'text-slate-900' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="auth-role-pill"
                        transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                        className="absolute inset-0 rounded-lg bg-white shadow-sm"
                      />
                    )}
                    <TabIcon className={`w-4 h-4 relative z-10 ${isActive ? 'text-emerald-600' : ''}`} />
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* TAB 1: DRIVER / ATTACHED OWNER LOGIN */}
            {activeTab === 'DRIVER' && (
              <form onSubmit={handleDriverLogin} className="space-y-4">
                <div>
                  <label htmlFor="driver-phone" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t.mobileLabel}
                  </label>
                  <input
                    id="driver-phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    maxLength={10}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="Enter 10-digit mobile number"
                    className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm font-semibold tabular-nums focus:border-emerald-600 focus:bg-white focus:outline-none transition"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="driver-pin" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t.pinLabel}
                  </label>
                  <div className="relative">
                    <input
                      id="driver-pin"
                      type={showPin ? 'text' : 'password'}
                      inputMode="numeric"
                      pattern="[0-9]{4}"
                      autoComplete="one-time-code"
                      maxLength={4}
                      value={pin}
                      onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="••••"
                      className="w-full px-4 py-3 pr-12 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-base font-bold tracking-[0.4em] tabular-nums focus:border-emerald-600 focus:bg-white focus:outline-none transition"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin((prev) => !prev)}
                      aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition"
                    >
                      {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.99 }}
                  disabled={loading || phone.length < 10 || pin.length < 4}
                  className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold text-sm transition flex items-center justify-center gap-2"
                >
                  <span>{loading ? 'Signing in...' : t.loginDriverBtn}</span>
                  <ArrowRight className="w-4 h-4" />
                </motion.button>
              </form>
            )}

            {/* TAB 2: FLEET OWNER / ADMIN LOGIN */}
            {activeTab === 'OWNER' && (
              <form onSubmit={handleOwnerLogin} className="space-y-4">
                <div>
                  <label htmlFor="owner-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Registered Email
                  </label>
                  <input
                    id="owner-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter registered email"
                    className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm font-medium focus:border-emerald-600 focus:bg-white focus:outline-none transition"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="owner-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Password
                  </label>
                  <input
                    id="owner-password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm font-medium focus:border-emerald-600 focus:bg-white focus:outline-none transition"
                    required
                  />
                </div>

                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.99 }}
                  disabled={loading}
                  className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold text-sm transition flex items-center justify-center gap-2"
                >
                  <span>{loading ? 'Signing in...' : t.loginOwnerBtn}</span>
                  <ArrowRight className="w-4 h-4" />
                </motion.button>
              </form>
            )}

            {/* TAB 3: REGISTER NEW FLEET COMPANY */}
            {activeTab === 'REGISTER' && (
              <form onSubmit={handleRegisterCompany} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fleet Company Name
                  </label>
                  <input
                    type="text"
                    value={regCompany}
                    onChange={(e) => setRegCompany(e.target.value)}
                    placeholder="e.g. Metro Cabs Pune"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm font-medium focus:border-emerald-600 focus:bg-white focus:outline-none transition"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Owner Name
                    </label>
                    <input
                      type="text"
                      value={regOwnerName}
                      onChange={(e) => setRegOwnerName(e.target.value)}
                      placeholder="Full name"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm font-medium focus:border-emerald-600 focus:bg-white focus:outline-none transition"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Mobile
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="10-digit mobile"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm font-medium tabular-nums focus:border-emerald-600 focus:bg-white focus:outline-none transition"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Email
                    </label>
                    <input
                      type="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="owner@company.in"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm font-medium focus:border-emerald-600 focus:bg-white focus:outline-none transition"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Password
                    </label>
                    <input
                      type="password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Password"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm font-medium focus:border-emerald-600 focus:bg-white focus:outline-none transition"
                      required
                    />
                  </div>
                </div>

                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.99 }}
                  disabled={loading}
                  className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold text-sm transition flex items-center justify-center gap-2"
                >
                  <span>{loading ? 'Creating account...' : 'Create Fleet Account'}</span>
                  <ArrowRight className="w-4 h-4" />
                </motion.button>
              </form>
            )}
          </div>
        </div>
      </main>

      <footer className="py-4 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} NS tours &amp; travels
      </footer>
    </div>
  );
};
