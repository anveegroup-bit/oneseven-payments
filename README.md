# oneSEVEN Payments

Collect money by UPI or bank transfer with shareable payment links: no payment gateway needed to start. A standalone oneSEVEN app with its own login, team and database.

## What it does

The screens follow the oneSEVEN Payments video on the website: a phone-first app with a bottom tab bar, which also works on desktop.

**Business**
- **Welcome and sign-in:** welcome screen, mobile number + 6-digit OTP, or email + password / emailed code.
- **Home:** "Hi, <business> · Today", a *Collected today* card (amount, payments, pending) and tiles for Request payment, Show my QR, UPI AutoPay and Reports. Recent requests with Paid / Pending chips, and payments to confirm.
- **Request payment:** customer name, mobile, amount and an optional note → *How should they pay?* (Payment link, UPI QR code or UPI AutoPay) → **Link ready** with a QR, a short link (`/p/7Q2X9`), Share on WhatsApp, Send by SMS and Copy.
- **Live payments:** received today, pending count, All / Pending / Paid filters, refreshes every 15 s. **Remind** opens WhatsApp with a reminder ready to send, emails the customer if we have their email, and logs it.
- **Reconciliation:** matched with bank (confirmed / reported), mismatches, totals for UPI, cards, net banking, bank transfer and cash, expected settlement to the bank account (next working day), **Download report** (CSV), and a day-by-day view.
- **Show my QR:** a standing UPI QR for the counter, printable.
- **UPI AutoPay:** customer, mobile, amount per instalment, monthly / weekly, number of instalments, first debit date, with a live schedule summary → Review → Create & share on WhatsApp. Mandate list and detail with each instalment's status and *Collected so far*.
- **Payment settings, team, invites, roles (Owner, Admin, Manager, Agent, Viewer) and an activity log.**

**Customer**
- **Pay page (`/p/<code>`):** "Paying <business> ₹X", Google Pay / PhonePe / Paytm / BharatPe buttons that open the UPI app with the amount filled in, a QR for computers, bank details, and "Already paid? Send the UPI reference" (UTR, checked for duplicates). Then a receipt screen.
- **AutoPay (`/p/a/<code>`):** request banner, the full schedule, "I agree to the payment terms", Set up auto-debit → choose UPI app → *You're all set!*, and later the mandate status with collected instalments.

**Demo mode (`DEMO_MODE=1`, for the demo site only):** card, net banking, the UPI app buttons and AutoPay approval are simulated end to end so the whole video journey can be clicked through. Simulated payments and mandates are marked *demo* everywhere, and every customer page shows a banner saying no money moves. The seeded demo accounts also see their OTP on screen. Never turn this on for a real business.

## Run it locally

Requires Node 22 and PostgreSQL 16.

```bash
cp .env.example .env          # set DATABASE_URL
npm install
npm run db:migrate
npm run db:seed               # optional demo data
npm run dev                   # http://localhost:3000
```

Demo login: `demo@oneseven.local` / `demo12345` (owner), or mobile `98220 12345` with the OTP shown on screen in demo mode. The demo business is *Sharma Traders*. The demo also has `priya@oneseven.local` (manager) and `rahul@oneseven.local` (agent), each with the same password.

## Settings (`.env`)

| Variable | What it does |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection |
| `APP_URL` | Public address used in payment links and emails |
| `SMTP_URL`, `MAIL_FROM` | Email delivery. If `SMTP_URL` is empty, emails are logged and stored in the `OutboundEmail` table instead of being sent |
| `SMS_WEBHOOK_URL`, `SMS_WEBHOOK_TOKEN` | SMS for OTPs: we POST `{"to","text"}` to this URL (a small relay to MSG91, Twilio, Gupshup…). Without it, OTPs go to the account's email |
| `DEMO_MODE` | `1` on the demo site only: simulated checkout and AutoPay approval (see above) |

## Tests

```bash
npm run test:unit   # UPI links, mobile numbers, AutoPay schedules, GSTIN and money helpers
npm run test:e2e    # browser tests; app on :3000 with DEMO_MODE off, demo data freshly seeded
node tests/e2e-video.js  # the video journeys; app with DEMO_MODE=1, demo data freshly seeded
```

## Deploy

`render.yaml` deploys a Singapore web service and a PostgreSQL 16 database on Render (**New → Blueprint**). `npm run start:prod` applies migrations, loads demo data once if `SEED_DEMO=1`, and starts the app. `/api/health` reports status. A `Dockerfile` is included for other hosts. See `docs/DEPLOY.md`.

## Needs a payment-gateway partner (not included yet)

Without a gateway the app already collects real money: UPI goes straight to the business's own UPI ID, and the customer's UTR is confirmed against the bank statement. These need an RBI-authorised payment aggregator (e.g. Razorpay or Cashfree), and are simulated only in demo mode until one is connected:

- card and net-banking checkout, and automatic confirmation of UPI payments;
- UPI AutoPay mandate registration and the scheduled debits;
- settlement data from the gateway for exact reconciliation, and refunds.

The UPI PIN is always entered inside the customer's UPI app (NPCI rule), never on our pages.
