# Shop Stock database

Use one isolated Supabase project per owner. The local demo runs without Supabase and has separate device storage. Never transfer the demo into an active shop. Get approval for hosting, access, retention and costs before importing business records.

## Fresh project

1. Disable public signups. Create and confirm the owner's email and password in Supabase Authentication. Copy their **user UUID**.
2. Run [the migration](migrations/202612170001_shop.sql) once in the SQL Editor as the project administrator. Keep the private schema out of the exposed API schemas. Leave the existing root `schema.sql` alone. It belongs to the starter.
3. Replace the placeholder in the following SQL and execute once.

```sql
insert into shop_private.owner (id) values ('OWNER-USER-UUID');
```

4. Set `EXPO_PUBLIC_MODE=production`, `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` locally and rebuild. Never put the service-role key, database credentials or a user's password in the app or repository.
5. On a disposable staging project, sign in, add one product and enter opening quantities for both locations. Sign out and verify an unrelated authenticated test account cannot read or write stock. Reopen as owner and reconcile quantities. Check phone connectivity before using production.

## Optional starter import

For an existing starter database, back it up first and check the deployed table shapes against the legacy SQL. Apply the migration and register the **same** owner. Pause entry and run [import-legacy.sql](import-legacy.sql) only after filling in the verified per-pack costs. It refuses a nonempty destination or missing cost rows. Original tables are preserved and the script checks each batch's ID, location, expiry and count. Original product names group packs exactly. Resolve ambiguous variants before import. The starter did not store catalogue prices or thresholds, so these default to zero until edited. Verify and set them before sales. Rehearse against a backup first.

## API, integrity and limits

- `read_shop()` returns `{version, data}`. The client edits a detached copy of the arrays in `model.ts` and sends `commit_shop(expected_version, request_id, payload)`. Append newly created records to their arrays. Leave existing positions unchanged. The result is the new version.
- A single locked owner row serializes commits. PostgreSQL validates foreign keys, signed movement history, balances, transfer pairs, partial receipts and immutable history before advancing the version in the same transaction. A repeated request ID with identical content returns the original version. Reload after an ambiguous timeout. A conflict (40001) requires refreshing before resubmitting.
- Tables use deny-by-default RLS with direct access revoked. Only two authenticated security-definer RPCs check the caller against the owner UUID. Both pin their search paths. The commit log saves request hashes and timestamps. Stock losses are negative ledger entries with batch costs. Sales allocation and supplier comparison run in the app.
- Designed for a single small pilot store. Each commit validates the complete snapshot. As history grows, measure response size and latency, then move to paged reads and per-operation RPCs before expanding the pilot.

## Reproduce the database checks

Run `npx tsx --test supabase/shop.test.ts` from the project root. The test uses an ephemeral PGlite PostgreSQL database with simulated Auth roles. It exercises the complete demo seed, authorization, stale writes, duplicate retries, partial and final receipts, transfers, rollback and a legacy import. It does not contact Supabase or certify hosted authentication or network behavior.
