import React, { useEffect, useRef } from 'react';
import { Smartphone, Share, PlusSquare, CheckCircle2, X } from 'lucide-react';

interface PwaInstallModalProps {
  open: boolean;
  onClose: () => void;
  deferredPrompt: any;
  onTriggerNativeInstall: () => void;
}

export const PwaInstallModal: React.FC<PwaInstallModalProps> = ({
  open,
  onClose,
  deferredPrompt,
  onTriggerNativeInstall,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      aria-labelledby="pwa-install-title"
      className="smart-dialog"
    >
      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 id="pwa-install-title" className="text-base font-bold text-slate-900">
                Download App to Phone
              </h3>
              <p className="text-xs text-slate-500">Works on Android &amp; iPhone</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install dialog"
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {deferredPrompt && (
          <div className="mb-4 p-4 rounded-xl bg-emerald-50 border border-emerald-200">
            <button
              type="button"
              onClick={onTriggerNativeInstall}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-semibold text-sm transition"
            >
              Install App Now
            </button>
          </div>
        )}

        <div className="space-y-3 text-xs text-slate-700">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="font-bold text-emerald-700 mb-1 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              Android (Chrome)
            </div>
            <p>
              Tap the 3-dots menu (⋮) → Tap <strong>&quot;Install App&quot;</strong> or{' '}
              <strong>&quot;Add to Home Screen&quot;</strong>.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="font-semibold text-slate-900 mb-1 flex items-center gap-1.5">
              <Share className="w-4 h-4 text-emerald-600" />
              iPhone (Safari)
            </div>
            <p className="flex items-center gap-1 flex-wrap">
              Tap <strong>Share</strong> at the bottom, then{' '}
              <strong>&quot;Add to Home Screen&quot;</strong>
              <PlusSquare className="w-3.5 h-3.5 inline text-emerald-600" />.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs transition"
        >
          Close
        </button>
      </div>
    </dialog>
  );
};
