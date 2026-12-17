import { Decimal } from "decimal.js";
import type { Data, Place, Order, Kind, Batch } from "./model";
import { uid } from "./uuid";
export { uid };
export const day = (offset = 0, at = Date.now()) =>
  new Date(at + 19800000 + 86400000 * offset).toISOString().slice(0, 10);
export const today = () => day();
export const money = (n: number) =>
  "₹" +
  n.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
export const num = (s: string) =>
  /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) : NaN;
export const round = (n: number) =>
  new Decimal(n).toDecimalPlaces(3).toNumber();
export const validDate = (s: string) =>
  /^\d{4}-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s;
export const expired = (b: Batch) => !!b.expiry && b.expiry < today();
export const available = (d: Data, pid: string, place?: Place) =>
  round(
    d.batches
      .filter((b) => b.pid === pid && !expired(b))
      .reduce((a, b) => a + (place ? b[place] : b.shop + b.godown), 0),
  );
export function shortage(d: Data, pid: string, qty: number) {
  const shop = available(d, pid, "shop"),
    godown = available(d, pid, "godown"),
    shortage = round(Math.max(0, qty - shop)),
    transfer = Math.min(godown, shortage);
  return {
    shop,
    godown,
    shortage,
    transfer,
    order: round(shortage - transfer),
  };
}
export function status(o: Order) {
  return o.cancelled
    ? "cancelled"
    : o.lines.every((l) => l.qty === l.received)
      ? "completed"
      : o.lines.some((l) => l.received > 0)
        ? "partial"
        : "pending";
}
type Input = {
  kind: Kind;
  pid: string;
  place: Place;
  qty: number;
  bid?: string;
  cost?: number;
  price?: number;
  sid?: string;
  lot?: string;
  mfg?: string;
  expiry?: string;
  note?: string;
};
export function move(d: Data, x: Input, op: string = uid()) {
  const {
    pid,
    place,
    kind,
    qty,
    bid,
    sid = "",
    note = "",
    mfg = "",
    expiry = "",
  } = x;
  if (d.moves.some((m) => m.op === op)) throw Error("Duplicate transaction");
  const p = d.products.find((p) => p.id === pid && !p.archived);
  if (!p) throw Error("Select an active product");
  if (
    !Number.isFinite(qty) ||
    Math.abs(qty) > 1e8 ||
    !qty ||
    round(qty) !== qty ||
    (qty < 0 && kind !== "correction") ||
    (["pack", "piece"].includes(p.unit) && !Number.isInteger(qty))
  )
    throw Error("Invalid quantity");
  const at = new Date().toISOString();
  function post(b: Batch, loc: Place, change: number, price: number) {
    b[loc] = round(b[loc] + change);
    d.moves.push({
      id: uid(),
      op,
      at,
      bid: b.id,
      kind,
      place: loc,
      qty: change,
      price,
      note,
    });
  }
  if (["opening", "purchase", "in"].includes(kind)) {
    const cost = x.cost ?? p.buy;
    if (!Number.isFinite(cost) || cost < 0 || cost > 1e9)
      throw Error("Invalid price");
    if (
      (mfg && (!validDate(mfg) || mfg > today())) ||
      (expiry && (!validDate(expiry) || expiry < mfg))
    )
      throw Error("Invalid batch dates");
    if (sid && !d.suppliers.some((s) => s.id === sid))
      throw Error("Select supplier");
    const b: Batch = {
      id: uid(),
      pid,
      sid,
      lot: x.lot?.trim() || "LOT-" + op.slice(0, 8),
      mfg,
      expiry,
      cost,
      shop: 0,
      godown: 0,
    };
    d.batches.push(b);
    post(b, place, qty, cost);
    if (kind === "purchase") {
      p.buy = cost;
      const s = d.suppliers.find((s) => s.id === sid);
      if (s && !s.products.includes(pid)) s.products.push(pid);
    }
    return b;
  }
  if (kind === "correction" && (!bid || !note.trim()))
    throw Error("Select batch and enter reason");
  const price = x.price ?? p.sell;
  if (kind === "sale" && (!Number.isFinite(price) || price < 0 || price > 1e9))
    throw Error("Invalid price");
  const batches = d.batches
    .filter(
      (b) =>
        b.pid === pid &&
        (!bid || bid === b.id) &&
        (kind === "expiry"
          ? expired(b)
          : ["sale", "transfer", "out"].includes(kind)
            ? !expired(b)
            : true),
    )
    .sort((a, b) => (a.expiry || "9999").localeCompare(b.expiry || "9999"));
  if (!batches.length) throw Error("No eligible batch");
  if (kind === "correction" && qty > 0) {
    post(batches[0], place, qty, batches[0].cost);
    return batches[0];
  }
  let left = Math.abs(qty);
  if (round(batches.reduce((n, b) => n + b[place], 0)) < left)
    throw Error("Insufficient stock");
  for (const b of batches) {
    const taken = Math.min(left, b[place]);
    if (!taken) continue;
    post(b, place, -taken, kind === "sale" ? price : b.cost);
    if (kind === "transfer")
      post(b, place === "shop" ? "godown" : "shop", taken, b.cost);
    left = round(left - taken);
    if (!left) break;
  }
  return batches[0];
}
export function receive(
  d: Data,
  oid: string,
  pid: string,
  qty: number,
  place: Place,
  lot: string,
  mfg: string,
  expiry: string,
  op: string = uid(),
) {
  const o = d.orders.find((o) => o.id === oid),
    l = o?.lines.find((l) => l.pid === pid);
  if (!o || o.cancelled || !l || round(l.received + qty) > l.qty)
    throw Error("Check remaining order quantity");
  const b = move(
    d,
    {
      pid,
      qty,
      place,
      lot,
      mfg,
      expiry,
      kind: "purchase",
      sid: o.sid,
      cost: l.cost,
    },
    op,
  );
  l.received = round(l.received + qty);
  d.receipts.push({
    id: op,
    oid,
    bid: b.id,
    qty,
    at: d.moves[d.moves.length - 1].at,
  });
}
export function metrics(d: Data) {
  const ps = d.products.filter((p) => !p.archived),
    bs = d.batches.filter((b) => b.shop + b.godown > 0);
  const count = (from: string, to: string) =>
    new Set(
      bs
        .filter((b) => b.expiry && b.expiry >= from && b.expiry <= to)
        .map((b) => b.pid),
    ).size;
  let value = new Decimal(0),
    loss = new Decimal(0),
    expiryLoss = new Decimal(0),
    sales = new Decimal(0),
    cost = new Decimal(0);
  for (const b of bs)
    if (!expired(b))
      value = value.plus(new Decimal(b.shop).plus(b.godown).times(b.cost));
  const byId = new Map(d.batches.map((b) => [b.id, b]));
  for (const m of d.moves) {
    if (day(0, Date.parse(m.at)).slice(0, 7) !== today().slice(0, 7)) continue;
    const amount = new Decimal(-m.qty).times(byId.get(m.bid)!.cost);
    if (["damage", "expiry", "dead"].includes(m.kind)) loss = loss.plus(amount);
    if (m.kind === "expiry") expiryLoss = expiryLoss.plus(amount);
    if (m.kind === "sale") {
      sales = sales.plus(new Decimal(-m.qty).times(m.price));
      cost = cost.plus(amount);
    }
  }
  return {
    total: ps.length,
    stock: ps.filter((p) => available(d, p.id) > 0).length,
    low: ps.filter((p) => available(d, p.id) > 0 && available(d, p.id) <= p.min)
      .length,
    out: ps.filter((p) => !available(d, p.id)).length,
    due: count(today(), today()),
    week: count(day(1), day(7)),
    expired: count("0001", day(-1)),
    pending: d.orders.filter((o) => ["pending", "partial"].includes(status(o)))
      .length,
    value: +value,
    loss: +loss,
    expiryLoss: +expiryLoss,
    sales: +sales,
    profit: +sales.minus(cost),
    margin: sales.isZero()
      ? null
      : sales.minus(cost).div(sales).times(100).toFixed(1),
  };
}
