import type { DebitStatus, MandateStatus } from "@prisma/client";
import { dayMonth } from "@/lib/pay";
import { inr } from "@/lib/format";

export function MandateChip({ status }: { status: MandateStatus }) {
  const m = { REQUESTED: ["chip-wait", "Awaiting approval"], ACTIVE: ["chip-ok", "Active"], COMPLETED: ["chip-muted", "Completed"], CANCELLED: ["chip-bad", "Cancelled"] }[status];
  return <span className={m[0]}>{m[1]}</span>;
}

const DEBIT = { COLLECTED: ["chip-ok", "Collected"], SCHEDULED: ["chip-muted", "Scheduled"], FAILED: ["chip-bad", "Failed"] } as const;

/** Instalment list with Collected / Scheduled chips, and "Collected so far". Used by business and customer views. */
export function DebitList({ debits }: { debits: { id: string; seq: number; dueOn: Date; amount: unknown; status: DebitStatus }[] }) {
  const got = debits.filter((d) => d.status === "COLLECTED").reduce((n, d) => n + Number(d.amount), 0);
  return (
    <>
      <ul className="divide-y divide-line rounded-[12px] border border-line">
        {debits.map((d) => (
          <li key={d.id} className="flex items-center justify-between px-4 py-2.5 text-[15px]">
            <span className="text-ink-2">{dayMonth(d.dueOn)}<span className="text-muted-2"> · instalment {d.seq}</span></span>
            <span className={DEBIT[d.status][0]}>{inr(d.amount)} · {DEBIT[d.status][1]}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 flex justify-between rounded-[12px] border border-line bg-soft px-4 py-3"><span className="text-muted">Collected so far</span><span className="text-ok" data-testid="collected">{inr(got)}</span></p>
    </>
  );
}
