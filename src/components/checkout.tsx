"use client";

import { useState } from "react";
import { useFormAction } from "./action-form";
import { FormError } from "./ui";
import { IconBank, IconCard } from "./icons";
import { demoCheckout } from "@/app/(public)/pay/actions";
import { UPI_APPS } from "@/lib/pay";

export function AppBadge({ k, name }: { k: string; name: string }) {
  const c = { gpay: "#4285F4", phonepe: "#5F259F", paytm: "#00BAF2", bharatpe: "#1A73E8" }[k] ?? "#13896b";
  return <span aria-hidden="true" className="grid h-9 w-9 flex-none place-items-center rounded-full text-[13px] font-normal text-white" style={{ background: c }}>{name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2)}</span>;
}

/** Demo checkout: pick a UPI app, card or net banking, then "Pay ₹X". No money moves. */
export function DemoCheckout({ code, amountLabel }: { code: string; amountLabel: string }) {
  const [via, setVia] = useState<string>("gpay");
  const [state, onSubmit, pending] = useFormAction(demoCheckout);
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <FormError message={state?.error} />
      <input type="hidden" name="code" value={code} />
      <fieldset>
        <legend className="mb-2 text-sm text-muted">Pay using UPI app</legend>
        <div className="grid grid-cols-2 gap-2.5">
          {UPI_APPS.map((a) => (
            <label key={a.key} className="choice p-3">
              <input type="radio" name="via" value={a.key} checked={via === a.key} onChange={() => setVia(a.key)} className="sr-only" />
              <AppBadge k={a.key} name={a.name} /><span className="text-[15px] text-ink">{a.name}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm text-muted">More ways to pay</legend>
        <div className="space-y-2.5">
          {[{ k: "CARD", t: "Debit / credit card", I: IconCard }, { k: "NETBANKING", t: "Net banking", I: IconBank }].map(({ k, t, I }) => (
            <label key={k} className="choice p-3">
              <input type="radio" name="via" value={k} checked={via === k} onChange={() => setVia(k)} className="sr-only" />
              <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-soft text-ink-2"><I className="h-5 w-5" /></span><span className="text-[15px] text-ink">{t}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button className="btn-primary w-full text-lg" disabled={pending}>{pending ? "Processing…" : `Pay ${amountLabel}`}</button>
    </form>
  );
}
