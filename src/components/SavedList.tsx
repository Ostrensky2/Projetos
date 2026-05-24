"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderOpen,
  Trash2,
  Copy,
  GitBranch,
  Search,
  Filter,
} from "lucide-react";
import { BudgetStatus, formatCurrency } from "@/lib/budget";
import { exportBudgetDocx, exportBudgetXlsx } from "@/lib/exporters";
import { SavedBudget, useBudget } from "./BudgetContext";

export function SavedList() {
  const {
    savedBudgets,
    loadSavedBudget,
    deleteSavedBudget,
    duplicateBudget,
    createNewVersion,
    updateBudgetStatusAndAutoSave,
    updateBudgetDateAndAutoSave,
    askConfirmation,
  } = useBudget();

  // Estados de filtro
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<BudgetStatus | "ALL">("ALL");
  const [clientFilter, setClientFilter] = useState("");
  const [coordinatorFilter, setCoordinatorFilter] = useState("");

  // Filtragem dos orçamentos
  const filteredBudgets = savedBudgets.filter((budget) => {
    const status = budget.status ?? budget.info.status ?? "em_preparacao";
    
    const matchesSearch =
      (budget.info.number || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (budget.info.projectName || "").toLowerCase().includes(searchTerm.toLowerCase());
      
    const matchesStatus = statusFilter === "ALL" || status === statusFilter;
    
    const matchesClient =
      !clientFilter.trim() ||
      (budget.info.client || "").toLowerCase().includes(clientFilter.toLowerCase());
      
    const matchesCoordinator =
      !coordinatorFilter.trim() ||
      (budget.info.coordinator || "").toLowerCase().includes(coordinatorFilter.toLowerCase());

    return matchesSearch && matchesStatus && matchesClient && matchesCoordinator;
  });

  return (
    <div className="saved-workspace">
      <div className="module-header">
        <div>
          <h2>Orçamentos Apresentados</h2>
          <p>Gerencie, filtre, duplique ou versione seus orçamentos salvos de forma rápida e segura.</p>
        </div>
      </div>

      {/* Painel de Filtros e Busca */}
      <div className="filters-card">
        <div className="search-row">
          <div className="search-field">
            <Search size={16} className="search-icon" />
            <input
              placeholder="Buscar por número ou nome do projeto..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <div className="advanced-filters">
          <label>
            Filtrar por Status
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as BudgetStatus | "ALL")}
            >
              <option value="ALL">Todos os status</option>
              <option value="em_preparacao">Em preparação</option>
              <option value="em_analise_cliente">Em análise pelo cliente</option>
              <option value="aprovado">Aprovado</option>
            </select>
          </label>

          <label>
            Filtrar por Cliente
            <input
              placeholder="Nome do cliente..."
              value={clientFilter}
              onChange={(e) => setClientFilter(e.target.value)}
            />
          </label>

          <label>
            Coordenador
            <input
              placeholder="Coordenador..."
              value={coordinatorFilter}
              onChange={(e) => setCoordinatorFilter(e.target.value)}
            />
          </label>
        </div>
      </div>

      {/* Tabela / Lista de Orçamentos */}
      <div className="saved-list">
        {filteredBudgets.length ? (
          filteredBudgets.map((budget) => {
            const status = budget.status ?? budget.info.status ?? "em_preparacao";
            
            return (
              <div className="saved-row" key={budget.id}>
                <div className="saved-main">
                  <div className="saved-title-line">
                    <strong>
                      {budget.info.number || "Sem número"} · {budget.info.projectName || "Projeto sem nome"}
                    </strong>
                    {budget.parentVersionId && (
                      <span className="version-badge" title="Este orçamento é uma nova versão de outro registro">
                        <GitBranch size={10} /> v2+
                      </span>
                    )}
                  </div>
                  <span>
                    <strong>Cliente:</strong> {budget.info.client || "Não informado"} ·{" "}
                    <strong>Coordenador:</strong> {budget.info.coordinator || "Não informado"}
                  </span>
                  <span className="saved-timestamp">
                    Salvo em {new Date(budget.savedAt).toLocaleString("pt-BR")}
                  </span>
                </div>

                <div className="saved-metrics">
                  <span>{budget.items.length} itens</span>
                  <strong className="saved-amount">{formatCurrency(budget.calculationTotal)}</strong>
                </div>
                
                <div className="saved-operational-fields">
                  <label className="compact-field">
                    Status
                    <select
                      value={status}
                      onChange={(event) =>
                        updateBudgetStatusAndAutoSave(budget.id, event.target.value as BudgetStatus)
                      }
                    >
                      <option value="em_preparacao">Em preparação</option>
                      <option value="em_analise_cliente">Em análise pelo Cliente</option>
                      <option value="aprovado">Aprovado</option>
                    </select>
                  </label>
                  
                  <label className="compact-field">
                    Confirmação
                    <input
                      type="date"
                      value={budget.statusConfirmedAt ?? ""}
                      onChange={(event) => updateBudgetDateAndAutoSave(budget.id, event.target.value)}
                    />
                  </label>
                </div>
                
                <div className="saved-actions-grid">
                  <button
                    className="button secondary mini-action-btn"
                    type="button"
                    onClick={() => loadSavedBudget(budget)}
                    title="Carregar orçamento no painel de edição"
                  >
                    <FolderOpen size={14} /> Editar
                  </button>
                  
                  <button
                    className="button secondary mini-action-btn"
                    type="button"
                    onClick={() => duplicateBudget(budget)}
                    title="Criar cópia idêntica editável com nova numeração"
                  >
                    <Copy size={14} /> Duplicar
                  </button>

                  <button
                    className="button secondary mini-action-btn"
                    type="button"
                    onClick={() => createNewVersion(budget)}
                    title="Criar nova versão sequencial (ex: V1 -> V2)"
                  >
                    <GitBranch size={14} /> Versão
                  </button>

                  <div className="export-buttons-group">
                    <button
                      className="button primary icon-button"
                      type="button"
                      onClick={async () => {
                        const { calculateBudget } = await import("@/lib/budget");
                        const calc = calculateBudget(budget.items, budget.rates);
                        exportBudgetXlsx(budget.info, budget.items, budget.rates, calc);
                      }}
                      title="Exportar Planilha Excel (XLSX)"
                      aria-label="Exportar XLSX"
                    >
                      <FileSpreadsheet size={14} />
                    </button>
                    
                    <button
                      className="button primary icon-button"
                      type="button"
                      onClick={async () => {
                        const { calculateBudget } = await import("@/lib/budget");
                        const calc = calculateBudget(budget.items, budget.rates);
                        exportBudgetDocx(budget.info, budget.items, calc);
                      }}
                      title="Exportar Proposta Comercial Word (DOCX)"
                      aria-label="Exportar DOCX"
                    >
                      <Download size={14} />
                    </button>
                  </div>
                  
                  <button
                    className="ghost-danger icon-only-danger"
                    type="button"
                    onClick={() =>
                      askConfirmation(
                        "Excluir Orçamento permanentemente",
                        `Deseja realmente apagar o orçamento "${budget.info.number || budget.id}" de forma irreversível?`,
                        () => deleteSavedBudget(budget.id)
                      )
                    }
                    aria-label="Excluir orçamento salvo"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            );
          })
        ) : (
          <div className="empty-state">Nenhum orçamento encontrado para os critérios de busca.</div>
        )}
      </div>

      <style jsx global>{`
        .saved-workspace {
          display: grid;
          gap: 16px;
          padding: 20px 24px;
        }

        .filters-card {
          background: #ffffff;
          border: 1px solid var(--line);
          border-radius: var(--radius-md);
          display: flex;
          flex-direction: column;
          gap: 14px;
          padding: 20px;
          box-shadow: var(--shadow-sm);
        }

        .search-row {
          width: 100%;
        }

        .search-field {
          position: relative;
          display: flex;
          align-items: center;
          width: 100%;
        }
        
        .search-field input {
          padding-left: 38px;
          min-height: 38px;
        }
        
        .search-icon {
          position: absolute;
          left: 12px;
          color: var(--muted);
          pointer-events: none;
        }

        .advanced-filters {
          display: grid;
          gap: 16px;
          grid-template-columns: 1fr 1fr 1fr;
        }

        .advanced-filters label {
          font-size: var(--font-xs);
          font-weight: 600;
        }

        .saved-row {
          align-items: center;
          background: var(--surface);
          border: 1px solid var(--line);
          border-radius: var(--radius-md);
          box-shadow: var(--shadow-sm);
          display: grid;
          gap: 16px;
          grid-template-columns: 2.2fr 1fr 1.6fr 2.4fr;
          padding: 16px 20px;
          transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .saved-row:hover {
          border-color: #cbd5e1;
          box-shadow: var(--shadow-md);
        }

        .saved-title-line {
          align-items: center;
          display: flex;
          gap: 8px;
          margin-bottom: 6px;
        }
        
        .saved-title-line strong {
          font-size: 14px;
          color: var(--ink);
          font-weight: 700;
        }

        .version-badge {
          background: var(--info-light);
          border: 1px solid rgba(59, 130, 246, 0.15);
          border-radius: var(--radius-sm);
          color: var(--info);
          display: inline-flex;
          align-items: center;
          gap: 3px;
          font-size: 10px;
          font-weight: 700;
          padding: 2px 6px;
        }

        .saved-metrics {
          align-items: flex-end;
          display: flex;
          flex-direction: column;
          gap: 4px;
          min-width: 120px;
        }

        .saved-amount {
          color: var(--atgc-blue);
          font-size: 16px;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
        }

        .saved-operational-fields {
          display: flex;
          gap: 10px;
        }

        .saved-operational-fields .compact-field {
          flex: 1;
        }

        .saved-actions-grid {
          align-items: center;
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          justify-content: flex-end;
        }

        .mini-action-btn {
          font-size: var(--font-xs) !important;
          font-weight: 600;
          min-height: 32px !important;
          padding: 6px 10px !important;
        }

        .export-buttons-group {
          display: flex;
          gap: 1px;
          box-shadow: var(--shadow-sm);
          border-radius: var(--radius-sm);
          overflow: hidden;
        }

        .export-buttons-group button {
          border-radius: 0;
          min-height: 32px !important;
          padding: 6px 10px !important;
        }

        .export-buttons-group button:first-child {
          border-radius: var(--radius-sm) 0 0 var(--radius-sm);
        }

        .export-buttons-group button:last-child {
          border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
          background: var(--atgc-teal) !important;
        }
        
        .export-buttons-group button:last-child:hover {
          background: var(--atgc-teal-hover) !important;
        }

        .icon-only-danger {
          align-items: center;
          display: flex;
          justify-content: center;
          padding: 8px;
          border-radius: var(--radius-sm);
          color: var(--danger);
          transition: all 0.2s;
          background: transparent;
          border: 1px solid transparent;
        }
        
        .icon-only-danger:hover {
          background: var(--danger-light);
          border-color: #fee2e2;
        }

        .saved-timestamp {
          color: var(--muted);
          font-size: 11px;
          margin-top: 6px;
        }

        @media (max-width: 1200px) {
          .advanced-filters {
            grid-template-columns: 1fr;
          }
          .saved-row {
            grid-template-columns: 1fr;
            gap: 14px;
            align-items: stretch;
          }
          .saved-metrics {
            align-items: flex-start;
          }
          .saved-actions-grid {
            justify-content: flex-start;
          }
          .icon-only-danger {
            margin-left: 0;
          }
        }
      `}</style>
    </div>
  );
}
export type { SavedBudget };
