-- Migração 007: versões imutáveis de orçamento.
--
-- Cada insert/update em budgets gera uma linha em budget_versions. O app atual
-- pode continuar salvando em budgets; o banco passa a manter a linha do tempo.

create table if not exists public.budget_versions (
  id uuid primary key default gen_random_uuid(),
  budget_id uuid not null references public.budgets(id) on delete cascade,
  version_number integer not null,
  number text,
  project_name text not null default '',
  client text not null default '',
  coordinator text not null default '',
  owner_name text not null default '',
  notes text not null default '',
  status text not null default 'rascunho',
  rates jsonb not null default '{}'::jsonb,
  items jsonb not null default '[]'::jsonb,
  calculation jsonb not null default '{}'::jsonb,
  snapshot jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (budget_id, version_number)
);

alter table public.budget_versions enable row level security;

drop policy if exists "Users can read their own budget versions" on public.budget_versions;
create policy "Users can read their own budget versions"
on public.budget_versions for select
to authenticated
using (
  exists (
    select 1 from public.budgets b
    where b.id = budget_id and b.created_by = auth.uid()
  )
);

alter table public.budgets
add column if not exists current_version_id uuid references public.budget_versions(id) on delete set null;

insert into public.budget_versions (
  budget_id,
  version_number,
  number,
  project_name,
  client,
  coordinator,
  owner_name,
  notes,
  status,
  rates,
  items,
  calculation,
  snapshot,
  created_by,
  created_at
)
select
  b.id,
  1,
  b.number,
  b.project_name,
  b.client,
  b.coordinator,
  b.owner_name,
  b.notes,
  b.status,
  b.rates,
  b.items,
  b.calculation,
  to_jsonb(b),
  b.created_by,
  coalesce(b.updated_at, b.created_at, now())
from public.budgets b
on conflict (budget_id, version_number) do nothing;

update public.budgets b
set current_version_id = v.id
from public.budget_versions v
where b.current_version_id is null
  and v.budget_id = b.id
  and v.version_number = 1;

create or replace function public.record_budget_version()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  next_version integer;
  new_version_id uuid;
begin
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  select coalesce(max(version_number), 0) + 1
  into next_version
  from public.budget_versions
  where budget_id = new.id;

  insert into public.budget_versions (
    budget_id,
    version_number,
    number,
    project_name,
    client,
    coordinator,
    owner_name,
    notes,
    status,
    rates,
    items,
    calculation,
    snapshot,
    created_by
  )
  values (
    new.id,
    next_version,
    new.number,
    new.project_name,
    new.client,
    new.coordinator,
    new.owner_name,
    new.notes,
    new.status,
    new.rates,
    new.items,
    new.calculation,
    to_jsonb(new),
    new.created_by
  )
  returning id into new_version_id;

  update public.budgets
  set current_version_id = new_version_id
  where id = new.id;

  return new;
end;
$$;

drop trigger if exists budgets_record_version on public.budgets;
create trigger budgets_record_version
after insert or update of number, project_name, client, coordinator, owner_name, notes, status, rates, items, calculation on public.budgets
for each row execute function public.record_budget_version();

revoke update, delete on public.budget_versions from authenticated;
