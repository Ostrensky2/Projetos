"use client";

import { useState } from "react";
import { Trash2, Calendar } from "lucide-react";
import { CatalogItem } from "@/data/catalog";
import { BudgetItem, formatCurrency, itemTotal } from "@/lib/budget";
import { CurrencyInput } from "./CurrencyInput";

type PersonnelTableProps = {
  catalog: CatalogItem[];
  projectMonths: number;
  findBudgetItem: (catalogItemId: string) => BudgetItem | undefined;
  includeCatalogItem: (catalogItem: CatalogItem, checked: boolean) => void;
  updateBudgetItem: (id: string, patch: Partial<BudgetItem>) => void;
  setCatalogValue: (id: string, patch: Partial<CatalogItem>) => void;
  deleteCatalogItem: (id: string) => void;
  togglePersonnelMonth: (item: BudgetItem, month: number) => void;
  setAllPersonnelMonths: (item: BudgetItem, checked: boolean) => void;
};

export function PersonnelTable({
  catalog,
  projectMonths,
  findBudgetItem,
  includeCatalogItem,
  updateBudgetItem,
  setCatalogValue,
  deleteCatalogItem,
  togglePersonnelMonth,
  setAllPersonnelMonths,
}: PersonnelTableProps) {
  const [activeYear, setActiveYear] = useState(1);

  const selectedPersonnel = catalog
    .map((catalogItem) => findBudgetItem(catalogItem.id))
    .filter(Boolean) as BudgetItem[];

  // Define anos
  const totalYears = Math.ceil(projectMonths / 12);
  const years = Array.from({ length: totalYears }, (_, i) => i + 1);

  // Filtra meses do ano ativo
  const startMonth = (activeYear - 1) * 12 + 1;
  const endMonth = Math.min(activeYear * 12, projectMonths);
  const visibleMonths = Array.from(
    { length: endMonth - startMonth + 1 },
    (_, i) => startMonth + i
  );

  const gridTemplateColumns = `48px 76px minmax(280px, 2fr) minmax(140px, 0.72fr) 120px repeat(${visibleMonths.length}, 40px) 120px 38px`;

  return (
    <div className="personnel-shell">
      <div className="personnel-note personnel-note-actions">
        <span className="personnel-info-text">
          <Calendar size={16} style={{ display: "inline", verticalAlign: "middle", marginRight: 6 }} />
          Projeto com {projectMonths} meses. Total calculado pelos meses ativos x valor mensal.
        </span>
        <div className="actions">
          <button
            className="mini-button"
            type="button"
            onClick={() => selectedPersonnel.forEach((item) => setAllPersonnelMonths(item, true))}
          >
            Marcar todos
          </button>
          <button
            className="mini-button"
            type="button"
            onClick={() => selectedPersonnel.forEach((item) => setAllPersonnelMonths(item, false))}
          >
            Limpar todos
          </button>
        </div>
      </div>

      {totalYears > 1 && (
        <div className="personnel-year-pagination">
          <span>Visualizar cronograma:</span>
          <div className="year-tabs">
            {years.map((year) => {
              const yStart = (year - 1) * 12 + 1;
              const yEnd = Math.min(year * 12, projectMonths);
              return (
                <button
                  key={year}
                  type="button"
                  className={activeYear === year ? "active" : ""}
                  onClick={() => setActiveYear(year)}
                >
                  Ano {year} (M{yStart}-M{yEnd})
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="personnel-table-container">
        <div className="personnel-table">
          <div className="personnel-head" style={{ gridTemplateColumns }}>
            <span className="sticky-col sticky-col-1">Incl.</span>
            <span className="sticky-col sticky-col-2">Meses</span>
            <span className="sticky-col sticky-col-3">Profissional / função</span>
            <span>Qualificação</span>
            <span className="text-right">Valor mensal</span>
            {visibleMonths.map((month) => (
              <span key={month} className="text-center">M{month}</span>
            ))}
            <span className="text-right">Total</span>
            <span></span>
          </div>
          {catalog.map((catalogItem) => {
            const budgetItem = findBudgetItem(catalogItem.id);
            const selectedMonths = new Set(budgetItem?.selectedMonths ?? []);
            
            // Verifica se todos os meses visíveis estão marcados
            const allVisibleSelected = budgetItem && visibleMonths.every((m) => selectedMonths.has(m));

            const toggleVisibleMonths = () => {
              if (!budgetItem) return;
              const nextMonths = new Set(selectedMonths);
              if (allVisibleSelected) {
                // Desmarca os visíveis
                visibleMonths.forEach((m) => nextMonths.delete(m));
              } else {
                // Marca os visíveis
                visibleMonths.forEach((m) => nextMonths.add(m));
              }
              const updatedArray = Array.from(nextMonths).sort((a, b) => a - b);
              updateBudgetItem(budgetItem.id, {
                selectedMonths: updatedArray,
                quantity: updatedArray.length,
              });
            };

            return (
              <div className="personnel-row" key={catalogItem.id} style={{ gridTemplateColumns }}>
                <label className="check-cell sticky-col sticky-col-1">
                  <input
                    type="checkbox"
                    checked={Boolean(budgetItem)}
                    onChange={(event) => includeCatalogItem(catalogItem, event.target.checked)}
                  />
                </label>
                <button
                  className="mini-button sticky-col sticky-col-2"
                  type="button"
                  disabled={!budgetItem}
                  onClick={toggleVisibleMonths}
                  title="Marcar/desmarcar meses deste ano"
                >
                  {allVisibleSelected ? "Limpar" : "Todos"}
                </button>
                <input
                  className="sticky-col sticky-col-3"
                  value={budgetItem?.description ?? catalogItem.description}
                  onChange={(event) =>
                    budgetItem
                      ? updateBudgetItem(budgetItem.id, { description: event.target.value })
                      : setCatalogValue(catalogItem.id, { description: event.target.value })
                  }
                  placeholder="Nome do profissional"
                />
                <input
                  value={budgetItem?.category ?? catalogItem.category}
                  onChange={(event) =>
                    budgetItem
                      ? updateBudgetItem(budgetItem.id, { category: event.target.value })
                      : setCatalogValue(catalogItem.id, { category: event.target.value })
                  }
                  placeholder="Qualificação/função"
                />
                <CurrencyInput
                  value={budgetItem?.unitPrice ?? catalogItem.unitPrice}
                  onChange={(value) =>
                    budgetItem
                      ? updateBudgetItem(budgetItem.id, { unitPrice: value })
                      : setCatalogValue(catalogItem.id, { unitPrice: value })
                  }
                />
                {visibleMonths.map((month) => (
                  <label className="month-cell" key={month}>
                    <input
                      type="checkbox"
                      disabled={!budgetItem}
                      checked={selectedMonths.has(month)}
                      onChange={() => budgetItem && togglePersonnelMonth(budgetItem, month)}
                    />
                  </label>
                ))}
                <strong>{formatCurrency(budgetItem ? itemTotal(budgetItem) : 0)}</strong>
                <button
                  className="ghost-danger"
                  type="button"
                  onClick={() => deleteCatalogItem(catalogItem.id)}
                  aria-label="Apagar profissional"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <style jsx global>{`
        .personnel-year-pagination {
          align-items: center;
          background: #f1f5f9;
          border: 1px solid var(--line);
          border-bottom: none;
          border-radius: var(--radius-md) var(--radius-md) 0 0;
          display: flex;
          gap: 16px;
          padding: 10px 18px;
        }

        .personnel-year-pagination > span {
          color: var(--ink-secondary);
          font-size: var(--font-xs);
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.03em;
        }

        .year-tabs {
          display: flex;
          gap: 6px;
        }

        .year-tabs button {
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

        .year-tabs button:hover {
          background: var(--surface-hover);
          border-color: #94a3b8;
        }

        .year-tabs button.active {
          background: var(--atgc-teal);
          border-color: var(--atgc-teal);
          color: #ffffff;
          box-shadow: var(--shadow-sm);
        }

        /* Estilos adicionais para as colunas congeladas */
        .personnel-table-container {
          border-radius: 0 0 var(--radius-md) var(--radius-md) !important;
          border: 1px solid var(--line);
          box-shadow: var(--shadow-sm);
        }
        
        .personnel-table {
          position: relative;
        }

        .sticky-col {
          position: sticky !important;
          z-index: 10;
        }

        .sticky-col-1 {
          left: 0px;
          width: 48px;
        }

        .sticky-col-2 {
          left: 48px;
          width: 76px;
        }

        .sticky-col-3 {
          left: 124px;
          width: 280px;
          border-right: 2px solid var(--line) !important;
        }

        .personnel-row .sticky-col-3 {
          background: #ffffff !important;
        }

        .personnel-head .sticky-col-3 {
          background: #f1f5f9 !important;
        }
        
        .personnel-row:hover .sticky-col-3 {
          background: #f8fafc !important;
        }
      `}</style>
    </div>
  );
}
