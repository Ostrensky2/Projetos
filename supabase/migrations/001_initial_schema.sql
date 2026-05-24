create extension if not exists pgcrypto;

create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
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
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.budgets enable row level security;

create policy "Users can read their own budgets"
on public.budgets for select
to authenticated
using (auth.uid() = created_by);

create policy "Users can insert their own budgets"
on public.budgets for insert
to authenticated
with check (auth.uid() = created_by);

create policy "Users can update their own budgets"
on public.budgets for update
to authenticated
using (auth.uid() = created_by)
with check (auth.uid() = created_by);

create policy "Users can delete their own budgets"
on public.budgets for delete
to authenticated
using (auth.uid() = created_by);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists budgets_set_updated_at on public.budgets;
create trigger budgets_set_updated_at
before update on public.budgets
for each row execute function public.set_updated_at();
