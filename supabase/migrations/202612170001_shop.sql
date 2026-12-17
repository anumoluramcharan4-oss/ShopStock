-- One private shop. No role used by the mobile application has direct table access.
begin;
create schema shop_private;
revoke all on schema shop_private from public, anon, authenticated;
set local search_path = shop_private, pg_catalog;

create domain ident as text check (length(btrim(value)) between 1 and 160);
create domain units as numeric check (value between 0 and 1000000000 and value = round(value, 3));
create domain rupees as numeric check (value between 0 and 1000000000 and value = round(value, 6));
create table owner (
  singleton boolean primary key default true check(singleton),
  id uuid unique not null references auth.users(id),
  version integer not null default 0 check(version >= 0)
);
create table commits (
  request_id ident primary key, digest bytea not null, version integer unique not null,
  actor uuid not null references owner(id), committed_at timestamptz not null default now()
);
create table products (
  pos integer unique not null, id ident primary key, name text not null check(btrim(name)<>''),
  brand text not null, category text not null, variant text not null, sku text not null,
  unit text not null check(unit in ('pack','piece','kg','L')), pack text not null,
  buy rupees not null, sell rupees not null, min units not null, archived boolean not null
);
create unique index sku_ci on products(lower(btrim(sku))) where btrim(sku)<>'';
create table suppliers (
  pos integer unique not null, id ident primary key, name text not null check(btrim(name)<>''),
  phone text not null, address text not null, payments text[] not null,
  rating numeric not null check(rating between 0 and 5), review text not null,
  notes text not null, delivery text not null
);
create table supplier_products (
  sid ident references suppliers, pid ident references products, pos integer not null,
  primary key(sid,pid), unique(sid,pos)
);
create index supplier_lookup on supplier_products(pid);
create table batches (
  pos integer unique not null, id ident primary key, pid ident not null references products,
  lot text not null, mfg date, expiry date, cost rupees not null, sid ident references suppliers,
  shop units not null, godown units not null, check(expiry >= mfg)
);
create index batches_fefo on batches(pid,expiry);
create table moves (
  pos integer unique not null, id ident primary key, bid ident not null references batches,
  kind text not null, place text not null check(place in ('shop','godown')),
  qty numeric not null check(qty <> 0 and abs(qty) <= 1000000000 and round(qty,3)=qty),
  price rupees not null, at text not null check(isfinite(at::timestamptz)),
  note text not null, op ident not null,
  check(case
    when kind in ('opening','purchase','in') then qty>0
    when kind in ('sale','out','damage','expiry','dead') then qty<0
    when kind='correction' then btrim(note)<>''
    else kind='transfer' end),
  unique(op,bid,place)
);
create index moves_ledger on moves(bid,place,pos);
create table quotes (
  pos integer unique not null, id ident primary key, sid ident not null references suppliers,
  pid ident not null references products, date date not null, qty units not null check(qty>0),
  unit text not null, amount rupees not null check(amount>0), grade text not null,
  moq units not null, fee rupees, available units, terms text not null
);
create index quote_history on quotes(pid,sid,date desc);
create table orders (
  pos integer unique not null, id ident primary key, sid ident not null references suppliers,
  date date not null, expected date, confirmed boolean not null, cancelled boolean not null,
  check(not confirmed or expected is not null)
);
create index open_orders on orders(sid,expected) where not cancelled;
create table lines (
  oid ident references orders, pos integer not null, pid ident references products,
  qty units not null check(qty>0), cost rupees not null, received units not null check(received<=qty),
  primary key(oid,pid), unique(oid,pos)
);
create table receipts (
  pos integer unique not null, id ident primary key, oid ident not null references orders,
  bid ident unique not null references batches, qty units not null check(qty>0),
  at text not null check(isfinite(at::timestamptz))
);
create index receipts_order on receipts(oid);
do $$
declare table_name text;
begin
  foreach table_name in array array['owner','commits','products','suppliers','supplier_products',
    'batches','moves','quotes','orders','lines','receipts'] loop
    execute format('alter table shop_private.%I enable row level security', table_name);
  end loop;
end $$;
revoke all on all tables in schema shop_private from public, anon, authenticated;

