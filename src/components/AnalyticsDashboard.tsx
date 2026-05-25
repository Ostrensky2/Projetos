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

  return (
    <div className="analytics-module">
      <div className="module-header">
        <div>
          <h2>Parâmetros Econômicos</h2>
          <p>Configure markup, gross-up, impostos e fundos sobre a mesma base operacional do orçamento.</p>
        </div>
      </div>

      <div className="analytics-content">
        <section className="kpi-grid" aria-label="Indicadores do orçamento">
          <Kpi label="Custo direto" value={formatCurrency(calculation.subtotal)} />
          <Kpi label="Acréscimos" value={formatCurrency(economicTotal)} />
          <Kpi label="Total final" value={formatCurrency(calculation.grossTotal)} tone="primary" />
          <Kpi label="Markup" value={formatPercent(calculation.markupRate)} />
          <Kpi
            label="Gross-up"
            value={`${calculation.grossUpFactor.toFixed(4).replace(".", ",")}x`}
          />
          <Kpi
            label="Maior rubrica"
            value={largestRubric ? `${largestRubric.code} · ${formatPercent(largestRubric.finalShare)}` : "-"}
          />
        </section>

        <section className="analytics-split">
          <ParametersCard
            rates={rates}
            calculation={calculation}
            onChange={onChange}
          />
          <RubricCard calculation={calculation} itemCount={itemCount} />
        </section>

        <ConsolidatedCard calculation={calculation} itemCount={itemCount} />
      </div>
    </div>
  );
}

function Kpi({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "primary";
}) {
  return (
    <div className={tone === "primary" ? "kpi kpi--primary" : "kpi"}>
      <span className="kpi__label">{label}</span>
      <span className="kpi__value">{value}</span>
    </div>
  );
}

function ParametersCard({
  rates,
  calculation,
  onChange,
}: {
  rates: BudgetRates;
  calculation: BudgetCalculation;
  onChange: (key: keyof BudgetRates, value: number) => void;
}) {
  return (
    <section className="ana-card">
      <header className="ana-card__head">
        <div>
          <h3 className="ana-card__title">Impostos, taxas e fundos</h3>
          <p className="ana-card__subtitle">Entradas percentuais aplicadas por gross-up</p>
        </div>
      </header>

      <div className="params-table" role="table">
        <div className="params-table__head" role="row">
          <span>Parâmetro</span>
          <span>Entrada %</span>
          <span>Valor</span>
          <span>Efetivo</span>
        </div>
        {calculation.economicParameters.map((parameter) => (
          <div className="params-table__row" key={parameter.key} role="row">
            <span className="params-table__label">{parameter.label}</span>
            <span className="params-table__input">
              <input
                aria-label={parameter.label}
                type="number"
                min={0}
                max={99.99}
                step="0.01"
                value={rates[parameter.key as keyof BudgetRates]}
                onChange={(event) =>
                  onChange(parameter.key as keyof BudgetRates, Number(event.target.value) || 0)
                }
              />
            </span>
            <span className="params-table__money">{formatCurrency(parameter.amount)}</span>
            <span className="params-table__pct">{formatPercent(parameter.effectiveRate)}</span>
          </div>
        ))}
      </div>

      <footer className="ana-card__foot">
        <div className="ana-card__foot-item">
          <span>Markup nominal</span>
          <strong>{formatPercent(calculation.markupRate)}</strong>
        </div>
        <div className="ana-card__foot-divider" aria-hidden="true" />
        <div className="ana-card__foot-item">
          <span>Fator gross-up</span>
          <strong>{calculation.grossUpFactor.toFixed(4).replace(".", ",")}x</strong>
        </div>
      </footer>
    </section>
  );
}

