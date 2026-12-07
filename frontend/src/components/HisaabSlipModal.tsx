import React, { useEffect, useRef, useState } from 'react';
import { Printer, Copy, CheckCircle2, X, Truck } from 'lucide-react';
import NumberFlow from '@number-flow/react';
import { toast } from 'sonner';

interface HisaabSlipModalProps {
  open: boolean;
  onClose: () => void;
  companyName: string;
  settlement: any;
}

export const HisaabSlipModal: React.FC<HisaabSlipModalProps> = ({
  open,
  onClose,
  companyName,
  settlement,
}) => {
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && settlement && !dialog.open) {
      dialog.showModal();
    } else if ((!open || !settlement) && dialog.open) {
      dialog.close();
    }
  }, [open, settlement]);

  const handleCopy = () => {
    if (!settlement) return;
    const shareText = `🧾 *${companyName} — 10th Monthly Hisaab Slip*\n👤 Name: ${settlement.user_name}\n🚗 Vehicle: ${settlement.vehicle_reg}\n📅 Month: ${settlement.month_key}\n------------------------\n💵 Monthly Fixed Pay: ₹${Number(settlement.base_monthly_pay).toLocaleString('en-IN')}\n🛣️ + FASTag Toll Added: +₹${Number(settlement.approved_toll_reimbursement || 0).toLocaleString('en-IN')}\n➖ Advances Deducted: -₹${Number(settlement.approved_advances_deducted || 0).toLocaleString('en-IN')}\n------------------------\n✅ *Net Payable on 10th: ₹${Number(settlement.net_payable_on_10th).toLocaleString('en-IN')}*`;
    navigator.clipboard.writeText(shareText).catch(() => {});
    setCopied(true);
    toast.success('Hisaab slip copied to clipboard');
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      aria-labelledby="hisaab-slip-title"
      className="smart-dialog"
    >
      {settlement && <div className="p-6">
        {/* Top Voucher Header */}
        <div className="flex items-center justify-between pb-4 border-b border-dashed border-slate-300">
          <div className="flex items-center gap-2.5">
            {String(companyName || '').toLowerCase().includes('ns tours') ? (
              <div>
                <img
                  src="/ns-logo.png"
                  alt={companyName}
                  className="h-8 w-auto object-contain object-left"
                />
                <p id="hisaab-slip-title" className="text-xs text-slate-500 mt-0.5">
                  10th Monthly Hisaab / Settlement Slip ({settlement.month_key})
                </p>
              </div>
            ) : (
              <>
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="hisaab-slip-title" className="text-base font-extrabold text-slate-900">
                    {companyName}
                  </h3>
                  <p className="text-xs text-slate-500">
                    10th Monthly Hisaab / Settlement Slip ({settlement.month_key})
                  </p>
                </div>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close hisaab slip"
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Voucher Body */}
        <div className="py-4 space-y-3 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500">Driver / Attached Owner:</span>
              <strong className="text-slate-900">{settlement.user_name}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Vehicle Number:</span>
              <strong className="text-emerald-700">{settlement.vehicle_reg}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Active Contract:</span>
              <strong className="text-slate-700">{settlement.enabled_contract_summary}</strong>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2 tabular-nums">
            <div className="flex justify-between text-slate-700">
              <span>Base Monthly Pay / Contract:</span>
              <strong className="text-slate-900">
                ₹{Number(settlement.base_monthly_pay || 0).toLocaleString('en-IN')}
              </strong>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span>+ Approved FASTag Toll Reimbursement:</span>
              <strong>
                +₹{Number(settlement.approved_toll_reimbursement || 0).toLocaleString('en-IN')}
              </strong>
            </div>
            {Number(settlement.approved_fuel_reimbursement) > 0 && (
              <div className="flex justify-between text-slate-500 text-[11px]">
                <span>(Approved Fuel Paid Direct via UPI:</span>
                <span>₹{Number(settlement.approved_fuel_reimbursement).toLocaleString('en-IN')})</span>
              </div>
            )}
            <div className="flex justify-between text-red-600">
              <span>- Mid-Month Advances Deducted:</span>
              <strong>
                -₹{Number(settlement.approved_advances_deducted || 0).toLocaleString('en-IN')}
              </strong>
            </div>
            <div className="pt-2.5 border-t border-emerald-300 flex justify-between items-center text-base font-extrabold text-emerald-900">
              <span>Net Payable (10th):</span>
              <span className="text-lg text-emerald-700">
                ₹<NumberFlow value={Number(settlement.net_payable_on_10th || 0)} locales="en-IN" />
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-2.5 pt-2">
          <button
            type="button"
            onClick={handleCopy}
            className="py-3 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm transition"
          >
            {copied ? <CheckCircle2 className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Copied Slip!' : 'Copy for WhatsApp'}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="py-3 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-[0.98] text-white font-extrabold text-xs flex items-center justify-center gap-1.5 transition"
          >
            <Printer className="w-4 h-4" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>}
    </dialog>
  );
};