-- Construct the exact wire shape in model.ts. Stable positions break ties for quotes on one day.
create function snapshot() returns jsonb language sql stable
set search_path = pg_catalog, shop_private, pg_temp as $$
select jsonb_build_object(
  'products', coalesce((select jsonb_agg(to_jsonb(p)-'pos' order by pos) from products p),'[]'),
  'suppliers', coalesce((select jsonb_agg((to_jsonb(s)-'pos') || jsonb_build_object(
    'products', coalesce((select jsonb_agg(pid order by sp.pos) from supplier_products sp where sp.sid=s.id),'[]')
  ) order by pos) from suppliers s),'[]'),
  'batches', coalesce((select jsonb_agg((to_jsonb(b)-'pos') || jsonb_build_object(
    'mfg',coalesce(mfg::text,''), 'expiry',coalesce(expiry::text,''),'sid',coalesce(sid::text,'')
  ) order by pos) from batches b),'[]'),
  'moves', coalesce((select jsonb_agg(to_jsonb(m)-'pos' order by pos) from moves m),'[]'),
  'quotes', coalesce((select jsonb_agg(to_jsonb(q)-'pos' order by pos) from quotes q),'[]'),
  'orders', coalesce((select jsonb_agg((to_jsonb(o)-'pos') || jsonb_build_object(
    'expected', coalesce(expected::text,''),
    'lines', (select jsonb_agg(to_jsonb(l)-'pos'-'oid' order by l.pos) from lines l where l.oid=o.id)
  ) order by pos) from orders o),'[]'),
  'receipts', coalesce((select jsonb_agg(to_jsonb(r)-'pos' order by pos) from receipts r),'[]')
)
$$;

create function public.read_shop() returns jsonb language plpgsql stable security definer
set search_path = pg_catalog, shop_private, pg_temp as $$
declare v integer;
begin
  select version into v from owner where id = auth.uid();
  if not found then raise exception 'owner required' using errcode='42501'; end if;
  return jsonb_build_object('version',v,'data',snapshot());
end $$;

create function public.commit_shop(expected_version integer, request_id text, payload jsonb)
returns integer language plpgsql security definer
set search_path = pg_catalog, shop_private, pg_temp as $$
declare
  v integer; previous commits; fingerprint bytea;
  n_moves integer; n_receipts integer;
