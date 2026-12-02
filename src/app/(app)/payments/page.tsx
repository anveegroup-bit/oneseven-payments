import Link from "next/link";
import { canAdmin, canManage, requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { methodLabel } from "@/lib/billing";
import { date, inr } from "@/lib/format";
import { PendingPayments } from "@/components/pending-payments";
import { OS, PageHeader, Stat } from "@/components/ui";

export const metadata = { title: "Payments" };

export default async function PaymentsHome({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const s = await requireSession({ app: "payments" });
  const org = s.org.id;
  const { notice } = await searchParams;
  const profile = await db.billingProfile.findUnique({ where: { organizationId: org } });
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const include = { request: { select: { purpose: true, payerName: true } } };
  const [pending, recent, month, byMethod, openReq] = await Promise.all([
    db.payment.findMany({ where: { organizationId: org, status: "PENDING" }, orderBy: { createdAt: "asc" }, include }),
    db.payment.findMany({ where: { organizationId: org, status: "CONFIRMED" }, orderBy: [{ paidOn: "desc" }, { createdAt: "desc" }], take: 15, include }),
    db.payment.aggregate({ where: { organizationId: org, status: "CONFIRMED", paidOn: { gte: monthStart } }, _sum: { amount: true }, _count: true }),
    db.payment.groupBy({ by: ["method"], where: { organizationId: org, status: "CONFIRMED", paidOn: { gte: monthStart } }, _sum: { amount: true }, orderBy: { _sum: { amount: "desc" } } }),
    db.paymentRequest.aggregate({ where: { organizationId: org, status: "OPEN" }, _sum: { amount: true }, _count: true }),
  ]);
  const total = Number(month._sum.amount ?? 0);
  return (
    <>
      <PageHeader
        eyebrow={<><OS /> Payments</>}
        title="Collections"
        subtitle="Money received through your payment links."
        actions={canManage(s.role) ? <Link href="/payments/requests" className="btn-primary">Request a payment</Link> : undefined}
      />
      {notice && (
        <p role="status" className={`mb-6 rounded-[10px] border px-4 py-3 text-[15px] ${notice === "denied" ? "border-amber-300/30 bg-amber-400/10 text-amber-200" : "border-ok/30 bg-ok/10 text-ok"}`}>
          {notice === "reset" ? "Your password has been changed." : notice === "welcome" ? `Welcome to ${s.org.name}!` : "Your role doesn't have access to that page."}
        </p>
      )}
      {!profile && (
        <div role="status" className="mb-6 rounded-[14px] border border-focus/40 bg-blue/15 p-5">
          <p className="text-lg text-ink">Add your UPI ID or bank account to start collecting</p>
          <p className="mt-1 text-[15px] text-muted">Payers see these on every payment page, with a UPI QR code any UPI app can scan.</p>
          {canAdmin(s.role) ? <Link href="/payments/settings" className="btn-primary mt-4">Add payment settings</Link> : <p className="mt-3 text-sm text-muted-2">Ask an owner or admin to add them.</p>}
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat label="Collected this month" value={inr(total, { compact: true })} hint={`${month._count} payments`} />
        <Stat label="Waiting for you to confirm" value={String(pending.length)} hint={inr(pending.reduce((n, p) => n + Number(p.amount), 0))} />
        <Stat label="Open payment requests" value={String(openReq._count)} hint={inr(openReq._sum.amount ?? 0)} />
      </div>

      <section className="card mt-6 p-[22px]" aria-labelledby="pend-h">
        <h2 id="pend-h" className="text-xl">Confirm payments</h2>
        <p className="mt-1 text-sm text-muted">People who paid by UPI or bank transfer sent these references. Check each one in your bank statement before confirming.</p>
        {pending.length ? <PendingPayments rows={pending} canReview={canManage(s.role)} /> : <p className="mt-3 text-muted">Nothing waiting.</p>}
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
        <section className="card min-w-0 p-[22px]" aria-labelledby="rec-h">
          <h2 id="rec-h" className="text-xl">Recent payments</h2>
          {recent.length ? (
            <ul className="mt-2 divide-y divide-line">
              {recent.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-ink">{p.payerName ?? p.request?.payerName ?? "—"}</p>
                    <p className="truncate text-sm text-muted-2">
                      {date(p.paidOn)} · {methodLabel(p.method)}{p.reference ? ` · ${p.reference}` : ""} · {p.request?.purpose}
                    </p>
                  </div>
                  <span className="whitespace-nowrap text-ink">{inr(p.amount)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-muted">No payments yet.</p>}
        </section>
        <section className="card self-start p-[22px]" aria-labelledby="m-h">
          <h2 id="m-h" className="text-xl">This month by method</h2>
          <ul className="mt-4 space-y-3">
            {byMethod.length ? byMethod.map((r) => (
              <li key={r.method}>
                <div className="flex justify-between text-sm"><span className="text-ink-2">{methodLabel(r.method)}</span><span>{inr(r._sum.amount ?? 0)}</span></div>
                <span className="mt-1.5 block h-2 rounded-full bg-line"><span className="block h-2 rounded-full bg-focus" style={{ width: `${total ? (Number(r._sum.amount) / total) * 100 : 0}%` }} /></span>
              </li>
            )) : <li className="text-muted">No payments this month.</li>}
          </ul>
        </section>
      </div>
    </>
  );
}
