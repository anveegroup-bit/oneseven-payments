"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { demoMode, UPI_APPS } from "@/lib/pay";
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

  const payment = await db.payment.create({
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
  if (r.code) redirect(`/p/${r.code}/receipt/${payment.id}`);
  return { ok: Date.now(), info: "Thank you. We've told the business, and they'll confirm once the money shows in their account." };
}

async function ipLimit(key: string, n: number) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  return rateLimit(`${key}:${ip}`, n, 60 * 60_000).ok;
}

const CHECKOUT_METHODS = { CARD: "CARD", NETBANKING: "NETBANKING" } as const;

/**
 * Demo site only (DEMO_MODE=1): simulate paying a request with a UPI app, card or net banking.
 * No money moves; the payment is stored with demo=true and labelled as a demo everywhere.
 * On a live site the UPI app buttons open the customer's real UPI app instead, and card / net banking
 * need a payment gateway.
 */
export async function demoCheckout(_: ActionState, fd: FormData): Promise<ActionState> {
  if (!demoMode()) return { error: "This option isn't available. Pay with your UPI app instead." };
  if (!(await ipLimit("demo-checkout", 30))) return { error: "Too many attempts. Try again later." };
  const code = String(fd.get("code") ?? "");
  const via = String(fd.get("via") ?? "");
  const app = UPI_APPS.find((a) => a.key === via);
  const method = app ? "UPI" : CHECKOUT_METHODS[via as keyof typeof CHECKOUT_METHODS];
  if (!method) return { error: "Choose how you'd like to pay." };
  const r = await db.paymentRequest.findUnique({ where: { code } });
  if (!r || r.status !== "OPEN") return { error: "This payment request is no longer open." };
  const ref = `${Date.now()}`.slice(-12);
  const payment = await db.$transaction(async (tx) => {
    const p = await tx.payment.create({ data: {
      organizationId: r.organizationId, requestId: r.id, amount: r.amount, method, reference: ref, paidOn: new Date(),
      status: "CONFIRMED", submittedByCustomer: true, demo: true, payerName: r.payerName, note: app ? `Paid with ${app.name} (demo)` : "Demo checkout",
    } });
    await tx.paymentRequest.update({ where: { id: r.id }, data: { status: "PAID" } });
    return p;
  });
  redirect(`/p/${code}/receipt/${payment.id}`);
}

/** Demo site only: the customer approves an AutoPay mandate. Live, approval happens in their UPI app via the gateway. */
export async function approveMandate(_: ActionState, fd: FormData): Promise<ActionState> {
  if (!demoMode()) return { error: "UPI AutoPay isn't switched on for this business yet. Please contact them directly." };
  if (!(await ipLimit("demo-mandate", 30))) return { error: "Too many attempts. Try again later." };
  const code = String(fd.get("code") ?? "");
  const app = UPI_APPS.find((a) => a.key === fd.get("app"));
  if (!app) return { error: "Choose your UPI app." };
  if (fd.get("agree") !== "on") return { error: "Please agree to the payment terms first." };
  const m = await db.mandate.findUnique({ where: { code } });
  if (!m || m.status !== "REQUESTED") return { error: "This AutoPay request is no longer open." };
  await db.mandate.update({ where: { id: m.id }, data: { status: "ACTIVE", upiApp: app.key, approvedAt: new Date(), demo: true } });
  redirect(`/p/a/${code}?done=1`);
}
