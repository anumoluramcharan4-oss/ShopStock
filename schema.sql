-- Run once in a dedicated Supabase project. Disable public signups and
-- create one owner in Authentication before setting up the shop.
begin;
create table public.shop_owner (
  singleton boolean primary key default true check (singleton),
  id uuid unique not null references auth.users(id)
);
alter table public.shop_owner enable row level security;
revoke all on public.shop_owner from anon, authenticated;
grant select on public.shop_owner to authenticated;
create policy own_profile on public.shop_owner for select to authenticated
  using (id = auth.uid());

create table public.batches (
  id uuid primary key default gen_random_uuid(),
  product text not null check (length(trim(product)) > 0),
  place text not null check (place in ('shop','godown')),
  packs integer not null check (packs >= 0),
  expires date not null
);
alter table public.batches enable row level security;
revoke all on public.batches from anon, authenticated;
grant select on public.batches to authenticated;
create policy owner_read on public.batches for select to authenticated
  using (exists (select 1 from public.shop_owner where id = auth.uid()));
commit;
-- Separately insert the owner's Auth UUID into public.shop_owner(id).
