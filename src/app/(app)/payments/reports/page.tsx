import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { inr } from "@/lib/format";
import { maskAccount, nextBusinessDay } from "@/lib/pay";
import { methodLabel } from "@/lib/billing";
import { CHANNELS, dayPayments, isoDay, parseDay } from "@/lib/recon";

export const metadata = { title: "Reconciliation · Payments" };

export default async function Reconciliation({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  const s = await requireSession({ app: "payments" });
  const day = parseDay((await searchParams).d);
  const todayIso = isoDay(new Date());
  const isToday = isoDay(day) === todayIso;
  const prev = isoDay(new Date(day.getFullYear(), day.getMonth(), day.getDate() - 1));
  const next = isoDay(new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1));
  const [rows, profile, lastDay] = await Promise.all([
    dayPayments(s.org.id, day),
    db.billingProfile.findUnique({ where: { organizationId: s.org.id } }),
    db.payment.findFirst({ where: { organizationId: s.org.id, status: "CONFIRMED", paidOn: { lt: day } }, orderBy: { paidOn: "desc" }, select: { paidOn: true } }),
  ]);
  const matched = rows.filter((p) => p.status === "CONFIRMED");
  const toCheck = rows.filter((p) => p.status === "PENDING");
  const mismatched = rows.filter((p) => p.status === "REJECTED");
  const total = matched.length + toCheck.length;
  const by = CHANNELS.map((c) => ({ ...c, amount: matched.filter((p) => (c.methods as readonly string[]).includes(p.method)).reduce((n, p) => n + Number(p.amount), 0) }));
  const settle = by.filter((c) => c.settles).reduce((n, c) => n + c.amount, 0);
  const settleOn = nextBusinessDay(day);
  const tomorrow = isoDay(new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate() + 1));
  const settleLabel = isoDay(settleOn) === tomorrow ? "Tomorrow" : settleOn.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
  const label = isToday ? "Today" : day.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="mx-auto max-w-[620px]">
      <div className="mb-5 flex items-end justify-between gap-3">
        <div>
          <h1 className="text-[clamp(26px,3vw,34px)] leading-tight">Reconciliation</h1>
          <p className="text-muted">{label}</p>
        </div>
        <nav aria-label="Day" className="flex gap-2">
          <Link href={`/payments/reports?d=${prev}`} className="btn-secondary min-h-9 px-3 py-1 text-sm" aria-label="Previous day">‹</Link>
          {!isToday && <Link href="/payments/reports" className="btn-secondary min-h-9 px-3 py-1 text-sm">Today</Link>}
          {!isToday && <Link href={`/payments/reports?d=${next}`} className="btn-secondary min-h-9 px-3 py-1 text-sm" aria-label="Next day">›</Link>}
        </nav>
      </div>

      {rows.length === 0 ? (
        <div className="card p-[22px]">
          <p className="text-lg">No payments {isToday ? "yet today" : "on this day"}.</p>
          {lastDay && <p className="mt-1 text-muted">Last collection: <Link className="link" href={`/payments/reports?d=${isoDay(lastDay.paidOn)}`}>{lastDay.paidOn.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</Link></p>}
        </div>
      ) : (
        <>
          <section className="card p-[22px]" aria-labelledby="m-h">
            <h2 id="m-h" className="text-muted">Matched with bank</h2>
            <p className="mt-1 text-[34px] leading-none font-light"><span className="text-ok">{matched.length}</span>/{total}</p>
            <div className="mt-3 h-2.5 rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={matched.length} aria-label="Payments matched">
              <div className="h-2.5 rounded-full bg-focus" style={{ width: `${total ? (matched.length / total) * 100 : 0}%` }} />
            </div>
            <p className="mt-2 text-sm text-muted">
              {toCheck.length ? <Link className="link" href="/payments">{toCheck.length} to confirm</Link> : "All confirmed"} · {mismatched.length} {mismatched.length === 1 ? "mismatch" : "mismatches"}
            </p>
          </section>

          <section className="card mt-4 p-[22px]" aria-labelledby="b-h">
            <h2 id="b-h" className="sr-only">By payment method</h2>
            <ul className="divide-y divide-line">
              {by.filter((c) => c.amount > 0 || c.settles).map((c) => (
                <li key={c.key} className="flex justify-between py-2.5 text-[16px]"><span className="text-ink-2">{c.label}</span><span className="text-ink">{inr(c.amount)}</span></li>
              ))}
            </ul>
          </section>

          <section className="mt-4 rounded-[14px] border border-ok/30 bg-pay/10 p-[22px]" aria-labelledby="s-h">
            <h2 id="s-h" className="text-muted">Settlement to bank</h2>
            <p className="mt-1 text-[34px] leading-none font-light">{inr(settle)}</p>
            <dl className="mt-3 grid grid-cols-2 gap-y-1 text-[15px]">
              <dt className="text-muted">Bank</dt><dd className="text-right">{profile?.bankName ?? "Your bank"} {maskAccount(profile?.bankAccount)}</dd>
              <dt className="text-muted">Expected</dt><dd className="text-right">{settleLabel}, 10 am</dd>
            </dl>
            <p className="mt-3 text-xs text-muted-2">UPI paid to your own UPI ID reaches your bank instantly. Card and net-banking payments settle through your payment gateway, usually the next working day. Times are estimates.</p>
          </section>

          <a href={`/payments/reports/csv?d=${isoDay(day)}`} className="btn-primary mt-5 w-full" download>Download report</a>

          <section className="card mt-5 p-[22px]" aria-labelledby="l-h">
            <h2 id="l-h" className="text-xl">Payments</h2>
            <ul className="mt-2 divide-y divide-line">
              {rows.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0"><span className="block truncate text-ink">{p.payerName ?? p.request?.payerName ?? "—"}</span>
                    <span className="block truncate text-sm text-muted-2">{methodLabel(p.method)}{p.reference ? ` · ${p.reference}` : ""}{p.demo ? " · demo" : ""}</span></span>
                  <span className="flex flex-none flex-col items-end gap-1">{inr(p.amount)}
                    <span className={p.status === "CONFIRMED" ? "chip-ok" : p.status === "PENDING" ? "chip-wait" : "chip-bad"}>{p.status === "CONFIRMED" ? "Matched" : p.status === "PENDING" ? "To confirm" : "Mismatch"}</span></span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
