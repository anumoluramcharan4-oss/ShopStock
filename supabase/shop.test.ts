/// <reference types="node" />
import { seed } from "../seed";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { move, receive, day } from "../domain";
import type { Data } from "../model";

test("Supabase RPCs with local PostgreSQL and simulated auth.uid()", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const id = "00000000-0000-4000-8000-000000000001";
  await db.exec(`create role anon; create role authenticated;
 create schema auth; create table auth.users(id uuid primary key);
 insert into auth.users values ('${id}');
 create function auth.uid() returns uuid language sql as $$
 select current_setting('app.uid',true)::uuid $$;`);
  await db.exec(
    readFileSync("supabase/migrations/202612170001_shop.sql", "utf8"),
  );
  const read = async () =>
    (
      await db.query<{ result: { version: number; data: Data } }>(
        "select public.read_shop() result",
      )
    ).rows[0].result;
  const commit = async (v: number, key: string, d: Data) =>
    (
      await db.query<{ result: number }>(
        "select public.commit_shop($1,$2,$3::jsonb) result",
        [v, key, JSON.stringify(d)],
      )
    ).rows[0].result;
  const empty: Data = {
    products: [],
    suppliers: [],
    batches: [],
    moves: [],
    quotes: [],
    orders: [],
    receipts: [],
  };
  await db.exec(
    `insert into shop_private.owner(id) values ('${id}'); set role anon`,
  );
  await assert.rejects(read(), /permission denied/);
  await assert.rejects(commit(0, "other", empty), /permission denied/);
  await db.exec(
    "set role authenticated; set app.uid='11111111-1111-4111-8111-111111111111'",
  );
  await assert.rejects(read(), /owner required/);
  await assert.rejects(commit(0, "other", empty), /owner required/);
  await db.exec(`set app.uid='${id}'`);
  await assert.rejects(
    db.exec("delete from shop_private.moves"),
    /permission denied/,
  );
  assert.deepEqual(await read(), { version: 0, data: empty });
  const d = structuredClone(empty);
  d.products.push({
    id: "oats",
    sku: "OATS",
    name: "Oats",
    category: "Breakfast",
    unit: "pack",
    buy: 35,
    sell: 40,
    brand: "Example",
    pack: "500g",
    min: 2,
    variant: "",
    archived: false,
  });
  d.suppliers.push({
    id: "s",
    name: "Demo",
    phone: "",
    address: "",
    products: ["oats"],
    payments: ["Cash"],
    review: "",
    rating: 4,
    notes: "",
    delivery: "",
  });
  d.quotes.push({
    id: "q",
    sid: "s",
    pid: "oats",
    date: day(),
    qty: 10,
    unit: "pack",
    amount: 350,
    grade: "",
    moq: 1,
    fee: null,
    available: null,
    terms: "",
  });
  d.orders.push({
    id: "o",
    sid: "s",
    lines: [{ pid: "oats", qty: 12, cost: 35, received: 0 }],
    date: day(),
    expected: "",
    confirmed: false,
    cancelled: false,
  });
  move(d, { kind: "opening", pid: "oats", qty: 30, place: "shop", cost: 35 });
  move(d, {
    kind: "opening",
    pid: "oats",
    qty: 8,
    place: "godown",
    cost: 35,
    expiry: day(7),
  });
  assert.equal(await commit(0, "first", d), 1);
  assert.equal(await commit(0, "first", d), 1);
  assert.deepEqual(await read(), { version: 1, data: d });
  move(d, { kind: "transfer", pid: "oats", qty: 8, place: "godown" });
  receive(d, "o", "oats", 7, "shop", "R1", "", "");
  await assert.rejects(commit(0, "first", d), /reused/);
  await assert.rejects(commit(0, "other", d), /stale version/);
  assert.equal(await commit(1, "second", d), 2);
  assert.deepEqual(await read(), { version: 2, data: d });
  async function invalid(fn: (data: Data) => void, err: RegExp) {
    const bad = structuredClone(d);
    fn(bad);
    await assert.rejects(commit(2, "retry", bad), err);
    assert.deepEqual(await read(), { version: 2, data: d });
  }
  await invalid((s) => s.batches[0].shop++, /ledger mismatch/);
  await invalid((s) => (s.batches[0].shop = -1), /violates check constraint/);
  await invalid((s) => s.quotes[0].amount++, /immutable/);
  await invalid((s) => (s.moves[0].note = "changed"), /immutable/);
  await invalid((s) => s.receipts[0].qty++, /immutable/);
  await invalid((s) => s.orders[0].lines[0].received++, /quantity mismatch/);
  await invalid(
    (s) => (s.orders[0].lines[0].received = 13),
    /violates check constraint/,
  );
  await invalid((s) => {
    move(s, { kind: "transfer", pid: "oats", place: "shop", qty: 1 });
    s.moves.pop();
    s.batches[1].godown--;
  }, /unbalanced transfer/);
  d.suppliers[0].rating = 5;
  receive(d, "o", "oats", 5, "godown", "R2", "", "");
  assert.equal(await commit(2, "retry", d), 3);
  assert.deepEqual(await read(), { version: 3, data: d });

  // Exercise every seeded record against a fresh shop in the same ephemeral database.
  await db.exec(`reset role; truncate table shop_private.owner, shop_private.products, shop_private.suppliers cascade;
 insert into shop_private.owner(id) values ('${id}'); set role authenticated`);
  const demo = seed();
  assert.equal(await commit(0, "demo", demo), 1);
  assert.deepEqual(await read(), { version: 1, data: demo });
  move(demo, { kind: "transfer", pid: "oats", qty: 8, place: "godown" });
  assert.equal(await commit(1, "transfer", demo), 2);
  assert.deepEqual(await read(), { version: 2, data: demo });

  await db.exec(`reset role; truncate table shop_private.owner, shop_private.products, shop_private.suppliers cascade;
 insert into shop_private.owner(id) values ('${id}');`);
  await db.exec(readFileSync("schema.sql", "utf8"));
  await db.exec(`insert into public.shop_owner(id) values ('${id}');
 insert into public.batches(id,product,place,packs,expires) values
 ('${id}','Old oats','shop',3,'2099-12-31'),('11111111-1111-4111-8111-111111111111','Old oats','godown',0,'2099-12-31');`);
  const migration = readFileSync("supabase/import-legacy.sql", "utf8");
  await assert.rejects(db.exec(migration), /verify every/);
  await db.exec("rollback");
  await db.exec(
    migration.replace(
      /-- insert into verified_costs .*/,
      `insert into verified_costs values ('${id}',35),('11111111-1111-4111-8111-111111111111',36);`,
    ),
  );
  await db.exec("set role authenticated");
  const imported = await read();
  assert.equal(imported.version, 1);
  assert.equal(imported.data.products.length, 1);
  assert.equal(imported.data.batches[0].id, id);
  assert.equal(imported.data.batches[0].shop, 3);
  assert.equal(imported.data.moves.length, 1);
  assert.equal(await commit(1, "after-import", imported.data), 2);
});
