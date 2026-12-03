import Link from "next/link";
import { canManage, requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/app-url";
import { inr } from "@/lib/format";
import { RequestRow } from "@/components/request-row";
import { AutoRefresh } from "@/components/auto-refresh";
import { Empty } from "@/components/ui";

export const metadata = { title: "Live payments · Payments" };

const FILTERS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "paid", label: "Paid" },
  { key: "cancelled", label: "Cancelled" },
] as const;
const STATUS = { pending: "OPEN", paid: "PAID", cancelled: "CANCELLED" } as const;

export default async function LivePayments({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const s = await requireSession({ app: "payments" });
  const org = s.org.id;
  const q = (await searchParams).f;
  const f = FILTERS.find((x) => x.key === q)?.key ?? "all";
  const today = new Date(new Date().setHours(0, 0, 0, 0));
  const [received, pending, requests, profile, base] = await Promise.all([
    db.payment.aggregate({ where: { organizationId: org, status: "CONFIRMED", paidOn: { gte: today } }, _sum: { amount: true } }),
    db.paymentRequest.aggregate({ where: { organizationId: org, status: "OPEN" }, _count: true, _sum: { amount: true } }),
    db.paymentRequest.findMany({ where: { organizationId: org, ...(f !== "all" ? { status: STATUS[f] } : {}) }, orderBy: { createdAt: "desc" }, take: 100 }),
    db.billingProfile.findUnique({ where: { organizationId: org } }),
    appUrl(),
  ]);
  const biz = profile?.legalName ?? s.org.name;
  const manage = canManage(s.role);
  return (
    <div className="mx-auto max-w-[880px]">
      <AutoRefresh />
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[clamp(26px,3vw,34px)] leading-tight">Payments</h1>
          <p className="flex items-center gap-2 text-muted"><span className="relative flex h-2.5 w-2.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ok opacity-60" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-ok" /></span>Live</p>
        </div>
        {manage && <Link href="/payments/new" className="btn-primary">Request payment</Link>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="card p-4"><p className="text-sm text-muted">Received today</p><p className="mt-1 text-[28px] leading-none font-light text-ok">{inr(received._sum.amount ?? 0)}</p></div>
        <div className="card p-4"><p className="text-sm text-muted">Pending</p><p className="mt-1 text-[28px] leading-none font-light">{pending._count}</p><p className="mt-1 text-sm text-muted-2">{inr(pending._sum.amount ?? 0)}</p></div>
      </div>
      <nav aria-label="Filter" className="mt-5 flex gap-2 overflow-x-auto">
        {FILTERS.map((x) => (
          <Link key={x.key} href={x.key === "all" ? "/payments/requests" : `/payments/requests?f=${x.key}`} aria-current={f === x.key ? "page" : undefined}
            className={`rounded-full border px-4 py-1.5 text-sm whitespace-nowrap ${f === x.key ? "border-focus bg-blue/25 text-ink" : "border-line text-muted hover:text-ink"}`}>{x.label}</Link>
        ))}
      </nav>
      {requests.length ? (
        <ul className="card mt-4 divide-y divide-line px-4">
          {requests.map((r) => (
            <RequestRow key={r.id} r={r} remind={manage ? { text: `Hi ${r.payerName.split(/\s+/)[0]}, a reminder that ${inr(r.amount)} for ${r.purpose} is due to ${biz}. Pay here: ${base}/p/${r.code ?? ""}` } : undefined} />
          ))}
        </ul>
      ) : <div className="mt-4"><Empty title={f === "all" ? "No payment requests yet." : "Nothing here."} /></div>}
    </div>
  );
}
