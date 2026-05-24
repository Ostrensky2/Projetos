# ATGC Orcamentos

Aplicativo web para elaboracao operacional de orcamentos da ATGC Genetica Ambiental.

## Funcoes desta primeira base

- Importa a planilha atual de custos com abas `PE`, `MC`, `MP`, `ST`, `VD` e `OU`.
- Inclui catalogo inicial de itens e valores extraido de `Custos.xlsx`.
- Permite adicionar itens por rubrica usando dropdowns do catalogo.
- Permite cadastrar e atualizar itens, quantidades e precos diretamente no app.
- Permite ajustar valores do catalogo dentro do rascunho local.
- Calcula custo parcial, fundos, lucro, impostos, taxa de incubacao e total final.
- Exporta XLSX e DOCX.
- Salva rascunho localmente no navegador.
- Deixa Supabase preparado para persistencia em nuvem.

## Desenvolvimento

```bash
npm install
npm run dev
```

Abra `http://localhost:3000`.

## Supabase

1. Rode o SQL em `supabase/migrations/001_initial_schema.sql` no projeto Supabase.
2. Copie `.env.example` para `.env.local`.
3. Preencha:

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

Nao grave senhas ou chaves privadas no repositorio.
