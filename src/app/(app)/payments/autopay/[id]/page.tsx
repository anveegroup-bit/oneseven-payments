import Link from "next/link";
import { notFound } from "next/navigation";
import { canManage, requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/app-url";
import { dateTime, inr } from "@/lib/format";
import { demoMode, formatMobile, smsLink, upiAppName, whatsappLink } from "@/lib/pay";
import { CopyLink } from "@/components/client-buttons";
import { DebitList, MandateChip } from "@/components/mandate-bits";
import { IconCheck, IconSms, IconWhatsApp } from "@/components/icons";
import { cancelMandate, collectDueDebits } from "../../actions";

export const metadata = { title: "UPI AutoPay · Payments" };

export default async function MandateDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const s = await requireSession({ app: "payments" });
  const m = await db.mandate.findFirst({ where: { id, organizationId: s.org.id }, include: { debits: { orderBy: { seq: "asc" } } } });
  if (!m) notFound();
  const [profile, base] = await Promise.all([db.billingProfile.findUnique({ where: { organizationId: s.org.id } }), appUrl()]);
  const biz = profile?.legalName ?? s.org.name;
  const link = `${base}/p/a/${m.code}`;
  const first = m.customerName.split(/\s+/)[0];
  const message = `Hi ${first}, please set up UPI AutoPay for your ${m.frequency === "MONTHLY" ? "monthly" : "weekly"} payment of ${inr(m.amount)} (${m.instalments} instalments) to ${biz}. Set up here: ${link}`;
  const manage = canManage(s.role);
  const due = m.debits.some((d) => d.status === "SCHEDULED" && d.dueOn <= new Date());

  return (
    <div className="mx-auto max-w-[520px]">
      <p className="mb-2 text-sm text-muted"><Link href="/payments/autopay" className="hover:text-ink">UPI AutoPay</Link> <span aria-hidden="true" className="px-1 text-muted-2">/</span> {m.customerName}</p>
      {sp.new && m.status === "REQUESTED" && (
        <p role="status" className="mb-4 flex items-center gap-2 rounded-[12px] border border-ok/30 bg-ok/10 px-4 py-3 text-ok">
          <IconCheck className="h-5 w-5 flex-none" />AutoPay link created. Send it to {first} on WhatsApp.
        </p>
      )}
      <section className="card p-[22px]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-[28px] leading-tight">{m.customerName}</h1>
            <p className="text-muted">{m.instalments} × {inr(m.amount)}, {m.frequency === "MONTHLY" ? "monthly" : "weekly"}{m.purpose ? ` · ${m.purpose}` : ""}</p>
          </div>
          <MandateChip status={m.status} />
        </div>
        <dl className="mt-4 grid grid-cols-[130px_1fr] gap-y-1.5 text-[15px]">
          <dt className="text-muted">Mobile</dt><dd>{formatMobile(m.customerPhone)}</dd>
          <dt className="text-muted">Total</dt><dd>{inr(Number(m.amount) * m.instalments)}</dd>
          {m.approvedAt && <><dt className="text-muted">Approved</dt><dd>{dateTime(m.approvedAt)} · {upiAppName(m.upiApp)}{m.demo ? " · demo" : ""}</dd></>}
        </dl>
        {m.status === "REQUESTED" && (
          <div className="mt-5 space-y-3 border-t border-line pt-4">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <a className="btn-primary" href={whatsappLink(m.customerPhone, message)} target="_blank" rel="noopener"><IconWhatsApp className="h-5 w-5" />Share on WhatsApp</a>
              <a className="btn-secondary" href={smsLink(m.customerPhone, message)}><IconSms className="h-5 w-5" />Send by SMS</a>
            </div>
            <CopyLink url={link} />
          </div>
        )}
      </section>
      <section className="card mt-5 p-[22px]" aria-labelledby="sch-h">
        <h2 id="sch-h" className="mb-3 text-xl">Schedule</h2>
        <DebitList debits={m.debits} />
        {manage && demoMode() && m.status === "ACTIVE" && m.demo && due && (
          <form action={collectDueDebits} className="mt-4">
            <input type="hidden" name="id" value={m.id} />
            <button className="btn-secondary w-full">Collect due instalments (demo)</button>
          </form>
        )}
        {manage && (m.status === "REQUESTED" || m.status === "ACTIVE") && (
          <form action={cancelMandate} className="mt-4 text-center">
            <input type="hidden" name="id" value={m.id} />
            <button className="cursor-pointer text-sm text-bad hover:underline">{m.status === "ACTIVE" ? "Cancel mandate" : "Cancel request"}</button>
          </form>
        )}
      </section>
    </div>
  );
}
