import { test } from "node:test";
import assert from "node:assert/strict";
import { compare, current, delta, recent, unitRate } from "./quotes";
import type { Product, Quote } from "./model";

const ginger = { id: "ginger", unit: "kg" } as Product;
const a: Quote = {
  id: "1",
  sid: "A",
  grade: "A",
  pid: ginger.id,
  amount: 1600,
  qty: 20,
  unit: "kg",
  fee: 0,
  available: null,
  terms: "Next day",
  moq: 0,
  date: "2026-12-14",
};
const b = { ...a, sid: "B", id: "2", qty: 10000, unit: "g", amount: 750 };
const c = { ...a, sid: "C", id: "3", grade: "B", amount: 1400 };
const rank = (charges: Partial<Quote> = {}) =>
  compare([a, { ...b, ...charges }, c], ginger, 20, "A", "Next day");
test("20 kg grade A: two bags B, ₹100 saved, grade B excluded", () => {
  const [best, other, wrong] = rank();
  assert.equal(best.q.sid, "B");
  assert.equal(best.packs.toNumber(), 2);
  assert.equal(best.total.toNumber(), 1500);
  assert.equal(other.saving, 100);
  assert.equal(wrong.reason, "grade");
  assert.equal(wrong.saving, null);
});
test("incomparable offers never win", () => {
  for (const charges of [
    { fee: null },
    { terms: "" },
    { terms: "Friday" },
    { available: 19.99 },
    { moq: 21 },
    { qty: 12000 },
    { fee: 101 },
  ])
    assert.equal(rank(charges)[0].q.sid, "A");
  assert.equal(rank({ fee: 100 }).filter((row) => row.lowest).length, 2);
});
test("preserve grades and backdated quotes, append same-day changes", () => {
  const old = { ...a, date: "2025-11-01", amount: 1000 };
  const revised = { ...a, amount: 1500 };
  const history = [a, revised, { ...a, grade: "B" }, old];
  assert.equal(recent(history, a.pid).length, 4);
  assert.deepEqual(current(history, a.pid), [history[2], revised]);
  assert.equal(delta(revised, old, ginger).percent, "50.0");
  assert.equal(delta(revised, a, ginger).percent, "-6.3");
  assert.throws(() => delta(a, c, ginger));
});
test("reject unit mismatch and normalize millilitres", () => {
  assert.throws(() => unitRate({ ...a, unit: "L" }, ginger));
  assert.equal(
    unitRate(
      { ...a, qty: 500, amount: 75, unit: "ml" },
      { ...ginger, unit: "L" },
    ).toNumber(),
    150,
  );
});

test("a confirmed delivery price beats an otherwise cheaper high-fee offer", () => {
  const [best, other] = rank({ fee: 100.01 });
  assert.equal(best.q.sid, "A");
  assert.equal(other.saving, 0.01);
  assert.equal(
    compare([a, b], ginger, 19.85, "A", "Next day").some((r) => r.lowest),
    false,
  );
});

test("a new grade does not hide a supplier's other offer", () => {
  const other = { ...a, grade: "grade b", amount: 1300 };
  const result = compare(
    [a, b, other],
    ginger,
    20,
    "  GRADE   B ",
    "  next DAY ",
  );
  assert.equal(result.length, 3);
  assert.equal(result[0].q, other);
  assert.equal(result[1].reason, "grade");
  assert.equal(result[2].reason, "grade");
});

test("decimal purchase lots require no extra bag on a precise multiple", () => {
  const [row] = compare(
    [{ ...a, qty: 0.1, amount: 7.33 }],
    ginger,
    0.3,
    "A",
    "Next day",
  );
  assert.equal(row.packs.toNumber(), 3);
  assert.equal(row.total.toNumber(), 21.99);
  assert.equal(row.lowest, true);
});
