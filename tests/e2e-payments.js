/* oneSEVEN Payments: payee settings, payment requests, UPI pay page, UTR reporting, confirmations.
   Run against a server with DEMO_MODE off (real UPI path). */
const { chromium, devices } = require('playwright');
const { PrismaClient } = require('@prisma/client');
const db = new PrismaClient();
const B = process.env.BASE_URL || 'http://localhost:3000';
const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); console.log('PASS:', m); };

async function signIn(page, email, pw = 'demo12345') {
  await page.goto(B + '/login'); await page.fill('#email', email); await page.fill('#password', pw);
  await page.click('form button:has-text("Sign in")'); await page.waitForURL(B + '/payments');
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const p = await (await browser.newContext()).newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  await signIn(p, 'demo@oneseven.local');
  ok(await p.getByRole('heading', { name: 'Confirm payments' }).isVisible(), 'collections dashboard shows payments to confirm');
  ok(await p.getByText('UTR 412987654321').isVisible(), 'seeded pending payment is listed');

  // ── Settings validation
  await p.goto(B + '/payments/settings');
  await p.fill('#upiId', 'not a upi id'); await p.click('button:has-text("Save payment settings")');
  await p.getByText('Enter a UPI ID like business@okhdfcbank.').waitFor();
  ok(true, 'invalid UPI ID is rejected');
  await p.fill('#upiId', 'demofinserv@okhdfcbank'); await p.click('button:has-text("Save payment settings")');
  await p.getByText('Payment settings saved.').waitFor();
  ok(true, 'payment settings save');

  // ── Create a request, pay it from a phone, confirm it
  await p.goto(B + '/payments/new');
  const email = `asha.${Date.now()}@example.com`;
  await p.fill('#payerName', 'Asha Patil'); await p.fill('#amount', '2500'); await p.fill('#purpose', 'Site visit fee');
  await p.click('summary:has-text("Also email the link")'); await p.fill('#payerEmail', email);
  await p.click('button:has-text("Next")'); await p.click('button:has-text("Create link")');
  await p.getByRole('heading', { name: 'Link ready' }).waitFor();
  const mail = await db.outboundEmail.findFirst({ where: { to: email }, orderBy: { createdAt: 'desc' } });
  const link = mail.text.match(/https?:\/\/\S+\/p\/\w+/)[0].replace(/^https?:\/\/[^/]+/, B);
  ok(mail.subject.includes('₹2,500'), 'request email has the amount and a payment link');
  const payer = await (await browser.newContext({ ...devices['iPhone 13'] })).newPage();
  payer.on('pageerror', (e) => errors.push(e.message));
  await payer.goto(link);
  ok(await payer.getByText('Site visit fee').isVisible(), 'payment page opens on a phone');
  for (const a of ['Google Pay', 'PhonePe', 'Paytm', 'BharatPe']) ok(await payer.getByRole('link', { name: a }).isVisible(), `${a} button`);
  ok((await payer.getByRole('link', { name: 'Google Pay' }).getAttribute('href')).startsWith('tez://upi/pay?pa='), 'Google Pay opens the UPI intent');
  ok(!(await payer.getByText('Net banking').count()), 'no card / net banking without a gateway');
  ok(await payer.locator('[role=img][aria-label^="UPI QR code"] svg').count() === 1, 'payment page shows a UPI QR code');
  const upi = await payer.getByRole('link', { name: 'Pay ₹2,500 with any UPI app' }).getAttribute('href');
  ok(upi.includes('pa=demofinserv%40okhdfcbank') && upi.includes('am=2500.00'), 'UPI link has payee and amount');
  ok(await payer.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'payment page fits a phone');
  await payer.click('summary:has-text("Already paid?")');
  await payer.fill('#amount', '3000'); await payer.fill('#reference', 'ABC123456');
  ok(await payer.locator('#amount:invalid').count() === 1, 'payer cannot report more than requested');
  await payer.fill('#amount', '2500');
  const utr = String(Date.now()).slice(-12);
  await payer.fill('#reference', utr); await payer.click('button:has-text("I\'ve paid")');
  await payer.getByRole('heading', { name: 'Payment reported' }).waitFor();
  ok(true, 'payer reports UTR');
  const alert = await db.outboundEmail.findFirst({ where: { to: 'accounts@sharmatraders.example', subject: { contains: 'Site visit fee' } }, orderBy: { createdAt: 'desc' } });
  ok(!!alert, 'business gets an email about the reported payment');
  const again = await (await browser.newContext()).newPage();
  await again.goto(link); await again.click('summary:has-text("Already paid?")'); await again.fill('#reference', utr); await again.click('button:has-text("I\'ve paid")');
  await again.getByText('A payment with this reference has already been reported.').waitFor();
  ok(true, 'the same UTR cannot be reported twice');
  let req = await db.paymentRequest.findFirst({ where: { payerEmail: email } });
  ok(req.status === 'OPEN', 'request stays open until confirmed');
  await p.goto(B + '/payments');
  await p.getByRole('button', { name: new RegExp(`Confirm .*UTR ${utr}`) }).click();
  await p.waitForTimeout(800);
  req = await db.paymentRequest.findUnique({ where: { id: req.id } });
  ok(req.status === 'PAID', 'confirming marks the request paid');
  await payer.goto(link);
  ok(await payer.getByText('₹2,500 has been paid. Thank you!').isVisible(), 'payment page shows paid');

  // ── Reject a reported payment
  await p.getByRole('button', { name: /Reject .*UTR 412987654321/ }).click();
  await p.waitForTimeout(800);
  ok((await db.payment.findFirst({ where: { reference: '412987654321' } })).status === 'REJECTED', 'rejecting keeps the request open');

  // ── Record a cash payment by hand, cancel another request
  const kale = await db.paymentRequest.findFirst({ where: { payerName: 'Kale Kirana' } });
  await p.goto(B + '/payments/requests/' + kale.id);
  await p.click('summary:has-text("Record payment received")');
  await p.getByRole('button', { name: 'Mark as paid' }).click();
  await p.locator('main .chip-ok', { hasText: 'Paid' }).first().waitFor();
  const cash = await db.payment.findFirst({ where: { payerName: 'Kale Kirana' } });
  ok(cash && cash.method === 'CASH' && Number(cash.amount) === 1950 && cash.status === 'CONFIRMED', 'cash payment recorded by hand');
  ok((await db.paymentRequest.findUnique({ where: { id: kale.id } })).status === 'PAID', '... and marks the request paid');
  const desh = await db.paymentRequest.findFirst({ where: { payerName: 'Deshpande Caterers' } });
  await p.goto(B + '/payments/requests/' + desh.id);
  await p.getByRole('button', { name: 'Cancel request' }).click();
  await p.waitForTimeout(800);
  ok((await db.paymentRequest.findUnique({ where: { id: desh.id } })).status === 'CANCELLED', 'request can be cancelled');
  const cancelled = await (await browser.newContext()).newPage();
  await cancelled.goto(B + '/pay/r/' + desh.token);
  await cancelled.waitForURL(B + '/p/' + desh.code);
  ok(await cancelled.getByText('This payment request was cancelled.').isVisible(), 'old long link redirects; cancelled request page says so');

  // ── Permissions and isolation
  const agent = await (await browser.newContext()).newPage();
  await signIn(agent, 'rahul@oneseven.local');
  ok((await agent.getByRole('button', { name: /^Confirm/ }).count()) === 0, 'agents cannot confirm payments');
  await agent.goto(B + '/payments/new');
  await agent.waitForURL(/notice=denied/);
  ok((await agent.locator('#payerName').count()) === 0, 'agents cannot create requests');
  ok((await agent.getByRole('button', { name: /Send reminder/ }).count()) === 0, 'agents cannot send reminders');
  const other = await (await browser.newContext()).newPage();
  await other.goto(B + '/signup');
  await other.fill('#name', 'Other Owner'); await other.fill('#organisation', 'Other Co');
  await other.fill('#email', `other${Date.now()}@example.com`); await other.fill('#password', 'password123');
  await other.click('button:has-text("Create account")'); await other.waitForURL(B + '/payments');
  ok(await other.getByText('Add your UPI ID or bank account to start collecting').isVisible(), 'new organisation is asked for payment settings first');
  ok((await other.getByText('Asha Patil').count()) === 0, "another organisation can't see these payments");
  await other.goto(B + '/pay/r/not-a-real-token');
  ok(await other.getByText("This payment link isn't valid.").isVisible(), 'unknown payment link shows a clear message');

  // ── Phone widths
  const ph = await (await browser.newContext({ ...devices['iPhone 13'] })).newPage();
  await signIn(ph, 'demo@oneseven.local');
  const wide = [];
  for (const u of ['/payments', '/payments/new', '/payments/requests', '/payments/autopay', '/payments/autopay/new', '/payments/qr', '/payments/reports', '/payments/settings', '/settings/profile', '/settings/team', '/settings/activity']) {
    await ph.goto(B + u);
    const over = await ph.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (over > 0) wide.push(`${u} (+${over}px)`);
  }
  ok(wide.length === 0, 'no sideways scrolling on any phone screen' + (wide.length ? ': ' + wide.join(', ') : ''));

  ok(errors.length === 0, 'no browser errors' + (errors.length ? ': ' + errors.join('; ') : ''));
  await browser.close(); await db.$disconnect();
})().catch(async (e) => { console.error(e.message); await db.$disconnect(); process.exit(1); });
