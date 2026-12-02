import { stateName } from "@/lib/gst";
import { ReportPaymentForm } from "./report-payment";
import type { BillingProfile } from "@prisma/client";

/** UPI QR + bank details + "I've paid" form, shared by invoice and request payment pages. */
export function PayPanel({
  profile, amountDue, upiHref, qr, token, kind, defaultName,
}: {
  profile: BillingProfile; amountDue: number; upiHref: string | null; qr: string | null;
  token: string; kind: "request"; defaultName: string;
}) {
  return (
    <div className="space-y-5">
      <section className="card p-[22px]" aria-labelledby="pay-h">
        <p className="eyebrow">Amount due</p>
        <p id="pay-h" className="mt-1 text-[40px] leading-none font-light">{amountDue.toLocaleString("en-IN", { style: "currency", currency: "INR" })}</p>
        <p className="mt-2 text-sm text-muted">to {profile.legalName}{profile.city ? `, ${profile.city}` : ""}{profile.stateCode ? ` (${stateName(profile.stateCode)})` : ""}</p>
        {qr && upiHref && (
          <div className="mt-5">
            <h2 className="text-lg">Pay by UPI</h2>
            <p className="text-sm text-muted">Scan with any UPI app (GPay, PhonePe, Paytm, BHIM or your bank&apos;s app).</p>
            <div className="mx-auto mt-3 w-56 overflow-hidden rounded-xl bg-white p-2" role="img" aria-label={`UPI QR code to pay ${profile.legalName}`} dangerouslySetInnerHTML={{ __html: qr }} />
            <p className="mt-2 text-center text-sm text-muted">UPI ID: <span className="text-ink">{profile.upiId}</span></p>
            <a href={upiHref} className="btn-primary mt-3 w-full sm:hidden">Open UPI app</a>
          </div>
        )}
        {profile.bankAccount && (
          <div className="mt-5 border-t border-line pt-4">
            <h2 className="text-lg">Or bank transfer (NEFT / IMPS / RTGS)</h2>
            <dl className="mt-2 grid grid-cols-[110px_1fr] gap-y-1 text-[15px]">
              <dt className="text-muted">Account name</dt><dd>{profile.legalName}</dd>
              <dt className="text-muted">Account no.</dt><dd className="tracking-wide">{profile.bankAccount}</dd>
              <dt className="text-muted">IFSC</dt><dd>{profile.bankIfsc}</dd>
              {profile.bankName && <><dt className="text-muted">Bank</dt><dd>{profile.bankName}</dd></>}
            </dl>
          </div>
        )}
      </section>
      <section className="card p-[22px]" aria-labelledby="rep-h">
        <h2 id="rep-h" className="text-lg">Already paid?</h2>
        <p className="mb-3 text-sm text-muted">Send the transaction reference so the business can match your payment. You&apos;ll find it as UTR or UPI Ref. No. in your app.</p>
        <ReportPaymentForm token={token} kind={kind} amount={amountDue} defaultName={defaultName} />
      </section>
    </div>
  );
}
