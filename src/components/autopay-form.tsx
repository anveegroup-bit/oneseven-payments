"use client";

import Link from "next/link";
import { useState } from "react";
import { useFormAction } from "./action-form";
import { FormError } from "./ui";
import { IconWhatsApp } from "./icons";
import { createMandate } from "@/app/(app)/payments/actions";
import { dayMonth, formatMobile, mandateSchedule, normalizeMobile } from "@/lib/pay";

const inr = (n: number) => n.toLocaleString("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 });
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** New UPI AutoPay: details + first debit date with a live schedule, then Review → Create & share. */
export function AutoPayForm({ settlesTo, initial }: { settlesTo: string; initial: { customerName: string; customerPhone: string; amount: string; purpose: string } }) {
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  const [f, setF] = useState({ ...initial, frequency: "MONTHLY", instalments: "5", firstDebit: iso(tomorrow) });
  const [review, setReview] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [state, onSubmit, pending] = useFormAction(createMandate);
  const amount = Number(f.amount) || 0, n = Math.max(0, Math.floor(Number(f.instalments) || 0));
  const [y, m, d] = f.firstDebit.split("-").map(Number);
  const dates = f.firstDebit && n > 0 && n <= 60 ? mandateSchedule(new Date(y, m - 1, d), f.frequency as "MONTHLY" | "WEEKLY", n) : [];
  const freq = f.frequency === "MONTHLY" ? "monthly" : "weekly";
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  function toReview(e: React.FormEvent) {
    e.preventDefault();
    if (f.customerName.trim().length < 2) return setErr("Enter the customer's name.");
    if (!normalizeMobile(f.customerPhone)) return setErr("Enter a 10-digit mobile number.");
    if (!(amount > 0)) return setErr("Enter the amount per instalment.");
    if (amount > 15000) return setErr("UPI AutoPay allows up to ₹15,000 per debit without an extra PIN.");
    if (n < 2 || n > 60) return setErr("Choose between 2 and 60 instalments.");
    if (!f.firstDebit || f.firstDebit < iso(new Date())) return setErr("Pick a first debit date from today onwards.");
    setErr(null);
    setReview(true);
  }

  const summary = (
    <dl className="grid grid-cols-2 gap-y-1.5 rounded-[12px] bg-soft px-4 py-3 text-[15px]">
      <dt className="text-muted">Schedule</dt><dd className="text-right text-ink">{n} × {inr(amount)}, {freq}</dd>
      <dt className="text-muted">Total</dt><dd className="text-right text-ink">{inr(n * amount)}</dd>
      <dt className="text-muted">Settles to</dt><dd className="text-right text-ink">{settlesTo}</dd>
    </dl>
  );

  return (
    <div className="mx-auto max-w-[520px]">
      <p className="mb-2 text-sm text-muted"><Link href="/payments/autopay" className="hover:text-ink">UPI AutoPay</Link> <span aria-hidden="true" className="px-1 text-muted-2">/</span> New</p>
      {!review ? (
        <form onSubmit={toReview} className="card space-y-4 p-[22px]" noValidate>
          <h1 className="text-[28px] leading-tight">New UPI AutoPay</h1>
          <FormError message={err} />
          <div><label className="label" htmlFor="customerName">Customer name</label><input className="input" id="customerName" value={f.customerName} onChange={set("customerName")} placeholder="e.g. Rahul Kulkarni" /></div>
          <div><label className="label" htmlFor="customerPhone">Mobile</label>
            <div className="flex"><span className="grid place-items-center rounded-l-[10px] border border-r-0 border-line-2 bg-soft px-3 text-muted">+91</span>
              <input className="input rounded-l-none" id="customerPhone" inputMode="tel" value={f.customerPhone} onChange={set("customerPhone")} placeholder="98901 22334" /></div></div>
          <div><label className="label" htmlFor="amount">Amount per instalment (₹)</label><input className="input" id="amount" type="number" min="1" max="15000" step="0.01" inputMode="decimal" value={f.amount} onChange={set("amount")} placeholder="1,000" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label" htmlFor="frequency">Frequency</label>
              <select className="input" id="frequency" value={f.frequency} onChange={set("frequency")}><option value="MONTHLY">Monthly</option><option value="WEEKLY">Weekly</option></select></div>
            <div><label className="label" htmlFor="instalments">Number of instalments</label><input className="input" id="instalments" type="number" min="2" max="60" value={f.instalments} onChange={set("instalments")} /></div>
          </div>
          <div><label className="label" htmlFor="firstDebit">First debit date</label><input className="input" id="firstDebit" type="date" min={iso(new Date())} value={f.firstDebit} onChange={set("firstDebit")} /></div>
          <div><label className="label" htmlFor="purpose">Note (optional)</label><input className="input" id="purpose" maxLength={80} value={f.purpose} onChange={set("purpose")} placeholder="e.g. Tuition fee, Apr–Aug" /></div>
          {summary}
          <button className="btn-primary w-full">Review</button>
        </form>
      ) : (
        <form onSubmit={onSubmit} className="card space-y-4 p-[22px]">
          <h1 className="text-[28px] leading-tight">Review</h1>
          <FormError message={state?.error} />
          {Object.entries(f).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          <dl className="grid grid-cols-2 gap-y-2 rounded-[12px] bg-soft px-4 py-3 text-[15px]">
            <dt className="text-muted">Customer</dt><dd className="text-right text-ink">{f.customerName}</dd>
            <dt className="text-muted">Mobile</dt><dd className="text-right text-ink">{formatMobile(normalizeMobile(f.customerPhone) ?? "")}</dd>
            <dt className="text-muted">Per instalment</dt><dd className="text-right text-ink">{inr(amount)}</dd>
            <dt className="text-muted">Frequency</dt><dd className="text-right text-ink">{f.frequency === "MONTHLY" ? "Monthly" : "Weekly"} × {n}</dd>
            <dt className="text-muted">First debit</dt><dd className="text-right text-ink">{dates[0] ? dayMonth(dates[0]) : "—"}</dd>
            <dt className="text-muted">Last debit</dt><dd className="text-right text-ink">{dates.at(-1) ? dayMonth(dates.at(-1)!) : "—"}</dd>
            <dt className="text-muted">Total</dt><dd className="text-right text-ink">{inr(n * amount)}</dd>
            <dt className="text-muted">Method</dt><dd className="text-right text-ink">UPI AutoPay</dd>
          </dl>
          <div className="flex gap-3">
            <button type="button" className="btn-secondary" onClick={() => setReview(false)}>Edit</button>
            <button className="btn-primary flex-1" disabled={pending}><IconWhatsApp className="h-5 w-5" />{pending ? "Creating…" : "Create & share"}</button>
          </div>
        </form>
      )}
    </div>
  );
}
