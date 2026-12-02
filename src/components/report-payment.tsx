"use client";

import { useFormAction } from "./action-form";
import { FormError } from "./ui";
import { reportPayment } from "@/app/(public)/pay/actions";

export function ReportPaymentForm({ token, kind, amount, defaultName }: { token: string; kind: "request"; amount: number; defaultName: string }) {
  const [state, onSubmit, pending] = useFormAction(reportPayment);
  if (state?.info) return <p role="status" className="rounded-[10px] border border-ok/30 bg-ok/10 px-3.5 py-3 text-[15px] text-ok">{state.info}</p>;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <FormError message={state?.error} />
      <input type="hidden" name="token" value={token} /><input type="hidden" name="kind" value={kind} />
      <div><label className="label" htmlFor="payerName">Your name</label><input className="input" id="payerName" name="payerName" required defaultValue={defaultName} autoComplete="name" /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label" htmlFor="amount">Amount paid (₹)</label><input className="input" id="amount" name="amount" type="number" step="0.01" min="1" max={amount} defaultValue={amount} required /></div>
        <div><label className="label" htmlFor="paidOn">Date paid</label><input className="input" id="paidOn" name="paidOn" type="date" max={today} defaultValue={today} required /></div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label" htmlFor="method">Paid by</label>
          <select className="input" id="method" name="method"><option value="UPI">UPI</option><option value="BANK_TRANSFER">Bank transfer</option></select></div>
        <div><label className="label" htmlFor="reference">UTR / reference</label><input className="input uppercase" id="reference" name="reference" required minLength={6} maxLength={30} autoComplete="off" /></div>
      </div>
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Sending…" : "I've paid – send reference"}</button>
    </form>
  );
}
