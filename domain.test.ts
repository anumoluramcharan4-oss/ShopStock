import { test } from "node:test";
import assert from "node:assert/strict";
import {
  available,
  day,
  metrics,
  move,
  num,
  receive,
  round,
  shortage,
  status,
  today,
  validDate,
  uid,
} from "./domain";
import { seed } from "./seed";
import type { Data, Order } from "./model";

function empty(): Data {
  const { products, suppliers } = seed();
  return {
    products: products.filter((p) => ["oats", "ginger"].includes(p.id)),
    suppliers: suppliers.slice(0, 1).map((s) => ({ ...s, products: [] })),
    batches: [],
    moves: [],
    orders: [],
    quotes: [],
    receipts: [],
  };
}
const oats = { pid: "oats", place: "shop" as const };
const ginger = { pid: "ginger", place: "shop" as const };
function order(d: Data): Order {
  const o: Order = {
    id: "trial-order",
    sid: "s0",
    lines: [{ pid: "oats", qty: 12, cost: 72.25, received: 0 }],
    date: today(),
    expected: day(1),
    confirmed: true,
    cancelled: false,
  };
  d.orders.push(o);
  return o;
}
function rejectsUnchanged(d: Data, work: () => unknown) {
  const before = structuredClone(d);
  assert.throws(work);
  assert.deepEqual(d, before);
}
function reconcile(d: Data) {
  for (const b of d.batches) {
    for (const place of ["shop", "godown"] as const) {
      assert.ok(b[place] >= 0);
      assert.equal(
        b[place],
        round(
          d.moves
            .filter((m) => m.bid === b.id && m.place === place)
            .reduce((sum, m) => sum + m.qty, 0),
        ),
      );
    }
  }
}

