import React, { useState } from "react";
import { PhoneCall, ShieldCheck, CheckCircle2, X, Clock, Building, User, DollarSign } from "lucide-react";

interface NSRC997ModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  language?: string;
  lossAmount?: string;
}

export const NSRC997Modal: React.FC<NSRC997ModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  language = "chinese",
  lossAmount = "RM 3,800.00",
}) => {
  const isZh = language === "chinese" || language === "zh";
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isIntercepted, setIsIntercepted] = useState(false);

  if (!isOpen) return null;

  const handleSubmitReport = () => {
    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      setIsIntercepted(true);
      if (onSuccess) onSuccess();
    }, 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg rounded-3xl bg-[#0f171d] border border-emerald-500/30 text-white shadow-2xl overflow-hidden">
        {/* Top Header */}
        <div className="p-5 bg-gradient-to-r from-emerald-600/20 via-teal-500/10 to-transparent border-b border-emerald-500/20 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-2xl bg-emerald-500 text-black font-extrabold shadow-lg shadow-emerald-900/40">
              <PhoneCall className="h-6 w-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-bold text-base tracking-wide text-emerald-300">
                  NSRC 997
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  {isZh ? "国家反诈应对中心" : "National Scam Response Centre"}
                </span>
              </div>
              <p className="text-xs text-gray-400">
                {isZh ? "PDRM CCID • BNM • MCMC • 银行联合应急阻断中枢" : "PDRM CCID • BNM • MCMC • Commercial Banks Joint Hub"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-gray-400 hover:text-white hover:bg-white/10 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-4">
          {!isIntercepted ? (
            <>
              {/* Golden Hour Notice */}
              <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-4 space-y-1.5">
                <div className="flex items-center space-x-2 text-emerald-400 font-bold text-sm">
                  <Clock className="h-5 w-5 shrink-0" />
                  <span>{isZh ? "黄金 1 小时紧急追溯拦截协议已激活" : "Golden 1-Hour Asset Recovery Window Active"}</span>
                </div>
                <p className="text-xs text-gray-300 leading-relaxed">
                  {isZh
                    ? "NSRC 热线 997 可在被盗刷 1 小时内直接协调受害者银行与收款钱骡账户银行，立即下达【止付冻结令】，追回被盗资金！"
                    : "NSRC 997 can coordinate victim & mule recipient banks within 1 hour of unauthorized transactions to issue immediate stop-payment freezes!"}
                </p>
              </div>

              {/* Triage Information Summary */}
              <div className="rounded-2xl bg-[#162129] p-4 border border-white/5 space-y-2 text-xs">
                <p className="font-bold text-gray-300 uppercase tracking-wide">
                  {isZh ? "反诈中枢接警案件要素:" : "Emergency Case Triage Elements:"}
                </p>
                <div className="space-y-1.5 font-mono text-gray-300">
                  <div className="flex justify-between items-center py-1 border-b border-white/5">
                    <span className="flex items-center space-x-1.5 text-gray-400">
                      <User className="h-3.5 w-3.5" />
                      <span>{isZh ? "报案人 / 受害者:" : "Victim:"}</span>
                    </span>
                    <span className="font-bold text-white">Mum (+60 12-883 4912)</span>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-white/5">
                    <span className="flex items-center space-x-1.5 text-gray-400">
                      <DollarSign className="h-3.5 w-3.5 text-red-400" />
                      <span>{isZh ? "转出被盗金额:" : "Dispatched Amount:"}</span>
                    </span>
                    <span className="font-bold text-red-400">{lossAmount}</span>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-white/5">
                    <span className="flex items-center space-x-1.5 text-gray-400">
                      <Building className="h-3.5 w-3.5" />
                      <span>{isZh ? "受害行 -> 钱骡账户行:" : "Routing Path:"}</span>
                    </span>
                    <span className="text-amber-300">Maybank ➔ CIMB (Mule: 7019-XXXX-2819)</span>
                  </div>
                </div>
              </div>

              {/* Submit Directive Button */}
              <button
                onClick={handleSubmitReport}
                disabled={isSubmitting}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-black font-extrabold text-sm tracking-wide shadow-xl shadow-emerald-950/50 hover:from-emerald-500 hover:to-teal-500 transition active:scale-[0.99] flex items-center justify-center space-x-2 border border-emerald-400/30"
              >
                {isSubmitting ? (
                  <div className="h-5 w-5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <ShieldCheck className="h-5 w-5" />
                    <span>{isZh ? "下达【全网跨行紧急止付冻结令】" : "ISSUE MULTI-BANK EMERGENCY FREEZE DIRECTIVE"}</span>
                  </>
                )}
              </button>
            </>
          ) : (
            /* Intercepted Success State */
            <div className="text-center py-4 space-y-4 animate-in zoom-in-95 duration-200">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 ring-4 ring-emerald-500/30">
                <CheckCircle2 className="h-10 w-10" />
              </div>
              <div className="space-y-1">
                <h4 className="text-xl font-bold text-emerald-300">
                  {isZh ? "跨行止付拦截成功！资产已保全！" : "Stop-Payment Intercept Successful!"}
                </h4>
                <p className="text-xs text-gray-400">
                  {isZh
                    ? `NSRC 与收款钱骡行已在资金提现前实施冷冻锁定，${lossAmount} 全额保全！`
                    : `NSRC and beneficiary bank locked the mule account before withdrawal. ${lossAmount} preserved!`}
                </p>
              </div>

              {/* Official Police Dossier Card */}
              <div className="rounded-2xl bg-[#162129] p-4 text-left font-mono text-xs text-gray-300 space-y-1.5 border border-emerald-500/30">
                <div className="flex justify-between">
                  <span className="text-gray-400">NSRC Case ID:</span>
                  <span className="text-emerald-400 font-bold">NSRC-2026-KL-98124</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Beneficiary Mule:</span>
                  <span className="text-red-400 font-bold">LOCKED & FLAGGED (CCID)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Recovery Status:</span>
                  <span className="text-emerald-400 font-bold">100% RECOVERED</span>
                </div>
              </div>

              <button
                onClick={onClose}
                className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-black font-extrabold text-sm transition"
              >
                {isZh ? "返回通话" : "Return to Call"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
