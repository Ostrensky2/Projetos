"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { FilePlus, UploadCloud, WalletCards, Save, Database, LogOut, Loader2, Settings as SettingsIcon } from "lucide-react";
import { CATALOG_ITEMS, CatalogItem } from "@/data/catalog";
import {
  RUBRICS,
  RubricCode,
  BudgetStatus,
  calculateBudget,
  defaultBudgetInfo,
  defaultRates,
  formatCurrency,
  formatPercent,
  itemTotal,
} from "@/lib/budget";

// Componentes descentralizados
import { PersonnelTable } from "./PersonnelTable";
import { TravelPanel, TravelInputs } from "./TravelPanel";
import { RubricModule } from "./RubricModule";
import { SavedList } from "./SavedList";
import { AnalyticsDashboard } from "./AnalyticsDashboard";
import { CatalogManager } from "./CatalogManager";
import { AuthWorkspace } from "./AuthWorkspace";
import { SettingsPanel } from "./SettingsPanel";
import { BudgetProvider, useBudget, SavedBudget, FundTracking } from "./BudgetContext";
import { ToastContainer, ConfirmModal } from "./FeedbackUI";

const RUBRIC_CODES = Object.keys(RUBRICS) as RubricCode[];

export function BudgetWorkspace() {
  return (
    <BudgetProvider>
      <BudgetWorkspaceInner />
    </BudgetProvider>
  );
}

