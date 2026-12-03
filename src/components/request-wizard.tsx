"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useFormAction } from "./action-form";
import { FormError } from "./ui";
import { IconAutoPay, IconLink, IconQr } from "./icons";
import { createRequest } from "@/app/(app)/payments/actions";
import { formatMobile, normalizeMobile } from "@/lib/pay";

const METHODS = [
  { key: "LINK", title: "Payment link", text: "Customer pays with any UPI app, card or net banking", Icon: IconLink },
  { key: "QR", title: "UPI QR code", text: "Customer scans at your counter", Icon: IconQr },
  { key: "AUTOPAY", title: "UPI AutoPay", text: "Recurring payments with a one-time mandate", Icon: IconAutoPay },
] as const;

const inr = (n: number) => n.toLocaleString("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** Request payment: step 1 customer + amount, step 2 how they should pay. Mirrors the app video. */
export function RequestWizard() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [f, setF] = useState({ payerName: "", payerPhone: "", amount: "", purpose: "", payerEmail: "" });
  const [mode, setMode] = useState<(typeof METHODS)[number]["key"]>("LINK");
  const [err, setErr] = useState<string | null>(null);
  const [state, onSubmit, pending] = useFormAction(createRequest);
  const first = f.payerName.trim().split(/\s+/)[0] || "the customer";
  const amount = Number(f.amount);

  function next(e: React.FormEvent) {
    e.preventDefault();
    if (f.payerName.trim().length < 2) return setErr("Enter the customer's name.");
    if (f.payerPhone && !normalizeMobile(f.payerPhone)) return setErr("Enter a 10-digit mobile number.");
    if (!(amount > 0)) return setErr("Enter the amount.");
    setErr(null);
    setStep(2);
  }

  return (
    <div className="mx-auto max-w-[520px]">
      <p className="mb-2 text-sm text-muted"><Link href="/payments" className="hover:text-ink">Payments</Link> <span aria-hidden="true" className="px-1 text-muted-2">/</span> Request payment</p>
      <ol aria-label="Steps" className="mb-5 flex gap-2">
        {["Details", "How to pay"].map((t, i) => (
          <li key={t} aria-current={step === i + 1 ? "step" : undefined} className={`h-1.5 flex-1 rounded-full ${step > i ? "bg-focus" : "bg-line"}`}><span className="sr-only">{t}</span></li>
        ))}
      </ol>

      {step === 1 ? (
        <form onSubmit={next} className="card space-y-4 p-[22px]" noValidate>
          <h1 className="text-[28px] leading-tight">Request payment</h1>
          <FormError message={err} />
          <div><label className="label" htmlFor="payerName">Customer name</label>
            <input className="input" id="payerName" autoComplete="off" value={f.payerName} onChange={(e) => setF({ ...f, payerName: e.target.value })} placeholder="e.g. Priya Patil" required /></div>
          <div><label className="label" htmlFor="payerPhone">Mobile number</label>
            <div className="flex"><span className="grid place-items-center rounded-l-[10px] border border-r-0 border-line-2 bg-soft px-3 text-muted">+91</span>
              <input className="input rounded-l-none" id="payerPhone" inputMode="tel" autoComplete="off" value={f.payerPhone} onChange={(e) => setF({ ...f, payerPhone: e.target.value })} placeholder="98901 22334" /></div></div>
          <div><label className="label" htmlFor="amount">Amount (₹)</label>
            <input className="input text-2xl" id="amount" inputMode="decimal" type="number" min="1" step="0.01" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} placeholder="2,500" required /></div>
          <div><label className="label" htmlFor="purpose">Note (optional)</label>
            <input className="input" id="purpose" maxLength={80} value={f.purpose} onChange={(e) => setF({ ...f, purpose: e.target.value })} placeholder="e.g. Invoice #1043 – March" /></div>
          <details>
            <summary className="link cursor-pointer text-sm">Also email the link</summary>
            <div className="mt-3"><label className="label" htmlFor="payerEmail">Customer email</label>
              <input className="input" id="payerEmail" type="email" value={f.payerEmail} onChange={(e) => setF({ ...f, payerEmail: e.target.value })} /></div>
          </details>
          <button className="btn-primary w-full">Next</button>
        </form>
      ) : (
        <form onSubmit={onSubmit} className="card space-y-4 p-[22px]">
          <h1 className="text-[28px] leading-tight">How should {first} pay?</h1>
          <FormError message={state?.error} />
          {Object.entries(f).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          <fieldset className="space-y-2.5">
            <legend className="sr-only">Payment method</legend>
            {METHODS.map(({ key, title, text, Icon }) => (
              <label key={key} className="choice">
                <input type="radio" name={key === "AUTOPAY" ? "_mode" : "mode"} value={key} checked={mode === key} onChange={() => setMode(key)} className="sr-only" />
                <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-pay/15 text-ok"><Icon className="h-[22px] w-[22px]" /></span>
                <span className="min-w-0 flex-1"><span className="block text-ink">{title}</span><span className="block text-sm text-muted">{text}</span></span>
                <span aria-hidden="true" className={`h-5 w-5 flex-none rounded-full border-2 ${mode === key ? "border-focus bg-focus shadow-[inset_0_0_0_3px_var(--color-card)]" : "border-line-2"}`} />
              </label>
            ))}
          </fieldset>
          <dl className="grid grid-cols-2 gap-y-1.5 rounded-[12px] bg-soft px-4 py-3 text-[15px]">
            <dt className="text-muted">Customer</dt><dd className="text-right text-ink">{f.payerName}</dd>
            {f.payerPhone && <><dt className="text-muted">Mobile</dt><dd className="text-right text-ink">{formatMobile(normalizeMobile(f.payerPhone) ?? "")}</dd></>}
            <dt className="text-muted">Amount</dt><dd className="text-right text-ink">{inr(amount)}</dd>
            {f.purpose && <><dt className="text-muted">Note</dt><dd className="truncate text-right text-ink">{f.purpose}</dd></>}
          </dl>
          <div className="flex gap-3">
            <button type="button" className="btn-secondary" onClick={() => setStep(1)}>Back</button>
            {mode === "AUTOPAY" ? (
              <button type="button" className="btn-primary flex-1" onClick={() => router.push(`/payments/autopay/new?${new URLSearchParams({ name: f.payerName, phone: f.payerPhone, amount: f.amount, purpose: f.purpose })}`)}>
                Set up AutoPay
              </button>
            ) : (
              <button className="btn-primary flex-1" disabled={pending}>{pending ? "Creating…" : mode === "QR" ? "Create QR" : "Create link"}</button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
