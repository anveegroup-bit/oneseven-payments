"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, canAdmin, canManage, requireSession } from "@/lib/auth";
import { GST_STATES, isValidGstin, UPI_RE } from "@/lib/gst";
import { newToken } from "@/lib/tokens";
import { sendMail } from "@/lib/mailer";
import { appUrl } from "@/lib/app-url";
import { inr } from "@/lib/format";
import { demoMode, mandateSchedule, normalizeMobile, shortCode } from "@/lib/pay";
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
  payerName: z.string().trim().min(2, "Enter the customer's name.").max(120),
  payerPhone: z.string().trim().optional().transform((v) => (v ? normalizeMobile(v) ?? "bad" : null))
    .refine((v) => v !== "bad", "Enter a 10-digit mobile number."),
  payerEmail: z.string().trim().email("Enter a valid email.").optional().or(z.literal("")).transform((v) => v || null),
  amount: z.coerce.number({ message: "Enter the amount." }).positive("Enter the amount.").max(1e9),
  purpose: z.string().trim().max(80).optional().transform((v) => v || "Payment"),
  mode: z.enum(["LINK", "QR"]).default("LINK"),
});

/** A unique short-link code (retries on the rare collision). */
async function freshCode(taken: (code: string) => Promise<boolean>) {
  for (let i = 0; i < 8; i++) {
    const c = shortCode();
    if (!(await taken(c))) return c;
  }
  throw new Error("Couldn't create a short link. Try again.");
}

export async function createRequest(_: ActionState, fd: FormData): Promise<ActionState> {
  let id: string;
  try {
    const s = await manager();
    const profile = await db.billingProfile.findUnique({ where: { organizationId: s.org.id } });
    if (!profile?.upiId && !profile?.bankAccount) return { error: "Add a UPI ID or bank account in Payment settings first." };
    const p = requestSchema.safeParse(Object.fromEntries(fd));
    if (!p.success) return { error: p.error.issues[0].message };
    if (p.data.mode === "LINK" && !p.data.payerPhone && !p.data.payerEmail) return { error: "Enter the customer's mobile number, so you can send them the link." };
    const code = await freshCode(async (c) => !!(await db.paymentRequest.findUnique({ where: { code: c } })));
    const r = await db.paymentRequest.create({ data: { ...p.data, organizationId: s.org.id, token: newToken(), code, createdById: s.user.id } });
    if (r.payerEmail) {
      const link = `${await appUrl()}/p/${r.code}`;
      await sendMail(r.payerEmail, `Payment request from ${profile.legalName}: ${inr(r.amount)}`,
        `Dear ${r.payerName},\n\n${profile.legalName} has requested ${inr(r.amount)} for: ${r.purpose}.\n\nPay with any UPI app here:\n${link}\n\nRegards,\n${profile.legalName}`);
    }
    await audit(s, "request.create", "paymentRequest", r.id, { amount: p.data.amount, mode: p.data.mode });
    revalidatePath("/payments", "layout");
    id = r.id;
  } catch (e) { return fail(e); }
  redirect(`/payments/requests/${id}?new=1`);
}

/** Log a reminder. The WhatsApp message itself is sent from the user's phone (wa.me link); email goes out from here. */
export async function remindRequest(id: string): Promise<{ error?: string; info?: string }> {
  try {
    const s = await manager();
    const r = await db.paymentRequest.findFirst({ where: { id, organizationId: s.org.id, status: "OPEN" } });
    if (!r) return { error: "This request is no longer open." };
    await db.paymentRequest.update({ where: { id }, data: { remindedAt: new Date(), reminders: { increment: 1 } } });
    if (r.payerEmail) {
      const profile = await db.billingProfile.findUnique({ where: { organizationId: s.org.id } });
      await sendMail(r.payerEmail, `Reminder: ${inr(r.amount)} due to ${profile?.legalName ?? s.org.name}`,
        `Dear ${r.payerName},\n\nA gentle reminder that ${inr(r.amount)} for ${r.purpose} is still due.\n\nPay here:\n${await appUrl()}/p/${r.code}\n\nThank you.`).catch(() => undefined);
    }
    await audit(s, "request.remind", "paymentRequest", id);
    revalidatePath("/payments", "layout");
    return { info: `Reminder sent to ${r.payerName}` };
  } catch (e) { return { error: e instanceof Error ? e.message : "Something went wrong." }; }
}

export async function cancelRequest(fd: FormData) {
  const s = await manager();
  await db.paymentRequest.updateMany({ where: { id: String(fd.get("id")), organizationId: s.org.id, status: "OPEN" }, data: { status: "CANCELLED" } });
  await audit(s, "request.cancel", "paymentRequest", String(fd.get("id")));
  revalidatePath("/payments", "layout");
}

