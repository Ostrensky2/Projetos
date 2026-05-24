export const RUBRICS = {
  PE: "Pessoal",
  MC: "Material de Consumo",
  MP: "Material Permanente",
  ST: "Serviços de Terceiros",
  VD: "Viagens e Diárias",
  OU: "Outros",
} as const;

export type RubricCode = keyof typeof RUBRICS;

export type BudgetStatus = "em_preparacao" | "em_analise_cliente" | "aprovado";

export type BudgetInfo = {
  number: string;
  projectName: string;
  client: string;
  coordinator: string;
  owner: string;
  notes: string;
  status: BudgetStatus;
  projectMonths: number;
};

export type BudgetItem = {
  id: string;
  catalogItemId?: string;
  rubric: RubricCode;
  category?: string;
  description: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  selectedMonths?: number[];
  autoQuantity?: boolean;
  source: "planilha" | "manual";
  updatedAt: string;
};

export type BudgetRates = {
  taxes: number;
  incubation: number;
  reserve: number;
  investments: number;
  profit: number;
};

export type RubricSummary = {
  code: RubricCode;
  label: string;
  total: number;
  count: number;
  finalShare: number;
};

export type EconomicParameterCalculation = {
  key: keyof BudgetRates;
  label: string;
  nominalRate: number;
  effectiveRate: number;
  amount: number;
};

export type BudgetCalculation = {
  subtotal: number;
  grossTotal: number;
  markupRate: number;
  grossUpFactor: number;
  taxesTotal: number;
  legalTaxes: number;
  incubationFee: number;
  reserveFund: number;
  investmentFund: number;
  profit: number;
  netRevenue: number;
  preTaxSubtotal: number;
  summaries: RubricSummary[];
  economicParameters: EconomicParameterCalculation[];
  validationError: string;
};

export const defaultBudgetInfo: BudgetInfo = {
  number: "",
  projectName: "",
  client: "",
  coordinator: "",
  owner: "",
  notes: "",
  status: "em_preparacao",
  projectMonths: 12,
};

export const defaultRates: BudgetRates = {
  taxes: 0,
  incubation: 0,
  reserve: 0,
  investments: 0,
  profit: 0,
};

export function formatCurrency(value: number) {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).replace(/\u00a0/g, " ");
}

export function formatPercent(value: number) {
  return `${value.toFixed(2).replace(".", ",")}%`;
}

export function itemTotal(item: BudgetItem) {
  if (item.rubric === "PE" && item.selectedMonths?.length) {
    return roundMoney(item.selectedMonths.length * (Number(item.unitPrice) || 0));
  }
  return roundMoney((Number(item.quantity) || 0) * (Number(item.unitPrice) || 0));
}

export function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function parseBrazilianNumber(value: unknown) {
  if (value && typeof value === "object" && "result" in value) return parseBrazilianNumber(value.result);
  if (value && typeof value === "object" && "text" in value) return parseBrazilianNumber(value.text);
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value !== "string") return 0;
  const normalized = value
    .replace(/\s/g, "")
    .replace(/[R$]/g, "")
    .replace(/\./g, "")
    .replace(",", ".");
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function calculateBudget(items: BudgetItem[], rates: BudgetRates): BudgetCalculation {
  const baseSummaries = (Object.keys(RUBRICS) as RubricCode[]).map((code) => {
    const rubricItems = items.filter((item) => item.rubric === code);
    return {
      code,
      label: `${RUBRICS[code]} (${code})`,
      total: roundMoney(rubricItems.reduce((sum, item) => sum + itemTotal(item), 0)),
      count: rubricItems.length,
      finalShare: 0,
    };
  });

  const subtotal = roundMoney(baseSummaries.reduce((sum, summary) => sum + summary.total, 0));
  const parameterDefinitions: Array<{ key: keyof BudgetRates; label: string }> = [
    { key: "taxes", label: "Impostos" },
    { key: "incubation", label: "Incubação" },
    { key: "reserve", label: "Reserva" },
    { key: "investments", label: "Investimentos" },
    { key: "profit", label: "Lucro" },
  ];
  const markupRate = parameterDefinitions.reduce((sum, parameter) => sum + Math.max(0, Number(rates[parameter.key]) || 0), 0) / 100;

  if (markupRate >= 1) {
    return {
      subtotal,
      grossTotal: 0,
      markupRate: roundMoney(markupRate * 100),
      grossUpFactor: 0,
      taxesTotal: 0,
      legalTaxes: 0,
      incubationFee: 0,
      reserveFund: 0,
      investmentFund: 0,
      profit: 0,
      netRevenue: 0,
      preTaxSubtotal: 0,
      summaries: baseSummaries,
      economicParameters: parameterDefinitions.map((parameter) => ({
        key: parameter.key,
        label: parameter.label,
        nominalRate: Math.max(0, Number(rates[parameter.key]) || 0),
        effectiveRate: 0,
        amount: 0,
      })),
      validationError: "A soma dos parâmetros econômicos deve ser menor que 100%.",
    };
  }

  const grossUpFactor = markupRate > 0 ? 1 / (1 - markupRate) : 1;
  const grossTotal = roundMoney(subtotal * grossUpFactor);
  const economicParameters = parameterDefinitions.map((parameter) => {
    const nominalRate = Math.max(0, Number(rates[parameter.key]) || 0);
    const amount = roundMoney(grossTotal * (nominalRate / 100));
    return {
      key: parameter.key,
      label: parameter.label,
      nominalRate,
      effectiveRate: subtotal > 0 ? (amount / subtotal) * 100 : 0,
      amount,
    };
  });

  const valueFor = (key: keyof BudgetRates) => economicParameters.find((parameter) => parameter.key === key)?.amount ?? 0;
  const legalTaxes = valueFor("taxes");
  const incubationFee = valueFor("incubation");
  const reserveFund = valueFor("reserve");
  const investmentFund = valueFor("investments");
  const profit = valueFor("profit");
  const taxesTotal = roundMoney(legalTaxes + incubationFee);
  const netRevenue = roundMoney(reserveFund + investmentFund + profit);
  const preTaxSubtotal = roundMoney(grossTotal - taxesTotal);
  const summaries = baseSummaries.map((summary) => ({
    ...summary,
    finalShare: grossTotal > 0 ? (summary.total / grossTotal) * 100 : 0,
  }));

  return {
    subtotal,
    grossTotal,
    markupRate: roundMoney(markupRate * 100),
    grossUpFactor,
    taxesTotal,
    legalTaxes,
    incubationFee,
    reserveFund,
    investmentFund,
    profit,
    netRevenue,
    preTaxSubtotal,
    summaries,
    economicParameters,
    validationError: "",
  };
}
