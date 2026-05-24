"use client";

import { CatalogItem } from "@/data/catalog";
import { BudgetItem, formatCurrency, itemTotal } from "@/lib/budget";
import { RubricModule } from "./RubricModule";
import { Users, Home, Truck, DollarSign, RotateCcw, ShieldCheck, HelpCircle } from "lucide-react";
import { CurrencyInput } from "./CurrencyInput";
import { Trash2 } from "lucide-react";

type TravelInputs = {
  people: number;
  fieldDays: number;
  riskFactorDays: number;
  hotelDays: number;
  rooms: number;
  vehicles: number;
  distanceKm: number;
  fuelConsumptionKmL: number;
  tolls: number;
  airTickets: number;
};

type TravelPanelProps = {
  catalog: CatalogItem[];
  inputs: TravelInputs;
  setInputs: (inputs: TravelInputs) => void;
  findBudgetItem: (catalogItemId: string) => BudgetItem | undefined;
  includeCatalogItem: (catalogItem: CatalogItem, checked: boolean) => void;
  updateBudgetItem: (id: string, patch: Partial<BudgetItem>) => void;
  setCatalogValue: (id: string, patch: Partial<CatalogItem>) => void;
  deleteCatalogItem: (id: string) => void;
};

export function TravelPanel({
  catalog,
  inputs,
  setInputs,
  findBudgetItem,
  includeCatalogItem,
  updateBudgetItem,
  setCatalogValue,
  deleteCatalogItem,
}: TravelPanelProps) {
  return (
    <div className="travel-shell">
      {/* Grupos Visuais de Parâmetros de Viagem */}
      <div className="travel-groups-container">
        
        {/* Bloco 1: Equipe e Campo */}
        <div className="travel-group-card">
          <div className="group-card-header">
            <Users size={16} className="group-card-icon" />
            <h4>Equipe e Campo</h4>
          </div>
          <div className="group-card-content">
            <TravelField
              label="Pessoas em campo"
              value={inputs.people}
              onChange={(value) => setInputs({ ...inputs, people: value })}
            />
            <TravelField
              label="Dias em campo"
              value={inputs.fieldDays}
              onChange={(value) => setInputs({ ...inputs, fieldDays: value })}
            />
            <TravelField
              label="Fator de risco (dias)"
              value={inputs.riskFactorDays}
              onChange={(value) => setInputs({ ...inputs, riskFactorDays: value })}
            />
          </div>
        </div>

        {/* Bloco 2: Hospedagem */}
        <div className="travel-group-card">
          <div className="group-card-header">
            <Home size={16} className="group-card-icon" />
            <h4>Hospedagem</h4>
          </div>
          <div className="group-card-content">
            <TravelField
              label="Dias em hotel"
              value={inputs.hotelDays}
              onChange={(value) => setInputs({ ...inputs, hotelDays: value })}
            />
            <TravelField
              label="Quartos necessários"
              value={inputs.rooms}
              onChange={(value) => setInputs({ ...inputs, rooms: value })}
            />
          </div>
        </div>

        {/* Bloco 3: Logística e Veículos */}
        <div className="travel-group-card">
          <div className="group-card-header">
            <Truck size={16} className="group-card-icon" />
            <h4>Logística e Deslocamento</h4>
          </div>
          <div className="group-card-content">
            <TravelField
              label="Veículos ativos"
              value={inputs.vehicles}
              onChange={(value) => setInputs({ ...inputs, vehicles: value })}
            />
            <TravelField
              label="Distância total (km)"
              value={inputs.distanceKm}
              onChange={(value) => setInputs({ ...inputs, distanceKm: value })}
            />
            <TravelField
              label="Consumo (km/L)"
              value={inputs.fuelConsumptionKmL}
              onChange={(value) => setInputs({ ...inputs, fuelConsumptionKmL: value || 1 })}
            />
          </div>
        </div>

        {/* Bloco 4: Despesas Extras */}
        <div className="travel-group-card">
          <div className="group-card-header">
            <DollarSign size={16} className="group-card-icon" />
            <h4>Tarifas e Bilhetes</h4>
          </div>
          <div className="group-card-content">
            <TravelField
              label="Pedágios (un)"
              value={inputs.tolls}
              onChange={(value) => setInputs({ ...inputs, tolls: value })}
            />
            <TravelField
              label="Passagens aéreas (un)"
              value={inputs.airTickets}
              onChange={(value) => setInputs({ ...inputs, airTickets: value })}
            />
          </div>
        </div>
      </div>

      {/* Tabela de Itens Selecionados da Rubrica VD */}
      <div className="rubric-table-wrapper">
        <div className="data-table rubric-table">
          <div className="table-head">
            <span>Incluir</span>
            <span>Item</span>
            <span>Especificação Técnica</span>
            <span>Un.</span>
            <span>Qtd / Automação</span>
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
                  placeholder="Grupo"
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
                
                {/* Quantidade e Badge de Automação */}
                <div className="quantity-automation-cell">
                  <input
                    type="number"
                    step="0.01"
                    value={budgetItem?.quantity ?? 0}
                    disabled={!budgetItem}
                    onChange={(event) =>
                      budgetItem &&
                      updateBudgetItem(budgetItem.id, {
                        quantity: Number(event.target.value) || 0,
                        autoQuantity: false,
                      })
                    }
                  />
                  {budgetItem && (
                    <div className="automation-badge-wrapper">
                      {budgetItem.autoQuantity ? (
                        <span className="badge-auto" title="Quantidade calculada automaticamente pelos parâmetros de viagem">
                          Calculado
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="badge-manual-btn"
                          title="Ajustado manualmente. Clique para restaurar cálculo automático"
                          onClick={() => updateBudgetItem(budgetItem.id, { autoQuantity: true })}
                        >
                          <RotateCcw size={10} /> Ajustado
                        </button>
                      )}
                    </div>
                  )}
                </div>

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
      </div>

      <style jsx global>{`
        .travel-groups-container {
          display: grid;
          gap: 16px;
          grid-template-columns: repeat(4, 1fr);
          padding: 20px 24px 0;
        }

        .travel-group-card {
          background: #ffffff;
          border: 1px solid var(--line);
          border-radius: var(--radius-md);
          display: flex;
          flex-direction: column;
          box-shadow: var(--shadow-sm);
          overflow: hidden;
          transition: box-shadow 0.2s ease;
        }
        
        .travel-group-card:hover {
          box-shadow: var(--shadow-md);
        }

        .group-card-header {
          align-items: center;
          background: #f1f5f9;
          border-bottom: 1px solid var(--line);
          color: var(--atgc-teal);
          display: flex;
          gap: 8px;
          padding: 10px 14px;
        }

        .group-card-header h4 {
          font-size: 13px;
          font-weight: 700;
          margin: 0;
          color: var(--ink);
          text-transform: uppercase;
          letter-spacing: 0.02em;
        }

        .group-card-content {
          display: grid;
          gap: 10px;
          padding: 16px;
        }

        .quantity-automation-cell {
          align-items: center;
          display: flex;
          gap: 6px;
          position: relative;
        }

        .quantity-automation-cell input {
          flex: 1;
        }

        .automation-badge-wrapper {
          display: flex;
        }

        .badge-auto {
          background: var(--success-light);
          border: 1px solid rgba(16, 185, 129, 0.2);
          border-radius: var(--radius-sm);
          color: var(--success);
          font-size: 10px;
          font-weight: 700;
          padding: 3px 6px;
          white-space: nowrap;
          text-transform: uppercase;
          letter-spacing: 0.02em;
        }

        .badge-manual-btn {
          align-items: center;
          background: var(--warning-light);
          border: 1px solid rgba(245, 158, 11, 0.2);
          border-radius: var(--radius-sm);
          color: var(--warning);
          cursor: pointer;
          display: inline-flex;
          font-size: 10px;
          font-weight: 700;
          gap: 3px;
          padding: 3px 6px;
          white-space: nowrap;
          transition: all 0.2s;
          text-transform: uppercase;
          letter-spacing: 0.02em;
        }

        .badge-manual-btn:hover {
          background: #fef3c7;
        }

        @media (max-width: 1400px) {
          .travel-groups-container {
            grid-template-columns: repeat(2, 1fr);
            padding: 16px 20px 0;
          }
        }

        @media (max-width: 900px) {
          .travel-groups-container {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
}

function TravelField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label style={{ display: "grid", gap: "4px" }}>
      <span style={{ fontSize: "11px", color: "var(--muted)", fontWeight: 5 }}>{label}</span>
      <input
        type="number"
        step="0.01"
        value={value}
        onChange={(event) => onChange(Number(event.target.value) || 0)}
      />
    </label>
  );
}
export type { TravelInputs };
