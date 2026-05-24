-- Migração 006: espelha budgets.items (jsonb) em budget_items normalizado.
--
-- O jsonb continua sendo o snapshot histórico usado pelo app atual. A tabela
-- normalizada é mantida por trigger para relatórios e filtros por item/rubrica.

create table if not exists public.budget_items (
  id uuid primary key default gen_random_uuid(),
  budget_id uuid not null references public.budgets(id) on delete cascade,
  position integer not null,
  line_id text,
  catalog_item_id text,
  rubric text not null,
  category text,
  description text not null default '',
  unit text not null default '',
  quantity numeric not null default 0,
  unit_price numeric not null default 0,
  selected_months integer[] not null default '{}',
  auto_quantity boolean not null default false,
  source text not null default 'manual',
  item_snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (budget_id, position)
);

alter table public.budget_items enable row level security;

drop policy if exists "Users can read their own budget items" on public.budget_items;
create policy "Users can read their own budget items"
on public.budget_items for select
to authenticated
using (
  exists (
    select 1 from public.budgets b
    where b.id = budget_id and b.created_by = auth.uid()
  )
);

drop policy if exists "Users can insert their own budget items" on public.budget_items;
create policy "Users can insert their own budget items"
on public.budget_items for insert
to authenticated
with check (
  exists (
    select 1 from public.budgets b
    where b.id = budget_id and b.created_by = auth.uid()
  )
);

drop policy if exists "Users can update their own budget items" on public.budget_items;
create policy "Users can update their own budget items"
on public.budget_items for update
to authenticated
using (
  exists (
    select 1 from public.budgets b
    where b.id = budget_id and b.created_by = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.budgets b
    where b.id = budget_id and b.created_by = auth.uid()
  )
);

drop policy if exists "Users can delete their own budget items" on public.budget_items;
create policy "Users can delete their own budget items"
on public.budget_items for delete
to authenticated
using (
  exists (
    select 1 from public.budgets b
    where b.id = budget_id and b.created_by = auth.uid()
  )
);

create or replace function public.jsonb_to_integer_array(value jsonb)
returns integer[]
language sql
immutable
as $$
  select coalesce(array_agg((entry)::integer order by ordinality), '{}')
  from jsonb_array_elements_text(coalesce(value, '[]'::jsonb)) with ordinality as entries(entry, ordinality);
$$;

create or replace function public.refresh_budget_items_from_snapshot(target_budget_id uuid, snapshot jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.budget_items
  where budget_id = target_budget_id;

  insert into public.budget_items (
    budget_id,
    position,
    line_id,
    catalog_item_id,
    rubric,
    category,
    description,
    unit,
    quantity,
    unit_price,
    selected_months,
    auto_quantity,
    source,
    item_snapshot
  )
  select
    target_budget_id,
    item_position::integer,
    item->>'id',
    nullif(item->>'catalogItemId', ''),
    coalesce(nullif(item->>'rubric', ''), 'OU'),
    nullif(item->>'category', ''),
    coalesce(item->>'description', ''),
    coalesce(item->>'unit', ''),
    coalesce(nullif(item->>'quantity', '')::numeric, 0),
    coalesce(nullif(item->>'unitPrice', '')::numeric, 0),
    public.jsonb_to_integer_array(item->'selectedMonths'),
    coalesce((item->>'autoQuantity')::boolean, false),
    coalesce(nullif(item->>'source', ''), 'manual'),
    item
  from jsonb_array_elements(coalesce(snapshot, '[]'::jsonb)) with ordinality as items(item, item_position);
end;
$$;

create or replace function public.sync_budget_items_from_budget()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.refresh_budget_items_from_snapshot(new.id, new.items);
  return new;
end;
$$;

insert into public.budget_items (
  budget_id,
  position,
  line_id,
  catalog_item_id,
  rubric,
  category,
  description,
  unit,
  quantity,
  unit_price,
  selected_months,
  auto_quantity,
  source,
  item_snapshot
)
select
  b.id,
  item_position::integer,
  item->>'id',
  nullif(item->>'catalogItemId', ''),
  coalesce(nullif(item->>'rubric', ''), 'OU'),
  nullif(item->>'category', ''),
  coalesce(item->>'description', ''),
  coalesce(item->>'unit', ''),
  coalesce(nullif(item->>'quantity', '')::numeric, 0),
  coalesce(nullif(item->>'unitPrice', '')::numeric, 0),
  public.jsonb_to_integer_array(item->'selectedMonths'),
  coalesce((item->>'autoQuantity')::boolean, false),
  coalesce(nullif(item->>'source', ''), 'manual'),
  item
from public.budgets b
cross join lateral jsonb_array_elements(coalesce(b.items, '[]'::jsonb)) with ordinality as items(item, item_position)
on conflict (budget_id, position) do update
set
  line_id = excluded.line_id,
  catalog_item_id = excluded.catalog_item_id,
  rubric = excluded.rubric,
  category = excluded.category,
  description = excluded.description,
  unit = excluded.unit,
  quantity = excluded.quantity,
  unit_price = excluded.unit_price,
  selected_months = excluded.selected_months,
  auto_quantity = excluded.auto_quantity,
  source = excluded.source,
  item_snapshot = excluded.item_snapshot,
  updated_at = now();

drop trigger if exists budgets_sync_budget_items on public.budgets;
create trigger budgets_sync_budget_items
after insert or update of items on public.budgets
for each row execute function public.sync_budget_items_from_budget();

drop trigger if exists budget_items_set_updated_at on public.budget_items;
create trigger budget_items_set_updated_at
before update on public.budget_items
for each row execute function public.set_updated_at();