test("seed has editable products and suppliers, relative expiry, price history, and a reconciled ledger", () => {
  const d = seed();
  assert.ok(d.products.length >= 25);
  assert.ok(d.suppliers.length >= 5);
  assert.ok(
    d.quotes.filter((q) => q.pid === "ginger" && q.sid === "s0").length > 1,
  );
  assert.ok(d.orders.some((o) => status(o) === "completed"));
  assert.ok(d.orders.some((o) => status(o) === "pending"));
  const m = metrics(d);
  assert.equal(m.total, d.products.length);
  assert.equal(m.stock + m.out, m.total);
  assert.ok(m.low && m.out && m.week && m.expired && m.due);
  assert.equal(m.expiryLoss, 140);
  assert.ok(d.batches.some((b) => b.expiry === today() && b.shop));
  reconcile(d);
  d.products[0].name = "Changed";
  assert.notEqual(seed().products[0].name, "Changed");
});
test("BRAVE trial: 50 requested, 8 transferred, 12 ordered, 7 received, 5 pending", () => {
  const d = seed();
  const initial = metrics(d);
  assert.deepEqual(shortage(d, "oats", 50), {
    shop: 30,
    godown: 8,
    shortage: 20,
    transfer: 8,
    order: 12,
  });
  assert.deepEqual(shortage(d, "oats", 25), {
    shop: 30,
    godown: 8,
    shortage: 0,
    transfer: 0,
    order: 0,
  });
  assert.equal(shortage(d, "oats", 31).transfer, 1);
  const transferId = uid(),
    receiptId = uid();
  move(d, { ...oats, kind: "transfer", place: "godown", qty: 8 }, transferId);
  assert.equal(metrics(d).value, initial.value);
  assert.equal(available(d, "oats"), 38);
  assert.deepEqual(
    d.moves.filter((m) => m.op === transferId).map((m) => [m.place, m.qty]),
    [
      ["godown", -8],
      ["shop", 8],
    ],
  );
  const o = order(d);
  assert.equal(metrics(d).pending, initial.pending + 1);
  assert.equal(shortage(d, "oats", 50).order, 12);
  receive(d, o.id, "oats", 7, "shop", "OT-7", "", day(10), receiptId);
  assert.equal(status(o), "partial");
  assert.equal(available(d, "oats", "shop"), 45);
  assert.equal(shortage(d, "oats", 50).order, 5);
  assert.equal(o.lines[0].qty - o.lines[0].received, 5);
  assert.equal(d.receipts.at(-1)?.bid, d.moves.at(-1)?.bid);
  assert.equal(d.batches.at(-1)?.cost, 72.25);
  assert.equal(metrics(d).value, initial.value + 7 * 72.25);
  rejectsUnchanged(d, () =>
    receive(d, o.id, "oats", 1, "shop", "OT-7", "", "", receiptId),
  );
  rejectsUnchanged(d, () =>
    receive(d, o.id, "oats", 6, "shop", "OT-8", "", ""),
  );
  receive(d, o.id, "oats", 5, "shop", "OT-8", "", "");
  assert.equal(status(o), "completed");
  assert.equal(metrics(d).pending, initial.pending);
  assert.equal(available(d, "oats", "shop"), 50);
  rejectsUnchanged(d, () =>
    receive(d, o.id, "oats", 1, "shop", "OT-9", "", ""),
  );
  reconcile(d);
});
test("partial and cancelled orders retain physical receipts, never accept extra deliveries", () => {
  const d = empty(),
    o = order(d);
  o.lines.push({ pid: "ginger", qty: 1.5, received: 0, cost: 50 });
  receive(d, o.id, "ginger", 0.1, "godown", "G1", "", "");
  receive(d, o.id, "ginger", 1.4, "godown", "G2", "", "");
  assert.equal(status(o), "partial");
  assert.equal(available(d, "oats"), 0);
  assert.equal(available(d, "ginger", "godown"), 1.5);
  o.cancelled = true;
  assert.equal(status(o), "cancelled");
  assert.equal(metrics(d).pending, 0);
  rejectsUnchanged(d, () =>
    receive(d, o.id, "oats", 1, "shop", "OT-1", "", ""),
  );
  assert.equal(d.receipts.length, 2);
  reconcile(d);
});
test("FEFO consumes today, then later dates, then undated, excluding expired lots and preserving cost", () => {
  const d = empty();
  const add = (expiry: string, cost: number) =>
    move(d, { ...oats, kind: "opening", qty: 2, cost, expiry });
  const undated = add("", 12),
    past = add(day(-1), 9),
    later = add(day(3), 11),
    due = add(today(), 10);
  assert.equal(available(d, "oats"), 6);
  rejectsUnchanged(d, () =>
    move(d, { ...oats, kind: "sale", bid: past.id, qty: 1 }),
  );
  rejectsUnchanged(d, () =>
    move(d, { ...oats, kind: "transfer", bid: past.id, qty: 1 }),
  );
  rejectsUnchanged(d, () =>
    move(d, { ...oats, kind: "expiry", bid: due.id, qty: 1 }),
  );
  const saleId = uid();
  move(d, { ...oats, kind: "sale", qty: 5, price: 20 }, saleId);
  assert.deepEqual(
    d.moves.filter((m) => m.op === saleId).map((m) => m.bid),
    [due.id, later.id, undated.id],
  );
  assert.deepEqual(
    d.batches.map((b) => b.shop),
    [1, 2, 0, 0],
  );
  const m = metrics(d);
  assert.equal(m.value, 12);
  assert.equal(m.sales, 100);
  assert.equal(m.profit, 46);
  assert.equal(m.margin, "46.0");
  assert.equal(m.expiryLoss, 0);
  assert.equal(m.expired, 1);
  reconcile(d);
});
test("damaged, expired and dead stock reduce physical counts and produce distinct loss totals", () => {
  const d = empty();
  const old = move(d, {
    ...oats,
    kind: "opening",
    qty: 4,
    cost: 35,
    expiry: day(-3),
  });
  const active = move(d, { ...oats, kind: "opening", qty: 6, cost: 20 });
  move(d, { ...oats, kind: "expiry", qty: 4, bid: old.id });
  rejectsUnchanged(d, () =>
    move(d, { ...oats, kind: "expiry", qty: 4, bid: old.id }),
  );
  move(d, { ...oats, kind: "damage", qty: 2, bid: active.id });
  move(d, { ...oats, kind: "dead", qty: 1, bid: active.id });
  assert.equal(available(d, "oats"), 3);
  assert.equal(metrics(d).expired, 0);
  assert.equal(metrics(d).expiryLoss, 140);
  assert.equal(metrics(d).loss, 200);
  d.moves.at(-1)!.at = "2000-01-01T00:00:00Z";
  assert.equal(metrics(d).loss, 180);
  reconcile(d);
});
test("duplicate transfers and insufficient stock have no effects, including across batches", () => {
  const d = empty();
  const first = move(d, {
    ...oats,
    kind: "opening",
    qty: 4,
    cost: 12,
    expiry: day(1),
  });
  const second = move(d, {
    ...oats,
    kind: "in",
    qty: 3,
    cost: 14,
    expiry: day(2),
  });
  const transfer = { ...oats, kind: "transfer" as const, qty: 6 };
  rejectsUnchanged(d, () => move(d, { ...transfer, qty: 8 }));
  rejectsUnchanged(d, () => move(d, { ...transfer, kind: "sale", qty: 8 }));
  const transferId = uid();
  move(d, transfer, transferId);
  assert.equal(first.godown, 4);
  assert.equal(second.godown, 2);
  assert.equal(metrics(d).value, 90);
  rejectsUnchanged(d, () =>
    move(d, { ...transfer, place: "godown" }, transferId),
  );
  rejectsUnchanged(d, () => move(d, { ...oats, kind: "out", qty: 2 }));
  move(d, { ...oats, kind: "out", qty: 1 });
  assert.equal(available(d, "oats", "shop"), 0);
  assert.equal(available(d, "oats"), 6);
  reconcile(d);
});
test("decimal corrections require a batch and a reason, never make a balance negative", () => {
  const d = empty();
  const b = move(d, {
    ...ginger,
    kind: "purchase",
    qty: 0.1,
    cost: 71.25,
    sid: "s0",
  });
  assert.deepEqual(d.suppliers[0].products, ["ginger"]);
  assert.equal(d.products.find((p) => p.id === "ginger")?.buy, 71.25);
  const change = {
    ...ginger,
    kind: "correction" as const,
    bid: b.id,
    note: "Verified shelf count",
    qty: 0.2,
  };
  rejectsUnchanged(d, () => move(d, { ...change, bid: undefined }));
  rejectsUnchanged(d, () => move(d, { ...change, note: " " }));
  move(d, change);
  assert.equal(b.shop, 0.3);
  assert.equal(shortage(d, "ginger", 0.4).order, 0.1);
  assert.equal(metrics(d).value, 21.375);
  rejectsUnchanged(d, () => move(d, { ...change, qty: -0.301 }));
  move(d, { ...change, qty: -0.299 });
  assert.equal(b.shop, 0.001);
  move(d, { ...ginger, kind: "sale", qty: 0.001 });
  assert.equal(available(d, "ginger"), 0);
  reconcile(d);
});
test("invalid quantities, dates, prices, suppliers and archived products reject without posting", () => {
  const d = empty();
  const input = { ...oats, kind: "purchase" as const, qty: 1 };
  for (const qty of [0, -1, 0.1, NaN, Infinity, 1e9])
    rejectsUnchanged(d, () => move(d, { ...input, qty }));
  for (const cost of [-1, NaN, Infinity])
    rejectsUnchanged(d, () => move(d, { ...input, cost }));
  for (const extra of [
    { mfg: day(1) },
    { expiry: "2025-02-29" },
    { mfg: today(), expiry: day(-1) },
    { sid: "missing" },
    { pid: "missing" },
    { pid: "ginger", qty: 1.0001 },
  ])
    rejectsUnchanged(d, () => move(d, { ...input, ...extra }));
  d.products.find((p) => p.id === "oats")!.archived = true;
  rejectsUnchanged(d, () => move(d, input));
  assert.equal(metrics(d).total, 1);
});
test("expiry counts distinct products and includes days 1 through 7 only in the coming week", () => {
  const d = empty();
  for (const n of [0, 1, 7, 7])
    move(d, { ...oats, kind: "opening", qty: 1, expiry: day(n) });
  move(d, { ...ginger, kind: "opening", qty: 6, expiry: day(8) });
  assert.equal(metrics(d).week, 1);
  assert.equal(metrics(d).due, 1);
  assert.equal(metrics(d).low, 1);
  assert.equal(metrics(d).out, 0);
  assert.equal(metrics(d).margin, null);
});
test("India date rollover, leap days and decimal input", () => {
  assert.equal(day(0, Date.parse("2026-12-31T18:29:59Z")), "2026-12-31");
  assert.equal(day(0, Date.parse("2026-12-31T18:30:00Z")), "2027-01-01");
  assert.equal(validDate("2024-02-29"), true);
  assert.equal(validDate("2025-02-29"), false);
  assert.equal(num(" .25 "), 0.25);
  for (const s of ["", "  ", "0x03", "3e2", "Infinity", "1,000"])
    assert.ok(Number.isNaN(num(s)));
});
