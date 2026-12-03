import Link from "next/link";
import { canAdmin, requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { qrSvg } from "@/lib/qr";
import { PrintButton } from "@/components/client-buttons";

export const metadata = { title: "My QR · Payments" };

/** A standing UPI QR for the counter: no amount, the customer types it in their UPI app. */
export default async function MyQr() {
  const s = await requireSession({ app: "payments" });
  const profile = await db.billingProfile.findUnique({ where: { organizationId: s.org.id } });
  if (!profile?.upiId) {
    return (
      <div className="card mx-auto max-w-[480px] p-[22px]">
        <h1 className="text-[28px]">Show my QR</h1>
        <p className="mt-2 text-muted">Add your UPI ID in Payment settings to get a QR code customers can scan at your counter.</p>
        {canAdmin(s.role) && <Link href="/payments/settings" className="btn-primary mt-4">Add UPI ID</Link>}
      </div>
    );
  }
  const q = new URLSearchParams({ pa: profile.upiId, pn: profile.legalName.slice(0, 50), cu: "INR" });
  const qr = await qrSvg(`upi://pay?${q.toString().replace(/\+/g, "%20")}`);
  return (
    <div className="mx-auto max-w-[420px] text-center">
      <section className="card p-6 print:border-0">
        <p className="eyebrow">Scan &amp; pay with any UPI app</p>
        <h1 className="mt-2 text-[28px]">{profile.legalName}</h1>
        <div className="mx-auto mt-5 w-64 overflow-hidden rounded-2xl bg-white p-2" role="img" aria-label={`UPI QR code for ${profile.legalName}`} dangerouslySetInnerHTML={{ __html: qr }} />
        <p className="mt-3 text-muted">UPI ID: <span className="text-ink">{profile.upiId}</span></p>
        <p className="mt-1 text-sm text-muted-2">Google Pay · PhonePe · Paytm · BharatPe · BHIM · bank apps</p>
      </section>
      <div className="mt-4 space-y-2 print:hidden">
        <PrintButton label="Print for the counter" />
        <p className="text-sm text-muted">For a fixed amount, <Link className="link" href="/payments/new">request a payment</Link> and choose UPI QR code.</p>
      </div>
    </div>
  );
}
