import { getSession } from "@/lib/auth";
import { methodLabel } from "@/lib/billing";
import { dayPayments, isoDay, parseDay } from "@/lib/recon";

const cell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  // Quote, and neutralise spreadsheet formulas.
  return `"${(/^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`;
};

export async function GET(req: Request) {
  const s = await getSession();
  if (!s || !s.appKeys.includes("payments")) return new Response("Sign in first.", { status: 401 });
  const day = parseDay(new URL(req.url).searchParams.get("d") ?? undefined);
  const rows = await dayPayments(s.org.id, day);
  const lines = [
    ["Date", "Customer", "For", "Method", "Reference", "Amount (INR)", "Status", "Demo"],
    ...rows.map((p) => [isoDay(p.paidOn), p.payerName ?? p.request?.payerName, p.request?.purpose ?? p.note, methodLabel(p.method), p.reference, Number(p.amount).toFixed(2),
      p.status === "CONFIRMED" ? "Matched" : p.status === "PENDING" ? "To confirm" : "Mismatch", p.demo ? "yes" : ""]),
  ];
  return new Response("﻿" + lines.map((l) => l.map(cell).join(",")).join("\r\n"), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="payments-${isoDay(day)}.csv"` },
  });
}
