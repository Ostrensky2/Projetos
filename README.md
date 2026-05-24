# ATGC Orçamentos

Aplicação web interna da **ATGC Genética Ambiental** para elaboração, versionamento e exportação de orçamentos de projetos.

- **Stack:** Next.js 15 (App Router) + TypeScript + Supabase (Postgres + Auth + RLS) + Vitest
- **Hospedagem:** Vercel — produção: <https://orcamento-projetos.vercel.app>
- **Banco:** Supabase (Postgres com Row Level Security)

---

## Funcionalidades atuais

- Login por e-mail/senha restrito à lista `authorized_users` (gate no banco, não no frontend).
- Catálogo de itens por rubrica (PE, MC, MP, ST, VD, OU) editável por administradores.
- Elaboração de orçamento com adição manual ou via catálogo, incluindo controle mês a mês para Pessoal.
- Cálculo de gross-up com impostos, taxa de incubação e parâmetros econômicos (reserva, investimento, lucro).
- Exportação XLSX e DOCX.
- Persistência em nuvem com isolamento por usuário (cada um só vê seus próprios orçamentos).
- Painel de configurações para gerenciar usuários autorizados (admin).

---

## Desenvolvimento

### Pré-requisitos
- Node.js 20+
- Conta no projeto Supabase da ATGC

### Setup

```bash
git clone <repo>
cd Projetos
npm install
cp .env.example .env.local   # preencha com as chaves do Supabase
npm run dev                  # http://localhost:3000
```

### Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento Next.js |
| `npm run build` | Build de produção |
| `npm start` | Roda o build de produção localmente |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Roda a suíte Vitest (atualmente cobre `lib/budget.ts`) |

---

## Variáveis de ambiente

Apenas chaves públicas vão para `.env.local` / Vercel — nunca commitar `.env`.

```
NEXT_PUBLIC_SUPABASE_URL=https://<projeto>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<anon/publishable key>
```

A *service role key* nunca deve aparecer no frontend. Se for usada (Edge Functions, scripts), deixar fora deste repositório.

---

## Supabase — migrações

As migrações ficam em `supabase/migrations/` e devem ser aplicadas em ordem:

| Arquivo | O que faz |
|---|---|
| `001_initial_schema.sql` | Cria `budgets` com RLS por `created_by`. |
| `002_create_catalog_table.sql` | Cria `catalog_items`, trigger de `created_by` em `budgets`. |
| `003_authorized_users.sql` | Cria `authorized_users` e seeds dos fundadores. |
| `004_fix_authorized_users_rls.sql` | **Correção crítica de segurança.** Cria `user_roles` + `is_admin()`, restringe escrita em `authorized_users` e `catalog_items` a admin, e bloqueia signup de e-mails fora da lista via trigger em `auth.users`. |
| `005_normalize_clients_and_coordinators.sql` | Cria `clients` e `coordinators`, adiciona FKs opcionais em `budgets` e mantém as referências sincronizadas por trigger. |
| `006_normalize_budget_items.sql` | Cria `budget_items` como espelho normalizado de `budgets.items` para relatórios e filtros SQL. |
| `007_budget_versions.sql` | Cria `budget_versions`; cada insert/update em `budgets` gera uma versão imutável. |
| `008_audit_log.sql` | Cria `audit_log` e registra alterações em `budgets`. |
| `009_server_side_budget_numbering.sql` | Gera `ORC-AAAA-NNNN` no Postgres para evitar colisões concorrentes. |
| `010_reporting_indexes_and_extensions.sql` | Adiciona índices de relatório e tenta habilitar `pgcrypto`/`pgsodium` quando disponível. |

### Aplicar uma nova migração

**Opção A — Supabase Dashboard:**
1. Project → SQL Editor → New query.
2. Cole o conteúdo do arquivo.
3. Execute. Verifique em *Database → Policies* que a RLS está como esperado.

**Opção B — Supabase CLI:**
```bash
supabase login
supabase link --project-ref <ref>
supabase db push
```

Antes de aplicar em produção, **sempre** confira o backup mais recente no painel.

Depois de aplicar, rode **Supabase Advisors** no painel e confira que não há issues críticas de RLS/segurança.

---

## Modelo de dados (resumo)

- `budgets` — orçamentos; `items`/`rates`/`calculation` em JSONB. RLS: cada usuário só vê os próprios (`created_by = auth.uid()`).
- `clients` / `coordinators` — cadastros normalizados derivados de `budgets.client` e `budgets.coordinator`.
- `budget_items` — espelho normalizado de `budgets.items`; o JSONB segue como snapshot histórico.
- `budget_versions` — linha do tempo imutável de versões de cada orçamento.
- `audit_log` — registro de insert/update/delete em `budgets`; leitura restrita a admin ou ao próprio ator.
- `catalog_items` — catálogo compartilhado. Leitura para autenticados; escrita só admin.
- `authorized_users` — lista de quem pode usar o sistema. Leitura para autenticados; escrita só admin.
- `user_roles` — `{user_id, role}` onde `role ∈ {admin, member}`. Cada usuário lê só o próprio; escrita só admin.

Helper SQL `public.is_admin()` é o ponto único de verdade para "é admin".

Fonte única do catálogo: em produção, `catalog_items` no Supabase é a verdade operacional. `src/data/catalog.ts` deve ser tratado como seed/fallback local e snapshot inicial para popular banco vazio.

---

## Deploy

- Pushes em `main` disparam build na Vercel.
- O CI no GitHub (`.github/workflows/ci.yml`) roda typecheck + testes + build em PRs e pushes para `main`.
- Variáveis de ambiente vão em **Vercel → Project → Settings → Environment Variables**.
- Preview deploys devem ficar protegidos em **Vercel → Project → Settings → Deployment Protection** (Basic Auth, SSO ou allowlist). URLs `*.vercel.app` de preview são públicas se essa proteção não estiver ativa.

---

## Estrutura

```
src/
  app/                  # rotas Next.js (App Router)
  components/           # componentes de feature (BudgetContext, AuthWorkspace, ...)
    ui/                 # primitivos do design system (Button, Card, Notice, Field, Badge, EmptyState)
  data/                 # catálogo estático seed
  lib/                  # lógica pura: budget, exporters, spreadsheet, supabase, auth
supabase/
  migrations/           # SQL em ordem 001→00N
```

---

## Convenções

- TypeScript estrito; rode `npm run typecheck` antes de commitar.
- Todo cálculo financeiro fica em `src/lib/budget.ts` e tem teste Vitest em `budget.test.ts`.
- Componentes consomem o design system (`src/components/ui/`) em vez de classes CSS soltas, sempre que houver primitivo correspondente.
- Migrations são numeradas e **imutáveis**: para corrigir, escreva uma nova migration.
- Nunca commitar `.env`, `node_modules/`, `.next/`, ou screenshots de teste.

---

## Roadmap próximo

Ordem priorizada (ver histórico de conversas / `git log` para contexto):

1. Aplicar migrations `004` a `010` no Supabase de produção.
2. Rodar Supabase Advisors e revisar issues críticas.
3. Proteger preview deploys da Vercel.
4. Refatorar UI para consumir `clients`, `coordinators`, `budget_items` e `budget_versions` diretamente.
5. Refactor de `BudgetContext` e `budget-workspace` em hooks menores + rotas Next.js.
6. Dashboard real consumindo SQL agregado.
7. Exportação PDF e link público de aprovação read-only.
