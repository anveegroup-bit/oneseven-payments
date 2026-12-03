import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { inr } from "@/lib/format";
import { methodLabel } from "@/lib/billing";
import { whatsappLink } from "@/lib/pay";
import { IconCheck, IconWhatsApp } from "@/components/icons";

export const metadata = { title: "Payment receipt", robots: { index: false } };

export default async function Receipt({ params }: { params: Promise<{ code: string; pid: string }> }) {
  const { code, pid } = await params;
  const p = await db.payment.findFirst({ where: { id: pid, request: { code } }, include: { request: true } });
  if (!p || !p.request) notFound();
  const profile = await db.billingProfile.findUnique({ where: { organizationId: p.organizationId } });
  const biz = profile?.legalName ?? "the business";
  const ok = p.status === "CONFIRMED";
  const when = (p.demo ? p.createdAt : p.paidOn).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", ...(p.demo ? { hour: "numeric", minute: "2-digit" } : {}) });
  const ref = p.reference ? p.reference.replace(/(.{4})(?=.)/g, "$1 ") : "—";
  const text = `Receipt: ${inr(p.amount)} paid to ${biz} for ${p.request.purpose}. ${methodLabel(p.method)} ref ${p.reference ?? "-"}, ${when}.`;
  return (
    <div className="mx-auto max-w-md">
      <section className="card p-7 text-center" aria-labelledby="ok-h">
        <span className={`mx-auto grid h-20 w-20 place-items-center rounded-full ${ok ? "bg-pay/20" : "bg-amber-400/15"}`}>
          <span className={`grid h-14 w-14 place-items-center rounded-full ${ok ? "bg-pay text-white" : "bg-amber-400/80 text-bg"}`}><IconCheck className="h-8 w-8" /></span>
        </span>
        <h1 id="ok-h" className="mt-4 text-[28px]">{ok ? "Payment successful" : "Payment reported"}</h1>
        <p className="mt-1 text-lg text-ink-2">{inr(p.amount)} {ok ? "paid to" : "for"} {biz}</p>
        {!ok && <p className="mt-2 text-sm text-muted">{biz} will confirm it once the money shows in their bank account.</p>}
        <dl className="mt-6 grid grid-cols-2 gap-y-2 rounded-[12px] bg-soft px-4 py-3 text-left text-[15px]">
          <dt className="text-muted">Reference</dt><dd className="text-right">{methodLabel(p.method)} {ref}</dd>
          <dt className="text-muted">Date</dt><dd className="text-right">{when}</dd>
          <dt className="text-muted">For</dt><dd className="truncate text-right">{p.request.purpose}</dd>
        </dl>
        {p.demo && <p className="mt-3 text-sm text-amber-200">Demo payment: no money was moved.</p>}
        <a href={whatsappLink(null, text)} target="_blank" rel="noopener" className="btn-secondary mt-5 w-full"><IconWhatsApp className="h-5 w-5" />Save receipt on WhatsApp</a>
        <Link href={`/p/${code}`} className="btn-primary mt-3 w-full">Done</Link>
      </section>
    </div>
  );
}
