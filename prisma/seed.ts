/* oneSEVEN Payments demo data: run with `npm run db:seed`. Login: demo@oneseven.local / demo12345 (or mobile 98220 12345) */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

async function main() {
  const email = "demo@oneseven.local";
  const existing = await db.user.findUnique({ where: { email } });
  if (existing && process.env.SEED_IF_MISSING === "1") {
    // Re-seed once when the demo data predates the AutoPay screens; otherwise leave it alone.
    const m = await db.membership.findFirst({ where: { userId: existing.id } });
    if (m && (await db.mandate.count({ where: { organizationId: m.organizationId } })) > 0) {
      console.log("Demo data already present, skipping.");
      return;
    }
  }
  if (existing) {
    const m = await db.membership.findFirst({ where: { userId: existing.id } });
    if (m) await db.organization.delete({ where: { id: m.organizationId } });
    await db.user.delete({ where: { id: existing.id } });
    await db.user.deleteMany({ where: { email: { in: ["priya@oneseven.local", "rahul@oneseven.local"] } } });
  }
  const hash = await bcrypt.hash("demo12345", 12);
  const org = await db.organization.create({ data: { name: "Sharma Traders", city: "Pune" } });
  const owner = await db.user.create({ data: { name: "Anand Sharma", email, phone: "+91 98220 12345", passwordHash: hash } });
  const priya = await db.user.create({ data: { name: "Priya Deshmukh", email: "priya@oneseven.local", phone: "+91 98220 12346", passwordHash: hash } });
  const rahul = await db.user.create({ data: { name: "Rahul Patil", email: "rahul@oneseven.local", phone: "+91 98220 12347", passwordHash: hash } });
  await db.membership.createMany({
    data: [
      { userId: owner.id, organizationId: org.id, role: "OWNER" },
      { userId: priya.id, organizationId: org.id, role: "MANAGER" },
      { userId: rahul.id, organizationId: org.id, role: "AGENT" },
    ],
  });

  await seedPayments(org.id, owner.id);
  console.log("Seeded demo organisation. Sign in as demo@oneseven.local / demo12345, or mobile 98220 12345");
}

