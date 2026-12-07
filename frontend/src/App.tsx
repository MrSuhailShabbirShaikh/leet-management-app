import React, { useState, useEffect } from 'react';
import { Layers, X, Columns, Maximize2 } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { Toaster, toast } from 'sonner';
import { getSavedSession, clearSession, apiFetch, saveSession, UNAUTHORIZED_EVENT } from './api';
import { AuthPortal } from './views/AuthPortal';
import { DriverPortal } from './views/DriverPortal';
import { OwnerPortal } from './views/OwnerPortal';
import { SuperAdminPortal } from './views/SuperAdminPortal';
import { PwaInstallModal } from './components/PwaInstallModal';

export function App() {
  const [session, setSession] = useState<any>(() => getSavedSession());
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [splitClientDemo, setSplitClientDemo] = useState(false);
  const [switchingRole, setSwitchingRole] = useState(false);

  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleTriggerNativeInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    setInstallModalOpen(false);
  };

  useEffect(() => {
    const handleUnauthorized = () => {
      setSession(null);
      setSplitClientDemo(false);
      toast.info('Session expired. Please sign in again.');
    };
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
  }, []);

  const handleLogout = () => {
    clearSession();
    setSession(null);
    setSplitClientDemo(false);
  };

  const quickSwitchRole = async (
    type: 'OWNER' | 'DRIVER_FULL' | 'ATTACHED_PAY' | 'ATTACHED_FUEL_TOLL' | 'ADMIN'
  ) => {
    setSwitchingRole(true);
    try {
      if (type === 'OWNER') {
        const res = await apiFetch('/api/auth/login-owner', {
          method: 'POST',
          body: JSON.stringify({ email: 'owner@fleet.in', password: 'owner123' }),
        });
        saveSession(res.token, res);
        setSession(res);
      } else if (type === 'ADMIN') {
        const res = await apiFetch('/api/auth/login-owner', {
          method: 'POST',
          body: JSON.stringify({ email: 'admin@fleetcare.in', password: 'admin123' }),
        });
        saveSession(res.token, res);
        setSession(res);
      } else {
        const phone =
          type === 'DRIVER_FULL'
            ? '9876543210'
            : type === 'ATTACHED_PAY'
            ? '9876543211'
            : '9876543212';
        const res = await apiFetch('/api/auth/login-driver', {
          method: 'POST',
          body: JSON.stringify({ phone, pin: '1234' }),
        });
        saveSession(res.token, res);
        setSession(res);
      }
      setSwitcherOpen(false);
    } catch {
      // ignore
    } finally {
      setSwitchingRole(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <Toaster position="top-center" richColors closeButton />
      <div className="min-h-screen flex flex-col bg-[var(--surface-canvas)]">
      {/* God-Mode Return Banner when Super Admin Impersonates an Owner or Driver */}
      {session?.impersonated_by_super_admin && (
        <div className="bg-gradient-to-r from-rose-600 via-amber-600 to-rose-600 text-white px-4 py-2 text-xs font-extrabold flex items-center justify-between shadow-md z-50">
          <span>
            🛡️ SUPER ADMIN GOD-MODE ACTIVE — Viewing as{' '}
            <u>{session.role === 'FLEET_OWNER' ? session.tenant?.company_name : session.driver?.full_name}</u>
          </span>
          <button
            onClick={() => quickSwitchRole('ADMIN')}
            className="px-3 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 text-amber-300 font-extrabold transition"
          >
            ← Return to Super Admin Console
          </button>
        </div>
      )}
      {splitClientDemo ? (
        <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-4 p-4 bg-slate-200/70">
          <div className="xl:col-span-8 bg-white rounded-3xl border border-slate-300 shadow-xl overflow-hidden flex flex-col">
            <div className="bg-slate-900 text-white px-4 py-2.5 text-xs font-bold flex items-center justify-between">
              <span>💻 Main Application View</span>
              <button
                onClick={() => setSplitClientDemo(false)}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center gap-1"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Full Screen</span>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto max-h-[88vh]">
              {!session && (
                <AuthPortal
                  onLoginSuccess={(s) => setSession(s)}
                  onOpenInstallModal={() => setInstallModalOpen(true)}
                />
              )}
              {session?.role === 'DRIVER' && (
                <DriverPortal
                  onLogout={handleLogout}
                  onOpenInstallModal={() => setInstallModalOpen(true)}
                />
              )}
              {session?.role === 'FLEET_OWNER' && (
                <OwnerPortal
                  onLogout={handleLogout}
                  onOpenInstallModal={() => setInstallModalOpen(true)}
                />
              )}
              {session?.role === 'SUPER_ADMIN' && (
                <SuperAdminPortal
                  onLogout={handleLogout}
                  onImpersonateSession={(newSess) => {
                    saveSession(newSess.token, newSess);
                    setSession(newSess);
                  }}
                />
              )}
            </div>
          </div>

          <div className="xl:col-span-4 flex flex-col items-center justify-start">
            <div className="w-full max-w-[380px] bg-slate-900 rounded-[40px] p-3 shadow-2xl border-4 border-slate-800">
              <div className="w-24 h-1.5 bg-slate-700 rounded-full mx-auto mb-2" />
              <div className="bg-white rounded-[30px] overflow-hidden min-h-[620px] flex flex-col">
                <div className="bg-emerald-600 text-white p-3.5 text-xs font-extrabold flex items-center justify-between">
                  <span>📱 Role Preview Switcher</span>
                  <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full">Live Sync</span>
                </div>
                <div className="p-4 space-y-2.5 text-xs flex-1 bg-slate-50">
                  <button
                    onClick={() => quickSwitchRole('OWNER')}
                    className="w-full p-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-left shadow-sm flex items-center justify-between"
                  >
                    <div>
                      <div>👑 Fleet Owner Dashboard</div>
                      <div className="text-[11px] font-normal opacity-90">NS tours &amp; travels (Naveed Sayyad)</div>
                    </div>
                    <span>Open →</span>
                  </button>

                  <button
                    onClick={() => quickSwitchRole('DRIVER_FULL')}
                    className="w-full p-3.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-left shadow-sm flex items-center justify-between"
                  >
                    <div>
                      <div>🚛 Imran Shaikh (Company Driver)</div>
                      <div className="text-[11px] font-normal opacity-90">All 6 Cards Enabled</div>
                    </div>
                    <span>Open →</span>
                  </button>

                  <button
                    onClick={() => quickSwitchRole('ATTACHED_PAY')}
                    className="w-full p-3.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-left shadow-sm flex items-center justify-between"
                  >
                    <div>
                      <div>🚗 Farhan Ansari (Attached)</div>
                      <div className="text-[11px] font-normal opacity-90">Monthly Pay Only</div>
                    </div>
                    <span>Open →</span>
                  </button>

                  <button
                    onClick={() => quickSwitchRole('ATTACHED_FUEL_TOLL')}
                    className="w-full p-3.5 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold text-left shadow-sm flex items-center justify-between"
                  >
                    <div>
                      <div>🛣️ Tariq Qureshi (Attached)</div>
                      <div className="text-[11px] font-normal opacity-90">Fuel + FASTag Toll + Pay</div>
                    </div>
                    <span>Open →</span>
                  </button>

                  <button
                    onClick={() => quickSwitchRole('ADMIN')}
                    className="w-full p-3 rounded-2xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-left flex items-center justify-between"
                  >
                    <span>🛡️ SaaS Super Admin</span>
                    <span>Open →</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col">
          {!session && (
            <AuthPortal
              onLoginSuccess={(s) => setSession(s)}
              onOpenInstallModal={() => setInstallModalOpen(true)}
            />
          )}

          {session?.role === 'DRIVER' && (
            <DriverPortal
              onLogout={handleLogout}
              onOpenInstallModal={() => setInstallModalOpen(true)}
            />
          )}

          {session?.role === 'FLEET_OWNER' && (
            <OwnerPortal
              onLogout={handleLogout}
              onOpenInstallModal={() => setInstallModalOpen(true)}
            />
          )}

          {session?.role === 'SUPER_ADMIN' && (
            <SuperAdminPortal
              onLogout={handleLogout}
              onImpersonateSession={(newSess) => {
                saveSession(newSess.token, newSess);
                setSession(newSess);
              }}
            />
          )}
        </div>
      )}

      {/* Discrete Floating Role Switcher Button (Bottom-Left Corner) */}
      <div className="fixed bottom-4 left-4 z-40">
        <AnimatePresence mode="wait" initial={false}>
          {switcherOpen ? (
            <motion.div
              key="switcher-panel"
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="bg-white border border-slate-200 rounded-2xl shadow-2xl p-3.5 w-64 space-y-2 text-xs origin-bottom-left"
            >
            <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
              <span className="font-extrabold text-slate-900">⚡ Switch Account View</span>
              <button
                onClick={() => setSwitcherOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <button
              disabled={switchingRole}
              onClick={() => quickSwitchRole('OWNER')}
              className="w-full px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-bold text-left flex justify-between"
            >
              <span>👑 Fleet Owner</span>
              <span>→</span>
            </button>
            <button
              disabled={switchingRole}
              onClick={() => quickSwitchRole('DRIVER_FULL')}
              className="w-full px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-900 font-bold text-left flex justify-between"
            >
              <span>🚛 Driver (Imran)</span>
              <span>→</span>
            </button>
            <button
              disabled={switchingRole}
              onClick={() => quickSwitchRole('ATTACHED_PAY')}
              className="w-full px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold text-left flex justify-between"
            >
              <span>🚗 Attached (Pay Only)</span>
              <span>→</span>
            </button>
            <button
              disabled={switchingRole}
              onClick={() => quickSwitchRole('ATTACHED_FUEL_TOLL')}
              className="w-full px-3 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-900 font-bold text-left flex justify-between"
            >
              <span>🛣️ Attached (Fuel+Toll)</span>
              <span>→</span>
            </button>
            <button
              disabled={switchingRole}
              onClick={() => quickSwitchRole('ADMIN')}
              className="w-full px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-left flex justify-between"
            >
              <span>🛡️ Super Admin</span>
              <span>→</span>
            </button>
            <button
              onClick={() => {
                setSplitClientDemo(!splitClientDemo);
                setSwitcherOpen(false);
              }}
              className="w-full px-3 py-2 rounded-xl bg-slate-900 text-white font-bold flex items-center justify-center gap-1.5"
            >
              <Columns className="w-3.5 h-3.5" />
              <span>{splitClientDemo ? 'Exit Split View' : 'Split-Screen Preview'}</span>
            </button>
          </motion.div>
        ) : (
          <motion.button
            key="switcher-trigger"
            whileTap={{ scale: 0.96 }}
            onClick={() => setSwitcherOpen(true)}
            className="px-3.5 py-2 rounded-full bg-slate-900/90 hover:bg-slate-900 text-white text-xs font-bold shadow-lg flex items-center gap-1.5 backdrop-blur transition"
            title="Quick Switch Role"
          >
            <Layers className="w-3.5 h-3.5 text-emerald-400" />
            <span>Switch Role</span>
          </motion.button>
        )}
        </AnimatePresence>
      </div>

      <PwaInstallModal
        open={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
        deferredPrompt={deferredPrompt}
        onTriggerNativeInstall={handleTriggerNativeInstall}
      />
    </div>
    </MotionConfig>
  );
}

export default App;