function RubricCard({
  calculation,
  itemCount,
}: {
  calculation: BudgetCalculation;
  itemCount: number;
}) {
  const maxShare = Math.max(1, ...calculation.summaries.map((s) => s.finalShare));

  return (
    <section className="ana-card">
      <header className="ana-card__head">
        <div>
          <h3 className="ana-card__title">Composição por rubrica</h3>
          <p className="ana-card__subtitle">{itemCount} itens classificados</p>
        </div>
      </header>

      <div className="rubric-table" role="table">
        <div className="rubric-table__head" role="row">
          <span>Rubrica</span>
          <span>Itens</span>
          <span>Custo</span>
          <span>% Final</span>
        </div>
        {calculation.summaries.map((summary) => {
          const widthShare = (summary.finalShare / maxShare) * 100;
          return (
            <div className="rubric-table__row" key={summary.code} role="row">
              <span className="rubric-table__name">
                <span className={`rubric-chip rubric-chip--${summary.code}`}>{summary.code}</span>
                <span className="rubric-table__label">{summary.label}</span>
              </span>
              <span className="rubric-table__count">{summary.count}</span>
              <span className="rubric-table__money">{formatCurrency(summary.total)}</span>
              <span className="rubric-table__share">
                <span className="rubric-bar" aria-hidden="true">
                  <span
                    className={`rubric-bar__fill rubric-bar__fill--${summary.code}`}
                    style={{ width: `${Math.max(2, Math.min(100, widthShare))}%` }}
                  />
                </span>
                <span className="rubric-table__pct">{formatPercent(summary.finalShare)}</span>
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ConsolidatedCard({
  calculation,
  itemCount,
}: {
  calculation: BudgetCalculation;
  itemCount: number;
}) {
  const rows: Array<{ key: string; label: string; value: number; total?: boolean }> = [
    { key: "subtotal", label: "Custos diretos", value: calculation.subtotal },
    { key: "taxes", label: "Impostos e incubação", value: calculation.taxesTotal },
    { key: "reserve", label: "Fundo de reserva", value: calculation.reserveFund },
    { key: "invest", label: "Fundo de investimento", value: calculation.investmentFund },
    { key: "profit", label: "Lucro", value: calculation.profit },
    { key: "total", label: "Total final do projeto", value: calculation.grossTotal, total: true },
  ];

  const stack = rows.filter((r) => !r.total);

  return (
    <section className="ana-card consolidated-card">
      <header className="ana-card__head">
        <div>
          <h3 className="ana-card__title">Resultado consolidado</h3>
          <p className="ana-card__subtitle">
            Composição do valor final · {itemCount} itens selecionados
          </p>
        </div>
        <span className="ana-card__meta">Valores em R$</span>
      </header>

      <div className="stack-bar" role="img" aria-label="Composição percentual do valor final">
        {stack.map((row) => {
          const share = calculation.grossTotal > 0 ? (row.value / calculation.grossTotal) * 100 : 0;
          if (share <= 0) return null;
          return (
            <span
              key={row.key}
              className={`stack-bar__seg stack-bar__seg--${row.key}`}
              style={{ width: `${share}%` }}
              title={`${row.label}: ${formatCurrency(row.value)} (${formatPercent(share)})`}
            />
          );
        })}
      </div>

      <ul className="stack-legend">
        {stack.map((row) => {
          const share = calculation.grossTotal > 0 ? (row.value / calculation.grossTotal) * 100 : 0;
          return (
            <li key={row.key} className="stack-legend__item">
              <span className={`stack-dot stack-dot--${row.key}`} aria-hidden="true" />
              <span className="stack-legend__label">{row.label}</span>
              <span className="stack-legend__pct">{formatPercent(share)}</span>
            </li>
          );
        })}
      </ul>

      <div className="result-table" role="table">
        <div className="result-table__head" role="row">
          <span>Componente</span>
          <span>Valor</span>
          <span>% Final</span>
        </div>
        {rows.map((row) => {
          const share = calculation.grossTotal > 0 ? (row.value / calculation.grossTotal) * 100 : 0;
          return (
            <div
              key={row.key}
              className={row.total ? "result-table__row result-table__row--total" : "result-table__row"}
              role="row"
            >
              <span className="result-table__label">{row.label}</span>
              <span className="result-table__money">{formatCurrency(row.value)}</span>
              <span className="result-table__pct">{formatPercent(share)}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
