-- Migração 002: Tabela de Catálogo e Segurança Adicional de Orçamentos

-- 1. Criar tabela de itens de catálogo editáveis
create table if not exists public.catalog_items (
  id text primary key,
  rubric text not null,
  description text not null,
  unit text not null,
  unit_price numeric not null default 0,
  category text not null,
  active boolean not null default true,
  valid_from timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

-- Habilitar Row Level Security no Catálogo
alter table public.catalog_items enable row level security;

-- Políticas RLS para catalog_items
drop policy if exists "Users can read all active catalog items" on public.catalog_items;
create policy "Users can read all active catalog items"
on public.catalog_items for select
to authenticated
using (active = true or created_by = auth.uid());

drop policy if exists "Users can insert their own catalog items" on public.catalog_items;
create policy "Users can insert their own catalog items"
on public.catalog_items for insert
to authenticated
with check (auth.uid() = created_by);

drop policy if exists "Users can update their own catalog items" on public.catalog_items;
create policy "Users can update their own catalog items"
on public.catalog_items for update
to authenticated
using (auth.uid() = created_by)
with check (auth.uid() = created_by);

drop policy if exists "Users can delete their own catalog items" on public.catalog_items;
create policy "Users can delete their own catalog items"
on public.catalog_items for delete
to authenticated
using (auth.uid() = created_by);

-- Trigger para definir updated_at no catálogo
create or replace function public.set_catalog_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists catalog_items_set_updated_at on public.catalog_items;
create trigger catalog_items_set_updated_at
before update on public.catalog_items
for each row execute function public.set_catalog_updated_at();

-- Trigger para definir created_by automaticamente no catálogo se não informado
create or replace function public.set_catalog_created_by()
returns trigger
language plpgsql
as $$
begin
  if new.created_by is null then
    new.created_by = auth.uid();
  end if;
  return new;
end;
$$;

drop trigger if exists catalog_items_set_created_by on public.catalog_items;
create trigger catalog_items_set_created_by
before insert on public.catalog_items
for each row execute function public.set_catalog_created_by();


-- 2. Garantir segurança reforçada e preenchimento automático em budgets

-- Trigger para garantir que created_by seja sempre auth.uid() no insert de budgets (evita spoofing)
create or replace function public.set_budget_created_by()
returns trigger
language plpgsql
security definer
as $$
begin
  new.created_by = auth.uid();
  return new;
end;
$$;

drop trigger if exists budgets_set_created_by on public.budgets;
create trigger budgets_set_created_by
before insert on public.budgets
for each row execute function public.set_budget_created_by();

-- Recriar políticas de budgets para garantir consistência estrita
drop policy if exists "Users can read their own budgets" on public.budgets;
create policy "Users can read their own budgets"
on public.budgets for select
to authenticated
using (auth.uid() = created_by);

drop policy if exists "Users can insert their own budgets" on public.budgets;
create policy "Users can insert their own budgets"
on public.budgets for insert
to authenticated
with check (auth.uid() = created_by);

drop policy if exists "Users can update their own budgets" on public.budgets;
create policy "Users can update their own budgets"
on public.budgets for update
to authenticated
using (auth.uid() = created_by)
with check (auth.uid() = created_by);

drop policy if exists "Users can delete their own budgets" on public.budgets;
create policy "Users can delete their own budgets"
on public.budgets for delete
to authenticated
using (auth.uid() = created_by);
