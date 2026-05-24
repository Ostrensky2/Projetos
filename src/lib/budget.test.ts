import { describe, it, expect } from "vitest";
import {
  calculateBudget,
  itemTotal,
  parseBrazilianNumber,
  defaultRates,
  BudgetItem,
  BudgetRates,
} from "./budget";

describe("Cálculos Financeiros do Orçamento", () => {
  it("deve calcular o total de um item simples (quantidade x preço unitário)", () => {
    const item: BudgetItem = {
      id: "1",
      rubric: "MC",
      description: "Item Teste",
      unit: "un",
      quantity: 5,
      unitPrice: 100,
      source: "manual",
      updatedAt: "",
    };
    expect(itemTotal(item)).toBe(500);
  });

  it("deve calcular o total de um item de Pessoal (PE) baseado nos meses selecionados", () => {
    const item: BudgetItem = {
      id: "2",
      rubric: "PE",
      description: "Profissional Teste",
      unit: "mês",
      quantity: 0, // quantidade deve vir do total de meses selecionados
      unitPrice: 3000,
      selectedMonths: [1, 2, 5],
      source: "manual",
      updatedAt: "",
    };
    expect(itemTotal(item)).toBe(9000);
  });

  it("deve realizar o cálculo de markup e gross-up corretamente", () => {
    const items: BudgetItem[] = [
      {
        id: "1",
        rubric: "MC",
        description: "Insumo",
        unit: "un",
        quantity: 2,
        unitPrice: 50,
        source: "manual",
        updatedAt: "",
      },
    ];

    // Taxas nominais: 10% impostos, 5% incubação, 5% reserva, 5% investimento, 5% lucro = 30% total
    const rates: BudgetRates = {
      taxes: 10,
      incubation: 5,
      reserve: 5,
      investments: 5,
      profit: 5,
    };

    const calc = calculateBudget(items, rates);

    expect(calc.subtotal).toBe(100);
    // markupRate = 30% -> grossUpFactor = 1 / (1 - 0.3) = 1.4285714...
    // grossTotal = 100 * 1.4285714... = 142.86 (arredondado)
    expect(calc.grossTotal).toBe(142.86);
    expect(calc.markupRate).toBe(30);
    expect(calc.grossUpFactor).toBeCloseTo(1.42857, 4);

    // Impostos (10% de 142.86 = 14.29)
    expect(calc.legalTaxes).toBe(14.29);
    // Lucro (5% de 142.86 = 7.14)
    expect(calc.profit).toBe(7.14);
  });

  it("deve retornar erro de validação se a soma das taxas (markup nominal) for >= 100%", () => {
    const items: BudgetItem[] = [
      {
        id: "1",
        rubric: "MC",
        description: "Insumo",
        unit: "un",
        quantity: 1,
        unitPrice: 100,
        source: "manual",
        updatedAt: "",
      },
    ];

    const rates: BudgetRates = {
      taxes: 50,
      incubation: 50, // total 100%
      reserve: 0,
      investments: 0,
      profit: 0,
    };

    const calc = calculateBudget(items, rates);
    expect(calc.validationError).toBe("A soma dos parâmetros econômicos deve ser menor que 100%.");
    expect(calc.grossTotal).toBe(0);
  });

  it("deve converter números no formato brasileiro para float de forma robusta", () => {
    expect(parseBrazilianNumber("R$ 1.500,50")).toBe(1500.5);
    expect(parseBrazilianNumber("  -350,22 ")).toBe(-350.22);
    expect(parseBrazilianNumber("12.345.678,90")).toBe(12345678.9);
    expect(parseBrazilianNumber(250.75)).toBe(250.75);
    expect(parseBrazilianNumber(null)).toBe(0);
  });
});
