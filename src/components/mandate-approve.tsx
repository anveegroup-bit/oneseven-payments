"use client";

import { useState } from "react";
import { useFormAction } from "./action-form";
import { FormError } from "./ui";
import { AppBadge } from "./checkout";
import { approveMandate } from "@/app/(public)/pay/actions";
import { UPI_APPS } from "@/lib/pay";

/** Customer side of AutoPay: agree to the schedule → choose UPI app → approve (demo) . */
export function MandateApprove({ code, merchant, maxPerDebit, frequency, validTill, children }: {
  code: string; merchant: string; maxPerDebit: string; frequency: string; validTill: string; children: React.ReactNode;
}) {
  const [agree, setAgree] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [state, onSubmit, pending] = useFormAction(approveMandate);
  if (step === 1) {
    return (
      <>
        {children}
        <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-[15px]">
          <input type="checkbox" className="h-5 w-5 accent-[#13896b]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />I agree to the payment terms
        </label>
        <button type="button" className="btn-primary mt-4 w-full" disabled={!agree} onClick={() => setStep(2)}>Set up auto-debit</button>
      </>
    );
  }
  return (
    <form onSubmit={onSubmit}>
      <h2 className="text-xl">Set up UPI AutoPay</h2>
      <dl className="mt-3 grid grid-cols-2 gap-y-1.5 rounded-[12px] bg-soft px-4 py-3 text-[15px]">
        <dt className="text-muted">Merchant</dt><dd className="text-right">{merchant}</dd>
        <dt className="text-muted">Max per debit</dt><dd className="text-right">{maxPerDebit}</dd>
        <dt className="text-muted">Frequency</dt><dd className="text-right">{frequency}</dd>
        <dt className="text-muted">Valid till</dt><dd className="text-right">{validTill}</dd>
      </dl>
      <FormError message={state?.error} />
      <input type="hidden" name="code" value={code} /><input type="hidden" name="agree" value="on" />
      <p className="mt-5 mb-2 text-sm text-muted">Choose UPI app</p>
      <div className="space-y-2.5">
        {UPI_APPS.map((a) => (
          <button key={a.key} name="app" value={a.key} disabled={pending} className="choice p-3"><AppBadge k={a.key} name={a.name} /><span className="text-[15px] text-ink">{a.name}</span></button>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted-2">You approve the mandate once with your UPI PIN, inside your UPI app. oneSEVEN never asks for your PIN.</p>
    </form>
  );
}
