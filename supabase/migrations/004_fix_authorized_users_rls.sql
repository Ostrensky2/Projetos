-- Migração 004: Correção crítica de segurança + papéis (admin/member)
--
-- Problema corrigido: as policies de authorized_users em 003 usavam
-- using (true) / with check (true), permitindo que QUALQUER usuário
-- autenticado lesse, criasse, alterasse ou apagasse a lista de
-- usuários autorizados do sistema.
--
-- Princípio: ninguém perde capacidades que já tinha. Admins ganham
-- poderes adicionais. Nada destrutivo aos dados existentes.
--
-- Esta migração:
--   1. Cria a tabela user_roles e marca os admins iniciais.
--   2. Cria função helper is_admin() para uso nas policies.
--   3. Reescreve policies de authorized_users:
--        - leitura: autenticado (mantém a UI mostrando quem tem acesso).
--        - escrita: só admin.
--   4. Reforça policies de catalog_items (conservador):
--        - leitura: autenticado vê ativos; admin vê inclusive inativos.
--        - escrita: dono do item OU admin (preserva o uso de 002).
--        - trigger força created_by = auth.uid() se não vier preenchido.
--   5. Cria trigger handle_new_user que:
--        - bloqueia signup de e-mail fora de authorized_users ativo.
--        - atribui role 'admin' aos 4 fundadores e 'member' aos demais.
--   6. Mantém budgets como está (cada usuário só vê os próprios).
--
-- Migração 100% aditiva e idempotente:
--   - Nenhum drop table, truncate, delete ou alter type.
--   - drop policy if exists + create policy (substitui regra, não dados).
--   - create table if not exists, insert ... on conflict do nothing.

-- =========================================================
-- 1. Tabela de papéis (roles)
-- =========================================================

create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'member')),
  granted_by uuid references auth.users(id),
  granted_at timestamptz not null default now()
);

alter table public.user_roles enable row level security;

-- Cada usuário pode ler o próprio papel.
drop policy if exists "Users can read own role" on public.user_roles;
create policy "Users can read own role"
on public.user_roles for select
to authenticated
using (auth.uid() = user_id);

-- Admin lê todos.
drop policy if exists "Admins can read all roles" on public.user_roles;
create policy "Admins can read all roles"
on public.user_roles for select
to authenticated
using (
  exists (
    select 1 from public.user_roles ur
    where ur.user_id = auth.uid() and ur.role = 'admin'
  )
);

-- Só admin pode inserir / atualizar / remover papéis.
drop policy if exists "Admins manage roles - insert" on public.user_roles;
create policy "Admins manage roles - insert"
on public.user_roles for insert
to authenticated
with check (
  exists (
    select 1 from public.user_roles ur
    where ur.user_id = auth.uid() and ur.role = 'admin'
  )
);

drop policy if exists "Admins manage roles - update" on public.user_roles;
create policy "Admins manage roles - update"
on public.user_roles for update
to authenticated
using (
  exists (
    select 1 from public.user_roles ur
    where ur.user_id = auth.uid() and ur.role = 'admin'
  )
)
with check (
  exists (
    select 1 from public.user_roles ur
    where ur.user_id = auth.uid() and ur.role = 'admin'
  )
);

drop policy if exists "Admins manage roles - delete" on public.user_roles;
create policy "Admins manage roles - delete"
on public.user_roles for delete
to authenticated
using (
  exists (
    select 1 from public.user_roles ur
    where ur.user_id = auth.uid() and ur.role = 'admin'
  )
);

-- =========================================================
-- 2. Função helper is_admin()
--
-- security definer para evitar recursão de policy ao chamar
-- a partir de outras tabelas; search_path travado por segurança.
-- =========================================================

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles ur
    where ur.user_id = auth.uid() and ur.role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- =========================================================
-- 3. Reescrever policies de authorized_users
--    (corrige using(true) / with check(true) de 003)
-- =========================================================

drop policy if exists "Authenticated can read authorized users" on public.authorized_users;
drop policy if exists "Authenticated can insert authorized users" on public.authorized_users;
drop policy if exists "Authenticated can update authorized users" on public.authorized_users;
drop policy if exists "Authenticated can delete authorized users" on public.authorized_users;

