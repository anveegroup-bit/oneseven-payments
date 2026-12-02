import type { Payment } from "@prisma/client";
import { methodLabel } from "@/lib/billing";
import { date, inr } from "@/lib/format";
import { reviewPayment } from "@/app/(app)/payments/actions";

type Row = Payment & { request: { purpose: string; payerName: string } | null };

/** Payments reported by payers, waiting for a person to check the bank statement and confirm. */
export function PendingPayments({ rows, canReview }: { rows: Row[]; canReview: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {rows.map((p) => (
        <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <p className="text-ink">{inr(p.amount)} · {methodLabel(p.method)}{p.reference ? ` · UTR ${p.reference}` : ""}</p>
            <p className="text-sm text-muted-2">{p.payerName ?? p.request?.payerName} · paid {date(p.paidOn)} · {p.request?.purpose}</p>
          </div>
          {canReview && (
            <form action={reviewPayment} className="flex gap-2">
              <input type="hidden" name="paymentId" value={p.id} />
              <button name="decision" value="confirm" className="btn-primary min-h-9 px-4 py-1 text-sm" aria-label={`Confirm ${inr(p.amount)}${p.reference ? ` UTR ${p.reference}` : ""}`}>Confirm</button>
              <button name="decision" value="reject" className="btn-secondary min-h-9 px-4 py-1 text-sm" aria-label={`Reject ${inr(p.amount)}${p.reference ? ` UTR ${p.reference}` : ""}`}>Reject</button>
            </form>
          )}
        </li>
      ))}
    </ul>
  );
}