function BudgetWorkspaceInner() {
  const {
    user,
    authLoading,
    activeModule,
    setActiveModule,
    info,
    setInfo,
    rates,
    setRates,
    items,
    catalog,
    travelInputs,
    setTravelInputs,
    savedBudgets,
    fundTracking,
    updateFundTracking,
    syncing,
    calculation,
    handleNewBudget,
    saveLocalDraft,
    loadSavedBudget,
    deleteSavedBudget,
    updateBudgetStatusAndAutoSave,
    updateBudgetDateAndAutoSave,
    handleImport,
    addCustomCatalogItem,
    updateCatalogItem,
    deleteCatalogItem,
    selectAllActiveCatalog,
    deselectAllActiveCatalog,
    includeCatalogItem,
    findBudgetItem,
    updateBudgetItem,
    togglePersonnelMonth,
    setAllPersonnelMonths,
    signOut,
  } = useBudget();

  const activeRubric: RubricCode = RUBRIC_CODES.includes(activeModule as RubricCode)
    ? (activeModule as RubricCode)
    : "PE";

  const projectMonths = Math.max(1, Math.min(60, Number(info.projectMonths) || 1));
  const approvedBudgets = savedBudgets.filter(
    (budget) => budget.status === "aprovado" || budget.info.status === "aprovado"
  );

  const activeModuleLabel =
    activeModule === "SAVED"
      ? "Orçamentos Salvos"
      : activeModule === "CATALOG"
      ? "Gerenciar Catálogo"
      : activeModule === "FUNDS"
      ? "Fundos e taxas"
      : activeModule === "PARAMETERS"
      ? "Parâmetros Econômicos"
      : activeModule === "SETTINGS"
      ? "Configurações"
      : `${activeRubric} - ${RUBRICS[activeRubric]}`;

  // 1. Tela de Carregamento da Autenticação
  if (authLoading) {
    return (
      <div className="app-loading-screen">
        <Loader2 className="animate-spin" size={48} />
        <p>Iniciando o ambiente operacional ATGC...</p>
        <style jsx>{`
          .app-loading-screen {
            align-items: center;
            background: radial-gradient(circle at top left, rgba(0, 142, 156, 0.08), transparent 40%), var(--bg);
            color: var(--atgc-blue);
            display: flex;
            flex-direction: column;
            height: 100vh;
            justify-content: center;
            gap: 16px;
          }
          .app-loading-screen p {
            font-size: 15px;
            font-weight: 500;
            color: var(--muted);
          }
          .animate-spin {
            animation: spin 1s linear infinite;
            color: var(--atgc-teal);
          }
          @keyframes spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  // 2. Bloqueio de Acesso — Requer Autenticação
  if (!user) {
    return (
      <>
        <AuthWorkspace />
        <ToastContainer />
      </>
    );
  }

  // 3. Renderização Principal do App
  return (
    <main className="page">
      <div className="workspace">
        
        {/* Cabeçalho Principal */}
        <header className="top-header">
          <div className="brand">
            <Image src="/ATGC_final.svg" alt="ATGC" className="brand-mark" width={72} height={72} priority />
            <div>
              <h1>Orçamentos ATGC</h1>
              <p>Módulo operacional por rubrica, catálogo de custos e cronograma de pessoal.</p>
            </div>
          </div>

          <div className="header-middle-actions">
            {/* Informações do Usuário */}
            <div className="user-profile-header">
              <span className="user-email-badge" title={user.email}>
                {user.email}
              </span>
              <button className="button secondary logout-btn" type="button" onClick={signOut} title="Sair do sistema">
                <LogOut size={14} /> Sair
              </button>
            </div>

            <button className="button secondary new-budget-button" type="button" onClick={handleNewBudget}>
              <FilePlus size={16} /> Novo Orçamento
            </button>
          </div>

          <div className="summary-strip">
            <Metric label="Módulo ativo" value={activeModuleLabel} />
            <Metric label="Custo parcial" value={formatCurrency(calculation.subtotal)} />
            <Metric label="Total final" value={formatCurrency(calculation.grossTotal)} />
          </div>
        </header>

        {/* Card do Projeto Selecionado */}
        <section className="project-card">
          <label>
            Número
            <input value={info.number} onChange={(event) => setInfo({ ...info, number: event.target.value })} />
          </label>
          <label className="wide">
            Projeto
            <input value={info.projectName} onChange={(event) => setInfo({ ...info, projectName: event.target.value })} />
          </label>
          <label>
            Cliente
            <input value={info.client} onChange={(event) => setInfo({ ...info, client: event.target.value })} />
          </label>
          <label>
            Meses
            <input type="number" min={1} max={60} value={info.projectMonths} onChange={(event) => setInfo({ ...info, projectMonths: Number(event.target.value) || 1 })} />
          </label>
          <label>
            Status
            <select value={info.status} onChange={(event) => setInfo({ ...info, status: event.target.value as BudgetStatus })}>
              <option value="em_preparacao">Em preparação</option>
              <option value="em_analise_cliente">Em análise pelo Cliente</option>
              <option value="aprovado">Aprovado</option>
            </select>
          </label>
        </section>

        {/* Grid Operacional */}
        <section className={activeModule === "PE" ? "app-grid app-grid-personnel" : "app-grid"}>
          
          {/* Navegação de Módulos */}
          <nav className="module-nav">
            {RUBRIC_CODES.map((code) => {
              const count = items.filter((item) => item.rubric === code).length;
              const total = calculation.summaries.find((summary) => summary.code === code)?.total ?? 0;
              return (
                <button className={activeModule === code ? "active" : ""} key={code} type="button" onClick={() => setActiveModule(code)}>
                  <strong>{code}</strong>
                  <span>{RUBRICS[code]}</span>
                  <em>{count} itens · {formatCurrency(total)}</em>
                </button>
              );
            })}
            
            <button className={activeModule === "CATALOG" ? "active catalog-tab" : "catalog-tab"} type="button" onClick={() => setActiveModule("CATALOG")}>
              <strong><Database size={15} /> Catálogo</strong>
              <span>Preços e Itens</span>
              <em>{catalog.length} cadastrados</em>
            </button>

            <button className={activeModule === "PARAMETERS" ? "active parameters-tab" : "parameters-tab"} type="button" onClick={() => setActiveModule("PARAMETERS")}>
              <strong>Parâmetros Econômicos</strong>
              <span>Markup, gross-up e dashboard</span>
              <em>{formatPercent(calculation.markupRate)} de markup nominal</em>
            </button>
            
            <button className={activeModule === "SAVED" ? "active saved-tab" : "saved-tab"} type="button" onClick={() => setActiveModule("SAVED")}>
              <strong>Salvos</strong>
              <span>Orçamentos anteriores</span>
              <em>{savedBudgets.length} registros</em>
            </button>
            
            <button className={activeModule === "FUNDS" ? "active funds-tab" : "funds-tab"} type="button" onClick={() => setActiveModule("FUNDS")}>
              <strong><WalletCards size={15} /> Fundos e taxas</strong>
              <span>Acompanhamento financeiro</span>
              <em>{approvedBudgets.length} aprovados</em>
            </button>

            <button className={activeModule === "SETTINGS" ? "active settings-tab" : "settings-tab"} type="button" onClick={() => setActiveModule("SETTINGS")}>
              <strong><SettingsIcon size={15} /> Configurações</strong>
              <span>Painel de Controle</span>
              <em>Usuários e senhas</em>
            </button>
            
            <div className="nav-actions">
              <label className="button secondary">
                <UploadCloud size={16} /> Importar planilha
                <input type="file" accept=".xlsx,.xls" onChange={handleImport} hidden />
              </label>
            </div>
          </nav>

          {/* Painel Operacional Central */}
          <section className="module-panel">
            {activeModule === "SAVED" ? (
              <SavedList />
            ) : activeModule === "CATALOG" ? (
              <CatalogManager />
            ) : activeModule === "FUNDS" ? (
              <FundsAndFeesModule budgets={approvedBudgets} tracking={fundTracking} onTrackingChange={updateFundTracking} />
            ) : activeModule === "PARAMETERS" ? (
              <AnalyticsDashboard rates={rates} calculation={calculation} itemCount={items.length} onChange={(key, value) => setRates({ ...rates, [key]: value })} />
            ) : activeModule === "SETTINGS" ? (
              <SettingsPanel />
            ) : (
              <>
                <div className="module-header">
                  <div>
                    <h2>{RUBRICS[activeRubric]} ({activeRubric})</h2>
                    <p>
                      {activeRubric === "PE"
                        ? "Selecione profissionais, ajuste qualificação/valor mensal e marque os meses de trabalho."
                        : activeRubric === "VD"
                        ? "Preencha os parâmetros da viagem para sugerir quantidades automáticas, depois ajuste item a item se necessário."
                        : "Selecione itens do catálogo, ajuste quantidade e valores, ou cadastre novos itens."}
                    </p>
                  </div>
                  <div className="module-actions-row">
                    <button className="button primary" type="button" onClick={() => addCustomCatalogItem(activeRubric)}>
                      <PlusIcon /> Novo item
                    </button>
                    <button className="button secondary" type="button" onClick={() => selectAllActiveCatalog(activeRubric)}>
                      Selecionar todos
                    </button>
                    <button className="button secondary" type="button" onClick={() => deselectAllActiveCatalog(activeRubric)}>
                      Desselecionar todos
                    </button>
                  </div>
                </div>

                {activeRubric === "PE" ? (
                  <PersonnelTable
                    catalog={catalog.filter((item) => item.rubric === "PE")}
                    projectMonths={projectMonths}
                    findBudgetItem={findBudgetItem}
                    includeCatalogItem={includeCatalogItem}
                    updateBudgetItem={updateBudgetItem}
                    setCatalogValue={updateCatalogItem}
                    deleteCatalogItem={deleteCatalogItem}
                    togglePersonnelMonth={togglePersonnelMonth}
                    setAllPersonnelMonths={setAllPersonnelMonths}
                  />
                ) : activeRubric === "VD" ? (
                  <TravelPanel
                    catalog={catalog.filter((item) => item.rubric === "VD")}
                    inputs={travelInputs}
                    setInputs={setTravelInputs}
                    findBudgetItem={findBudgetItem}
                    includeCatalogItem={includeCatalogItem}
                    updateBudgetItem={updateBudgetItem}
                    setCatalogValue={updateCatalogItem}
                    deleteCatalogItem={deleteCatalogItem}
                  />
                ) : (
                  <RubricModule
                    catalog={catalog.filter((item) => item.rubric === activeRubric)}
                    findBudgetItem={findBudgetItem}
                    includeCatalogItem={includeCatalogItem}
                    updateBudgetItem={updateBudgetItem}
                    setCatalogValue={updateCatalogItem}
                    deleteCatalogItem={deleteCatalogItem}
                  />
                )}
              </>
            )}
          </section>

          {/* Painel Lateral Direto */}
          <aside className="right-panel">
            <QuickTotalsPanel calculation={calculation} itemCount={items.length} />

            <section className="box">
              <h3>Saídas</h3>
              <div className="actions vertical">
                <button className="button secondary save-orcamento-btn" type="button" onClick={() => saveLocalDraft("Orçamento salvo com sucesso!")}>
                  <Save size={16} /> Salvar Orçamento
                </button>
              </div>
              <small className="sync-cloud-status">
                {syncing ? "Sincronizando em nuvem..." : "Salvamento local e em nuvem ativo"}
              </small>
              {calculation.validationError && <div className="notice danger">{calculation.validationError}</div>}
            </section>
          </aside>
        </section>
      </div>

      {/* Componentes de Notificação e Diálogos Customizados */}
      <ToastContainer />
      <ConfirmModal />
    </main>
  );
}

// Componentes auxiliares mantidos por consistência operacional

function PlusIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-plus">
      <path d="M5 12h14"/>
      <path d="M12 5v14"/>
    </svg>
  );
}

function FundsAndFeesModule({
  budgets,
  tracking,
  onTrackingChange,
}: {
  budgets: SavedBudget[];
  tracking: FundTracking[];
  onTrackingChange: (budgetId: string, patch: Partial<FundTracking>) => void;
}) {
  const rows = budgets.map((budget) => {
    const calculation = calculateBudget(budget.items, budget.rates);
    const entry = tracking.find((item) => item.budgetId === budget.id) ?? {
      budgetId: budget.id,
      paidAmount: 0,
      legalTaxesPaid: 0,
      incubationPaid: 0,
      reserveSpent: 0,
      investmentSpent: 0,
    };
    const paidRatio = calculation.grossTotal > 0 ? Math.max(0, Math.min(1, entry.paidAmount / calculation.grossTotal)) : 0;
    return {
      budget,
      calculation,
      entry,
      paidRatio,
      accruedLegalTaxes: roundCurrency(calculation.legalTaxes * paidRatio),
      accruedIncubation: roundCurrency(calculation.incubationFee * paidRatio),
      accruedReserve: roundCurrency(calculation.reserveFund * paidRatio),
      accruedInvestment: roundCurrency(calculation.investmentFund * paidRatio),
    };
  });

  const totals = rows.reduce(
    (acc, row) => ({
      total: acc.total + row.calculation.grossTotal,
      paid: acc.paid + row.entry.paidAmount,
      legalTaxes: acc.legalTaxes + row.accruedLegalTaxes,
      incubation: acc.incubation + row.accruedIncubation,
      reserve: acc.reserve + row.accruedReserve,
      investment: acc.investment + row.accruedInvestment,
      legalTaxesPaid: acc.legalTaxesPaid + row.entry.legalTaxesPaid,
      incubationPaid: acc.incubationPaid + row.entry.incubationPaid,
      reserveSpent: acc.reserveSpent + row.entry.reserveSpent,
      investmentSpent: acc.investmentSpent + row.entry.investmentSpent,
    }),
    { total: 0, paid: 0, legalTaxes: 0, incubation: 0, reserve: 0, investment: 0, legalTaxesPaid: 0, incubationPaid: 0, reserveSpent: 0, investmentSpent: 0 }
  );

  const [selectedBudgetId, setSelectedBudgetId] = useState(rows[0]?.budget.id ?? "");
  const selectedRow = rows.find((row) => row.budget.id === selectedBudgetId) ?? rows[0];

  useEffect(() => {
    if (rows.length && !rows.some((row) => row.budget.id === selectedBudgetId)) {
      setSelectedBudgetId(rows[0].budget.id);
    }
  }, [rows, selectedBudgetId]);

  return (
    <div className="funds-module">
      <div className="module-header">
        <div>
          <h2>Fundos e taxas</h2>
          <p>Orçamentos aprovados alimentam os valores previstos; os pagamentos liberam fundos proporcionalmente ao valor recebido.</p>
        </div>
      </div>

      {rows.length ? (
        <>
          <section className="funds-workbench">
            <div className="funds-project-list">
              <div className="section-title-row">
                <h3>Projeto aprovado</h3>
                <span>{rows.length} disponíveis</span>
              </div>
              <div className="funds-project-buttons">
                {rows.map((row) => (
                  <button
                    className={row.budget.id === selectedRow.budget.id ? "active" : ""}
                    key={row.budget.id}
                    type="button"
                    onClick={() => setSelectedBudgetId(row.budget.id)}
                  >
                    <strong>{row.budget.info.number || "Sem número"}</strong>
                    <span>{row.budget.info.projectName || "Projeto sem nome"}</span>
                    <em>{formatCurrency(row.calculation.grossTotal)} · {formatPercent(row.paidRatio * 100)} pago</em>
                  </button>
                ))}
              </div>
            </div>

            <section className="fund-card selected-fund-card">
              <div className="fund-card-header">
                  <div>
                    <strong>{selectedRow.budget.info.number || "Sem número"} · {selectedRow.budget.info.projectName || "Projeto sem nome"}</strong>
                    <span>{selectedRow.budget.info.client || "Cliente não informado"}</span>
                  </div>
                  <div className="fund-card-total">
                    <span>Total aprovado</span>
                    <strong>{formatCurrency(selectedRow.calculation.grossTotal)}</strong>
                  </div>
              </div>

              <div className="fund-payment-row">
                <label>
                  Valor pago
                  <CurrencyInput value={selectedRow.entry.paidAmount} onChange={(value) => onTrackingChange(selectedRow.budget.id, { paidAmount: value })} />
                </label>
                <div className="payment-progress">
                  <div>
                    <span>Recebido</span>
                    <strong>{formatPercent(selectedRow.paidRatio * 100)}</strong>
                  </div>
                  <div className="composition-track">
                    <span style={{ width: `${Math.max(0, Math.min(100, selectedRow.paidRatio * 100))}%` }} />
                  </div>
                </div>
              </div>

              <div className="fund-components">
                <FundComponent
                  label="Impostos"
                  planned={selectedRow.calculation.legalTaxes}
                  accrued={selectedRow.accruedLegalTaxes}
                  used={selectedRow.entry.legalTaxesPaid}
                  usedLabel="Pago"
                  balanceLabel="Pendente"
                  onChange={(value) => onTrackingChange(selectedRow.budget.id, { legalTaxesPaid: value })}
                />
                <FundComponent
                  label="Incubação"
                  planned={selectedRow.calculation.incubationFee}
                  accrued={selectedRow.accruedIncubation}
                  used={selectedRow.entry.incubationPaid}
                  usedLabel="Pago"
                  balanceLabel="Pendente"
                  onChange={(value) => onTrackingChange(selectedRow.budget.id, { incubationPaid: value })}
                />
                <FundComponent
                  label="Reserva"
                  planned={selectedRow.calculation.reserveFund}
                  accrued={selectedRow.accruedReserve}
                  used={selectedRow.entry.reserveSpent}
                  usedLabel="Gasto"
                  balanceLabel="Disponível"
                  onChange={(value) => onTrackingChange(selectedRow.budget.id, { reserveSpent: value })}
                />
                <FundComponent
                  label="Investimentos"
                  planned={selectedRow.calculation.investmentFund}
                  accrued={selectedRow.accruedInvestment}
                  used={selectedRow.entry.investmentSpent}
                  usedLabel="Gasto"
                  balanceLabel="Disponível"
                  onChange={(value) => onTrackingChange(selectedRow.budget.id, { investmentSpent: value })}
                />
              </div>
            </section>
          </section>

          <section className="funds-consolidated">
            <div className="section-title-row">
              <h3>Saldos consolidados</h3>
              <span>Todos os orçamentos aprovados</span>
            </div>
            <div className="funds-balance-table">
              <div className="funds-balance-head">
                <span>Componente</span>
                <span>Previsto liberado</span>
                <span>Pago / gasto</span>
                <span>Saldo</span>
              </div>
              <BalanceRow label="Impostos a pagar" planned={totals.legalTaxes} used={totals.legalTaxesPaid} balanceLabel="A pagar" />
              <BalanceRow label="Incubação a pagar" planned={totals.incubation} used={totals.incubationPaid} balanceLabel="A pagar" />
              <BalanceRow label="Fundo de reserva" planned={totals.reserve} used={totals.reserveSpent} balanceLabel="A executar" highlight />
              <BalanceRow label="Fundo de investimento" planned={totals.investment} used={totals.investmentSpent} balanceLabel="A executar" highlight />
            </div>
            <section className="dashboard-grid funds-summary-grid">
              <Metric label="Aprovados" value={String(rows.length)} muted />
              <Metric label="Total aprovado" value={formatCurrency(totals.total)} muted />
              <Metric label="Valor pago" value={formatCurrency(totals.paid)} muted />
              <Metric label="% recebido" value={formatPercent(totals.total > 0 ? (totals.paid / totals.total) * 100 : 0)} muted />
            </section>
          </section>
        </>
      ) : (
        <div className="empty-state">Aprove um orçamento em Salvos para abastecer Fundos e taxas.</div>
      )}
    </div>
  );
}

function FundComponent({
  label,
  planned,
  accrued,
  used,
  usedLabel,
  balanceLabel,
  onChange,
}: {
  label: string;
  planned: number;
  accrued: number;
  used: number;
  usedLabel: string;
  balanceLabel: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="fund-component">
      <div className="fund-component-title">
        <strong>{label}</strong>
        <span>{formatCurrency(planned)} previsto</span>
      </div>
      <div className="fund-component-values">
        <span>
          Liberado
          <strong>{formatCurrency(accrued)}</strong>
        </span>
        <label>
          {usedLabel}
          <CurrencyInput value={used} onChange={onChange} />
        </label>
        <span>
          {balanceLabel}
          <strong>{formatCurrency(accrued - used)}</strong>
        </span>
      </div>
    </div>
  );
}

function BalanceRow({
  label,
  planned,
  used,
  balanceLabel,
  highlight = false,
}: {
  label: string;
  planned: number;
  used: number;
  balanceLabel: string;
  highlight?: boolean;
}) {
  return (
    <div className={highlight ? "funds-balance-row highlight" : "funds-balance-row"}>
      <span>
        <strong>{label}</strong>
        <em>{balanceLabel}</em>
      </span>
      <strong>{formatCurrency(planned)}</strong>
      <strong>{formatCurrency(used)}</strong>
      <strong>{formatCurrency(planned - used)}</strong>
    </div>
  );
}

function QuickTotalsPanel({ calculation, itemCount }: { calculation: ReturnType<typeof calculateBudget>; itemCount: number }) {
  return (
    <section className="box quick-totals-box">
      <h3>Totais brutos</h3>
      <Metric label="Itens selecionados" value={String(itemCount)} muted />
      <Metric label="Custo total" value={formatCurrency(calculation.subtotal)} muted />
      <Metric label="Parâmetros" value={formatCurrency(calculation.grossTotal - calculation.subtotal)} muted />
      <Metric label="Total final" value={formatCurrency(calculation.grossTotal)} muted />
      {calculation.validationError && <div className="notice danger">{calculation.validationError}</div>}
    </section>
  );
}

function CurrencyInput({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const [focused, setFocused] = useState(false);
  const { parseBrazilianNumber } = require("@/lib/budget");
  return (
    <input
      className="currency-input"
      inputMode="decimal"
      value={focused ? String(value).replace(".", ",") : formatCurrency(value)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onChange={(event) => onChange(parseBrazilianNumber(event.target.value))}
    />
  );
}

function Metric({ label, value, muted = false, className = "" }: { label: string; value: string; muted?: boolean; className?: string }) {
  return (
    <div className={`${muted ? "metric muted" : "metric"} ${className}`.trim()}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function roundCurrency(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
