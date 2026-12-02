import { canManage, requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/app-url";
import { date, inr } from "@/lib/format";
import { InfoForm } from "@/components/info-form";
import { CopyLink } from "@/components/client-buttons";
import { Empty, OS, PageHeader } from "@/components/ui";
import { cancelRequest, createRequest, markRequestPaid } from "../actions";
import { PAYMENT_METHODS } from "@/lib/billing";

export const metadata = { title: "Payment requests · Payments" };

const LABEL = { OPEN: "Open", PAID: "Paid", CANCELLED: "Cancelled" } as const;

export default async function Requests() {
  const s = await requireSession({ app: "payments" });
  const manage = canManage(s.role);
  const today = new Date().toISOString().slice(0, 10);
  const [requests, base] = await Promise.all([
    db.paymentRequest.findMany({ where: { organizationId: s.org.id }, orderBy: { createdAt: "desc" }, take: 100 }),
    appUrl(),
  ]);
  return (
    <>
      <PageHeader eyebrow={<><OS /> Payments</>} title="Payment requests" subtitle="Ask for a payment without an invoice, e.g. an advance, a deposit or a fee." />
      <div className={`grid grid-cols-1 gap-6 ${manage ? "lg:grid-cols-[1fr_360px]" : ""}`}>
        {requests.length ? (
          <ul className="min-w-0 space-y-3">
            {requests.map((r) => (
              <li key={r.id} className="card space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[17px] text-ink">{r.payerName} · {inr(r.amount)}</p>
                    <p className="text-sm text-muted-2">{r.purpose} · {date(r.createdAt)} · {LABEL[r.status]}</p>
                  </div>
                  {manage && r.status === "OPEN" && (
                    <form action={cancelRequest}><input type="hidden" name="id" value={r.id} /><button className="cursor-pointer text-sm text-bad hover:underline">Cancel</button></form>
                  )}
                </div>
                {r.status === "OPEN" && <CopyLink url={`${base}/pay/r/${r.token}`} />}
                {manage && r.status === "OPEN" && (
                  <details>
                    <summary className="link cursor-pointer text-sm">Record payment received</summary>
                    <InfoForm action={markRequestPaid} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <input type="hidden" name="requestId" value={r.id} />
                      <div><label className="label" htmlFor={`m-${r.id}`}>Method</label>
                        <select className="input" id={`m-${r.id}`} name="method" defaultValue="CASH">{PAYMENT_METHODS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</select></div>
                      <div><label className="label" htmlFor={`ref-${r.id}`}>UTR / reference</label><input className="input" id={`ref-${r.id}`} name="reference" /></div>
                      <div><label className="label" htmlFor={`d-${r.id}`}>Date</label><input className="input" id={`d-${r.id}`} name="paidOn" type="date" defaultValue={today} max={today} required /></div>
                      <button className="btn-primary sm:col-span-3">Mark as paid</button>
                    </InfoForm>
                  </details>
                )}
              </li>
            ))}
          </ul>
        ) : <Empty title="No payment requests yet." />}
        {manage && (
          <section className="card self-start p-[22px]" aria-labelledby="add-h">
            <h2 id="add-h" className="mb-4 text-xl">New request</h2>
            <InfoForm action={createRequest} className="space-y-3">
              <div><label className="label" htmlFor="payerName">Who is paying *</label><input className="input" id="payerName" name="payerName" required /></div>
              <div><label className="label" htmlFor="payerEmail">Their email (we&apos;ll send the link)</label><input className="input" id="payerEmail" name="payerEmail" type="email" /></div>
              <div><label className="label" htmlFor="amount">Amount (₹) *</label><input className="input" id="amount" name="amount" type="number" step="0.01" min="1" required /></div>
              <div><label className="label" htmlFor="purpose">What it&apos;s for *</label><input className="input" id="purpose" name="purpose" maxLength={80} required placeholder="e.g. Advance for March order" /></div>
              <button className="btn-primary w-full">Create request</button>
            </InfoForm>
          </section>
        )}
      </div>
    </>
  );
}
