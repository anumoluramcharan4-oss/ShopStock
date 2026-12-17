// Test only. Intercept the staging URL and run the actual SQL in a disposable PostgreSQL instance.
import { chromium } from "playwright";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const id = "00000000-0000-4000-8000-000000000001";
await db.exec(
  `create role authenticated; create role anon; create schema auth; create table auth.users(id uuid primary key); insert into auth.users values ('${id}');create function auth.uid() returns uuid language sql as $$ select '${id}'::uuid $$;`,
);
await db.exec(
  readFileSync("supabase/migrations/202612170001_shop.sql", "utf8"),
);
await db.exec(
  `insert into shop_private.owner(id) values ('${id}'); set role authenticated`,
);
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({ viewport: { width: 360, height: 780 } });
p.setDefaultTimeout(6000);
const errors = [];
p.on("pageerror", (e) => errors.push(e));
let outage = false;
try {
  await p.route("https://qa.invalid/**", async (route) => {
    const r = route.request(),
      url = new URL(r.url());
    const reply = (json, status = 200) =>
      route.fulfill({
        json,
        status,
        headers: { "access-control-allow-origin": "*" },
      });
    if (url.pathname.endsWith("/token"))
      return reply({
        access_token: "qa-token",
        token_type: "bearer",
        expires_in: 3600,
        refresh_token: "qa-refresh",
        user: { id, email: "owner@example.invalid" },
      });
    if (url.pathname.endsWith("/logout")) return reply({});
    if (outage) return reply({ code: "offline", message: "offline" }, 400);
    if (r.headers().authorization !== "Bearer qa-token")
      return reply({ message: "unauthorized" }, 403);
    if (url.pathname.endsWith("/read_shop"))
      return reply((await db.query("select public.read_shop() x")).rows[0].x);
    if (url.pathname.endsWith("/commit_shop")) {
      const x = r.postDataJSON();
      return reply(
        (
          await db.query("select public.commit_shop($1,$2,$3::jsonb) x", [
            x.expected_version,
            x.request_id,
            JSON.stringify(x.payload),
          ])
        ).rows[0].x,
      );
    }
    return reply({}, 404);
  });
  await p.goto("http://127.0.0.1:8079");
  const tap = (s) => p.getByText(s, { exact: true }).first().click();
  const fill = (s, v) => p.getByLabel(s).fill(v);
  await fill("Owner email", "owner@example.invalid");
  await fill("Password", "mock-only");
  await tap("Sign in");
  await tap("Inventory");
  await tap("+ Add product");
  await fill(/Product name/, "Ragi");
  await fill(/Purchase price/, "20");
  await fill(/Selling price/, "35");
  outage = true;
  await tap("Save product");
  await p.getByText(/Check your connection/).waitFor();
  outage = false;
  await tap("Save product");
  await p.getByText("Ragi", { exact: true }).waitFor();
  await p.reload();
  await tap("Inventory");
  await p.getByText("Ragi", { exact: true }).waitFor();
  await tap("More");
  await tap("Sign out");
  await p.getByText("Owner sign in").waitFor();
  assert.equal(
    (await db.query("select public.read_shop() x")).rows[0].x.version,
    1,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Mocked owner login, failed save, retry, PostgreSQL commit, restart and sign out passed",
  );
} catch (e) {
  console.log(await p.locator("body").innerText(), errors);
  throw e;
} finally {
  await browser.close();
  await db.close();
}
