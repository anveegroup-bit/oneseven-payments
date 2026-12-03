import "server-only";
import { db } from "@/lib/db";
import { qrSvg } from "@/lib/qr";
import { toPaise, upiLink } from "@/lib/gst";
import { inr } from "@/lib/format";
import { appIntent, demoMode, UPI_APPS } from "@/lib/pay";
import { AppBadge, DemoCheckout } from "./checkout";
import { ReportPaymentForm } from "./report-payment";

type Req = Awaited<ReturnType<typeof db.paymentRequest.findUnique>>;

/** The customer's payment page (short link /p/{code}; also used by the older /pay/r/{token} links). */
export async function PayScreen({ r }: { r: Req }) {
  const profile = r ? await db.billingProfile.findUnique({ where: { organizationId: r.organizationId } }) : null;
  if (!r || !profile) return <p className="card mx-auto max-w-md p-8 text-center text-lg">This payment link isn&apos;t valid. Please contact the business that sent it.</p>;
  const amount = inr(r.amount);
  if (r.status !== "OPEN") {
    return (
      <div className="card mx-auto max-w-md p-8 text-center">
        <p className="text-sm text-muted">{profile.legalName}</p>
        <p role="status" className="mt-2 text-xl">{r.status === "PAID" ? `${amount} has been paid. Thank you!` : "This payment request was cancelled."}</p>
      </div>
    );
  }
  const upiHref = profile.upiId ? upiLink({ vpa: profile.upiId, name: profile.legalName, amountPaise: toPaise(String(r.amount)), note: r.purpose, ref: r.code ?? undefined }) : null;
  const qr = upiHref ? await qrSvg(upiHref) : null;
  const demo = demoMode() && !!r.code;
  return (
    <div className="mx-auto max-w-md space-y-4">
      <section className="card p-[22px] text-center" aria-labelledby="amt">
        <p className="text-muted">Paying <span className="text-ink">{profile.legalName}</span></p>
        <p id="amt" className="mt-1 text-[44px] leading-none font-light">{amount}</p>
        <p className="mt-2 text-ink-2">{r.purpose}</p>
      </section>

      {demo ? (
        <section className="card p-[22px]" aria-label="Choose how to pay"><DemoCheckout code={r.code!} amountLabel={amount} /></section>
      ) : upiHref && (
        <section className="card p-[22px]" aria-labelledby="upi-h">
          <h2 id="upi-h" className="mb-3 text-sm text-muted">Pay using UPI app</h2>
          <div className="grid grid-cols-2 gap-2.5">
            {UPI_APPS.map((a) => (
              <a key={a.key} href={appIntent(upiHref, a.scheme)} className="choice p-3"><AppBadge k={a.key} name={a.name} /><span className="text-[15px] text-ink">{a.name}</span></a>
            ))}
          </div>
          <a href={upiHref} className="btn-primary mt-3 w-full">Pay {amount} with any UPI app</a>
          {qr && (
            <details className="mt-4">
              <summary className="link cursor-pointer text-sm">On a computer? Scan the QR with your phone</summary>
              <div className="mx-auto mt-3 w-56 overflow-hidden rounded-xl bg-white p-2" role="img" aria-label={`UPI QR code to pay ${amount}`} dangerouslySetInnerHTML={{ __html: qr }} />
              <p className="mt-2 text-center text-sm text-muted">UPI ID: <span className="text-ink">{profile.upiId}</span></p>
            </details>
          )}
        </section>
      )}

      {!demo && profile.bankAccount && (
        <details className="card p-[22px]">
          <summary className="cursor-pointer text-ink">Pay by bank transfer (NEFT / IMPS / RTGS)</summary>
          <dl className="mt-3 grid grid-cols-[110px_1fr] gap-y-1 text-[15px]">
            <dt className="text-muted">Account name</dt><dd>{profile.legalName}</dd>
            <dt className="text-muted">Account no.</dt><dd className="tracking-wide">{profile.bankAccount}</dd>
            <dt className="text-muted">IFSC</dt><dd>{profile.bankIfsc}</dd>
            {profile.bankName && <><dt className="text-muted">Bank</dt><dd>{profile.bankName}</dd></>}
          </dl>
        </details>
      )}

      <details className="card p-[22px]" open={!demo && !upiHref}>
        <summary className="cursor-pointer text-ink">Already paid? Send the UPI reference</summary>
        <p className="mt-2 mb-3 text-sm text-muted">You&apos;ll find it as UTR or UPI Ref. No. in your UPI app. The business confirms it against their bank statement.</p>
        <ReportPaymentForm token={r.token} kind="request" amount={Number(r.amount)} defaultName={r.payerName} />
      </details>
    </div>
  );
}
