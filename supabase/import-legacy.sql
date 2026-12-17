-- OPTIONAL owner-approved import only. Existing public tables stay intact.
-- Run after the migration in the original project, while legacy writes are paused.
-- Keep a backup. Fill in one purchase cost (INR per pack) per original batch UUID.
begin;
set local search_path=pg_catalog,shop_private,pg_temp;
create temporary table verified_costs(batch_id uuid primary key, cost shop_private.rupees not null) on commit drop;
-- insert into verified_costs values ('UUID_FROM_PUBLIC_BATCHES', 35.00);

do $$
declare old_owner uuid; new_owner uuid; rev integer;
begin
  select id into strict old_owner from public.shop_owner;
  select id,version into strict new_owner,rev from shop_private.owner for update;
  if old_owner is distinct from new_owner or rev<>0 or exists(select from shop_private.products)
    then raise exception 'import requires same owner and empty destination'; end if;
  lock table public.batches in share mode;
  if not exists(select from public.batches) or exists(
    select from public.batches b full join pg_temp.verified_costs c on c.batch_id=b.id
    where c.batch_id is null or b.id is null)
    then raise exception 'verify every original batch and supply a cost per pack'; end if;

  insert into shop_private.products
  select row_number() over(order by product), 'legacy-'||md5(product),product,'','','','',
    'pack','',0,0,0,false from public.batches group by product;
  insert into shop_private.batches
  select row_number() over(order by b.id), b.id::text, 'legacy-'||md5(b.product),
    'Legacy '||left(b.id::text,8),null,b.expires,c.cost,null,
    case when place='shop' then packs else 0 end, case when place='godown' then packs else 0 end
    from public.batches b join pg_temp.verified_costs c on c.batch_id=b.id;

  insert into shop_private.moves
  select row_number() over(order by b.id), 'opening-'||b.id,b.id::text,'opening',place,packs,c.cost,
    to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'Starter import','import-'||b.id
    from public.batches b join pg_temp.verified_costs c on c.batch_id=b.id where packs>0;
  if exists(
    select from public.batches b left join shop_private.batches n on n.id=b.id::text
    where n.id is null or n.expiry<>b.expires or n.shop+n.godown<>b.packs
      or (case b.place when 'shop' then n.shop else n.godown end)<>b.packs
      or coalesce((select sum(qty) from shop_private.moves where bid=n.id),0)<>b.packs
    ) then raise exception 'import reconciliation failed'; end if;
  update shop_private.owner set version=1 where id=new_owner;
  insert into shop_private.commits values('legacy-import',sha256(convert_to(shop_private.snapshot()::text,'UTF8')),1,new_owner,now());
end $$;
commit;
