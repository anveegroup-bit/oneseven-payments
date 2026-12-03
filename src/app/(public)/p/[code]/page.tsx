import { db } from "@/lib/db";
import { PayScreen } from "@/components/pay-screen";

export const metadata = { title: "Pay", robots: { index: false } };

export default async function CustomerPay({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const r = await db.paymentRequest.findUnique({ where: { code } });
  return <PayScreen r={r} />;
}
