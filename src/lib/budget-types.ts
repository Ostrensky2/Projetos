import { BudgetInfo, BudgetItem, BudgetRates, BudgetStatus, RubricCode } from "./budget";
import { CatalogItem } from "@/data/catalog";

export type TravelInputs = {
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

export type SavedBudget = {
  id: string;
  info: BudgetInfo;
  rates: BudgetRates;
  items: BudgetItem[];
  catalog: CatalogItem[];
  travelInputs?: TravelInputs;
  savedAt: string;
  status: BudgetStatus;
  statusConfirmedAt?: string;
  calculationTotal: number;
  version?: number;
  parentVersionId?: string | null;
};

export type FundTracking = {
  budgetId: string;
  paidAmount: number;
  legalTaxesPaid: number;
  incubationPaid: number;
  reserveSpent: number;
  investmentSpent: number;
};

export type ToastMessage = {
  id: string;
  text: string;
  type: "success" | "error" | "info" | "warning";
};

export type ToastType = ToastMessage["type"];

export type ActiveModule = RubricCode | "SAVED" | "PARAMETERS" | "FUNDS" | "CATALOG" | "SETTINGS";

export type ConfirmConfig = {
  open: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
} | null;

export const defaultTravelInputs: TravelInputs = {
  people: 0,
  fieldDays: 0,
  riskFactorDays: 0,
  hotelDays: 0,
  rooms: 0,
  vehicles: 0,
  distanceKm: 0,
  fuelConsumptionKmL: 10,
  tolls: 0,
  airTickets: 0,
};

export const STORAGE_KEYS = {
  draft: "atgc-budget-draft-v4",
  savedBudgets: "atgc-saved-budgets-v1",
  fundTracking: "atgc-fund-tracking-v1",
} as const;

export function mapRubricCategoryToStructural(rubric: RubricCode, category: string, description: string): string {
  if (rubric !== "VD") return "other";
  const catLower = (category || "").toLowerCase();
  const descLower = (description || "").toLowerCase();

  if (catLower.includes("aliment") || descLower.includes("aliment")) return "daily_allowance";
  if (catLower.includes("hosped") || descLower.includes("hosped")) return "lodging";
  if (catLower.includes("combust") || descLower.includes("combust")) return "fuel";
  if (catLower.includes("pedágio") || catLower.includes("pedagio") || descLower.includes("pedágio") || descLower.includes("pedagio")) return "toll";
  if (catLower.includes("passagem") || descLower.includes("passagem")) return "ticket";
  if (catLower.includes("aluguel") || descLower.includes("aluguel")) return "vehicle_rental";
  if (catLower.includes("seguro") || descLower.includes("seguro")) return "insurance";

  return "other";
}

export function calculateTravelQuantity(item: BudgetItem, inputs: TravelInputs): number {
  const structuralCategory = mapRubricCategoryToStructural(item.rubric, item.category ?? "", item.description);

  const riskDays = Math.max(0, Number(inputs.riskFactorDays) || 0);
  const fieldDaysWithRisk = Math.max(0, Number(inputs.fieldDays) || 0) + riskDays;
  const hotelDaysWithRisk = Math.max(0, Number(inputs.hotelDays) || 0) + riskDays;

  switch (structuralCategory) {
    case "daily_allowance":
      return inputs.people * fieldDaysWithRisk;
    case "lodging":
      return inputs.rooms * hotelDaysWithRisk;
    case "fuel":
      return inputs.fuelConsumptionKmL > 0
        ? Math.ceil((inputs.distanceKm * Math.max(inputs.vehicles, 1)) / inputs.fuelConsumptionKmL)
        : 0;
    case "insurance":
      return inputs.people * fieldDaysWithRisk;
    case "vehicle_rental":
      return inputs.vehicles * fieldDaysWithRisk;
    case "toll":
      return inputs.tolls;
    case "ticket":
      return inputs.airTickets;
    default:
      return item.quantity;
  }
}

export function buildBudgetItem(catalogItem: CatalogItem): BudgetItem {
  return {
    id: crypto.randomUUID(),
    catalogItemId: catalogItem.id,
    rubric: catalogItem.rubric,
    category: catalogItem.category,
    description: catalogItem.description,
    unit: catalogItem.unit,
    quantity: 1,
    unitPrice: catalogItem.unitPrice,
    selectedMonths: catalogItem.rubric === "PE" ? [] : undefined,
    autoQuantity: catalogItem.rubric === "VD",
    source: "manual",
    updatedAt: new Date().toISOString(),
  };
}

export function normalizeBudgetStatus(status: unknown): BudgetStatus {
  if (status === "aprovado") return "aprovado";
  if (status === "em_analise_cliente" || status === "proposta" || status === "enviado") return "em_analise_cliente";
  return "em_preparacao";
}

import { defaultBudgetInfo } from "./budget";

export function normalizeBudgetInfo(info: Partial<BudgetInfo>): BudgetInfo {
  return {
    ...defaultBudgetInfo,
    ...info,
    status: normalizeBudgetStatus(info.status),
    projectMonths: Math.max(1, Math.min(60, Number(info.projectMonths) || defaultBudgetInfo.projectMonths)),
  };
}

export function normalizeTravelInputs(inputs?: Partial<TravelInputs>): TravelInputs {
  return { ...defaultTravelInputs, ...(inputs ?? {}) };
}
