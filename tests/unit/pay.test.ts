import { test } from "node:test";
import assert from "node:assert/strict";
import { appIntent, mandateSchedule, maskAccount, nextBusinessDay, normalizeMobile, shortCode, whatsappLink } from "../../src/lib/pay";

test("normalizeMobile", () => {
  assert.equal(normalizeMobile("+91 98901 22334"), "9890122334");
  assert.equal(normalizeMobile("09890122334"), "9890122334");
  assert.equal(normalizeMobile("98901-22334"), "9890122334");
  assert.equal(normalizeMobile("1234567890"), null);
  assert.equal(normalizeMobile("98901"), null);
  assert.equal(normalizeMobile(""), null);
});

test("shortCode uses an unambiguous alphabet", () => {
  const c = shortCode();
  assert.match(c, /^[2-9A-HJ-NP-Z]{5}$/);
  assert.equal(shortCode(() => 0), "22222");
});

test("monthly schedule keeps the day and clamps short months", () => {
  const s = mandateSchedule(new Date(2027, 3, 5), "MONTHLY", 5).map((d) => `${d.getMonth() + 1}/${d.getDate()}`);
  assert.deepEqual(s, ["4/5", "5/5", "6/5", "7/5", "8/5"]);
  const e = mandateSchedule(new Date(2027, 0, 31), "MONTHLY", 3).map((d) => `${d.getMonth() + 1}/${d.getDate()}`);
  assert.deepEqual(e, ["1/31", "2/28", "3/31"]);
  const w = mandateSchedule(new Date(2027, 3, 28), "WEEKLY", 2).map((d) => `${d.getMonth() + 1}/${d.getDate()}`);
  assert.deepEqual(w, ["4/28", "5/5"]);
});

test("links and masking", () => {
  assert.equal(maskAccount("50200012347890"), "····7890");
  assert.equal(whatsappLink("9890122334", "Hi & pay"), "https://wa.me/919890122334?text=Hi%20%26%20pay");
  assert.equal(appIntent("upi://pay?pa=a@b&am=1.00", "tez://upi/pay"), "tez://upi/pay?pa=a@b&am=1.00");
});

test("settlement skips weekends", () => {
  assert.equal(nextBusinessDay(new Date(2027, 3, 2)).getDate(), 5); // Fri -> Mon
  assert.equal(nextBusinessDay(new Date(2027, 3, 5)).getDate(), 6);
});
