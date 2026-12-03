import "server-only";
import { db } from "./db";

/** Groups shown on the reconciliation screen. Cash and cheques don't go through settlement. */
export const CHANNELS = [
  { key: "upi", label: "UPI", methods: ["UPI"], settles: true },
  { key: "card", label: "Cards", methods: ["CARD"], settles: true },
  { key: "nb", label: "Net banking", methods: ["NETBANKING"], settles: true },
  { key: "bank", label: "Bank transfer", methods: ["BANK_TRANSFER"], settles: false },
  { key: "cash", label: "Cash & cheque", methods: ["CASH", "CHEQUE", "OTHER"], settles: false },
] as const;

export function parseDay(s: string | undefined): Date {
  const m = s?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** All payments on one day, with request details, oldest first. */
export async function dayPayments(orgId: string, day: Date) {
  const end = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
  return db.payment.findMany({
    where: { organizationId: orgId, paidOn: { gte: day, lt: end } },
    orderBy: [{ paidOn: "asc" }, { createdAt: "asc" }],
    include: { request: { select: { purpose: true, payerName: true, code: true } } },
  });
}
