/* oneSEVEN Payments demo data: run with `npm run db:seed`. Login: demo@oneseven.local / demo12345 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

async function main() {
  const email = "demo@oneseven.local";
  const existing = await db.user.findUnique({ where: { email } });
  if (existing && process.env.SEED_IF_MISSING === "1") {
    console.log("Demo data already present, skipping.");
    return;
  }
  if (existing) {
    const m = await db.membership.findFirst({ where: { userId: existing.id } });
    if (m) await db.organization.delete({ where: { id: m.organizationId } });
    await db.user.delete({ where: { id: existing.id } });
    await db.user.deleteMany({ where: { email: { in: ["priya@oneseven.local", "rahul@oneseven.local"] } } });
  }
  const hash = await bcrypt.hash("demo12345", 12);
  const org = await db.organization.create({ data: { name: "Demo Finserv (Pune)", city: "Pune" } });
  const owner = await db.user.create({ data: { name: "Anand Kulkarni", email, passwordHash: hash } });
  const priya = await db.user.create({ data: { name: "Priya Deshmukh", email: "priya@oneseven.local", passwordHash: hash } });
  const rahul = await db.user.create({ data: { name: "Rahul Patil", email: "rahul@oneseven.local", passwordHash: hash } });
  await db.membership.createMany({
    data: [
      { userId: owner.id, organizationId: org.id, role: "OWNER" },
      { userId: priya.id, organizationId: org.id, role: "MANAGER" },
      { userId: rahul.id, organizationId: org.id, role: "AGENT" },
    ],
  });

  await seedPayments(org.id, owner.id);
  console.log("Seeded demo organisation. Sign in as demo@oneseven.local / demo12345");
}

/** Payments demo: payee settings, payment requests and payments (one waiting for confirmation). */
async function seedPayments(orgId: string, userId: string) {
  await db.subscription.create({ data: { organizationId: orgId, appKey: "payments", status: "ACTIVE", plan: "PROFESSIONAL" } });
  await db.billingProfile.create({ data: {
    organizationId: orgId, legalName: "Demo Finserv Private Limited", stateCode: "27", city: "Pune",
    email: "accounts@demofinserv.example", phone: "+91 20 4000 1234",
    upiId: "demofinserv@okhdfcbank", bankName: "HDFC Bank", bankAccount: "50200012345678", bankIfsc: "HDFC0000123",
  } });
  const today = new Date(new Date().setHours(0, 0, 0, 0));
  const day = (n: number) => new Date(today.getTime() + n * 864e5);
  const req = (payerName: string, amount: number, purpose: string, token: string, daysAgo: number, status: "OPEN" | "PAID" | "CANCELLED" = "OPEN") =>
    db.paymentRequest.create({ data: { organizationId: orgId, payerName, payerEmail: `${payerName.split(" ")[0].toLowerCase()}@example.com`, amount, purpose, token, status, createdById: userId, createdAt: day(-daysAgo) } });
  const paid1 = await req("Sahyadri Traders", 25000, "Loan processing fee", "demo-req-sahyadri", 9, "PAID");
  const paid2 = await req("Meera Iyer", 7500, "Project report advance", "demo-req-meera", 6, "PAID");
  const paid3 = await req("Kulkarni & Sons", 12000, "Document verification (8 cases)", "demo-req-kulkarni", 4, "PAID");
  const pending = await req("Deccan Foods LLP", 18000, "Advisory fee – December", "demo-req-deccan", 3);
  await req("Ravi Joshi", 5000, "Advance for project report", "demo-request-advance", 1);
  await req("Gujarat Polymers Ltd", 40000, "Consultancy retainer – Q4", "demo-req-gujpoly", 0);
  await db.payment.createMany({ data: [
    { organizationId: orgId, requestId: paid1.id, amount: 25000, method: "UPI", reference: "412300001111", paidOn: day(-8), payerName: "Sahyadri Traders", recordedById: userId },
    { organizationId: orgId, requestId: paid2.id, amount: 7500, method: "BANK_TRANSFER", reference: "HDFCN52026112233", paidOn: day(-5), payerName: "Meera Iyer", recordedById: userId },
    { organizationId: orgId, requestId: paid3.id, amount: 12000, method: "CASH", paidOn: day(-3), payerName: "Kulkarni & Sons", recordedById: userId },
    { organizationId: orgId, requestId: pending.id, amount: 18000, method: "UPI", reference: "412987654321", paidOn: day(-1), status: "PENDING", submittedByCustomer: true, payerName: "Deccan Foods LLP" },
  ] });
}

main().finally(() => db.$disconnect());