/** Payments demo, following the website video: Sharma Traders collecting by link, QR and UPI AutoPay. */
async function seedPayments(orgId: string, userId: string) {
  await db.subscription.create({ data: { organizationId: orgId, appKey: "payments", status: "ACTIVE", plan: "PROFESSIONAL" } });
  await db.billingProfile.create({ data: {
    organizationId: orgId, legalName: "Sharma Traders", stateCode: "27", city: "Pune",
    email: "accounts@sharmatraders.example", phone: "+91 20 4000 1234",
    upiId: "sharmatraders@okhdfcbank", bankName: "HDFC Bank", bankAccount: "50200012347890", bankIfsc: "HDFC0000123",
  } });
  const now = new Date();
  const today = new Date(new Date().setHours(0, 0, 0, 0));
  const day = (n: number) => new Date(today.getTime() + n * 864e5);
  const at = (h: number, m: number) => new Date(today.getTime() + (h * 60 + m) * 60_000);
  let n = 0;
  const code = (c?: string) => c ?? `D${String(++n).padStart(4, "0")}`;
  const req = (payerName: string, payerPhone: string | null, amount: number, purpose: string, status: "OPEN" | "PAID" | "CANCELLED", createdAt: Date, c?: string, mode: "LINK" | "QR" = "LINK") =>
    db.paymentRequest.create({ data: { organizationId: orgId, payerName, payerPhone, amount, purpose, token: `demo-req-${code(c).toLowerCase()}`, code: code(c), status, mode, createdById: userId, createdAt } });

  // Open requests (the "6 pending")
  await req("Priya Patil", "9890111223", 2500, "Invoice #1043 – March", "OPEN", at(10, 5), "7Q2X9");
  const mehta = await req("Mehta Stores", "9890133445", 1150, "Invoice #1040", "OPEN", day(-2), "M3HTA");
  await db.paymentRequest.update({ where: { id: mehta.id }, data: { remindedAt: at(9, 30), reminders: 1 } });
  await req("Kale Kirana", "9890177889", 1950, "Invoice #1041", "OPEN", day(-1));
  await req("Deshpande Caterers", "9890199001", 7200, "Advance for 12 April order", "OPEN", at(9, 10));
  const deccan = await req("Deccan Foods LLP", "9890100112", 18000, "Invoice #1036", "OPEN", day(-4));

  // Paid today: UPI ₹41,350 · Cards ₹6,200 · Net banking ₹3,200 = ₹50,750 to settle
  const paidToday: [string, number, "UPI" | "CARD" | "NETBANKING"][] = [
    ["Patil Enterprises", 2400, "UPI"], ["Gupta General Stores", 3150, "UPI"], ["Shinde Medical", 1250, "UPI"], ["Kulkarni & Sons", 5600, "UPI"],
    ["Pawar Electricals", 2200, "UPI"], ["More Textiles", 4300, "UPI"], ["Jadhav Bakery", 950, "UPI"], ["Bhosale Traders", 3800, "UPI"],
    ["Wagh Stationers", 1600, "UPI"], ["Gaikwad Motors", 2750, "UPI"], ["Sawant Opticals", 1900, "UPI"], ["Chavan Hardware", 3350, "UPI"],
    ["Nair Spices", 2100, "UPI"], ["Iyer Foods", 1500, "UPI"], ["Rao Tiles", 2600, "UPI"], ["Khan Furnishings", 1900, "UPI"],
    ["Bansal Agencies", 3200, "CARD"], ["Agarwal Sweets", 3000, "CARD"], ["Verma Pharma", 1700, "NETBANKING"], ["Reddy Exports", 1500, "NETBANKING"],
  ];
  let minute = 9 * 60 + 12;
  for (const [i, [who, amount, method]] of paidToday.entries()) {
    minute += 7 + (i % 4) * 3;
    const when = new Date(Math.min(at(0, minute).getTime(), now.getTime()));
    const r = await req(who, `98901${String(20000 + i * 137).slice(-5)}`, amount, `Invoice #${1000 + i}`, "PAID", new Date(when.getTime() - 40 * 60_000));
    await db.payment.create({ data: { organizationId: orgId, requestId: r.id, amount, method, reference: `${method === "UPI" ? "4387" : method === "CARD" ? "CRD" : "NB"}${String(22109921 + i * 7919).slice(-8)}`, paidOn: when, payerName: who, recordedById: userId } });
  }
  // Two customer-reported UPI payments waiting to be matched with the bank (31/33 style)
  await db.payment.create({ data: { organizationId: orgId, requestId: deccan.id, amount: 18000, method: "UPI", reference: "412987654321", paidOn: today, status: "PENDING", submittedByCustomer: true, payerName: "Deccan Foods LLP" } });
  const kale = await req("Sahyadri Agro", "9890122110", 2350, "Invoice #1035", "OPEN", day(-5));
  await db.payment.create({ data: { organizationId: orgId, requestId: kale.id, amount: 2350, method: "UPI", reference: "412900112233", paidOn: today, status: "PENDING", submittedByCustomer: true, payerName: "Sahyadri Agro" } });

  // Earlier days
  const earlier: [string, number, "UPI" | "BANK_TRANSFER" | "CASH", number][] = [
    ["Meera Iyer", 7500, "BANK_TRANSFER", -1], ["Ravi Joshi", 5000, "UPI", -1], ["Gujarat Polymers Ltd", 40000, "BANK_TRANSFER", -2], ["Lokhande Dairy", 1200, "CASH", -2], ["Salunke Tyres", 6400, "UPI", -3],
  ];
  for (const [who, amount, method, d] of earlier) {
    const r = await req(who, null, amount, "Payment", "PAID", day(d));
    await db.payment.create({ data: { organizationId: orgId, requestId: r.id, amount, method, reference: method === "CASH" ? null : `UTR${String(amount * 7 + 1000).padStart(9, "0")}`, paidOn: day(d), payerName: who, recordedById: userId } });
  }
  await req("Thakur Cement", null, 3300, "Quotation advance", "CANCELLED", day(-6));

  // UPI AutoPay: Rahul Kulkarni, 5 × ₹1,000 monthly, two collected; and one waiting for approval
  const back = day(-45); // two instalments already collected, none of them today
  const first = new Date(back.getFullYear(), back.getMonth(), Math.min(back.getDate(), 28));
  const rahul = await db.mandate.create({ data: {
    organizationId: orgId, customerName: "Rahul Kulkarni", customerPhone: "9890122334", amount: 1000, frequency: "MONTHLY", instalments: 5,
    firstDebit: first, purpose: "Tuition fee", code: "K82Q1", status: "ACTIVE", upiApp: "gpay", approvedAt: new Date(first.getTime() - 3 * 864e5), demo: true, createdById: userId,
    createdAt: new Date(first.getTime() - 4 * 864e5),
  } });
  for (let i = 0; i < 5; i++) {
    const due = new Date(first.getFullYear(), first.getMonth() + i, first.getDate());
    const done = due < today;
    await db.mandateDebit.create({ data: { mandateId: rahul.id, seq: i + 1, dueOn: due, amount: 1000, status: done ? "COLLECTED" : "SCHEDULED", collectedAt: done ? due : null, reference: done ? `AP${4387221 + i}` : null } });
    if (done) await db.payment.create({ data: { organizationId: orgId, amount: 1000, method: "UPI", reference: `AP${4387221 + i}`, paidOn: due, payerName: "Rahul Kulkarni", note: `UPI AutoPay instalment ${i + 1} of 5` } });
  }
  const sneha = await db.mandate.create({ data: {
    organizationId: orgId, customerName: "Sneha Bhosale", customerPhone: "9890144556", amount: 2500, frequency: "MONTHLY", instalments: 6,
    firstDebit: day(5), purpose: "Shop rent", code: "S7NHA", createdById: userId,
  } });
  for (let i = 0; i < 6; i++) await db.mandateDebit.create({ data: { mandateId: sneha.id, seq: i + 1, dueOn: new Date(day(5).getFullYear(), day(5).getMonth() + i, day(5).getDate()), amount: 2500 } });
}

main().finally(() => db.$disconnect());
