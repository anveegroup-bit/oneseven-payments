import Link from "next/link";
import { canManage, requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { inr } from "@/lib/format";
import { Empty } from "@/components/ui";
import { MandateChip } from "@/components/mandate-bits";

export const metadata = { title: "UPI AutoPay · Payments" };

export default async function AutoPayList() {
  const s = await requireSession({ app: "payments" });
  const mandates = await db.mandate.findMany({
    where: { organizationId: s.org.id }, orderBy: { createdAt: "desc" }, take: 100,
    include: { debits: { select: { status: true, amount: true } } },
  });
  return (
    <div className="mx-auto max-w-[880px]">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[clamp(26px,3vw,34px)] leading-tight">UPI AutoPay</h1>
          <p className="text-muted">Customers approve once with their UPI PIN. Every instalment is then collected automatically.</p>
        </div>
        {canManage(s.role) && <Link href="/payments/autopay/new" className="btn-primary">New AutoPay</Link>}
      </div>
      {mandates.length ? (
        <ul className="card divide-y divide-line px-4">
          {mandates.map((m) => {
            const got = m.debits.filter((d) => d.status === "COLLECTED");
            return (
              <li key={m.id}>
                <Link href={`/payments/autopay/${m.id}`} className="flex items-center gap-3 py-3.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-ink">{m.customerName}</span>
                    <span className="block truncate text-sm text-muted-2">{m.instalments} × {inr(m.amount)}, {m.frequency === "MONTHLY" ? "monthly" : "weekly"}{m.purpose ? ` · ${m.purpose}` : ""}</span>
                  </span>
                  <span className="flex flex-none flex-col items-end gap-1">
                    <span className="text-ink">{inr(got.reduce((n, d) => n + Number(d.amount), 0))} <span className="text-sm text-muted-2">of {inr(Number(m.amount) * m.instalments)}</span></span>
                    <MandateChip status={m.status} />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : <Empty title="No AutoPay mandates yet.">Use AutoPay for EMIs, subscriptions, rent or fees paid in instalments.</Empty>}
    </div>
  );
}
