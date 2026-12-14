-- Finance Tracker accounts schema
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text default '',
  business text default '',
  premium_until timestamptz,
  created_at timestamptz default now()
);
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  amount numeric not null check (amount > 0),
  type text not null check (type in ('income','expense')),
  category text default 'Other',
  context text not null check (context in ('business','personal')),
  date date not null default current_date,
  created_at timestamptz default now()
);
alter table public.profiles enable row level security;
alter table public.transactions enable row level security;
create policy "own profile" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "own transactions" on public.transactions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
