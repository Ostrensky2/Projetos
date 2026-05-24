-- Migração 009: numeração server-side para evitar colisões concorrentes.
--
-- Novos inserts recebem ORC-AAAA-NNNN no banco quando o número está vazio ou
-- segue o padrão ORC gerado pelo cliente. Números manuais fora do padrão são
-- preservados.

create table if not exists public.budget_number_sequences (
  year integer primary key,
  last_value integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.budget_number_sequences enable row level security;

drop policy if exists "Admins can read budget number sequences" on public.budget_number_sequences;
create policy "Admins can read budget number sequences"
on public.budget_number_sequences for select
to authenticated
using (public.is_admin());

insert into public.budget_number_sequences (year, last_value)
select
  substring(number from '^ORC-([0-9]{4})-[0-9]{3}$')::integer as year,
  max(substring(number from '^ORC-[0-9]{4}-([0-9]{3})$')::integer) as last_value
from public.budgets
where number ~ '^ORC-[0-9]{4}-[0-9]{3}$'
group by substring(number from '^ORC-([0-9]{4})-[0-9]{3}$')::integer
on conflict (year) do update
set last_value = greatest(public.budget_number_sequences.last_value, excluded.last_value),
    updated_at = now();

create or replace function public.next_budget_number(target_year integer default extract(year from now())::integer)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  next_value integer;
begin
  loop
    update public.budget_number_sequences
    set last_value = last_value + 1,
        updated_at = now()
    where year = target_year
    returning last_value into next_value;

    if found then
      exit;
    end if;

    begin
      insert into public.budget_number_sequences (year, last_value)
      values (target_year, 1)
      returning last_value into next_value;
      exit;
    exception when unique_violation then
      -- Outra transação criou a linha do ano; tenta de novo.
    end;
  end loop;

  return format('ORC-%s-%s', target_year, lpad(next_value::text, 4, '0'));
end;
$$;

create or replace function public.assign_budget_number()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.number is null
     or trim(new.number) = ''
     or new.number ~ '^ORC-[0-9]{4}-[0-9]{3,4}$' then
    new.number := public.next_budget_number(extract(year from coalesce(new.created_at, now()))::integer);
  end if;

  return new;
end;
$$;

drop trigger if exists budgets_assign_number on public.budgets;
create trigger budgets_assign_number
before insert on public.budgets
for each row execute function public.assign_budget_number();

do $$
begin
  if not exists (
    select 1
    from public.budgets
    where nullif(trim(number), '') is not null
    group by number
    having count(*) > 1
  ) then
    create unique index if not exists budgets_number_unique_idx
    on public.budgets (number)
    where nullif(trim(number), '') is not null;
  else
    raise notice 'budgets_number_unique_idx nao criado: existem numeros duplicados a revisar manualmente.';
  end if;
end;
$$;
