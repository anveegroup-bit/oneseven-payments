/**
 * Helpers for the Payments journeys shown in the website video:
 * short links, mobile numbers, WhatsApp/SMS sharing, UPI app intents and AutoPay schedules.
 * Pure functions only, so they can be unit-tested and used on client and server.
 */

const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // no 0/O, 1/I

/** 5-character short-link code like "7Q2X9". `rand` is injectable for tests. */
export function shortCode(rand: () => number = Math.random, len = 5): string {
  let s = "";
  for (let i = 0; i < len; i++) s += CODE_ALPHABET[Math.floor(rand() * CODE_ALPHABET.length)];
  return s;
}

/** Indian mobile to 10 digits, or null. Accepts +91, 0 prefix, spaces and dashes. */
export function normalizeMobile(input: string | null | undefined): string | null {
  if (!input) return null;
  let d = input.replace(/[^\d]/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

/** "+91 98901 22334" */
export const formatMobile = (m: string) => `+91 ${m.slice(0, 5)} ${m.slice(5)}`;

/** WhatsApp click-to-chat link with a prefilled message. Opens the user's own WhatsApp. */
export const whatsappLink = (mobile: string | null, text: string) =>
  `https://wa.me/${mobile ? "91" + mobile : ""}?text=${encodeURIComponent(text)}`;

/** sms: link with a prefilled body (works on Android and iOS). */
export const smsLink = (mobile: string | null, text: string) => `sms:${mobile ? "+91" + mobile : ""}?&body=${encodeURIComponent(text)}`;

/** "····7890" */
export const maskAccount = (acc: string | null | undefined) => (acc ? `····${acc.replace(/\s/g, "").slice(-4)}` : "");

/** UPI apps shown on the pay page. Each opens the standard UPI intent in that app where the phone supports it. */
export const UPI_APPS = [
  { key: "gpay", name: "Google Pay", scheme: "tez://upi/pay" },
  { key: "phonepe", name: "PhonePe", scheme: "phonepe://pay" },
  { key: "paytm", name: "Paytm", scheme: "paytmmp://pay" },
  { key: "bharatpe", name: "BharatPe", scheme: "upi://pay" },
] as const;
export type UpiAppKey = (typeof UPI_APPS)[number]["key"];
export const upiAppName = (k: string | null | undefined) => UPI_APPS.find((a) => a.key === k)?.name ?? "UPI app";

/** Swap the scheme of a upi://pay?... link for an app-specific one. */
export function appIntent(upiHref: string, scheme: string) {
  const q = upiHref.indexOf("?");
  return scheme + (q >= 0 ? upiHref.slice(q) : "");
}

/** Due dates for an AutoPay mandate. Monthly keeps the day of month, clamped to the month's last day. */
export function mandateSchedule(first: Date, frequency: "WEEKLY" | "MONTHLY", count: number): Date[] {
  const out: Date[] = [];
  const y = first.getFullYear(), m = first.getMonth(), d = first.getDate();
  for (let i = 0; i < count; i++) {
    if (frequency === "WEEKLY") out.push(new Date(y, m, d + 7 * i));
    else {
      const last = new Date(y, m + i + 1, 0).getDate();
      out.push(new Date(y, m + i, Math.min(d, last)));
    }
  }
  return out;
}

/** "05 Apr" */
export const dayMonth = (d: Date | string) => new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });

/** Settlement date: next business day (Mon–Fri) after `d`. Holidays are bank-specific and not modelled. */
export function nextBusinessDay(d: Date): Date {
  const n = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  while (n.getDay() === 0 || n.getDay() === 6) n.setDate(n.getDate() + 1);
  return n;
}

/** Demo checkout: simulated card / net banking / AutoPay approval, for the demo site only. */
export const demoMode = () => process.env.DEMO_MODE === "1";
