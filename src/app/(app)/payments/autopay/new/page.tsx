import { redirect } from "next/navigation";
import { canManage, requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { maskAccount } from "@/lib/pay";
import { AutoPayForm } from "@/components/autopay-form";

export const metadata = { title: "New UPI AutoPay · Payments" };

export default async function NewAutoPay({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await requireSession({ app: "payments" });
  if (!canManage(s.role)) redirect("/payments?notice=denied");
  const [sp, profile] = await Promise.all([searchParams, db.billingProfile.findUnique({ where: { organizationId: s.org.id } })]);
  const settlesTo = profile?.bankAccount ? `${profile.bankName ?? "Bank"} ${maskAccount(profile.bankAccount)}` : profile?.upiId ?? "—";
  return <AutoPayForm settlesTo={settlesTo} initial={{ customerName: sp.name ?? "", customerPhone: sp.phone ?? "", amount: sp.amount ?? "", purpose: sp.purpose ?? "" }} />;
}
