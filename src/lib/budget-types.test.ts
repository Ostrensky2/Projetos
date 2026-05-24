import { describe, expect, it } from "vitest";
import {
  buildBudgetItem,
  calculateTravelQuantity,
  defaultTravelInputs,
  mapRubricCategoryToStructural,
  normalizeBudgetInfo,
  normalizeBudgetStatus,
  normalizeTravelInputs,
  TravelInputs,
} from "./budget-types";
import { BudgetItem } from "./budget";
import { CatalogItem } from "@/data/catalog";

function makeTravelItem(category: string, description = ""): BudgetItem {
  return {
    id: "test",
    rubric: "VD",
    category,
    description,
    unit: "un",
    quantity: 999,
    unitPrice: 0,
    autoQuantity: true,
    source: "manual",
    updatedAt: new Date().toISOString(),
  };
}

describe("mapRubricCategoryToStructural", () => {
  it("retorna 'other' para rubricas diferentes de VD", () => {
    expect(mapRubricCategoryToStructural("PE", "Alimentação", "")).toBe("other");
    expect(mapRubricCategoryToStructural("MC", "Combustível", "")).toBe("other");
  });

  it("identifica alimentação, hospedagem, combustível, pedágio, passagem, aluguel e seguro", () => {
    expect(mapRubricCategoryToStructural("VD", "Alimentação", "")).toBe("daily_allowance");
    expect(mapRubricCategoryToStructural("VD", "Hospedagem", "")).toBe("lodging");
    expect(mapRubricCategoryToStructural("VD", "Combustível", "")).toBe("fuel");
    expect(mapRubricCategoryToStructural("VD", "Pedágio", "")).toBe("toll");
    expect(mapRubricCategoryToStructural("VD", "pedagio sem acento", "")).toBe("toll");
    expect(mapRubricCategoryToStructural("VD", "Passagem aérea", "")).toBe("ticket");
    expect(mapRubricCategoryToStructural("VD", "Aluguel de veículo", "")).toBe("vehicle_rental");
    expect(mapRubricCategoryToStructural("VD", "Seguro viagem", "")).toBe("insurance");
  });

  // Bug conhecido: o helper checa includes("passagem") (singular) e includes("aluguel"),
  // então plurais como "Passagens" ou diminuitivos como "alug." NÃO são detectados.
  // Itens com esses rótulos cairão em "other" e não terão quantidade autocalculada.
  // Corrigir em uma sessão futura junto com outros ajustes do helper.
  it("LIMITAÇÃO CONHECIDA: plurais ('Passagens', 'Aluguéis') não são detectados", () => {
    expect(mapRubricCategoryToStructural("VD", "Passagens aéreas", "")).toBe("other");
    expect(mapRubricCategoryToStructural("VD", "Aluguéis de veículo", "")).toBe("other");
  });

  it("usa descrição como fallback quando categoria é vazia", () => {
    expect(mapRubricCategoryToStructural("VD", "", "Diária de alimentação")).toBe("daily_allowance");
    expect(mapRubricCategoryToStructural("VD", "", "Aluguel diário")).toBe("vehicle_rental");
  });

  it("retorna 'other' para categoria desconhecida em VD", () => {
    expect(mapRubricCategoryToStructural("VD", "Diversos", "")).toBe("other");
  });
});

describe("calculateTravelQuantity", () => {
  const baseInputs: TravelInputs = {
    ...defaultTravelInputs,
    people: 3,
    fieldDays: 5,
    riskFactorDays: 2,
    hotelDays: 4,
    rooms: 2,
    vehicles: 1,
    distanceKm: 600,
    fuelConsumptionKmL: 10,
    tolls: 7,
    airTickets: 4,
  };

  it("daily_allowance = people * (fieldDays + risk)", () => {
    const qty = calculateTravelQuantity(makeTravelItem("Alimentação"), baseInputs);
    expect(qty).toBe(3 * (5 + 2));
  });

  it("lodging = rooms * (hotelDays + risk)", () => {
    const qty = calculateTravelQuantity(makeTravelItem("Hospedagem"), baseInputs);
    expect(qty).toBe(2 * (4 + 2));
  });

  it("fuel = ceil(distance * max(vehicles, 1) / consumption)", () => {
    const qty = calculateTravelQuantity(makeTravelItem("Combustível"), baseInputs);
    expect(qty).toBe(Math.ceil((600 * 1) / 10));
  });

  it("fuel garante pelo menos 1 veículo no cálculo", () => {
    const qty = calculateTravelQuantity(makeTravelItem("Combustível"), { ...baseInputs, vehicles: 0 });
    expect(qty).toBe(Math.ceil(600 / 10));
  });

  it("fuel retorna 0 se consumo for zero", () => {
    const qty = calculateTravelQuantity(makeTravelItem("Combustível"), { ...baseInputs, fuelConsumptionKmL: 0 });
    expect(qty).toBe(0);
  });

  it("insurance = people * (fieldDays + risk) (mesma regra de daily_allowance)", () => {
    const qty = calculateTravelQuantity(makeTravelItem("Seguro"), baseInputs);
    expect(qty).toBe(3 * 7);
  });

  it("vehicle_rental = vehicles * (fieldDays + risk)", () => {
    const qty = calculateTravelQuantity(makeTravelItem("Aluguel"), baseInputs);
    expect(qty).toBe(1 * 7);
  });

  it("toll = tolls direto", () => {
    expect(calculateTravelQuantity(makeTravelItem("Pedágio"), baseInputs)).toBe(7);
  });

  it("ticket = airTickets direto", () => {
    expect(calculateTravelQuantity(makeTravelItem("Passagem"), baseInputs)).toBe(4);
  });

  it("other preserva quantity original do item", () => {
    const item = makeTravelItem("Diversos");
    expect(calculateTravelQuantity(item, baseInputs)).toBe(item.quantity);
  });

  it("clampa entradas negativas a zero para risk/fieldDays/hotelDays", () => {
    const inputs = { ...baseInputs, riskFactorDays: -5, fieldDays: -10, hotelDays: -3 };
    expect(calculateTravelQuantity(makeTravelItem("Alimentação"), inputs)).toBe(0);
    expect(calculateTravelQuantity(makeTravelItem("Hospedagem"), inputs)).toBe(0);
  });
});

