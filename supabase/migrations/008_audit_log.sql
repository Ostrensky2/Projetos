-- Migração 008: audit log institucional para mudanças em budgets.

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  table_name text not null,
  record_id uuid,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  actor_id uuid references auth.users(id),
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

alter table public.audit_log enable row level security;

drop policy if exists "Admins can read audit log" on public.audit_log;
create policy "Admins can read audit log"
on public.audit_log for select
to authenticated
using (public.is_admin());

drop policy if exists "Users can read their own audit entries" on public.audit_log;
create policy "Users can read their own audit entries"
on public.audit_log for select
to authenticated
using (actor_id = auth.uid());

create or replace function public.log_budget_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if pg_trigger_depth() > 1 then
    return coalesce(new, old);
  end if;

  insert into public.audit_log (
    table_name,
    record_id,
    action,
    actor_id,
    old_data,
    new_data
  )
  values (
    'budgets',
    coalesce(new.id, old.id),
    tg_op,
    auth.uid(),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) else null end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) else null end
  );

  return coalesce(new, old);
end;
$$;

drop trigger if exists budgets_audit_log on public.budgets;
create trigger budgets_audit_log
after insert or update or delete on public.budgets
for each row execute function public.log_budget_change();