begin
  select version into v from owner where id=auth.uid() for update;
  if not found then raise exception 'owner required' using errcode='42501'; end if;
  fingerprint := sha256(convert_to(jsonb_build_array(expected_version,payload)::text,'UTF8'));
  select * into previous from commits c where c.request_id = $2;
  if found then
    if previous.digest <> fingerprint then raise exception 'request reused with different data'; end if;
    return previous.version;
  end if;
  if v is distinct from expected_version then raise exception 'stale version: reload shop' using errcode='40001'; end if;
  select count(*) into n_moves from moves;
  select count(*) into n_receipts from receipts;

  -- A movement may not change denomination when a product is edited.
  if exists (select from jsonb_array_elements(payload->'products') x join products p on p.id=x->>'id'
    where p.unit<>x->>'unit' and (exists(select from batches b where b.pid=p.id)
      or exists(select from quotes q where q.pid=p.id) or exists(select from lines l where l.pid=p.id)))
    then raise exception 'cannot change stocked unit'; end if;
  insert into products
  select n, x->>'id', x->>'name',x->>'brand',x->>'category',x->>'variant',x->>'sku',
         x->>'unit',x->>'pack',(x->>'buy')::numeric,(x->>'sell')::numeric,(x->>'min')::numeric,
         (x->>'archived')::boolean
    from jsonb_array_elements(payload->'products') with ordinality a(x,n)
  on conflict(id) do update set
    name=excluded.name,brand=excluded.brand,category=excluded.category,variant=excluded.variant,
    sku=excluded.sku,unit=excluded.unit,pack=excluded.pack,buy=excluded.buy,sell=excluded.sell,
    min=excluded.min,archived=excluded.archived;

  insert into suppliers
  select n,x->>'id',x->>'name',x->>'phone',x->>'address',array(select jsonb_array_elements_text(x->'payments')),
         (x->>'rating')::numeric,x->>'review',x->>'notes',x->>'delivery'
    from jsonb_array_elements(payload->'suppliers') with ordinality a(x,n)
  on conflict(id) do update set name=excluded.name,phone=excluded.phone,address=excluded.address,
    payments=excluded.payments,rating=excluded.rating,review=excluded.review,notes=excluded.notes,
    delivery=excluded.delivery;
  delete from supplier_products;
  insert into supplier_products
  select x->>'id',pid,n from jsonb_array_elements(payload->'suppliers') x
    cross join lateral jsonb_array_elements_text(x->'products') with ordinality a(pid,n);

  insert into batches
  select n,x->>'id',x->>'pid',x->>'lot',nullif(x->>'mfg','')::date,nullif(x->>'expiry','')::date,
    (x->>'cost')::numeric,nullif(x->>'sid',''),(x->>'shop')::numeric,(x->>'godown')::numeric
    from jsonb_array_elements(payload->'batches') with ordinality a(x,n)
  on conflict(id) do update set shop=excluded.shop,godown=excluded.godown;

  -- Only new history can be inserted. The final round trip rejects edits, omissions and reordering.
  insert into moves
  select n,x->>'id',x->>'bid',x->>'kind',x->>'place',(x->>'qty')::numeric,(x->>'price')::numeric,
     x->>'at',x->>'note',x->>'op' from jsonb_array_elements(payload->'moves') with ordinality a(x,n)
    where n>n_moves;
  insert into quotes
  select n,x->>'id',x->>'sid',x->>'pid',(x->>'date')::date,(x->>'qty')::numeric,x->>'unit',
    (x->>'amount')::numeric,x->>'grade',(x->>'moq')::numeric,(x->>'fee')::numeric,
    (x->>'available')::numeric,x->>'terms'
    from jsonb_array_elements(payload->'quotes') with ordinality a(x,n) where n>(select count(*) from quotes);

  if exists(select from jsonb_array_elements(payload->'receipts') with ordinality a(x,n)
    join orders o on o.id=x->>'oid' where n>n_receipts and o.cancelled)
    then raise exception 'order cancelled'; end if;
  if exists(select from jsonb_array_elements(payload->'orders') x join orders o on o.id=x->>'id'
    where jsonb_array_length(x->'lines')<>(select count(*) from lines l where l.oid=o.id))
    then raise exception 'cannot add or remove placed order lines'; end if;
  insert into orders
  select n,x->>'id',x->>'sid',(x->>'date')::date,nullif(x->>'expected','')::date,
         (x->>'confirmed')::boolean,(x->>'cancelled')::boolean
    from jsonb_array_elements(payload->'orders') with ordinality a(x,n)
  on conflict(id) do update set expected=excluded.expected,confirmed=excluded.confirmed,
    cancelled=orders.cancelled or excluded.cancelled;

  insert into lines
  select x->>'id',n,l->>'pid',(l->>'qty')::numeric,(l->>'cost')::numeric,(l->>'received')::numeric
    from jsonb_array_elements(payload->'orders') x
    cross join lateral jsonb_array_elements(x->'lines') with ordinality a(l,n)
  on conflict(oid,pid) do update set received=excluded.received;
  insert into receipts
  select n,x->>'id',x->>'oid',x->>'bid',(x->>'qty')::numeric,x->>'at'
    from jsonb_array_elements(payload->'receipts') with ordinality a(x,n) where n>n_receipts;

  if exists(select from moves m join moves prior on prior.op=m.op
    where m.pos>n_moves and prior.pos<=n_moves)
    then raise exception 'duplicate movement operation'; end if;
  if exists(select from products p where p.archived and (
      exists(select from batches b where b.pid=p.id and b.shop+b.godown>0)
      or exists(select from lines l join orders o on o.id=l.oid
        where l.pid=p.id and not o.cancelled and l.received<l.qty)))
    then raise exception 'archived product with stock or open order'; end if;
  if exists(select from batches b left join (
    select bid,sum(qty) filter(where place='shop') as shop,sum(qty) filter(where place='godown') as godown
    from moves group by bid) m on b.id=m.bid
    where b.shop<>coalesce(m.shop,0) or b.godown<>coalesce(m.godown,0))
    then raise exception 'ledger mismatch'; end if;
  if exists(select from (
    select sum(qty) over(partition by bid,place order by pos) balance from moves) v where balance<0)
    then raise exception 'negative running balance'; end if;
  if exists(select from moves where kind='transfer' group by op,bid having count(*)<>2 or sum(qty)<>0)
    then raise exception 'unbalanced transfer'; end if;
  if exists(select from moves m join batches b on b.id=m.bid join products p on p.id=b.pid
    where m.pos>n_moves and (
      (p.unit in ('piece','pack') and m.qty<>trunc(m.qty))
      or (m.kind in ('sale','transfer') and b.expiry<(now() at time zone 'Asia/Kolkata')::date)
      or (m.kind='expiry' and (b.expiry is null or b.expiry>=(now() at time zone 'Asia/Kolkata')::date))))
    then raise exception 'invalid quantity or expiry'; end if;
  if exists(select from receipts r join batches b on r.bid=b.id join orders o on o.id=r.oid
    left join lines l on l.oid=r.oid and l.pid=b.pid
    left join moves m on m.op=r.id and m.kind='purchase' and m.bid=r.bid
    where l.pid is null or l.cost<>b.cost or o.sid is distinct from b.sid
      or m.qty is distinct from r.qty or m.price<>b.cost or m.at<>r.at
      or (r.pos>n_receipts and (m.pos<=n_moves or o.cancelled)))
    then raise exception 'invalid receipt'; end if;
  if exists(select from lines l where received<>coalesce((
    select sum(r.qty) from receipts r join batches b on b.id=r.bid
    where r.oid=l.oid and b.pid=l.pid),0))
    then raise exception 'received quantity mismatch'; end if;
  if exists(select from orders o where not exists(select from lines l where l.oid=o.id))
    then raise exception 'empty order'; end if;
  if payload is distinct from snapshot() then raise exception 'invalid shape or immutable record changed'; end if;
  update owner set version=version+1 where id=auth.uid() returning version into v;
  insert into commits values($2,fingerprint,v,auth.uid(),now());
  return v;
end $$;

revoke all on function snapshot() from public, anon, authenticated;
revoke all on function public.read_shop(), public.commit_shop(integer,text,jsonb) from public, anon, authenticated;
grant execute on function public.read_shop(), public.commit_shop(integer,text,jsonb) to authenticated;
commit;
