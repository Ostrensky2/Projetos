-- Migração 003: Painel de Controle de Usuários Autorizados

create table if not exists public.authorized_users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  must_change_password boolean not null default true,
  active boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.authorized_users enable row level security;

drop policy if exists "Authenticated can read authorized users" on public.authorized_users;
create policy "Authenticated can read authorized users"
on public.authorized_users for select
to authenticated
using (true);

drop policy if exists "Authenticated can insert authorized users" on public.authorized_users;
create policy "Authenticated can insert authorized users"
on public.authorized_users for insert
to authenticated
with check (true);

drop policy if exists "Authenticated can update authorized users" on public.authorized_users;
create policy "Authenticated can update authorized users"
on public.authorized_users for update
to authenticated
using (true)
with check (true);

drop policy if exists "Authenticated can delete authorized users" on public.authorized_users;
create policy "Authenticated can delete authorized users"
on public.authorized_users for delete
to authenticated
using (true);

drop trigger if exists authorized_users_set_updated_at on public.authorized_users;
create trigger authorized_users_set_updated_at
before update on public.authorized_users
for each row execute function public.set_updated_at();

-- Seed dos usuários padrão da ATGC
insert into public.authorized_users (name, email, must_change_password, active)
values
  ('Antonio Ostrensky', 'ostrensky@ufpr.br', true, true),
  ('Aline Horodesky', 'aline.horo@yahoo.com.br', true, true),
  ('Marcio Roberto Pie', 'marcio.pie@gmail.com', true, true),
  ('Otto Samuel Mäder Netto', 'ottomader@gmail.com', true, true)
on conflict (email) do nothing;
