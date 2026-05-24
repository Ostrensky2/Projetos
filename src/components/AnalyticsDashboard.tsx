"use client";

import { BudgetCalculation, BudgetRates, formatCurrency, formatPercent } from "@/lib/budget";

type AnalyticsDashboardProps = {
  rates: BudgetRates;
  calculation: BudgetCalculation;
  itemCount: number;
  onChange: (key: keyof BudgetRates, value: number) => void;
};

export function AnalyticsDashboard({
  rates,
  calculation,
  itemCount,
  onChange,
}: AnalyticsDashboardProps) {
  const economicTotal = calculation.grossTotal - calculation.subtotal;
  const largestRubric = [...calculation.summaries].sort((a, b) => b.total - a.total)[0];
  
  const compositionItems = [
    {
      key: "direct-costs",
      label: "Custos diretos",
      value: calculation.subtotal,
      share: calculation.grossTotal > 0 ? (calculation.subtotal / calculation.grossTotal) * 100 : 0,
    },
    ...calculation.economicParameters.map((parameter) => ({
      key: parameter.key,
      label: parameter.label,
      value: parameter.amount,
      share: calculation.grossTotal > 0 ? (parameter.amount / calculation.grossTotal) * 100 : 0,
    })),
  ];

  return (
    <div className="analytics-module">
      <div className="module-header">
        <div>
          <h2>Parâmetros Econômicos</h2>
          <p>Analise o custo total, os acréscimos econômicos, a participação das rubricas e o efeito real sobre o projeto.</p>
        </div>
      </div>

      <div className="analytics-content">
        <section className="dashboard-grid economic-summary-grid">
          <Metric label="Custo direto" value={formatCurrency(calculation.subtotal)} muted />
          <Metric label="Acréscimos" value={formatCurrency(economicTotal)} muted />
          <Metric
            label="Total final"
            value={formatCurrency(calculation.grossTotal)}
            muted
            className="metric-highlight"
          />
          <Metric label="Markup" value={formatPercent(calculation.markupRate)} muted />
          <Metric label="Gross-up" value={`${calculation.grossUpFactor.toFixed(4).replace(".", ",")}x`} muted />
          <Metric
            label="Maior rubrica"
            value={largestRubric ? `${largestRubric.code} · ${formatPercent(largestRubric.finalShare)}` : "-"}
            muted
          />
        </section>

        <section className="analytics-split-row top-split-row">
          <CompositionPanel compositionItems={compositionItems} itemCount={itemCount} />
          <FinancialTotalsTable calculation={calculation} />
        </section>

        <section className="analytics-split-row bottom-split-row">
          <DemonstrativePanel calculation={calculation} itemCount={itemCount} />
          <EconomicParametersPanel rates={rates} calculation={calculation} onChange={onChange} />
        </section>
      </div>
    </div>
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

function CompositionPanel({
  compositionItems,
  itemCount,
}: {
  compositionItems: Array<{ key: string; label: string; value: number; share: number }>;
  itemCount: number;
}) {
  return (
    <section className="analytics-section composition-section">
      <div className="section-title-row">
        <h3>Composição do valor final</h3>
        <span>{itemCount} itens selecionados</span>
      </div>
      <div className="stacked-composition" aria-label="Composição percentual do valor final">
        {compositionItems.map((item) => (
          <span
            key={item.key}
            className={`stacked-segment stacked-segment-${item.key}`}
            style={{ width: `${Math.max(0, Math.min(100, item.share))}%` }}
            title={`${item.label}: ${formatCurrency(item.value)} (${formatPercent(item.share)})`}
          />
        ))}
      </div>
      <div className="composition-bars compact">
        {compositionItems.map((item) => (
          <CompositionBar key={item.key} label={item.label} value={item.value} share={item.share} />
        ))}
      </div>
    </section>
  );
}

function CompositionBar({ label, value, share }: { label: string; value: number; share: number }) {
  return (
    <div className="composition-row">
      <div className="composition-row-top">
        <strong>{label}</strong>
        <span>
          {formatCurrency(value)} · {formatPercent(share)}
        </span>
      </div>
      <div className="composition-track">
        <span style={{ width: `${Math.max(0, Math.min(100, share))}%` }} />
      </div>
    </div>
  );
}

function FinancialTotalsTable({ calculation }: { calculation: BudgetCalculation }) {
  const rows = [
    { label: "Custos totais", value: calculation.subtotal },
    { label: "Impostos e incubação", value: calculation.taxesTotal },
    { label: "Fundo de Reserva", value: calculation.reserveFund },
    { label: "Fundo de Investimento", value: calculation.investmentFund },
    { label: "Lucro", value: calculation.profit },
    { label: "Total final do projeto", value: calculation.grossTotal, total: true },
  ];

  return (
    <section className="analytics-section financial-table-section">
      <div className="section-title-row">
        <h3>Tabela financeira consolidada</h3>
        <span>Valores em R$</span>
      </div>
      <div className="financial-table">
        <div className="financial-table-head">
          <span>Componente</span>
          <span>Valor</span>
          <span>% final</span>
        </div>
        {rows.map((row) => (
          <div className={row.total ? "financial-table-row total" : "financial-table-row"} key={row.label}>
            <span>{row.label}</span>
            <strong>{formatCurrency(row.value)}</strong>
            <strong>{formatPercent(calculation.grossTotal > 0 ? (row.value / calculation.grossTotal) * 100 : 0)}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

function DemonstrativePanel({ calculation, itemCount }: { calculation: BudgetCalculation; itemCount: number }) {
  return (
    <section className="box demonstrative-box analytics-card">
      <div className="section-title-row">
        <h3>Rubricas / demonstrativo</h3>
        <span>{itemCount} itens</span>
      </div>
      <div className="summary-list">
        <div className="summary-list-head">
          <span>Rubrica</span>
          <span>Itens</span>
          <span>Custo</span>
          <span>% final</span>
        </div>
        {calculation.summaries.map((summary) => (
          <div className="summary-list-row" key={summary.code}>
            <span>
              <strong>{summary.code}</strong>
              <em>{summary.label}</em>
            </span>
            <strong>{summary.count}</strong>
            <strong>{formatCurrency(summary.total)}</strong>
            <strong>{formatPercent(summary.finalShare)}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

function EconomicParametersPanel({
  rates,
  calculation,
  onChange,
}: {
  rates: BudgetRates;
  calculation: BudgetCalculation;
  onChange: (key: keyof BudgetRates, value: number) => void;
}) {
  return (
    <section className="box parameters-box analytics-card">
      <h3>Impostos, taxas e fundos</h3>
      <div className="parameter-totals">
        <Metric label="Markup nominal" value={formatPercent(calculation.markupRate)} muted />
        <Metric label="Fator gross-up" value={`${calculation.grossUpFactor.toFixed(4).replace(".", ",")}x`} muted />
      </div>
      <div className="parameter-head">
        <span>Parâmetro</span>
        <span>Entrada %</span>
        <span>Valor</span>
        <span>Efetivo</span>
      </div>
      <div className="parameter-list">
        {calculation.economicParameters.map((parameter) => (
          <ParameterField
            key={parameter.key}
            parameter={parameter}
            value={rates[parameter.key as keyof BudgetRates]}
            onChange={(value) => onChange(parameter.key as keyof BudgetRates, value)}
          />
        ))}
      </div>
    </section>
  );
}

function ParameterField({
  parameter,
  value,
  onChange,
}: {
  parameter: any;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="parameter-row">
      <span>{parameter.label}</span>
      <input
        aria-label={parameter.label}
        type="number"
        min={0}
        max={99.99}
        step="0.01"
        value={value}
        onChange={(event) => onChange(Number(event.target.value) || 0)}
      />
      <strong>{formatCurrency(parameter.amount)}</strong>
      <strong>{formatPercent(parameter.effectiveRate)}</strong>
    </div>
  );
}
