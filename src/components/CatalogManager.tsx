"use client";

import { useState } from "react";
import { useBudget } from "./BudgetContext";
import { RubricCode, RUBRICS } from "@/lib/budget";
import { Search, Plus, Trash2, Lock } from "lucide-react";
import { CurrencyInput } from "./CurrencyInput";
import { useCurrentUserRole } from "@/lib/auth";

export function CatalogManager() {
  const {
    catalog,
    addCustomCatalogItem,
    updateCatalogItem,
    deleteCatalogItem,
    askConfirmation,
  } = useBudget();
  const { isAdmin, userId, loading: roleLoading } = useCurrentUserRole();

  // Pode editar um item se for admin OU dono do item.
  // A autoridade final é a RLS (migration 004); este check é só UX.
  const canManage = (createdBy?: string) => isAdmin || (userId !== null && createdBy === userId);
  // Botão "Novo item" disponível para qualquer autenticado — todos podem criar
  // itens próprios (created_by será auth.uid()). Só ocultamos enquanto o
  // papel ainda está carregando para evitar piscar.
  const canCreate = !roleLoading;

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRubric, setSelectedRubric] = useState<RubricCode | "ALL">("ALL");

  const rubricsKeys = Object.keys(RUBRICS) as RubricCode[];

  // Filtra itens
  const filteredItems = catalog.filter((item) => {
    const matchesRubric = selectedRubric === "ALL" || item.rubric === selectedRubric;
    const matchesSearch =
      (item.category || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.description || "").toLowerCase().includes(searchTerm.toLowerCase());
    return matchesRubric && matchesSearch;
  });

  return (
    <div className="catalog-manager">
      <div className="module-header">
        <div>
          <h2>Catálogo de Itens Operacionais</h2>
          <p>Gerencie o banco de dados centralizado de custos e rubricas da ATGC. Edite inline ou cadastre novos itens.</p>
        </div>
        <div className="catalog-actions-header">
          {canCreate && (
            <button
              type="button"
              className="button primary"
              onClick={() => addCustomCatalogItem(selectedRubric === "ALL" ? "PE" : selectedRubric)}
            >
              <Plus size={16} /> Novo Item no Catálogo
            </button>
          )}
          {!isAdmin && !roleLoading && (
            <span className="catalog-readonly-badge" title="Itens criados por outros usuários só podem ser editados pelo dono ou por um administrador">
              <Lock size={14} /> Você só edita seus próprios itens
            </span>
          )}
        </div>
      </div>

      <div className="catalog-filter-bar">
        <div className="search-field">
          <Search size={16} className="search-icon" />
          <input
            placeholder="Buscar por grupo ou descrição..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="rubric-selectors">
          <button
            type="button"
            className={selectedRubric === "ALL" ? "active" : ""}
            onClick={() => setSelectedRubric("ALL")}
          >
            Todos ({catalog.length})
          </button>
          {rubricsKeys.map((code) => {
            const count = catalog.filter((c) => c.rubric === code).length;
            return (
              <button
                key={code}
                type="button"
                className={selectedRubric === code ? "active" : ""}
                onClick={() => setSelectedRubric(code)}
              >
                {code} ({count})
              </button>
            );
          })}
        </div>
      </div>

      <div className="catalog-table-container">
        <div className="catalog-table">
          <div className="catalog-head">
            <span>Rubrica</span>
            <span>Grupo / Categoria</span>
            <span>Descrição Técnica / Nome</span>
            <span>Unidade</span>
            <span className="text-right">Valor Unitário</span>
            <span className="text-center">Ações</span>
          </div>

          {filteredItems.length > 0 ? (
            filteredItems.map((item) => {
              const editable = canManage(item.createdBy);
              return (
                <div className="catalog-row" key={item.id}>
                  <span className="rubric-badge">{item.rubric}</span>

                  <input
                    value={item.category}
                    placeholder="Grupo (ex: Insumos)"
                    onChange={(e) => updateCatalogItem(item.id, { category: e.target.value })}
                    disabled={!editable}
                  />

                  <input
                    value={item.description}
                    placeholder="Nome ou descrição detalhada"
                    onChange={(e) => updateCatalogItem(item.id, { description: e.target.value })}
                    disabled={!editable}
                  />

                  <input
                    value={item.unit}
                    placeholder="un, mês, diária"
                    onChange={(e) => updateCatalogItem(item.id, { unit: e.target.value })}
                    disabled={!editable}
                  />

                  <CurrencyInput
                    value={item.unitPrice}
                    onChange={(val) => updateCatalogItem(item.id, { unitPrice: val })}
                    disabled={!editable}
                  />

                  <div className="catalog-row-actions">
                    {editable && (
                      <button
                        type="button"
                        className="ghost-danger"
                        onClick={() =>
                          askConfirmation(
                            "Excluir item do catálogo",
                            `Deseja realmente arquivar permanentemente o item "${item.description || "Sem descrição"}"? Ele será removido também dos rascunhos de orçamentos.`,
                            () => deleteCatalogItem(item.id)
                          )
                        }
                        aria-label="Apagar item"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="empty-state">Nenhum item do catálogo encontrado com os filtros ativos.</div>
          )}
        </div>
      </div>

      <style jsx global>{`
        .catalog-manager {
          display: grid;
          gap: 16px;
          padding: 20px 24px;
        }

        .catalog-actions-header {
          display: flex;
          gap: 8px;
          align-items: center;
        }

        .catalog-readonly-badge {
          align-items: center;
          background: var(--warning-light);
          border: 1px solid rgba(245, 158, 11, 0.25);
          border-radius: 9999px;
          color: #b45309;
          display: inline-flex;
          font-size: var(--font-xs);
          font-weight: 700;
          gap: 6px;
          padding: 6px 12px;
          letter-spacing: 0.03em;
          text-transform: uppercase;
        }

        .catalog-filter-bar {
          align-items: center;
          background: #ffffff;
          border: 1px solid var(--line);
          border-radius: var(--radius-md);
          display: flex;
          flex-wrap: wrap;
          gap: 16px;
          justify-content: space-between;
          padding: 16px 20px;
          box-shadow: var(--shadow-sm);
        }

        .search-field {
          position: relative;
          width: 320px;
          display: flex;
          align-items: center;
        }

        .search-icon {
          color: var(--muted);
          left: 12px;
          position: absolute;
          pointer-events: none;
        }

        .search-field input {
          padding-left: 38px !important;
          min-height: 38px !important;
        }

        .rubric-selectors {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }

        .rubric-selectors button {
          background: #ffffff;
          border: 1px solid #cbd5e1;
          border-radius: var(--radius-sm);
          color: var(--ink-secondary);
          font-size: var(--font-xs);
          font-weight: 600;
          padding: 6px 12px;
          transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
          box-shadow: var(--shadow-sm);
        }

        .rubric-selectors button:hover {
          background: var(--surface-hover);
          border-color: #94a3b8;
        }

        .rubric-selectors button.active {
          background: var(--atgc-teal);
          border-color: var(--atgc-teal);
          color: #ffffff;
          box-shadow: var(--shadow-sm);
        }

        .catalog-table-container {
          border: 1px solid var(--line);
          border-radius: var(--radius-md);
          box-shadow: var(--shadow-sm);
          overflow: hidden;
        }

        .catalog-table {
          display: grid;
        }

        .catalog-head {
          align-items: center;
          background: #f1f5f9;
          border-bottom: 1px solid var(--line);
          color: var(--ink-secondary);
          display: grid;
          font-size: var(--font-xs);
          font-weight: 700;
          gap: 12px;
          grid-template-columns: 80px 160px 1fr 100px 140px 60px;
          padding: 10px 16px;
          text-transform: uppercase;
          letter-spacing: 0.03em;
        }

        .catalog-row {
          align-items: center;
          border-bottom: 1px solid var(--line);
          display: grid;
          gap: 12px;
          grid-template-columns: 80px 160px 1fr 100px 140px 60px;
          padding: 8px 16px;
          background: #ffffff;
          transition: background-color 0.15s ease;
        }

        .catalog-row:hover {
          background-color: #f8fafc;
        }

        .catalog-row:last-child {
          border-bottom: none;
        }

        .rubric-badge {
          background: var(--atgc-teal-light);
          border: 1px solid rgba(0, 134, 150, 0.12);
          border-radius: 4px;
          color: var(--atgc-teal);
          font-size: 11px;
          font-weight: 700;
          padding: 3px 8px;
          text-align: center;
          width: fit-content;
        }

        .catalog-row-actions {
          display: flex;
          justify-content: center;
        }

        .catalog-row input {
          font-size: 13px !important;
          min-height: 34px !important;
        }
      `}</style>
    </div>
  );
}