// ───────────── UPI AutoPay ─────────────

const mandateSchema = z.object({
  customerName: z.string().trim().min(2, "Enter the customer's name.").max(120),
  customerPhone: z.string().trim().transform((v) => normalizeMobile(v) ?? "").refine((v) => v !== "", "Enter a 10-digit mobile number."),
  amount: z.coerce.number({ message: "Enter the amount per instalment." }).positive("Enter the amount per instalment.").max(15000, "UPI AutoPay allows up to ₹15,000 per debit without an extra PIN."),
  frequency: z.enum(["MONTHLY", "WEEKLY"]),
  instalments: z.coerce.number().int().min(2, "At least 2 instalments.").max(60, "At most 60 instalments."),
  firstDebit: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the first debit date."),
  purpose: z.string().trim().max(80).optional().transform((v) => v || null),
});

export async function createMandate(_: ActionState, fd: FormData): Promise<ActionState> {
  let id: string;
  try {
    const s = await manager();
    const profile = await db.billingProfile.findUnique({ where: { organizationId: s.org.id } });
    if (!profile?.bankAccount && !profile?.upiId) return { error: "Add your bank account in Payment settings first." };
    const p = mandateSchema.safeParse(Object.fromEntries(fd));
    if (!p.success) return { error: p.error.issues[0].message };
    const [y, m, d] = p.data.firstDebit.split("-").map(Number);
    const first = new Date(y, m - 1, d);
    const today = new Date(new Date().setHours(0, 0, 0, 0));
    if (first < today) return { error: "The first debit date can't be in the past." };
    const code = await freshCode(async (c) => !!(await db.mandate.findUnique({ where: { code: c } })));
    const dates = mandateSchedule(first, p.data.frequency, p.data.instalments);
    const mandate = await db.mandate.create({
      data: {
        ...p.data, firstDebit: first, code, organizationId: s.org.id, createdById: s.user.id,
        debits: { create: dates.map((dueOn, i) => ({ seq: i + 1, dueOn, amount: p.data.amount })) },
      },
    });
    await audit(s, "mandate.create", "mandate", mandate.id, { amount: p.data.amount, instalments: p.data.instalments });
    revalidatePath("/payments", "layout");
    id = mandate.id;
  } catch (e) { return fail(e); }
  redirect(`/payments/autopay/${id}?new=1`);
}

export async function cancelMandate(fd: FormData) {
  const s = await manager();
  const id = String(fd.get("id"));
  await db.mandate.updateMany({ where: { id, organizationId: s.org.id, status: { in: ["REQUESTED", "ACTIVE"] } }, data: { status: "CANCELLED" } });
  await audit(s, "mandate.cancel", "mandate", id);
  revalidatePath("/payments", "layout");
}

/**
 * Demo site only: collect instalments that are due on active demo mandates.
 * With a live payment gateway, the gateway debits on schedule and tells us by webhook instead.
 */
export async function collectDueDebits(fd: FormData) {
  const s = await manager();
  if (!demoMode()) return;
  const id = String(fd.get("id"));
  const m = await db.mandate.findFirst({ where: { id, organizationId: s.org.id, status: "ACTIVE", demo: true }, include: { debits: true } });
  if (!m) return;
  const now = new Date();
  const due = m.debits.filter((d) => d.status === "SCHEDULED" && d.dueOn <= now);
  await db.$transaction(async (tx) => {
    for (const d of due) {
      const reference = `DEMO${Date.now().toString().slice(-8)}${d.seq}`;
      await tx.mandateDebit.update({ where: { id: d.id }, data: { status: "COLLECTED", collectedAt: now, reference } });
      await tx.payment.create({ data: {
        organizationId: s.org.id, amount: d.amount, method: "UPI", reference, paidOn: now, status: "CONFIRMED", demo: true,
        payerName: m.customerName, note: `UPI AutoPay instalment ${d.seq} of ${m.instalments}`,
      } });
    }
    const left = m.debits.filter((d) => d.status === "SCHEDULED").length - due.length;
    if (left === 0) await tx.mandate.update({ where: { id }, data: { status: "COMPLETED" } });
  });
  await audit(s, "mandate.collect", "mandate", id, { count: due.length });
  revalidatePath("/payments", "layout");
}

const manualSchema = z.object({
  requestId: z.string(),
  method: z.enum(["UPI", "BANK_TRANSFER", "CASH", "CHEQUE", "CARD", "NETBANKING", "OTHER"]),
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
