import { db } from "@/lib/db";
import { qrSvg } from "@/lib/qr";
import { toPaise, upiLink } from "@/lib/gst";
import { PayPanel } from "@/components/pay-panel";

export const metadata = { title: "Payment request", robots: { index: false } };

export default async function PayRequest({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const r = await db.paymentRequest.findUnique({ where: { token } });
  const profile = r ? await db.billingProfile.findUnique({ where: { organizationId: r.organizationId } }) : null;
  if (!r || !profile) return <p className="card p-8 text-center text-lg">This payment link isn&apos;t valid. Please contact the business that sent it.</p>;
  const paise = toPaise(String(r.amount));
  const upiHref = r.status === "OPEN" && profile.upiId ? upiLink({ vpa: profile.upiId, name: profile.legalName, amountPaise: paise, note: r.purpose }) : null;
  const qr = upiHref ? await qrSvg(upiHref) : null;
  return (
    <div className="mx-auto max-w-md">
      <p className="eyebrow">Payment request from {profile.legalName}</p>
      <h1 className="mt-1 mb-5 text-[clamp(26px,3vw,36px)]">{r.purpose}</h1>
      {r.status === "OPEN" ? (
        <PayPanel profile={profile} amountDue={paise / 100} upiHref={upiHref} qr={qr} token={token} kind="request" defaultName={r.payerName} />
      ) : (
        <p role="status" className="card p-[22px] text-lg">{r.status === "PAID" ? "This request has been paid. Thank you!" : "This payment request was cancelled."}</p>
      )}
    </div>
  );
}
