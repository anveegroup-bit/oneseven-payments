import Link from "next/link";
import { canAdmin, canManage, requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { inr } from "@/lib/format";
import { PendingPayments } from "@/components/pending-payments";
import { RequestRow } from "@/components/request-row";
import { IconAutoPay, IconQr, IconReport, IconRequest } from "@/components/icons";

export const metadata = { title: "Payments" };

const TILES = [
  { href: "/payments/new", label: "Request payment", hint: "Link, QR or AutoPay", Icon: IconRequest },
  { href: "/payments/qr", label: "Show my QR", hint: "Customer scans at your counter", Icon: IconQr },
  { href: "/payments/autopay", label: "UPI AutoPay", hint: "Recurring payments", Icon: IconAutoPay },
  { href: "/payments/reports", label: "Reports", hint: "Reconciliation and settlement", Icon: IconReport },
];

export default async function PaymentsHome({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const s = await requireSession({ app: "payments" });
  const org = s.org.id;
  const { notice } = await searchParams;
  const today = new Date(new Date().setHours(0, 0, 0, 0));
  const include = { request: { select: { purpose: true, payerName: true } } };
  const [profile, collected, pending, openCount, recent] = await Promise.all([
    db.billingProfile.findUnique({ where: { organizationId: org } }),
    db.payment.aggregate({ where: { organizationId: org, status: "CONFIRMED", paidOn: { gte: today } }, _sum: { amount: true }, _count: true }),
    db.payment.findMany({ where: { organizationId: org, status: "PENDING" }, orderBy: { createdAt: "asc" }, include }),
    db.paymentRequest.count({ where: { organizationId: org, status: "OPEN" } }),
    db.paymentRequest.findMany({ where: { organizationId: org }, orderBy: { createdAt: "desc" }, take: 8 }),
  ]);
  const manage = canManage(s.role);
  const name = profile?.legalName ?? s.org.name;
  return (
    <div className="mx-auto max-w-[880px]">
      <header className="mb-5">
        <h1 className="text-[clamp(26px,3vw,34px)] leading-tight text-ink">Hi, {name}</h1>
        <p className="text-muted">Today · {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</p>
      </header>

      {notice && (
        <p role="status" className={`mb-5 rounded-[10px] border px-4 py-3 text-[15px] ${notice === "denied" ? "border-amber-300/30 bg-amber-400/10 text-amber-200" : "border-ok/30 bg-ok/10 text-ok"}`}>
          {notice === "reset" ? "Your password has been changed." : notice === "welcome" ? `Welcome to ${s.org.name}!` : "Your role doesn't have access to that page."}
        </p>
      )}
      {!profile && (
        <div role="status" className="mb-5 rounded-[14px] border border-focus/40 bg-blue/15 p-5">
          <p className="text-lg text-ink">Add your UPI ID or bank account to start collecting</p>
          <p className="mt-1 text-[15px] text-muted">Customers pay straight into it from any UPI app.</p>
          {canAdmin(s.role) ? <Link href="/payments/settings" className="btn-primary mt-4">Add payment settings</Link> : <p className="mt-3 text-sm text-muted-2">Ask an owner or admin to add them.</p>}
        </div>
      )}

      <section aria-labelledby="today-h" className="rounded-[18px] bg-gradient-to-br from-[#159a76] to-[#0c6b53] p-6 text-white shadow-[0_14px_40px_rgba(16,140,105,0.25)]">
        <h2 id="today-h" className="text-[15px] text-white/80">Collected today</h2>
        <p className="mt-1 text-[clamp(36px,6vw,48px)] leading-none font-light">{inr(collected._sum.amount ?? 0)}</p>
        <p className="mt-3 text-[15px] text-white/85">
          {collected._count} {collected._count === 1 ? "payment" : "payments"} · <Link href="/payments/requests?f=pending" className="underline-offset-2 hover:underline">{openCount} pending</Link>
        </p>
      </section>

      <nav aria-label="Actions" className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {TILES.filter((t) => manage || t.href !== "/payments/new").map(({ href, label, hint, Icon }) => (
          <Link key={href} href={href} className="tile">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-pay/15 text-ok"><Icon className="h-[22px] w-[22px]" /></span>
            <span><span className="block text-[15.5px]">{label}</span><span className="block text-[12.5px] text-muted-2">{hint}</span></span>
          </Link>
        ))}
      </nav>

      {pending.length > 0 && (
        <section className="card mt-6 p-[22px]" aria-labelledby="pend-h">
          <h2 id="pend-h" className="text-xl">Confirm payments</h2>
          <p className="mt-1 text-sm text-muted">Customers sent these UPI references. Check each one in your bank statement before confirming.</p>
          <PendingPayments rows={pending} canReview={manage} />
        </section>
      )}

      <section className="card mt-6 p-[22px]" aria-labelledby="rec-h">
        <div className="flex items-baseline justify-between">
          <h2 id="rec-h" className="text-xl">Recent</h2>
          <Link href="/payments/requests" className="link text-sm">See all</Link>
        </div>
        {recent.length ? (
          <ul className="mt-2 divide-y divide-line">{recent.map((r) => <RequestRow key={r.id} r={r} />)}</ul>
        ) : <p className="mt-3 text-muted">No payment requests yet. <Link className="link" href="/payments/new">Request your first payment</Link>.</p>}
      </section>
    </div>
  );
}
