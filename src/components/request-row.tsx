import Link from "next/link";
import type { PaymentRequest } from "@prisma/client";
import { dateTime, inr } from "@/lib/format";
import { RemindButton } from "./remind-button";

export function StatusChip({ status }: { status: PaymentRequest["status"] }) {
  if (status === "PAID") return <span className="chip-ok">Paid</span>;
  if (status === "OPEN") return <span className="chip-wait">Pending</span>;
  return <span className="chip-muted">Cancelled</span>;
}

/** One request in the Recent / Live lists: name, note, amount and a Paid / Pending chip. */
export function RequestRow({ r, remind }: { r: PaymentRequest; remind?: { text: string } }) {
  return (
    <li className="flex items-center gap-3 py-3">
      <Link href={`/payments/requests/${r.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg hover:text-ink">
        <span aria-hidden="true" className="grid h-10 w-10 flex-none place-items-center rounded-full bg-soft text-[15px] text-ink-2">
          {r.payerName.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-ink">{r.payerName}</span>
          <span className="block truncate text-sm text-muted-2">{r.purpose} · {dateTime(r.createdAt)}</span>
        </span>
      </Link>
      <span className="flex flex-none flex-col items-end gap-1">
        <span className="text-ink">{inr(r.amount)}</span>
        <StatusChip status={r.status} />
      </span>
      {remind && r.status === "OPEN" && <RemindButton id={r.id} name={r.payerName} phone={r.payerPhone} text={remind.text} />}
    </li>
  );
}
