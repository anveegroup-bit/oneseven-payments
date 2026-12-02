"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { sendMail } from "@/lib/mailer";
import { appUrl } from "@/lib/app-url";
import { inr } from "@/lib/format";
import type { ActionState } from "@/components/action-form";

const schema = z.object({
  token: z.string().min(10),
  kind: z.literal("request"),
  amount: z.coerce.number().positive("Enter the amount you paid."),
  method: z.enum(["UPI", "BANK_TRANSFER"]),
  reference: z.string().trim().regex(/^[A-Za-z0-9]{6,30}$/, "Enter the UTR / transaction reference (6 to 30 letters or numbers)."),
  paidOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter the date you paid."),
  payerName: z.string().trim().min(2, "Enter your name.").max(120),
});

/** A payer tells us they've paid. Staff confirm it against the bank statement before the request is marked paid. */
export async function reportPayment(_: ActionState, fd: FormData): Promise<ActionState> {
  const p = schema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const d = p.data;
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  if (!rateLimit(`pay-report:${d.token}`, 5, 60 * 60_000).ok || !rateLimit(`pay-report-ip:${ip}`, 20, 60 * 60_000).ok) {
    return { error: "Too many submissions. Please contact the business directly." };
  }
  const paidOn = new Date(d.paidOn + "T00:00:00");
  if (paidOn > new Date()) return { error: "The payment date can't be in the future." };

  const r = await db.paymentRequest.findUnique({ where: { token: d.token } });
  if (!r || r.status !== "OPEN") return { error: "This payment request is no longer open." };
  const orgId = r.organizationId, requestId = r.id, max = Number(r.amount), what = `"${r.purpose}"`;
  if (d.amount > max + 0.001) return { error: `That's more than the ${inr(max)} due.` };
  const dup = await db.payment.findFirst({ where: { organizationId: orgId, reference: d.reference, status: { not: "REJECTED" } } });
  if (dup) return { error: "A payment with this reference has already been reported." };

  await db.payment.create({
    data: {
      organizationId: orgId, requestId, amount: d.amount, method: d.method, reference: d.reference.toUpperCase(),
      paidOn, status: "PENDING", submittedByCustomer: true, payerName: d.payerName,
    },
  });
  const profile = await db.billingProfile.findUnique({ where: { organizationId: orgId } });
  if (profile?.email) {
    await sendMail(profile.email, `Payment reported: ${inr(d.amount)} for ${what}`,
      `${d.payerName} says they paid ${inr(d.amount)} by ${d.method === "UPI" ? "UPI" : "bank transfer"} on ${d.paidOn} for ${what}.\nReference (UTR): ${d.reference}\n\nCheck your bank statement, then confirm it here:\n${await appUrl()}/payments`).catch(() => undefined);
  }
  return { ok: Date.now(), info: "Thank you. We've told the business, and they'll confirm once the money shows in their account." };
}
