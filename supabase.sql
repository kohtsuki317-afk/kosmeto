-- Kosmeto 用のテーブル（SupabaseのSQL Editorに貼り付けて「Run」）
create table if not exists public.cosmetics (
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
alter table public.cosmetics enable row level security;
drop policy if exists "own rows" on public.cosmetics;
create policy "own rows" on public.cosmetics for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
