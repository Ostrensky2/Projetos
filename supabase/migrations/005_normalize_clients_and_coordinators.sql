-- Migração 005: normaliza clientes e coordenadores sem remover as colunas textuais.
--
-- budgets.client e budgets.coordinator continuam como snapshot compatível com o app
-- atual. As novas FKs permitem filtros e relatórios confiáveis no banco.

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_key text generated always as (lower(trim(name))) stored,
  active boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.clients
add column if not exists name_key text generated always as (lower(trim(name))) stored;

create unique index if not exists clients_name_key_idx
on public.clients (name_key);

alter table public.clients enable row level security;

drop policy if exists "Authenticated can read active clients" on public.clients;
create policy "Authenticated can read active clients"
on public.clients for select
to authenticated
using (active = true or public.is_admin());

drop policy if exists "Authenticated can insert own clients" on public.clients;
create policy "Authenticated can insert own clients"
on public.clients for insert
to authenticated
with check (auth.uid() = created_by or public.is_admin());

drop policy if exists "Owner or admin can update clients" on public.clients;
create policy "Owner or admin can update clients"
on public.clients for update
to authenticated
using (auth.uid() = created_by or public.is_admin())
with check (auth.uid() = created_by or public.is_admin());

drop policy if exists "Owner or admin can delete clients" on public.clients;
create policy "Owner or admin can delete clients"
on public.clients for delete
to authenticated
using (auth.uid() = created_by or public.is_admin());

create or replace function public.set_client_created_by()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.created_by is null then
    new.created_by := auth.uid();
  end if;
  return new;
end;
$$;

drop trigger if exists clients_set_created_by on public.clients;
create trigger clients_set_created_by
before insert on public.clients
for each row execute function public.set_client_created_by();

drop trigger if exists clients_set_updated_at on public.clients;
create trigger clients_set_updated_at
before update on public.clients
for each row execute function public.set_updated_at();

create table if not exists public.coordinators (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_key text generated always as (lower(trim(name))) stored,
  active boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.coordinators
add column if not exists name_key text generated always as (lower(trim(name))) stored;

create unique index if not exists coordinators_name_key_idx
on public.coordinators (name_key);

alter table public.coordinators enable row level security;

drop policy if exists "Authenticated can read active coordinators" on public.coordinators;
create policy "Authenticated can read active coordinators"
on public.coordinators for select
to authenticated
using (active = true or public.is_admin());

drop policy if exists "Authenticated can insert own coordinators" on public.coordinators;
create policy "Authenticated can insert own coordinators"
on public.coordinators for insert
to authenticated
with check (auth.uid() = created_by or public.is_admin());

drop policy if exists "Owner or admin can update coordinators" on public.coordinators;
create policy "Owner or admin can update coordinators"
on public.coordinators for update
to authenticated
using (auth.uid() = created_by or public.is_admin())
with check (auth.uid() = created_by or public.is_admin());

drop policy if exists "Owner or admin can delete coordinators" on public.coordinators;
create policy "Owner or admin can delete coordinators"
on public.coordinators for delete
to authenticated
using (auth.uid() = created_by or public.is_admin());

create or replace function public.set_coordinator_created_by()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.created_by is null then
    new.created_by := auth.uid();
  end if;
  return new;
end;
$$;

drop trigger if exists coordinators_set_created_by on public.coordinators;
create trigger coordinators_set_created_by
before insert on public.coordinators
for each row execute function public.set_coordinator_created_by();

drop trigger if exists coordinators_set_updated_at on public.coordinators;
create trigger coordinators_set_updated_at
before update on public.coordinators
for each row execute function public.set_updated_at();

alter table public.budgets
add column if not exists client_id uuid references public.clients(id),
add column if not exists coordinator_id uuid references public.coordinators(id);

insert into public.clients (name, created_by)
select trim(b.client), min(b.created_by)
from public.budgets b
where nullif(trim(b.client), '') is not null
group by lower(trim(b.client)), trim(b.client)
on conflict (name_key) do nothing;

insert into public.coordinators (name, created_by)
select trim(b.coordinator), min(b.created_by)
from public.budgets b
where nullif(trim(b.coordinator), '') is not null
group by lower(trim(b.coordinator)), trim(b.coordinator)
on conflict (name_key) do nothing;

update public.budgets b
set client_id = c.id
from public.clients c
where b.client_id is null
  and lower(trim(b.client)) = lower(trim(c.name));

update public.budgets b
set coordinator_id = c.id
from public.coordinators c
where b.coordinator_id is null
  and lower(trim(b.coordinator)) = lower(trim(c.name));

create or replace function public.sync_budget_party_refs()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized_client text;
  normalized_coordinator text;
begin
  normalized_client := nullif(trim(new.client), '');
  normalized_coordinator := nullif(trim(new.coordinator), '');

  if normalized_client is null then
    new.client_id := null;
  elsif new.client_id is null
     or not exists (select 1 from public.clients c where c.id = new.client_id and lower(trim(c.name)) = lower(normalized_client)) then
    insert into public.clients (name, created_by)
    values (normalized_client, new.created_by)
    on conflict (name_key) do update set updated_at = now()
    returning id into new.client_id;
  end if;

  if normalized_coordinator is null then
    new.coordinator_id := null;
  elsif new.coordinator_id is null
     or not exists (select 1 from public.coordinators c where c.id = new.coordinator_id and lower(trim(c.name)) = lower(normalized_coordinator)) then
    insert into public.coordinators (name, created_by)
    values (normalized_coordinator, new.created_by)
    on conflict (name_key) do update set updated_at = now()
    returning id into new.coordinator_id;
  end if;

  return new;
end;
$$;

drop trigger if exists budgets_sync_party_refs on public.budgets;
create trigger budgets_sync_party_refs
before insert or update of client, coordinator, client_id, coordinator_id on public.budgets
for each row execute function public.sync_budget_party_refs();
