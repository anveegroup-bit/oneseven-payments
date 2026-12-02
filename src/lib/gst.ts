/**
 * GST and money helpers. All arithmetic is in integer paise to avoid floating-point errors.
 */

export const GST_STATES: { code: string; name: string }[] = [
  ["01", "Jammu and Kashmir"], ["02", "Himachal Pradesh"], ["03", "Punjab"], ["04", "Chandigarh"], ["05", "Uttarakhand"],
  ["06", "Haryana"], ["07", "Delhi"], ["08", "Rajasthan"], ["09", "Uttar Pradesh"], ["10", "Bihar"], ["11", "Sikkim"],
  ["12", "Arunachal Pradesh"], ["13", "Nagaland"], ["14", "Manipur"], ["15", "Mizoram"], ["16", "Tripura"], ["17", "Meghalaya"],
  ["18", "Assam"], ["19", "West Bengal"], ["20", "Jharkhand"], ["21", "Odisha"], ["22", "Chhattisgarh"], ["23", "Madhya Pradesh"],
  ["24", "Gujarat"], ["26", "Dadra and Nagar Haveli and Daman and Diu"], ["27", "Maharashtra"], ["29", "Karnataka"],
  ["30", "Goa"], ["31", "Lakshadweep"], ["32", "Kerala"], ["33", "Tamil Nadu"], ["34", "Puducherry"],
  ["35", "Andaman and Nicobar Islands"], ["36", "Telangana"], ["37", "Andhra Pradesh"], ["38", "Ladakh"], ["97", "Other Territory"],
].map(([code, name]) => ({ code, name }));

export const stateName = (code?: string | null) => GST_STATES.find((s) => s.code === code)?.name ?? code ?? "";

export const GST_RATES = [0, 0.25, 3, 5, 12, 18, 28];

/** GSTIN format: 2-digit state, 10-char PAN, entity code, Z, checksum. The first two digits give the state. */
export const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

const CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
/** Validates the GSTIN check digit (mod-36 algorithm used by GSTN). */
export function isValidGstin(g: string): boolean {
  const s = g.trim().toUpperCase();
  if (!GSTIN_RE.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const v = CHARS.indexOf(s[i]) * (i % 2 ? 2 : 1);
    sum += Math.floor(v / 36) + (v % 36);
  }
  return CHARS[(36 - (sum % 36)) % 36] === s[14];
}

export const toPaise = (rupees: number | string) => Math.round(Number(rupees) * 100);
export const toRupees = (paise: number) => paise / 100;

export type LineInput = { qty: number; rate: number; discountPct?: number; gstRate: number };
export type LineCalc = { taxable: number; tax: number; amount: number }; // paise

/** One line: taxable value after discount, then GST on it (rounded to the paisa). */
export function calcLine(l: LineInput): LineCalc {
  const gross = Math.round(l.qty * toPaise(l.rate));
  const taxable = Math.round(gross * (1 - (l.discountPct ?? 0) / 100));
  const tax = Math.round((taxable * l.gstRate) / 100);
  return { taxable, tax, amount: taxable + tax };
}

export type DocTotals = {
  lines: LineCalc[];
  subtotal: number; cgst: number; sgst: number; igst: number; roundOff: number; total: number; // paise
  byRate: { rate: number; taxable: number; tax: number }[];
};

/**
 * Totals for an invoice. Intra-state supplies split each rate's tax into equal CGST and SGST
 * (any odd paisa goes to SGST); inter-state supplies charge IGST. The grand total is rounded
 * to the nearest rupee and the difference shown as round-off.
 */
export function calcDoc(lines: LineInput[], interState: boolean): DocTotals {
  const calcs = lines.map(calcLine);
  const rates = new Map<number, { taxable: number; tax: number }>();
  lines.forEach((l, i) => {
    const r = rates.get(l.gstRate) ?? { taxable: 0, tax: 0 };
    r.taxable += calcs[i].taxable; r.tax += calcs[i].tax;
    rates.set(l.gstRate, r);
  });
  let cgst = 0, sgst = 0, igst = 0;
  for (const { tax } of rates.values()) {
    if (interState) igst += tax;
    else { const half = Math.floor(tax / 2); cgst += half; sgst += tax - half; }
  }
  const subtotal = calcs.reduce((n, c) => n + c.taxable, 0);
  const exact = subtotal + cgst + sgst + igst;
  const total = Math.round(exact / 100) * 100;
  return {
    lines: calcs, subtotal, cgst, sgst, igst, roundOff: total - exact, total,
    byRate: [...rates.entries()].sort((a, b) => a[0] - b[0]).map(([rate, v]) => ({ rate, ...v })),
  };
}

/** Indian financial year label for a date, e.g. 2026-12-02 → "2026-27". */
export function financialYear(d: Date): string {
  const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return `${y}-${String((y + 1) % 100).padStart(2, "0")}`;
}

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve",
  "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
function twoDigits(n: number) { return n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? " " + ONES[n % 10] : ""}`; }
function threeDigits(n: number) {
  const h = Math.floor(n / 100), r = n % 100;
  return [h ? `${ONES[h]} Hundred` : "", r ? twoDigits(r) : ""].filter(Boolean).join(" ");
}
/** Whole rupees in words using the Indian system (lakh, crore). */
export function rupeesInWords(paise: number): string {
  let n = Math.floor(Math.abs(paise) / 100);
  const p = Math.abs(paise) % 100;
  if (n === 0 && p === 0) return "Rupees Zero Only";
  const parts: string[] = [];
  const crore = Math.floor(n / 1e7); n %= 1e7;
  const lakh = Math.floor(n / 1e5); n %= 1e5;
  const thousand = Math.floor(n / 1e3); n %= 1e3;
  if (crore) parts.push(`${crore >= 100 ? threeDigits(crore) : twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (n) parts.push(threeDigits(n));
  let words = `Rupees ${parts.join(" ") || "Zero"}`;
  if (p) words += ` and ${twoDigits(p)} Paise`;
  return `${words} Only`;
}

/** UPI deep link (NPCI format) that any UPI app can open or scan as a QR code. */
export function upiLink(o: { vpa: string; name: string; amountPaise: number; note: string; ref?: string }) {
  const q = new URLSearchParams({ pa: o.vpa, pn: o.name.slice(0, 50), am: (o.amountPaise / 100).toFixed(2), cu: "INR", tn: o.note.slice(0, 80) });
  if (o.ref) q.set("tr", o.ref.slice(0, 35));
  return `upi://pay?${q.toString().replace(/\+/g, "%20")}`;
}

export const UPI_RE = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;
