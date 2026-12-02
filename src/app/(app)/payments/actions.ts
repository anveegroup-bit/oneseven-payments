"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, canAdmin, canManage, requireSession } from "@/lib/auth";
import { GST_STATES, isValidGstin, UPI_RE } from "@/lib/gst";
import { newToken } from "@/lib/tokens";
import { sendMail } from "@/lib/mailer";
import { appUrl } from "@/lib/app-url";
import { inr } from "@/lib/format";
import type { ActionState } from "@/components/action-form";

const fail = (e: unknown): ActionState => ({ error: e instanceof Error ? e.message : "Something went wrong." });
const opt = z.string().trim().optional().transform((v) => (v ? v : null));

async function manager() {
  const s = await requireSession({ app: "payments" });
  if (!canManage(s.role)) throw new Error("Only managers, admins and owners can do this.");
  return s;
}

// ───────────── Payment settings (who gets paid) ─────────────

const settingsSchema = z.object({
  legalName: z.string().trim().min(2, "Enter the name payers will see."),
  gstin: z.string().trim().toUpperCase().optional().transform((v) => v || null)
    .refine((v) => v === null || isValidGstin(v), "That GSTIN doesn't look right. Check all 15 characters."),
  stateCode: z.string().refine((v) => GST_STATES.some((s) => s.code === v), "Choose a state."),
  city: opt,
  email: z.string().trim().email("Enter a valid email.").optional().or(z.literal("")).transform((v) => v || null),
  phone: opt,
  upiId: z.string().trim().optional().transform((v) => v || null).refine((v) => v === null || UPI_RE.test(v), "Enter a UPI ID like business@okhdfcbank."),
  bankName: opt,
  bankAccount: opt,
  bankIfsc: z.string().trim().toUpperCase().optional().transform((v) => v || null).refine((v) => v === null || /^[A-Z]{4}0[A-Z0-9]{6}$/.test(v), "IFSC is 11 characters, like HDFC0001234."),
});

export async function saveSettings(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const s = await requireSession({ app: "payments" });
    if (!canAdmin(s.role)) return { error: "Only owners and admins can change payment settings." };
    const p = settingsSchema.safeParse(Object.fromEntries(fd));
    if (!p.success) return { error: p.error.issues[0].message };
    if (!p.data.upiId && !p.data.bankAccount) return { error: "Add a UPI ID or a bank account, so payers have a way to pay." };
    if (p.data.bankAccount && !p.data.bankIfsc) return { error: "Add the IFSC for the bank account." };
    await db.billingProfile.upsert({ where: { organizationId: s.org.id }, create: { ...p.data, organizationId: s.org.id }, update: p.data });
    await audit(s, "payments.settings", "billingProfile", s.org.id);
    revalidatePath("/payments", "layout");
    return { ok: Date.now(), info: "Payment settings saved." };
  } catch (e) { return fail(e); }
}

// ───────────── Payment requests ─────────────

const requestSchema = z.object({
  payerName: z.string().trim().min(2, "Enter who is paying."),
  payerEmail: z.string().trim().email("Enter a valid email.").optional().or(z.literal("")).transform((v) => v || null),
  amount: z.coerce.number().positive("Enter the amount.").max(1e9),
  purpose: z.string().trim().min(2, "Say what the payment is for.").max(80),
});

export async function createRequest(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const s = await manager();
    const profile = await db.billingProfile.findUnique({ where: { organizationId: s.org.id } });
    if (!profile?.upiId && !profile?.bankAccount) return { error: "Add a UPI ID or bank account in Payment settings first." };
    const p = requestSchema.safeParse(Object.fromEntries(fd));
    if (!p.success) return { error: p.error.issues[0].message };
    const r = await db.paymentRequest.create({ data: { ...p.data, organizationId: s.org.id, token: newToken(), createdById: s.user.id } });
    const link = `${await appUrl()}/pay/r/${r.token}`;
    if (r.payerEmail) {
      await sendMail(r.payerEmail, `Payment request from ${profile.legalName}: ${inr(r.amount)}`,
        `Dear ${r.payerName},\n\n${profile.legalName} has requested ${inr(r.amount)} for: ${r.purpose}.\n\nPay by UPI or bank transfer here:\n${link}\n\nRegards,\n${profile.legalName}`);
    }
    await audit(s, "request.create", "paymentRequest", r.id, { amount: p.data.amount });
    revalidatePath("/payments", "layout");
    return { ok: Date.now(), info: r.payerEmail ? `Request emailed to ${r.payerEmail}.` : "Request created. Copy its link below." };
  } catch (e) { return fail(e); }
}

export async function cancelRequest(fd: FormData) {
  const s = await manager();
  await db.paymentRequest.updateMany({ where: { id: String(fd.get("id")), organizationId: s.org.id, status: "OPEN" }, data: { status: "CANCELLED" } });
  await audit(s, "request.cancel", "paymentRequest", String(fd.get("id")));
  revalidatePath("/payments", "layout");
}

const manualSchema = z.object({
  requestId: z.string(),
  method: z.enum(["UPI", "BANK_TRANSFER", "CASH", "CHEQUE", "CARD", "OTHER"]),
  reference: opt,
  paidOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter the payment date."),
});

/** Payment received outside the payment page (cash, cheque, a transfer the payer didn't report). */
export async function markRequestPaid(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const s = await manager();
    const p = manualSchema.safeParse(Object.fromEntries(fd));
    if (!p.success) return { error: p.error.issues[0].message };
    if ((p.data.method === "UPI" || p.data.method === "BANK_TRANSFER") && !p.data.reference) return { error: "Enter the UTR / transaction reference." };
    const r = await db.paymentRequest.findFirst({ where: { id: p.data.requestId, organizationId: s.org.id, status: "OPEN" } });
    if (!r) return { error: "This request is no longer open." };
    await db.$transaction([
      db.payment.create({
        data: {
          organizationId: s.org.id, requestId: r.id, amount: r.amount, method: p.data.method, reference: p.data.reference,
          paidOn: new Date(p.data.paidOn + "T00:00:00"), status: "CONFIRMED", payerName: r.payerName, recordedById: s.user.id,
        },
      }),
      db.paymentRequest.update({ where: { id: r.id }, data: { status: "PAID" } }),
    ]);
    await audit(s, "request.paid", "paymentRequest", r.id, { method: p.data.method });
    revalidatePath("/payments", "layout");
    return { ok: Date.now(), info: `Marked as paid: ${inr(r.amount)} from ${r.payerName}.` };
  } catch (e) { return fail(e); }
}

// ───────────── Confirm payments reported by payers ─────────────

export async function reviewPayment(fd: FormData) {
  const s = await manager();
  const id = String(fd.get("paymentId"));
  const decision = fd.get("decision") === "confirm" ? "CONFIRMED" : "REJECTED";
  const p = await db.payment.findFirst({ where: { id, organizationId: s.org.id, status: "PENDING" } });
  if (!p) return;
  await db.$transaction(async (tx) => {
    await tx.payment.update({ where: { id }, data: { status: decision, reviewedById: s.user.id } });
    if (p.requestId && decision === "CONFIRMED") await tx.paymentRequest.update({ where: { id: p.requestId }, data: { status: "PAID" } });
  });
  await audit(s, decision === "CONFIRMED" ? "payment.confirm" : "payment.reject", "payment", id, { amount: Number(p.amount), reference: p.reference });
  revalidatePath("/payments", "layout");
}
