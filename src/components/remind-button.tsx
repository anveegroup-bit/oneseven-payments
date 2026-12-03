"use client";

import { useState, useTransition } from "react";
import { remindRequest } from "@/app/(app)/payments/actions";
import { whatsappLink } from "@/lib/pay";
import { IconBell } from "./icons";

/**
 * Sends a payment reminder: opens WhatsApp with the message ready to send (so it comes from the
 * business's own number), emails the customer if we have their email, and logs the reminder.
 */
export function RemindButton({ id, name, phone, text }: { id: string; name: string; phone: string | null; text: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="relative flex-none">
      <button
        type="button"
        disabled={pending}
        className="btn-secondary min-h-9 gap-1.5 px-2.5 py-1 text-sm"
        aria-label={`Send reminder to ${name}`}
        onClick={() => {
          if (phone) window.open(whatsappLink(phone, text), "_blank", "noopener");
          start(async () => {
            const r = await remindRequest(id);
            setMsg(r.error ?? r.info ?? null);
            setTimeout(() => setMsg(null), 4000);
          });
        }}
      >
        <IconBell className="h-4 w-4" /><span className="hidden sm:inline">Remind</span>
      </button>
      {msg && (
        <span role="status" className="fixed inset-x-4 bottom-20 z-40 mx-auto max-w-sm rounded-[12px] border border-ok/40 bg-[#0d2a24] px-4 py-3 text-center text-[15px] text-ok shadow-xl lg:bottom-8">
          {msg}
        </span>
      )}
    </span>
  );
}
