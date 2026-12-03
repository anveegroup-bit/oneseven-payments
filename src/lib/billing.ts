import "server-only";
import { db } from "./db";

export async function paymentProfile(orgId: string) {
  return db.billingProfile.findUnique({ where: { organizationId: orgId } });
}

export const PAYMENT_METHODS = [
  { key: "UPI", label: "UPI" },
  { key: "BANK_TRANSFER", label: "Bank transfer (NEFT/RTGS/IMPS)" },
  { key: "CASH", label: "Cash" },
  { key: "CHEQUE", label: "Cheque" },
  { key: "CARD", label: "Card" },
  { key: "NETBANKING", label: "Net banking" },
  { key: "OTHER", label: "Other" },
] as const;
export const methodLabel = (m: string) => PAYMENT_METHODS.find((x) => x.key === m)?.label ?? m;
