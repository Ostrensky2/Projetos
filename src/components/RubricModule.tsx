"use client";

import { Trash2 } from "lucide-react";
import { CatalogItem } from "@/data/catalog";
import { BudgetItem, formatCurrency, itemTotal } from "@/lib/budget";
import { CurrencyInput } from "./CurrencyInput";

type RubricModuleProps = {
  catalog: CatalogItem[];
  findBudgetItem: (catalogItemId: string) => BudgetItem | undefined;
  includeCatalogItem: (catalogItem: CatalogItem, checked: boolean) => void;
  updateBudgetItem: (id: string, patch: Partial<BudgetItem>) => void;
  setCatalogValue: (id: string, patch: Partial<CatalogItem>) => void;
  deleteCatalogItem: (id: string) => void;
};

export function RubricModule({
  catalog,
  findBudgetItem,
  includeCatalogItem,
  updateBudgetItem,
  setCatalogValue,
  deleteCatalogItem,
}: RubricModuleProps) {
  if (!catalog.length) {
    return <div className="empty-state">Esta rubrica ainda não tem catálogo com valores cadastrados.</div>;
  }

  return (
    <div className="data-table rubric-table">
      <div className="table-head">
        <span>Incluir</span>
        <span>Item</span>
        <span>Especificação</span>
        <span>Un.</span>
        <span>Qtd.</span>
        <span>Valor unit.</span>
        <span>Total</span>
        <span></span>
      </div>
      {catalog.map((catalogItem) => {
        const budgetItem = findBudgetItem(catalogItem.id);
        
        return (
          <div className="table-row" key={catalogItem.id}>
            <label className="check-cell">
              <input
                type="checkbox"
                checked={Boolean(budgetItem)}
                onChange={(event) => includeCatalogItem(catalogItem, event.target.checked)}
              />
            </label>
            <input
              value={catalogItem.category}
              onChange={(event) => setCatalogValue(catalogItem.id, { category: event.target.value })}
              placeholder="Grupo do item"
            />
            <input
              value={budgetItem?.description ?? catalogItem.description}
              onChange={(event) =>
                budgetItem
                  ? updateBudgetItem(budgetItem.id, { description: event.target.value })
                  : setCatalogValue(catalogItem.id, { description: event.target.value })
              }
              placeholder="Descrição técnica"
            />
            <input
              value={budgetItem?.unit ?? catalogItem.unit}
              onChange={(event) =>
                budgetItem
                  ? updateBudgetItem(budgetItem.id, { unit: event.target.value })
                  : setCatalogValue(catalogItem.id, { unit: event.target.value })
              }
              placeholder="Unidade"
            />
            <input
              type="number"
              step="0.01"
              value={budgetItem?.quantity ?? 0}
              disabled={!budgetItem}
              onChange={(event) =>
                budgetItem && updateBudgetItem(budgetItem.id, { quantity: Number(event.target.value) || 0 })
              }
            />
            <CurrencyInput
              value={budgetItem?.unitPrice ?? catalogItem.unitPrice}
              onChange={(value) =>
                budgetItem
                  ? updateBudgetItem(budgetItem.id, { unitPrice: value })
                  : setCatalogValue(catalogItem.id, { unitPrice: value })
              }
            />
            <strong>{formatCurrency(budgetItem ? itemTotal(budgetItem) : 0)}</strong>
            <button
              className="ghost-danger"
              type="button"
              onClick={() => deleteCatalogItem(catalogItem.id)}
              aria-label="Apagar item"
            >
              <Trash2 size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
