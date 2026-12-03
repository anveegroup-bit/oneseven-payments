import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { PayScreen } from "@/components/pay-screen";

export const metadata = { title: "Payment request", robots: { index: false } };

/** Older long links: send them to the short link when there is one. */
export default async function PayRequest({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const r = await db.paymentRequest.findUnique({ where: { token } });
  if (r?.code) redirect(`/p/${r.code}`);
  return <PayScreen r={r} />;
}
