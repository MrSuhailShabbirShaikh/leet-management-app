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
    toast.dismiss();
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
          <div className="bg-slate-900 text-white px-4 py-2.5 text-xs font-semibold flex items-center justify-between border-b border-slate-800 z-50">
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>
                Super Admin view active — viewing{' '}
                <strong className="font-bold text-white">
                  {session.role === 'FLEET_OWNER'
                    ? session.tenant?.company_name
                    : session.driver?.full_name}
                </strong>
              </span>
            </span>
            <button
              onClick={handleReturnToSuperAdmin}
              className="px-3 py-1.5 rounded-lg bg-white text-slate-900 hover:bg-slate-100 font-semibold transition"
            >
              Return to Super Admin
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
