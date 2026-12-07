import React, { useEffect, useRef, useState } from 'react';
import { X, Copy, CheckCircle2, ExternalLink, Smartphone } from 'lucide-react';
import { toast } from 'sonner';

export interface UpiPaymentRequest {
  upiId: string;
  payeeName: string;
  amount: number;
  note?: string;
}

interface UpiAppPickerModalProps {
  open: boolean;
  payment: UpiPaymentRequest | null;
  onClose: () => void;
}

const UPI_APPS = [
  {
    id: 'gpay',
    name: 'Google Pay (GPay)',
    hint: 'Opens Google Pay directly',
    scheme: 'tez://upi/pay',
    badge: 'GP',
  },
  {
    id: 'phonepe',
    name: 'PhonePe',
    hint: 'Opens PhonePe directly',
    scheme: 'phonepe://pay',
    badge: 'Pe',
  },
  {
    id: 'paytm',
    name: 'Paytm',
    hint: 'Opens Paytm UPI directly',
    scheme: 'paytmmp://pay',
    badge: 'Pt',
  },
  {
    id: 'other',
    name: 'BHIM / Any UPI App',
    hint: 'Opens your phone UPI app chooser',
    scheme: 'upi://pay',
    badge: 'UPI',
  },
] as const;

export const UpiAppPickerModal: React.FC<UpiAppPickerModalProps> = ({
  open,
  payment,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && payment && !dialog.open) {
      dialog.showModal();
    } else if ((!open || !payment) && dialog.open) {
      dialog.close();
    }
  }, [open, payment]);

  const buildUpiUrl = (scheme: string) => {
    if (!payment) return '#';
    const params = new URLSearchParams({
      pa: payment.upiId,
      pn: payment.payeeName,
      am: String(payment.amount),
      cu: 'INR',
      tn: payment.note || 'NS tours & travels payment',
    });
    return `${scheme}?${params.toString()}`;
  };

  const handleCopyUpi = () => {
    if (!payment) return;
    navigator.clipboard.writeText(payment.upiId).catch(() => {});
    setCopied(true);
    toast.success(`Copied UPI ID: ${payment.upiId}`);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      aria-labelledby="upi-picker-title"
      className="smart-dialog"
    >
      {payment && (
        <div className="p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h3 id="upi-picker-title" className="text-base font-bold text-slate-900">
                  Choose UPI App to Pay
                </h3>
                <p className="text-xs text-slate-500">
                  Select which app you want to open for this payment
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close UPI app picker"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Payment Summary */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-500">Paying to</div>
              <div className="text-sm font-bold text-slate-900 truncate">{payment.payeeName}</div>
              <div className="text-xs text-slate-500 font-mono truncate mt-0.5">
                {payment.upiId}
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-xs font-medium text-slate-500">Amount</div>
              <div className="text-xl font-extrabold text-emerald-700 tabular-nums">
                ₹{Number(payment.amount || 0).toLocaleString('en-IN')}
              </div>
            </div>
          </div>

          {/* App Options */}
          <div className="space-y-2">
            {UPI_APPS.map((app) => (
              <a
                key={app.id}
                href={buildUpiUrl(app.scheme)}
                onClick={() => {
                  toast.info(`Opening ${app.name} for ₹${payment.amount.toLocaleString('en-IN')}`);
                }}
                className="w-full p-3 rounded-xl bg-white hover:bg-emerald-50/60 border border-slate-200 hover:border-emerald-300 flex items-center justify-between gap-3 transition"
              >
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-lg bg-slate-100 text-slate-800 text-xs font-bold flex items-center justify-center">
                    {app.badge}
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{app.name}</div>
                    <div className="text-xs text-slate-500">{app.hint}</div>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" />
              </a>
            ))}
          </div>

          {/* Fallback Actions */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleCopyUpi}
              className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
            >
              {copied ? <CheckCircle2 className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'UPI ID Copied' : 'Copy UPI ID'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
};