describe("normalizeBudgetStatus", () => {
  it("preserva 'aprovado'", () => {
    expect(normalizeBudgetStatus("aprovado")).toBe("aprovado");
  });

  it("mapeia legados ('proposta', 'enviado') para 'em_analise_cliente'", () => {
    expect(normalizeBudgetStatus("proposta")).toBe("em_analise_cliente");
    expect(normalizeBudgetStatus("enviado")).toBe("em_analise_cliente");
    expect(normalizeBudgetStatus("em_analise_cliente")).toBe("em_analise_cliente");
  });

  it("default = 'em_preparacao' para valores desconhecidos, undefined ou null", () => {
    expect(normalizeBudgetStatus(undefined)).toBe("em_preparacao");
    expect(normalizeBudgetStatus(null)).toBe("em_preparacao");
    expect(normalizeBudgetStatus("xpto")).toBe("em_preparacao");
    expect(normalizeBudgetStatus(123)).toBe("em_preparacao");
  });
});

describe("normalizeBudgetInfo", () => {
  it("clampa projectMonths em [1, 60] (com -100 clampado a 1, 200 a 60)", () => {
    expect(normalizeBudgetInfo({ projectMonths: -100 } as any).projectMonths).toBe(1);
    expect(normalizeBudgetInfo({ projectMonths: 200 } as any).projectMonths).toBe(60);
    expect(normalizeBudgetInfo({ projectMonths: 12 } as any).projectMonths).toBe(12);
  });

  it("trata 0 / NaN / undefined em projectMonths como 'não informado' e usa o default", () => {
    // O || faz com que valores falsy (0, NaN, null, undefined) caiam no default.
    expect(normalizeBudgetInfo({ projectMonths: 0 } as any).projectMonths).toBe(12);
    expect(normalizeBudgetInfo({ projectMonths: NaN } as any).projectMonths).toBe(12);
    expect(normalizeBudgetInfo({ projectMonths: undefined } as any).projectMonths).toBe(12);
  });

  it("preserva campos fornecidos e completa com defaults", () => {
    const info = normalizeBudgetInfo({ projectName: "X", client: "Y" } as any);
    expect(info.projectName).toBe("X");
    expect(info.client).toBe("Y");
    expect(info.status).toBe("em_preparacao");
    expect(info.projectMonths).toBeGreaterThanOrEqual(1);
  });

  it("normaliza status legados", () => {
    expect(normalizeBudgetInfo({ status: "proposta" } as any).status).toBe("em_analise_cliente");
    expect(normalizeBudgetInfo({ status: "aprovado" } as any).status).toBe("aprovado");
  });

  it("usa projectMonths default quando NaN/string inválida", () => {
    const result = normalizeBudgetInfo({ projectMonths: "abc" as any });
    expect(result.projectMonths).toBeGreaterThanOrEqual(1);
    expect(result.projectMonths).toBeLessThanOrEqual(60);
  });
});

describe("normalizeTravelInputs", () => {
  it("retorna defaults quando undefined", () => {
    expect(normalizeTravelInputs(undefined)).toEqual(defaultTravelInputs);
  });

  it("faz merge parcial preservando defaults para campos ausentes", () => {
    const merged = normalizeTravelInputs({ people: 5 });
    expect(merged.people).toBe(5);
    expect(merged.fuelConsumptionKmL).toBe(defaultTravelInputs.fuelConsumptionKmL);
  });
});

describe("buildBudgetItem", () => {
  const baseCatalog: CatalogItem = {
    id: "cat-1",
    rubric: "MC",
    category: "Reagentes",
    description: "Tampão Tris",
    unit: "L",
    unitPrice: 99.9,
  };

  it("copia campos do catálogo e gera id único", () => {
    const item = buildBudgetItem(baseCatalog);
    expect(item.catalogItemId).toBe("cat-1");
    expect(item.rubric).toBe("MC");
    expect(item.category).toBe("Reagentes");
    expect(item.unitPrice).toBe(99.9);
    expect(item.quantity).toBe(1);
    expect(item.source).toBe("manual");
    expect(item.id).not.toBe("cat-1");
  });

  it("PE: selectedMonths inicia vazio e autoQuantity é false", () => {
    const item = buildBudgetItem({ ...baseCatalog, rubric: "PE" });
    expect(item.selectedMonths).toEqual([]);
    expect(item.autoQuantity).toBe(false);
  });

  it("VD: selectedMonths é undefined e autoQuantity é true", () => {
    const item = buildBudgetItem({ ...baseCatalog, rubric: "VD" });
    expect(item.selectedMonths).toBeUndefined();
    expect(item.autoQuantity).toBe(true);
  });

  it("rubricas diversas (MC, MP, ST, OU): selectedMonths undefined, autoQuantity false", () => {
    (["MC", "MP", "ST", "OU"] as const).forEach((rubric) => {
      const item = buildBudgetItem({ ...baseCatalog, rubric });
      expect(item.selectedMonths).toBeUndefined();
      expect(item.autoQuantity).toBe(false);
    });
  });
});
