import { Decimal } from "decimal.js";
import type { Product, Quote } from "./model";

const D = Decimal;
export const key = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
export const quoteUnits = (unit: Product["unit"]) =>
  unit === "kg" ? ["kg", "g"] : unit === "L" ? ["L", "ml"] : [unit];

export function asBase(q: Quote, p: Product) {
  if (
    q.pid !== p.id ||
    !quoteUnits(p.unit).includes(q.unit) ||
    !(q.qty > 0 && q.amount > 0)
  )
    throw Error("Incompatible quotation");
  return new D(q.qty).div(q.unit === "g" || q.unit === "ml" ? 1000 : 1);
}
export const unitRate = (q: Quote, p: Product) =>
  new D(q.amount).div(asBase(q, p));

// Latest wins on a date tie. Backdated bills do not replace newer quotes.
export function recent(quotes: Quote[], pid: string) {
  return quotes
    .filter((q) => q.pid === pid)
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date));
}
export function current(quotes: Quote[], pid: string) {
  const seen = new Set<string>();
  return recent(quotes, pid).filter((q) => {
    const pair = JSON.stringify([q.sid, key(q.grade)]);
    if (seen.has(pair)) return false;
    seen.add(pair);
    return true;
  });
}
export function compare(
  quotes: Quote[],
  p: Product,
  qty: number,
  grade: string,
  terms: string,
) {
  if (!Number.isFinite(qty) || qty <= 0) return [];
  const rows = current(quotes, p.id).map((q) => {
    const base = asBase(q, p);
    const packs = D.max(qty, q.moq).div(base).ceil();
    const orderQty = packs.times(base);
    const total = packs.times(q.amount).plus(q.fee ?? 0);
    const reason =
      key(q.grade) !== key(grade)
        ? "grade"
        : !key(q.terms) || key(q.terms) !== key(terms)
          ? "terms"
          : q.fee === null
            ? "fee"
            : q.available !== null && orderQty.gt(q.available)
              ? "short"
              : !orderQty.eq(qty)
                ? "excess"
                : null;
    return { q, total, orderQty, packs, rate: unitRate(q, p), reason };
  });
  rows.sort(
    (a, b) => Number(!!a.reason) - Number(!!b.reason) || a.total.cmp(b.total),
  );
  const best = rows.find((r) => !r.reason)?.total;
  return rows.map((r) => ({
    ...r,
    lowest: !!best && !r.reason && r.total.eq(best),
    saving: !best || r.reason ? null : r.total.minus(best).toNumber(),
  }));
}
export function delta(q: Quote, old: Quote, p: Product) {
  if (q.sid !== old.sid || key(q.grade) !== key(old.grade))
    throw Error("Incompatible history");
  const prev = unitRate(old, p);
  const diff = unitRate(q, p).minus(prev);
  return {
    diff: diff.toNumber(),
    percent: diff.div(prev).times(100).toFixed(1),
  };
}
