# oneSEVEN Payments

Collect money by UPI or bank transfer with shareable payment links: no payment gateway needed to start. A standalone oneSEVEN app with its own login, team and database.

## What it does

- **Payment settings:** the name payers see, UPI ID, bank account and IFSC, and an email address for payment alerts.
- **Payment requests:**
  - Ask anyone for an amount and a purpose, such as an advance, a fee or a deposit.
  - Each request gets a link, which can be emailed directly.
  - Requests can be cancelled, or marked paid by hand for cash, cheques and unreported transfers.
- **Payment page (`/pay/r/<link>`):**
  - A UPI QR code that any UPI app can scan, plus an "Open UPI app" button on phones.
  - Bank details for NEFT, IMPS or RTGS.
  - A form for the payer to report their UTR. The same UTR can't be reported twice.
- **Confirmations:** reported payments wait until a manager checks the bank statement and confirms or rejects them. The business gets an email for each report.
- **Collections dashboard:** payments to confirm, recent payments, this month's total and a split by payment method.
- **Accounts:** password or emailed-code sign-in, password reset, email invites, roles (Owner, Admin, Manager, Agent, Viewer) and an activity log.

## Run it locally

Requires Node 22 and PostgreSQL 16.

```bash
cp .env.example .env          # set DATABASE_URL
npm install
npm run db:migrate
npm run db:seed               # optional demo data
npm run dev                   # http://localhost:3000
```

Demo login: `demo@oneseven.local` / `demo12345` (owner). The demo also has `priya@oneseven.local` (manager) and `rahul@oneseven.local` (agent), each with the same password.

## Settings (`.env`)

| Variable | What it does |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection |
| `APP_URL` | Public address used in payment links and emails |
| `SMTP_URL`, `MAIL_FROM` | Email delivery. If `SMTP_URL` is empty, emails are logged and stored in the `OutboundEmail` table instead of being sent |

## Tests

```bash
npm run test:unit   # UPI link format, GSTIN check digit and money helpers
npm run test:e2e    # browser tests; app running on :3000 with demo data seeded
```

## Deploy

`render.yaml` deploys a Singapore web service and a PostgreSQL 16 database on Render (**New → Blueprint**). `npm run start:prod` applies migrations, loads demo data once if `SEED_DEMO=1`, and starts the app. `/api/health` reports status. A `Dockerfile` is included for other hosts. See `docs/DEPLOY.md`.

## Needs a payment-gateway partner (not included yet)

Automatic confirmation, card payments, UPI AutoPay mandates and refunds need an RBI-authorised payment aggregator (e.g. Razorpay or Cashfree). Bank-statement matching is planned next.
