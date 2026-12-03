import Link from "next/link";
import { notFound } from "next/navigation";
import { canManage, requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/app-url";
import { qrSvg } from "@/lib/qr";
import { toPaise, upiLink } from "@/lib/gst";
import { PAYMENT_METHODS, methodLabel } from "@/lib/billing";
import { date, dateTime, inr } from "@/lib/format";
import { formatMobile, smsLink, whatsappLink } from "@/lib/pay";
import { InfoForm } from "@/components/info-form";
import { CopyLink } from "@/components/client-buttons";
import { StatusChip } from "@/components/request-row";
import { RemindButton } from "@/components/remind-button";
import { IconCheck, IconSms, IconWhatsApp } from "@/components/icons";
import { cancelRequest, markRequestPaid } from "../../actions";

export const metadata = { title: "Payment request · Payments" };

export default async function RequestDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const s = await requireSession({ app: "payments" });
  const r = await db.paymentRequest.findFirst({ where: { id, organizationId: s.org.id }, include: { payments: { orderBy: { createdAt: "desc" } } } });
  if (!r) notFound();
  const [profile, base] = await Promise.all([db.billingProfile.findUnique({ where: { organizationId: s.org.id } }), appUrl()]);
  const biz = profile?.legalName ?? s.org.name;
  const link = r.code ? `${base}/p/${r.code}` : `${base}/pay/r/${r.token}`;
  const shortLink = link.replace(/^https?:\/\//, "");
  const first = r.payerName.split(/\s+/)[0];
  const message = `Hi ${first}, please pay ${inr(r.amount)} to ${biz}${r.purpose !== "Payment" ? ` for ${r.purpose}` : ""}. Pay securely here: ${link}`;
  const open = r.status === "OPEN";
  // QR mode: the UPI QR itself (any UPI app scans it at the counter). Link mode: a QR of the payment link.
  const upiHref = open && profile?.upiId ? upiLink({ vpa: profile.upiId, name: biz, amountPaise: toPaise(String(r.amount)), note: r.purpose, ref: r.code ?? undefined }) : null;
  const qr = open ? await qrSvg(r.mode === "QR" && upiHref ? upiHref : link) : null;
  const manage = canManage(s.role);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="mx-auto max-w-[520px]">
      <p className="mb-2 text-sm text-muted"><Link href="/payments/requests" className="hover:text-ink">Live payments</Link> <span aria-hidden="true" className="px-1 text-muted-2">/</span> {r.payerName}</p>

      <section className="card p-[22px] text-center" aria-labelledby="ready-h">
        {open && sp.new ? (
          <h1 id="ready-h" className="flex items-center justify-center gap-2 text-[28px]"><span className="grid h-8 w-8 place-items-center rounded-full bg-pay text-white"><IconCheck className="h-5 w-5" /></span>{r.mode === "QR" ? "QR ready" : "Link ready"}</h1>
        ) : (
          <h1 id="ready-h" className="text-[28px]">{r.payerName}</h1>
        )}
        <p className="mt-1 text-muted">{inr(r.amount)} {open && sp.new ? `for ${r.payerName}` : ""} · {r.purpose}</p>
        <div className="mt-2 flex justify-center"><StatusChip status={r.status} /></div>

        {qr && (
          <>
            <div className="mx-auto mt-5 w-60 overflow-hidden rounded-2xl bg-white p-2" role="img"
              aria-label={r.mode === "QR" ? `UPI QR code for ${inr(r.amount)}` : "QR code of the payment link"} dangerouslySetInnerHTML={{ __html: qr }} />
            <p className="mt-2 text-sm text-muted">{r.mode === "QR" ? "Show this to the customer. Any UPI app can scan it." : "Customer can also scan this to open the payment page."}</p>
          </>
        )}

        {open && (
          <>
            <p className="mt-5 text-sm text-muted">Short link</p>
            <a href={link} target="_blank" rel="noopener" className="link text-lg break-all" data-testid="short-link">{shortLink}</a>
            <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <a className="btn-primary" href={whatsappLink(r.payerPhone, message)} target="_blank" rel="noopener"><IconWhatsApp className="h-5 w-5" />Share on WhatsApp</a>
              <a className="btn-secondary" href={smsLink(r.payerPhone, message)}><IconSms className="h-5 w-5" />Send by SMS</a>
            </div>
            <div className="mt-4 text-left"><CopyLink url={link} /></div>
          </>
        )}
      </section>

      <section className="card mt-5 p-[22px]" aria-labelledby="d-h">
        <h2 id="d-h" className="sr-only">Details</h2>
        <dl className="grid grid-cols-[120px_1fr] gap-y-2 text-[15px]">
          <dt className="text-muted">Customer</dt><dd className="text-ink">{r.payerName}</dd>
          {r.payerPhone && <><dt className="text-muted">Mobile</dt><dd className="text-ink">{formatMobile(r.payerPhone)}</dd></>}
          {r.payerEmail && <><dt className="text-muted">Email</dt><dd className="truncate text-ink">{r.payerEmail}</dd></>}
          <dt className="text-muted">Created</dt><dd className="text-ink">{dateTime(r.createdAt)}</dd>
          {r.reminders > 0 && <><dt className="text-muted">Reminders</dt><dd className="text-ink">{r.reminders} · last {dateTime(r.remindedAt!)}</dd></>}
        </dl>
        {r.payments.length > 0 && (
          <ul className="mt-4 divide-y divide-line border-t border-line">
            {r.payments.map((p) => (
              <li key={p.id} className="flex justify-between gap-3 py-2.5 text-[15px]">
                <span className="min-w-0 text-ink-2">{methodLabel(p.method)}{p.reference ? ` · ${p.reference}` : ""} · {date(p.paidOn)}{p.demo ? " · demo" : ""}</span>
                <span className="flex-none">{inr(p.amount)} <span className={p.status === "CONFIRMED" ? "chip-ok" : p.status === "PENDING" ? "chip-wait" : "chip-bad"}>{p.status === "CONFIRMED" ? "Paid" : p.status === "PENDING" ? "To confirm" : "Rejected"}</span></span>
              </li>
            ))}
          </ul>
        )}
        {manage && open && (
          <div className="mt-5 space-y-4 border-t border-line pt-4">
            <div className="flex flex-wrap items-center gap-3">
              <RemindButton id={r.id} name={r.payerName} phone={r.payerPhone} text={`Reminder: ${message}`} />
              <form action={cancelRequest}><input type="hidden" name="id" value={r.id} /><button className="cursor-pointer text-sm text-bad hover:underline">Cancel request</button></form>
            </div>
            <details>
              <summary className="link cursor-pointer text-sm">Record payment received (cash, cheque, bank transfer)</summary>
              <InfoForm action={markRequestPaid} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input type="hidden" name="requestId" value={r.id} />
                <div><label className="label" htmlFor="method">Method</label>
                  <select className="input" id="method" name="method" defaultValue="CASH">{PAYMENT_METHODS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</select></div>
                <div><label className="label" htmlFor="reference">UTR / reference</label><input className="input" id="reference" name="reference" /></div>
                <div><label className="label" htmlFor="paidOn">Date</label><input className="input" id="paidOn" name="paidOn" type="date" defaultValue={today} max={today} required /></div>
                <button className="btn-primary sm:col-span-3">Mark as paid</button>
              </InfoForm>
            </details>
          </div>
        )}
      </section>
    </div>
  );
}
