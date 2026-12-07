import React, { useState } from 'react';
import {
  Truck,
  UserCheck,
  Building2,
  Smartphone,
  PlusCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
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
              type="button"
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
        <div className="max-w-md w-full">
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
              <form onSubmit={handleDriverLogin} className="space-y-4">
                <div>
                  <label htmlFor="driver-phone" className="block text-xs font-bold text-slate-700 mb-1.5">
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
                    className="w-full px-4 py-3.5 rounded-2xl bg-slate-50 border border-slate-300 text-slate-900 text-base font-bold tracking-wide focus:border-emerald-600 focus:bg-white focus:outline-none"
                    required
                  />
                </div>

                {/* Clean 4-Digit PIN Input (Native Keyboard — No On-Screen Keypad) */}
                <div>
                  <label htmlFor="driver-pin" className="block text-xs font-bold text-slate-700 mb-1.5">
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
                      className="w-full px-4 py-3.5 pr-12 rounded-2xl bg-slate-50 border border-slate-300 text-slate-900 text-lg font-extrabold tracking-[0.45em] focus:border-emerald-600 focus:bg-white focus:outline-none"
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

                <button
                  type="submit"
                  disabled={loading || phone.length < 10 || pin.length < 4}
                  className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-sm transition flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20"
                >
                  <span>{loading ? 'Signing in...' : t.loginDriverBtn}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}

            {/* TAB 2: FLEET OWNER / ADMIN LOGIN */}
            {activeTab === 'OWNER' && (
              <form onSubmit={handleOwnerLogin} className="space-y-4">
                <div>
                  <label htmlFor="owner-email" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Registered Email
                  </label>
                  <input
                    id="owner-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter registered email"
                    className="w-full px-4 py-3.5 rounded-2xl bg-slate-50 border border-slate-300 text-slate-900 text-sm font-semibold focus:border-emerald-600 focus:bg-white focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="owner-password" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Password
                  </label>
                  <input
                    id="owner-password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full px-4 py-3.5 rounded-2xl bg-slate-50 border border-slate-300 text-slate-900 text-sm font-semibold focus:border-emerald-600 focus:bg-white focus:outline-none"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-sm transition flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20"
                >
                  <span>{loading ? 'Signing in...' : t.loginOwnerBtn}</span>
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-xs font-semibold focus:border-emerald-600 focus:bg-white focus:outline-none"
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
                      placeholder="Full Name"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-xs font-semibold focus:border-emerald-600 focus:bg-white focus:outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Mobile *</label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="10-digit mobile"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-xs font-semibold focus:border-emerald-600 focus:bg-white focus:outline-none"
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
                      placeholder="owner@company.in"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-xs font-semibold focus:border-emerald-600 focus:bg-white focus:outline-none"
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
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-xs font-semibold focus:border-emerald-600 focus:bg-white focus:outline-none"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-sm transition flex items-center justify-center gap-2 shadow-md"
                >
                  <span>{loading ? 'Creating account...' : 'Create Fleet Account'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}
          </div>
        </div>
      </main>

      <footer className="py-4 text-center text-[11px] text-slate-400">
        © {new Date().getFullYear()} NS tours &amp; travels • Android &amp; iOS Fleet App
      </footer>
    </div>
  );
};
