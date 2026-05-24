-- Migração 010: índices de relatório e extensões preventivas.

create extension if not exists pgcrypto;

do $$
begin
  create extension if not exists pgsodium;
exception
  when undefined_file then
    raise notice 'Extensao pgsodium indisponivel neste projeto Supabase; habilite pelo painel se necessario.';
  when insufficient_privilege then
    raise notice 'Sem privilegio para habilitar pgsodium; habilite pelo painel Supabase se necessario.';
end;
$$;

create index if not exists budgets_created_by_status_idx
on public.budgets (created_by, status);

create index if not exists budgets_client_idx
on public.budgets (client);

create index if not exists budgets_client_id_idx
on public.budgets (client_id);

create index if not exists budgets_coordinator_id_idx
on public.budgets (coordinator_id);

create index if not exists budgets_updated_at_idx
on public.budgets (updated_at desc);

create index if not exists catalog_items_rubric_active_idx
on public.catalog_items (rubric, active);

create index if not exists budget_items_budget_id_idx
on public.budget_items (budget_id);

create index if not exists budget_items_catalog_item_id_idx
on public.budget_items (catalog_item_id);

create index if not exists budget_items_rubric_idx
on public.budget_items (rubric);

create index if not exists budget_versions_budget_id_version_idx
on public.budget_versions (budget_id, version_number desc);

create index if not exists audit_log_record_idx
on public.audit_log (table_name, record_id, created_at desc);

create index if not exists audit_log_actor_idx
on public.audit_log (actor_id, created_at desc);