-- Qualquer autenticado lê (necessário para a UI mostrar quem tem acesso).
-- Se for considerado sensível, restringir depois a is_admin().
create policy "Authenticated can read authorized users"
on public.authorized_users for select
to authenticated
using (true);

-- Escrita restrita a admin.
create policy "Admins can insert authorized users"
on public.authorized_users for insert
to authenticated
with check (public.is_admin());

create policy "Admins can update authorized users"
on public.authorized_users for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy "Admins can delete authorized users"
on public.authorized_users for delete
to authenticated
using (public.is_admin());

-- =========================================================
-- 4. Reforço em catalog_items (conservador)
--
--    Princípio: ninguém perde acesso ao que já tinha; admins ganham
--    poderes adicionais sobre TUDO.
--
--    Antes (002): qualquer autenticado criava itens com
--      created_by = auth.uid() e mexia só nos próprios.
--
--    Agora (004):
--      - leitura: autenticado vê itens ativos; admin vê inclusive
--        inativos (para auditar / reativar).
--      - insert: autenticado pode inserir, mas created_by é forçado
--        a auth.uid() (impede spoofing). Admin pode inserir em nome
--        de qualquer um.
--      - update / delete: dono do item OU admin.
-- =========================================================

drop policy if exists "Users can read all active catalog items" on public.catalog_items;
drop policy if exists "Users can insert their own catalog items" on public.catalog_items;
drop policy if exists "Users can update their own catalog items" on public.catalog_items;
drop policy if exists "Users can delete their own catalog items" on public.catalog_items;
drop policy if exists "Authenticated can read active catalog items" on public.catalog_items;
drop policy if exists "Admins can insert catalog items" on public.catalog_items;
drop policy if exists "Admins can update catalog items" on public.catalog_items;
drop policy if exists "Admins can delete catalog items" on public.catalog_items;

create policy "Authenticated can read active catalog items"
on public.catalog_items for select
to authenticated
using (active = true or public.is_admin());

create policy "Authenticated can insert own catalog items"
on public.catalog_items for insert
to authenticated
with check (auth.uid() = created_by or public.is_admin());

create policy "Owner or admin can update catalog items"
on public.catalog_items for update
to authenticated
using (auth.uid() = created_by or public.is_admin())
with check (auth.uid() = created_by or public.is_admin());

create policy "Owner or admin can delete catalog items"
on public.catalog_items for delete
to authenticated
using (auth.uid() = created_by or public.is_admin());

-- Trigger: se created_by não vier preenchido em insert, força auth.uid().
-- Complementa a policy acima — defesa em profundidade.
create or replace function public.set_catalog_item_created_by_strict()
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

drop trigger if exists catalog_items_set_created_by_strict on public.catalog_items;
create trigger catalog_items_set_created_by_strict
before insert on public.catalog_items
for each row execute function public.set_catalog_item_created_by_strict();

-- =========================================================
-- 5. Seed dos admins iniciais
--    Marca os usuários da ATGC como admin se já tiverem conta
--    em auth.users. Quem ainda não criou conta vira admin
--    automaticamente via trigger no primeiro login (abaixo).
-- =========================================================

insert into public.user_roles (user_id, role)
select u.id, 'admin'
from auth.users u
where u.email in (
  'ostrensky@ufpr.br',
  'aline.horo@yahoo.com.br',
  'marcio.pie@gmail.com',
  'ottomader@gmail.com'
)
on conflict (user_id) do nothing;

-- Trigger: ao criar usuário no auth.users, se o e-mail estiver
-- em authorized_users ativo, recebe role 'member' automaticamente.
-- Os 4 e-mails fundadores recebem 'admin'.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_authorized boolean;
  default_role text;
begin
  select exists (
    select 1 from public.authorized_users au
    where au.email = new.email and au.active = true
  ) into is_authorized;

  if not is_authorized then
    -- Bloqueia signup de e-mails fora da lista.
    raise exception 'E-mail % nao esta autorizado a acessar o sistema.', new.email;
  end if;

  if new.email in (
    'ostrensky@ufpr.br',
    'aline.horo@yahoo.com.br',
    'marcio.pie@gmail.com',
    'ottomader@gmail.com'
  ) then
    default_role := 'admin';
  else
    default_role := 'member';
  end if;

  insert into public.user_roles (user_id, role)
  values (new.id, default_role)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();
