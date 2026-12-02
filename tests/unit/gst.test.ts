import { test } from "node:test";
import assert from "node:assert/strict";
import { calcDoc, calcLine, financialYear, isValidGstin, rupeesInWords, upiLink } from "../../src/lib/gst";

test("line: discount then GST, in paise", () => {
  assert.deepEqual(calcLine({ qty: 2, rate: 1000, discountPct: 10, gstRate: 18 }), { taxable: 180000, tax: 32400, amount: 212400 });
  assert.deepEqual(calcLine({ qty: 1.5, rate: 99.99, gstRate: 5 }), { taxable: 14999, tax: 750, amount: 15749 });
});

test("intra-state splits CGST/SGST, inter-state uses IGST", () => {
  const lines = [{ qty: 1, rate: 10000, gstRate: 18 }, { qty: 3, rate: 250, gstRate: 12 }];
  const a = calcDoc(lines, false);
  assert.equal(a.subtotal, 1075000);
  assert.equal(a.cgst, 90000 + 4500);
  assert.equal(a.sgst, 90000 + 4500);
  assert.equal(a.igst, 0);
  assert.equal(a.total, 1264000); // 10,750 + 1,890 GST
  const b = calcDoc(lines, true);
  assert.equal(b.igst, 189000);
  assert.equal(b.cgst + b.sgst, 0);
  assert.equal(b.total, a.total);
  assert.deepEqual(b.byRate.map((r) => r.rate), [12, 18]);
});

test("odd paisa of tax goes to SGST; total rounds to rupee with round-off", () => {
  const t = calcDoc([{ qty: 1, rate: 100.05, gstRate: 5 }], false); // taxable 10005, tax 500.25 → 500
  assert.equal(t.cgst + t.sgst, 500);
  const u = calcDoc([{ qty: 1, rate: 0.11, gstRate: 18 }], false); // tax 1.98 → 2 paise → 1 + 1
  assert.equal(u.cgst, 1); assert.equal(u.sgst, 1);
  const v = calcDoc([{ qty: 1, rate: 99.5, gstRate: 0 }], false);
  assert.equal(v.total, 10000); assert.equal(v.roundOff, 50);
});

test("financial year", () => {
  assert.equal(financialYear(new Date(2026, 11, 2)), "2026-27");
  assert.equal(financialYear(new Date(2027, 2, 31)), "2026-27");
  assert.equal(financialYear(new Date(2027, 3, 1)), "2027-28");
});

test("amount in words (Indian system)", () => {
  assert.equal(rupeesInWords(1268000), "Rupees Twelve Thousand Six Hundred Eighty Only");
  assert.equal(rupeesInWords(1234567890), "Rupees One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight and Ninety Paise Only");
  assert.equal(rupeesInWords(0), "Rupees Zero Only");
  assert.equal(rupeesInWords(100000000000), "Rupees One Hundred Crore Only");
});

test("GSTIN checksum", () => {
  assert.equal(isValidGstin("27AAPFU0939F1ZV"), true);
  assert.equal(isValidGstin("27AAPFU0939F1ZX"), false);
  assert.equal(isValidGstin("27aapfu0939f1zv"), true);
  assert.equal(isValidGstin("XX"), false);
});

test("UPI link", () => {
  const l = upiLink({ vpa: "shop@okhdfcbank", name: "Demo Finserv", amountPaise: 1268000, note: "Invoice INV/2026-27/0001" });
  assert.equal(l, "upi://pay?pa=shop%40okhdfcbank&pn=Demo%20Finserv&am=12680.00&cu=INR&tn=Invoice%20INV%2F2026-27%2F0001");
});
