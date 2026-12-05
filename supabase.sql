-- Supabase の SQL Editor で実行してください
create table if not exists cosmetics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  brand text,
  category text,
  color text,
  photo text,
  price integer,
  purchased_on date,
  opened_on date,
  pao_months integer,
  expires_on date,
  remaining integer not null default 100,
  status text not null default 'stock', -- stock=未開封 / using=使用中 / finished=使い切り
  rebuy boolean not null default false,
  memo text,
  created_at timestamptz not null default now()
);
alter table cosmetics enable row level security;
create policy "own select" on cosmetics for select using (auth.uid() = user_id);
create policy "own insert" on cosmetics for insert with check (auth.uid() = user_id);
create policy "own update" on cosmetics for update using (auth.uid() = user_id);
create policy "own delete" on cosmetics for delete using (auth.uid() = user_id);
