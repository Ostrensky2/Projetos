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

---

## Modelo de dados (resumo)

- `budgets` — orçamentos; `items`/`rates`/`calculation` em JSONB. RLS: cada usuário só vê os próprios (`created_by = auth.uid()`).
- `catalog_items` — catálogo compartilhado. Leitura para autenticados; escrita só admin.
- `authorized_users` — lista de quem pode usar o sistema. Leitura para autenticados; escrita só admin.
- `user_roles` — `{user_id, role}` onde `role ∈ {admin, member}`. Cada usuário lê só o próprio; escrita só admin.

Helper SQL `public.is_admin()` é o ponto único de verdade para "é admin".

---

## Deploy

- Pushes em `main` disparam build na Vercel.
- O CI no GitHub (`.github/workflows/ci.yml`) roda typecheck + testes + build em PRs e pushes para `main`.
- Variáveis de ambiente vão em **Vercel → Project → Settings → Environment Variables**.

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

1. Normalizar `budget_items`, `clients`, `coordinators` em tabelas próprias.
2. Versionamento de orçamento (`budget_versions`).
3. Numeração automática de orçamento.
4. Refactor de `BudgetContext` e `budget-workspace` em hooks menores + rotas Next.js.
5. Dashboard real consumindo SQL agregado.
6. Exportação PDF e link público de aprovação read-only.
