import React, { useState } from 'react';
import { Printer, Copy, CheckCircle2, X, Truck } from 'lucide-react';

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

  if (!open || !settlement) return null;

  const shareText = `🧾 *${companyName} — 10th Monthly Hisaab Slip*\n👤 Name: ${settlement.user_name}\n🚗 Vehicle: ${settlement.vehicle_reg}\n📅 Month: ${settlement.month_key}\n------------------------\n💵 Monthly Fixed Pay: ₹${Number(settlement.base_monthly_pay).toLocaleString('en-IN')}\n🛣️ + FASTag Toll Added: +₹${Number(settlement.approved_toll_reimbursement || 0).toLocaleString('en-IN')}\n➖ Advances Deducted: -₹${Number(settlement.approved_advances_deducted || 0).toLocaleString('en-IN')}\n------------------------\n✅ *Net Payable on 10th: ₹${Number(settlement.net_payable_on_10th).toLocaleString('en-IN')}*`;

  const handleCopy = () => {
    navigator.clipboard.writeText(shareText).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-3xl max-w-md w-full p-6 shadow-2xl">
        {/* Top Voucher Header */}
        <div className="flex items-center justify-between pb-4 border-b border-dashed border-slate-300">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">{companyName}</h3>
              <p className="text-xs text-slate-500">
                10th Monthly Hisaab / Settlement Slip ({settlement.month_key})
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg bg-slate-100 text-slate-600">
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

          <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-2">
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
                ₹{Number(settlement.net_payable_on_10th || 0).toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-2.5 pt-2">
          <button
            onClick={handleCopy}
            className="py-3 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm"
          >
            {copied ? <CheckCircle2 className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Copied Slip!' : 'Copy for WhatsApp'}</span>
          </button>

          <button
            onClick={() => window.print()}
            className="py-3 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs flex items-center justify-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
};
