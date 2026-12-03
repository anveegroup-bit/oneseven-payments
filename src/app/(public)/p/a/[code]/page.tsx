import { db } from "@/lib/db";
import { inr } from "@/lib/format";
import { demoMode, upiAppName } from "@/lib/pay";
import { DebitList } from "@/components/mandate-bits";
import { MandateApprove } from "@/components/mandate-approve";
import { IconCheck } from "@/components/icons";

export const metadata = { title: "UPI AutoPay", robots: { index: false } };

export default async function CustomerAutoPay({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ done?: string }> }) {
  const [{ code }, sp] = await Promise.all([params, searchParams]);
  const m = await db.mandate.findUnique({ where: { code }, include: { debits: { orderBy: { seq: "asc" } } } });
  const profile = m ? await db.billingProfile.findUnique({ where: { organizationId: m.organizationId } }) : null;
  if (!m || !profile) return <p className="card mx-auto max-w-md p-8 text-center text-lg">This AutoPay link isn&apos;t valid. Please contact the business that sent it.</p>;
  const biz = profile.legalName;
  const freq = m.frequency === "MONTHLY" ? "Monthly" : "Weekly";

  if (sp.done && m.status === "ACTIVE") {
    return (
      <section className="card mx-auto max-w-md p-7 text-center">
        <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-pay/20"><span className="grid h-14 w-14 place-items-center rounded-full bg-pay text-white"><IconCheck className="h-8 w-8" /></span></span>
        <h1 className="mt-4 text-[28px]">You&apos;re all set!</h1>
        <p className="mt-2 text-muted">UPI AutoPay is active. Instalments of {inr(m.amount)} will be collected automatically. No further action needed.</p>
        {m.demo && <p className="mt-3 text-sm text-amber-200">Demo: no mandate was registered with a bank.</p>}
        <a href={`/p/a/${code}`} className="btn-secondary mt-6 w-full">See schedule</a>
      </section>
    );
  }

  if (m.status !== "REQUESTED") {
    return (
      <section className="card mx-auto max-w-md p-[22px]">
        <div className="flex items-baseline justify-between"><h1 className="text-xl">UPI AutoPay</h1><span className="text-sm text-muted">{m.customerName}</span></div>
        <p className="mt-3 flex items-center justify-between rounded-[12px] border border-line px-4 py-2.5"><span className="text-muted">Mandate status</span>
          <span className={m.status === "ACTIVE" ? "chip-ok" : m.status === "COMPLETED" ? "chip-muted" : "chip-bad"}>{m.status === "ACTIVE" ? "Active" : m.status === "COMPLETED" ? "Completed" : "Cancelled"}</span></p>
        <p className="mt-2 text-sm text-muted">{biz}{m.upiApp ? ` · approved in ${upiAppName(m.upiApp)}` : ""}</p>
        <div className="mt-4"><DebitList debits={m.debits} /></div>
      </section>
    );
  }

  const total = Number(m.amount) * m.instalments;
  const last = m.debits.at(-1)!.dueOn.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
  return (
    <section className="card mx-auto max-w-md p-[22px]">
      <div className="rounded-[12px] bg-gradient-to-br from-[#159a76] to-[#0c6b53] p-4 text-white">
        <h1 className="text-lg">{biz} has requested UPI AutoPay</h1>
        <p className="text-sm text-white/80">Payments will be auto-debited as per the schedule below{m.purpose ? ` for ${m.purpose}` : ""}.</p>
      </div>
      {demoMode() ? (
        <div className="mt-4">
          <MandateApprove code={code} merchant={biz} maxPerDebit={inr(m.amount)} frequency={freq} validTill={last}>
            <dl className="grid grid-cols-2 gap-y-1.5 rounded-[12px] border border-line px-4 py-3 text-[15px]">
              <dt className="text-muted">Customer</dt><dd className="text-right">{m.customerName}</dd>
              <dt className="text-muted">Total amount</dt><dd className="text-right">{inr(total)}</dd>
              {m.debits.map((d) => (
                <div key={d.id} className="contents"><dt className="text-muted">Instalment {d.seq} · {d.dueOn.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}</dt><dd className="text-right">{inr(d.amount)}</dd></div>
              ))}
            </dl>
          </MandateApprove>
        </div>
      ) : (
        <p role="status" className="mt-4 rounded-[12px] border border-amber-300/30 bg-amber-400/10 px-4 py-3 text-amber-200">
          UPI AutoPay isn&apos;t switched on for {biz} yet. Please contact them{profile.phone ? ` on ${profile.phone}` : ""} to pay another way.
        </p>
      )}
    </section>
  );
}
