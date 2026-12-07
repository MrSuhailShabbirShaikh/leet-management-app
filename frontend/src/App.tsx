import React, { useState, useEffect } from 'react';
import { MotionConfig } from 'motion/react';
import { Toaster, toast } from 'sonner';
import { getSavedSession, clearSession, saveSession, UNAUTHORIZED_EVENT } from './api';
import { AuthPortal } from './views/AuthPortal';
import { DriverPortal } from './views/DriverPortal';
import { OwnerPortal } from './views/OwnerPortal';
import { SuperAdminPortal } from './views/SuperAdminPortal';
import { PwaInstallModal } from './components/PwaInstallModal';

const ADMIN_RETURN_KEY = 'fleetcare_saas_admin_return';

export function App() {
  const [session, setSession] = useState<any>(() => getSavedSession());
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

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
      sessionStorage.removeItem(ADMIN_RETURN_KEY);
      setSession(null);
      toast.info('Session expired. Please sign in again.');
    };
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
  }, []);

  const handleLogout = () => {
    clearSession();
    sessionStorage.removeItem(ADMIN_RETURN_KEY);
    setSession(null);
  };

  const handleImpersonate = (newSess: any) => {
    if (session?.role === 'SUPER_ADMIN') {
      sessionStorage.setItem(ADMIN_RETURN_KEY, JSON.stringify(session));
    }
    saveSession(newSess.token, newSess);
    setSession(newSess);
  };

  const handleReturnToSuperAdmin = () => {
    try {
      const savedAdmin = sessionStorage.getItem(ADMIN_RETURN_KEY);
      if (savedAdmin) {
        const parsed = JSON.parse(savedAdmin);
        sessionStorage.removeItem(ADMIN_RETURN_KEY);
        saveSession(parsed.token, parsed);
        setSession(parsed);
        return;
      }
    } catch {
      // fall through to logout
    }
    handleLogout();
  };

  return (
    <MotionConfig reducedMotion="user">
      <Toaster position="top-center" richColors closeButton />
      <div className="min-h-screen flex flex-col bg-[var(--surface-canvas)]">
        {/* Return Banner when Super Admin Impersonates an Owner or Driver */}
        {session?.impersonated_by_super_admin && (
          <div className="bg-gradient-to-r from-rose-600 via-amber-600 to-rose-600 text-white px-4 py-2 text-xs font-extrabold flex items-center justify-between shadow-md z-50">
            <span>
              🛡️ SUPER ADMIN VIEW ACTIVE — Viewing as{' '}
              <u>
                {session.role === 'FLEET_OWNER'
                  ? session.tenant?.company_name
                  : session.driver?.full_name}
              </u>
            </span>
            <button
              onClick={handleReturnToSuperAdmin}
              className="px-3 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 text-amber-300 font-extrabold transition"
            >
              ← Return to Super Admin Console
            </button>
          </div>
        )}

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
              onImpersonateSession={handleImpersonate}
            />
          )}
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
