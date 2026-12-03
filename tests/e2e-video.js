/* The journeys from the oneSEVEN Payments website video, on a phone-sized screen. Needs DEMO_MODE=1 and fresh demo seed.
   SHOTS=dir saves a screenshot of each step. */
const { chromium, devices } = require('playwright');
const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const db = new PrismaClient();
const B = process.env.BASE_URL || 'http://localhost:3000';
const SHOTS = process.env.SHOTS;
const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); console.log('PASS:', m); };
let shot = 0;
const snap = async (p, name) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${String(++shot).padStart(2, '0')}-${name}.png`, fullPage: true }); };

(async () => {
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  const errors = [];
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));

  // ── 1. Welcome → mobile OTP login
  await p.goto(B + '/');
  await p.waitForURL(B + '/welcome');
  ok(await p.getByRole('heading', { name: /Welcome to oneSEVEN Payments/ }).isVisible(), 'welcome screen');
  await snap(p, 'welcome');
  await p.click('text=Get started');
  await p.waitForURL(B + '/login/mobile');
  await p.fill('#mobile', '98765 00000');
  await p.click('button:has-text("Send OTP")');
  await p.getByText(/If this number is registered/).waitFor();
  ok(!(await p.getByText(/Demo account code/).count()), 'unknown number gets the same answer, no code');
  await p.goto(B + '/login/mobile');
  await p.fill('#mobile', '+91 98220 12345');
  await p.click('button:has-text("Send OTP")');
  const info = await p.getByText(/Demo account code: \d{6}/).textContent();
  const code = info.match(/(\d{6})/)[1];
  await p.fill('[aria-label="Digit 1"]', '000000');
  await p.click('button:has-text("Verify & continue")');
  await p.getByText(/That code isn't right/).waitFor();
  ok(true, 'wrong OTP rejected');
  await p.fill('[aria-label="Digit 1"]', code);
  await snap(p, 'otp');
  await p.click('button:has-text("Verify & continue")');
  await p.waitForURL(B + '/payments');
  ok(true, 'mobile OTP login works');

  // ── 2. Dashboard
  ok(await p.getByRole('heading', { name: 'Hi, Sharma Traders' }).isVisible(), 'greeting');
  ok(await p.getByText('₹50,750').first().isVisible(), 'collected today card');
  ok(await p.getByText(/20 payments · 6 pending/).isVisible(), 'payments and pending count');
  for (const t of ['Request payment', 'Show my QR', 'UPI AutoPay', 'Reports']) ok(await p.locator('nav[aria-label="Actions"]').getByText(t, { exact: true }).isVisible(), `tile: ${t}`);
  await snap(p, 'dashboard');

  // ── 3. Request payment → how should Priya pay → link ready
  await p.locator('nav[aria-label="Actions"]').getByText('Request payment', { exact: true }).click();
  await p.waitForURL(B + '/payments/new');
  await p.click('button:has-text("Next")');
  await p.getByText("Enter the customer's name.").waitFor();
  ok(true, 'wizard validates');
  await p.fill('#payerName', 'Priya Patil'); await p.fill('#payerPhone', '98901 11223'); await p.fill('#amount', '2500'); await p.fill('#purpose', 'Invoice #1043 – March');
  await snap(p, 'request-form');
  await p.click('button:has-text("Next")');
  ok(await p.getByRole('heading', { name: 'How should Priya pay?' }).isVisible(), 'choose method step');
  await snap(p, 'request-method');
  await p.click('button:has-text("Create link")');
  await p.waitForURL(/\/payments\/requests\/\w+\?new=1/);
  ok(await p.getByRole('heading', { name: 'Link ready' }).isVisible(), 'link ready');
  const short = (await p.getByTestId('short-link').textContent()).trim();
  ok(/\/p\/[2-9A-HJ-NP-Z]{5}$/.test(short), 'short link ' + short);
  const wa = await p.getByRole('link', { name: 'Share on WhatsApp' }).getAttribute('href');
  ok(wa.startsWith('https://wa.me/919890111223?text=') && decodeURIComponent(wa).includes('₹2,500'), 'WhatsApp share prefilled');
  ok((await p.getByRole('link', { name: 'Send by SMS' }).getAttribute('href')).startsWith('sms:+919890111223'), 'SMS share');
  ok(await p.locator('[role=img] svg').count() === 1, 'QR shown');
  await snap(p, 'link-ready');
  const payUrl = B + short.slice(short.indexOf('/p/'));

  // ── 4. QR mode
  await p.goto(B + '/payments/new');
  await p.fill('#payerName', 'Walk-in customer'); await p.fill('#amount', '640');
  await p.click('button:has-text("Next")');
  await p.locator('label.choice', { hasText: 'UPI QR code' }).click();
  await p.click('button:has-text("Create QR")');
  await p.getByRole('heading', { name: 'QR ready' }).waitFor();
  ok(await p.getByText('Any UPI app can scan it').isVisible(), 'counter QR for a fixed amount');

  // ── 5. Live payments + reminder
  await p.goto(B + '/payments/requests?f=pending');
  ok(await p.locator('main').getByText('Live', { exact: true }).isVisible(), 'live list');
  ok(await p.getByText('Mehta Stores').isVisible(), 'pending customers listed');
  const [popup] = await Promise.all([p.waitForEvent('popup').catch(() => null), p.getByRole('button', { name: 'Send reminder to Mehta Stores' }).click()]);
  await p.getByText('Reminder sent to Mehta Stores').waitFor();
  ok(true, 'reminder confirmation');
  ok(!!popup, 'reminder opens WhatsApp in a new tab'); await popup?.close();
  await snap(p, 'live');
  const mehta = await db.paymentRequest.findFirst({ where: { payerName: 'Mehta Stores' } });
  ok(mehta.reminders === 2, 'reminder logged');

  // ── 6. Reconciliation
  await p.goto(B + '/payments/reports');
  ok(await p.getByText('Matched with bank').isVisible(), 'reconciliation');
  ok(await p.getByRole('progressbar').getAttribute('aria-valuenow') === '20' && await p.getByRole('progressbar').getAttribute('aria-valuemax') === '22', 'matched 20/22');
  for (const [k, v] of [['UPI', '₹41,350'], ['Cards', '₹6,200'], ['Net banking', '₹3,200']]) ok(await p.locator('li', { hasText: k }).first().textContent().then((t) => t.includes(v)), `${k} ${v}`);
  ok(await p.getByText('HDFC Bank ····7890').isVisible(), 'settlement bank masked');
  await snap(p, 'reconciliation');
  const csv = await (await ctx.request.get(B + '/payments/reports/csv')).text();
  ok(csv.includes('Patil Enterprises') && csv.split('\r\n').length === 23, 'CSV report');
  const anon = await (await browser.newContext()).request.get(B + '/payments/reports/csv');
  ok(anon.status() === 401, 'CSV needs sign-in');

  // ── 7. Show my QR
  await p.goto(B + '/payments/qr');
  ok(await p.getByText('sharmatraders@okhdfcbank').isVisible(), 'my QR');
  await snap(p, 'my-qr');

  // ── 8. Customer pays (demo checkout)
  const c = await (await browser.newContext({ ...devices['Pixel 7'] })).newPage();
  c.on('pageerror', (e) => errors.push(e.message));
  await c.goto(payUrl);
  ok(await c.getByText('Paying Sharma Traders').isVisible() && await c.getByText('₹2,500').first().isVisible(), 'customer pay page');
  for (const a of ['Google Pay', 'PhonePe', 'Paytm', 'BharatPe', 'Debit / credit card', 'Net banking']) ok(await c.getByText(a, { exact: true }).isVisible(), `option ${a}`);
  ok(await c.getByText(/Demo site/).isVisible(), 'demo banner');
  await snap(c, 'customer-pay');
  await c.locator('label.choice', { hasText: 'PhonePe' }).click();
  await c.click('button:has-text("Pay ₹2,500")');
  await c.waitForURL(/\/receipt\//);
  ok(await c.getByRole('heading', { name: 'Payment successful' }).isVisible(), 'payment successful');
  ok(await c.getByText('₹2,500 paid to Sharma Traders').isVisible(), 'receipt amount');
  await snap(c, 'customer-success');
  await c.goto(payUrl);
  ok(await c.getByText('has been paid').isVisible(), 'paid link shows paid');

  // UTR reporting flow still works (non-demo path)
  await c.goto(B + '/p/M3HTA');
  await c.getByText('Already paid? Send the UPI reference').click();
  await c.fill('#reference', 'UTR998877665');
  await c.click('button:has-text("send reference")');
  await c.waitForURL(/\/receipt\//);
  ok(await c.getByRole('heading', { name: 'Payment reported' }).isVisible(), 'reported payment awaits confirmation');

  // ── 9. UPI AutoPay: business creates, customer approves
  await p.goto(B + '/payments/autopay/new');
  await p.fill('#customerName', 'Rahul Kulkarni'); await p.fill('#customerPhone', '98901 22334'); await p.fill('#amount', '1000');
  await p.fill('#instalments', '5');
  const d = new Date(); d.setDate(d.getDate() + 3);
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  await p.fill('#firstDebit', iso);
  ok(await p.getByText('5 × ₹1,000, monthly').isVisible() && await p.getByText('₹5,000').isVisible(), 'live schedule summary');
  await snap(p, 'autopay-new');
  await p.click('button:has-text("Review")');
  await p.getByRole('heading', { name: 'Review' }).waitFor();
  await snap(p, 'autopay-review');
  await p.click('button:has-text("Create & share")');
  await p.waitForURL(/\/payments\/autopay\/\w+\?new=1/);
  ok(await p.getByText('AutoPay link created').isVisible(), 'autopay link created');
  const awa = await p.getByRole('link', { name: 'Share on WhatsApp' }).getAttribute('href');
  const aurl = decodeURIComponent(awa).match(/https?:\/\/\S+\/p\/a\/\w+/)[0];
  ok(awa.includes('wa.me/919890122334'), 'autopay WhatsApp share');
  await snap(p, 'autopay-created');

  await c.goto(aurl);
  ok(await c.getByText('Sharma Traders has requested UPI AutoPay').isVisible(), 'customer sees request');
  ok(await c.getByRole('button', { name: 'Set up auto-debit' }).isDisabled(), 'must agree first');
  await snap(c, 'autopay-customer');
  await c.getByLabel('I agree to the payment terms').check();
  await c.click('button:has-text("Set up auto-debit")');
  ok(await c.getByText('Choose UPI app').isVisible(), 'choose UPI app');
  await snap(c, 'autopay-choose-app');
  await c.click('button:has-text("Google Pay")');
  await c.getByRole('heading', { name: "You're all set!" }).waitFor();
  ok(true, 'mandate active');
  await snap(c, 'autopay-all-set');
  await c.click('text=See schedule');
  ok(await c.getByText('Mandate status').isVisible() && await c.getByText('Active', { exact: true }).isVisible(), 'customer schedule view');

  // Existing active mandate with instalments collected
  await c.goto(B + '/p/a/K82Q1');
  ok(await c.getByTestId('collected').textContent() !== '₹0', 'collected so far');
  await snap(c, 'autopay-schedule');

  await p.goto(B + '/payments/autopay');
  ok(await p.getByText('Rahul Kulkarni').first().isVisible() && await p.getByText('Awaiting approval').isVisible(), 'autopay list');

  ok(errors.length === 0, 'no page errors ' + errors.join(' | '));
  await browser.close();
  await db.$disconnect();
})().catch(async (e) => { console.error(e); process.exit(1); });
