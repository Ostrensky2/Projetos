import ExcelJS from "exceljs";
import { BudgetItem, RUBRICS, RubricCode, parseBrazilianNumber } from "./budget";

const DESCRIPTION_COLUMNS: Record<RubricCode, string[]> = {
  PE: ["Nome", "Descricao", "Descrição"],
  MC: ["Especificacao", "Especificação", "Descricao", "Descrição"],
  MP: ["Especificacao", "Especificação", "Descricao", "Descrição"],
  ST: ["Especificacao", "Especificação", "Descricao", "Descrição"],
  VD: ["Especificacao", "Especificação", "Descricao", "Descrição"],
  OU: ["Especificacao", "Especificação", "Descricao", "Descrição"],
};

const TOTAL_COLUMNS = ["Custo_tot", "Custo total", "Total", "Valor total"];
const QUANTITY_COLUMNS = ["Qtd", "Quantidade", "Qtde"];
const UNIT_PRICE_COLUMNS = ["Valor_unit", "Valor unitario", "Valor unitário", "Preco", "Preço"];

function cellText(value: unknown) {
  if (value && typeof value === "object" && "text" in value) return String(value.text ?? "");
  if (value && typeof value === "object" && "result" in value) return String(value.result ?? "");
  return String(value ?? "");
}

function findColumn(headers: unknown[], candidates: string[]) {
  const normalized = headers.map((header) => cellText(header).trim().toLowerCase());
  const index = candidates.findIndex((candidate) => normalized.includes(candidate.toLowerCase()));
  return index >= 0 ? normalized.indexOf(candidates[index].toLowerCase()) : -1;
}

export async function parseBudgetSpreadsheet(file: File): Promise<BudgetItem[]> {
  const buffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const now = new Date().toISOString();
  const items: BudgetItem[] = [];

  (Object.keys(RUBRICS) as RubricCode[]).forEach((rubric) => {
    const worksheet = workbook.getWorksheet(rubric);
    if (!worksheet) return;

    const headers = worksheet.getRow(1).values as unknown[];
    const descriptionIndex = findColumn(headers, DESCRIPTION_COLUMNS[rubric]);
    const totalIndex = findColumn(headers, TOTAL_COLUMNS);
    const quantityIndex = findColumn(headers, QUANTITY_COLUMNS);
    const unitPriceIndex = findColumn(headers, UNIT_PRICE_COLUMNS);

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const total = totalIndex >= 0 ? parseBrazilianNumber(row.getCell(totalIndex).value) : 0;
      const quantity = quantityIndex >= 0 ? parseBrazilianNumber(row.getCell(quantityIndex).value) || 1 : 1;
      const unitPrice = unitPriceIndex >= 0 ? parseBrazilianNumber(row.getCell(unitPriceIndex).value) : total / quantity;
      const description = descriptionIndex >= 0 ? cellText(row.getCell(descriptionIndex).value).trim() : "";
      const effectiveTotal = total || quantity * unitPrice;

      if (effectiveTotal <= 0) return;
      items.push({
        id: `${rubric}-${Date.now()}-${rowNumber}`,
        rubric,
        category: rubric,
        description: description || `${RUBRICS[rubric]} ${rowNumber - 1}`,
        unit: "un",
        quantity,
        unitPrice,
        source: "planilha",
        updatedAt: now,
      });
    });
  });

  return items;
}
