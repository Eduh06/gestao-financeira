-- Schema inicial GestãoFinanceira (PostgreSQL / Supabase)
-- Execute este arquivo no SQL Editor do seu projeto Supabase.

create extension if not exists "pgcrypto";

-- 1. Usuários (espelha auth.users automaticamente via trigger)
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  created_at timestamptz not null default now()
);

-- Trigger automático para criar o perfil em public.users ao cadastrar no Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.users (id, email)
  values (new.id, coalesce(new.email, new.id::text || '@gestaofinanceira.local'))
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Regras de recorrência (fixas mensais)
create table if not exists public.recurring_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  type text not null check (type in ('income', 'expense')),
  description text not null,
  amount numeric(14, 2) not null check (amount > 0),
  category text not null default 'outros',
  day_of_month integer not null check (day_of_month between 1 and 31),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. Lançamentos (transactions)
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  type text not null check (type in ('income', 'expense', 'goal_contribution')),
  description text not null,
  amount numeric(14, 2) not null check (amount > 0),
  category text not null default 'outros',
  date date not null,
  status text not null default 'paid' check (status in ('pending', 'paid')),
  recurring_rule_id uuid references public.recurring_rules(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_transactions_user_date on public.transactions (user_id, date desc);
create index if not exists idx_transactions_recurring on public.transactions (recurring_rule_id, date);

-- 4. Metas / Objetivos
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  name text not null,
  icon text not null default '🎯',
  target_amount numeric(14, 2) not null check (target_amount > 0),
  current_amount numeric(14, 2) not null default 0 check (current_amount >= 0),
  monthly_contribution numeric(14, 2) not null default 0 check (monthly_contribution >= 0),
  target_date date,
  status text not null default 'active' check (status in ('active', 'completed')),
  created_at timestamptz not null default now()
);

-- 5. Carteira de Investimentos
create table if not exists public.investments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  ticker text not null,
  asset_class text not null check (asset_class in ('fixed_income', 'stock', 'fii')),
  quantity numeric(18, 6) not null default 0 check (quantity >= 0),
  average_price numeric(14, 4) not null default 0 check (average_price >= 0),
  cdi_percentage numeric(6, 2),
  is_tax_exempt boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (user_id, ticker)
);

-- 6. Agenda de Dividendos / Proventos
create table if not exists public.dividends (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  ticker text not null,
  amount_per_share numeric(14, 6) not null check (amount_per_share >= 0),
  total_amount numeric(14, 2) not null check (total_amount >= 0),
  com_date date not null,
  payment_date date not null,
  status text not null default 'announced' check (status in ('announced', 'paid')),
  unique (user_id, ticker, com_date, payment_date)
);

-- 7. Controle de meses já populados pelas regras de recorrência (idempotência entre dispositivos)
create table if not exists public.generated_months (
  user_id uuid not null references public.users(id) on delete cascade,
  month_key text not null check (month_key ~ '^\d{4}-\d{2}$'),
  generated_at timestamptz not null default now(),
  primary key (user_id, month_key)
);

-- 8. Taxas de mercado (CDI anual etc.)
create table if not exists public.market_rates (
  key text primary key,
  value numeric(8, 4) not null,
  updated_at timestamptz not null default now()
);

-- Row Level Security (RLS)
alter table public.users enable row level security;
alter table public.recurring_rules enable row level security;
alter table public.transactions enable row level security;
alter table public.goals enable row level security;
alter table public.investments enable row level security;
alter table public.dividends enable row level security;
alter table public.generated_months enable row level security;
alter table public.market_rates enable row level security;

drop policy if exists "users_own" on public.users;
create policy "users_own" on public.users for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "recurring_own" on public.recurring_rules;
create policy "recurring_own" on public.recurring_rules for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "transactions_own" on public.transactions;
create policy "transactions_own" on public.transactions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "goals_own" on public.goals;
create policy "goals_own" on public.goals for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "investments_own" on public.investments;
create policy "investments_own" on public.investments for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "dividends_own" on public.dividends;
create policy "dividends_own" on public.dividends for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "generated_months_own" on public.generated_months;
create policy "generated_months_own" on public.generated_months for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "market_rates_read" on public.market_rates;
create policy "market_rates_read" on public.market_rates for select using (true);

drop policy if exists "market_rates_write_auth" on public.market_rates;
create policy "market_rates_write_auth" on public.market_rates for insert with check (auth.role() = 'authenticated');

drop policy if exists "market_rates_update_auth" on public.market_rates;
create policy "market_rates_update_auth" on public.market_rates for update using (auth.role() = 'authenticated');

-- Permissões explícitas da Data API (necessárias para projetos Supabase com publishable keys)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table
  public.users,
  public.recurring_rules,
  public.transactions,
  public.goals,
  public.investments,
  public.dividends,
  public.generated_months
to authenticated;
grant select on table public.market_rates to anon, authenticated;
grant insert, update on table public.market_rates to authenticated;

-- Exclusão self-service de conta e dados (exigência Google Play / LGPD)
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Usuário não autenticado';
  end if;
  delete from auth.users where id = uid;
end;
$$;

grant execute on function public.delete_my_account() to authenticated;

-- 9. Assinaturas Web Push para lembretes de vencimento (1 dia antes)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;
drop policy if exists "push_subscriptions_own" on public.push_subscriptions;
create policy "push_subscriptions_own" on public.push_subscriptions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on table public.push_subscriptions to authenticated;
