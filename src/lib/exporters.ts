import ExcelJS from "exceljs";
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { saveAs } from "file-saver";
import { BudgetCalculation, BudgetInfo, BudgetItem, BudgetRates, formatCurrency, formatPercent, itemTotal } from "./budget";

const FONT_FAMILY = "Helvetica";
const INK = "1B3530";
const BLUE = "005EA8";
const TEAL = "0B8793";
const SOFT_FILL = "F4FBFB";
const HEADER_FILL = "E8F4F3";
const LINE = "D9E7E4";

export async function exportBudgetXlsx(info: BudgetInfo, items: BudgetItem[], rates: BudgetRates, calculation: BudgetCalculation) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "ATGC Orçamentos";

  const project = wb.addWorksheet("Projeto");
  project.addRows([
    ["Número", info.number],
    ["Projeto", info.projectName],
    ["Cliente", info.client],
    ["Coordenador", info.coordinator],
    ["Responsável", info.owner],
    ["Status", info.status],
    ["Meses do projeto", info.projectMonths],
    ["Observações", info.notes],
  ]);

  const itemSheet = wb.addWorksheet("Itens");
  itemSheet.columns = [
    { header: "Rubrica", key: "rubric", width: 12 },
    { header: "Grupo", key: "category", width: 24 },
    { header: "Descrição", key: "description", width: 52 },
    { header: "Unidade", key: "unit", width: 12 },
    { header: "Quantidade", key: "quantity", width: 14 },
    { header: "Meses PE", key: "months", width: 22 },
    { header: "Valor unitário", key: "unitPrice", width: 16 },
    { header: "Total", key: "total", width: 16 },
    { header: "Origem", key: "source", width: 14 },
  ];
  items.forEach((item) => itemSheet.addRow({ ...item, category: item.category ?? "", months: item.selectedMonths?.join(", ") ?? "", total: itemTotal(item) }));

  const summary = wb.addWorksheet("Demonstrativo");
  summary.addRows([
    ["Parâmetros econômicos"],
    ["Parâmetro", "Nominal (%)", "Valor", "Efetivo sobre custo (%)"],
    ...calculation.economicParameters.map((parameter) => [parameter.label, rates[parameter.key], parameter.amount, parameter.effectiveRate]),
    [],
    ["Demonstrativo por rubrica"],
    ["Rubrica", "Itens", "Custo", "% no total final"],
    ...calculation.summaries.map((summary) => [summary.label, summary.count, summary.total, summary.finalShare]),
    [],
    ["Custo total", calculation.subtotal],
    ["Markup nominal (%)", calculation.markupRate],
    ["Fator gross-up", calculation.grossUpFactor],
    ["Parâmetros econômicos", calculation.grossTotal - calculation.subtotal],
    ["Total final", calculation.grossTotal],
  ]);

  styleWorkbook(wb);
  formatCurrencyColumn(itemSheet, ["G", "H"]);
  formatCurrencyColumn(summary, ["C", "B"]);
  summary.getColumn(2).numFmt = "#,##0.00";
  summary.getColumn(4).numFmt = "0.00%";
  itemSheet.getColumn("E").numFmt = "#,##0.00";
  itemSheet.views = [{ state: "frozen", ySplit: 1 }];
  summary.views = [{ state: "frozen", ySplit: 2 }];

  const buffer = await wb.xlsx.writeBuffer();
  saveAs(new Blob([buffer]), `orcamento-${info.number || "atgc"}.xlsx`);
}

export async function exportBudgetDocx(info: BudgetInfo, items: BudgetItem[], calculation: BudgetCalculation) {
  const doc = new Document({
    creator: "ATGC Orçamentos",
    styles: {
      default: {
        document: {
          run: { font: FONT_FAMILY, color: INK, size: 22 },
          paragraph: { alignment: AlignmentType.JUSTIFIED, spacing: { after: 120 } },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 900, right: 720, bottom: 900, left: 720 },
          },
        },
        children: [
          docParagraph("Orçamento ATGC Genética Ambiental", { heading: HeadingLevel.TITLE, bold: true, color: BLUE, size: 34 }),
          docParagraph(`Projeto: ${info.projectName || "-"}`, { bold: true }),
          docParagraph(`Cliente: ${info.client || "-"}`),
          docParagraph(`Responsável: ${info.owner || "-"}`),
          docParagraph(`Status: ${info.status || "-"}`),
          docParagraph("Itens", { heading: HeadingLevel.HEADING_1, bold: true, color: TEAL, size: 26 }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            layout: TableLayoutType.FIXED,
            borders: tableBorders(),
            rows: [
              tableRow(["Rubrica", "Grupo", "Descrição", "Total"], true),
              ...items.map((item) => tableRow([item.rubric, item.category ?? "", item.description, formatCurrency(itemTotal(item))])),
            ],
          }),
          docParagraph("Resumo financeiro", { heading: HeadingLevel.HEADING_1, bold: true, color: TEAL, size: 26 }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            layout: TableLayoutType.FIXED,
            borders: tableBorders(),
            rows: [
              tableRow(["Indicador", "Valor"], true),
              tableRow(["Custo parcial", formatCurrency(calculation.subtotal)]),
              tableRow(["Markup nominal", formatPercent(calculation.markupRate)]),
              tableRow(["Parâmetros econômicos", formatCurrency(calculation.grossTotal - calculation.subtotal)]),
              tableRow(["Total final", formatCurrency(calculation.grossTotal)], true),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `orcamento-${info.number || "atgc"}.docx`);
}

function styleWorkbook(wb: ExcelJS.Workbook) {
  wb.eachSheet((sheet) => {
    sheet.properties.defaultRowHeight = 22;
    sheet.eachRow((row, rowNumber) => {
      row.eachCell((cell) => {
        cell.font = { name: FONT_FAMILY, size: 10, color: { argb: `FF${INK}` }, bold: rowNumber === 1 };
        cell.alignment = { vertical: "middle", horizontal: "justify", wrapText: true };
        cell.border = {
          top: { style: "thin", color: { argb: `FF${LINE}` } },
          left: { style: "thin", color: { argb: `FF${LINE}` } },
          bottom: { style: "thin", color: { argb: `FF${LINE}` } },
          right: { style: "thin", color: { argb: `FF${LINE}` } },
        };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: rowNumber === 1 ? `FF${HEADER_FILL}` : "FFFFFFFF" },
        };
      });
    });

    sheet.getRow(1).height = 24;
    sheet.getRow(1).font = { name: FONT_FAMILY, bold: true, color: { argb: `FF${BLUE}` }, size: 11 };
    sheet.columns.forEach((column) => {
      column.width = Math.max(column.width ?? 12, 12);
    });
  });
}

function formatCurrencyColumn(sheet: ExcelJS.Worksheet, columns: string[]) {
  columns.forEach((column) => {
    sheet.getColumn(column).numFmt = '"R$" #,##0.00';
  });
}

function docParagraph(text: string, options: { heading?: (typeof HeadingLevel)[keyof typeof HeadingLevel]; bold?: boolean; color?: string; size?: number } = {}) {
  return new Paragraph({
    heading: options.heading,
    alignment: AlignmentType.JUSTIFIED,
    spacing: { after: 160 },
    children: [
      new TextRun({
        text,
        font: FONT_FAMILY,
        bold: options.bold,
        color: options.color ?? INK,
        size: options.size ?? 22,
      }),
    ],
  });
}

function tableRow(values: string[], header = false) {
  return new TableRow({
    children: values.map((value) =>
      new TableCell({
        shading: header ? { type: ShadingType.CLEAR, fill: HEADER_FILL, color: "auto" } : { type: ShadingType.CLEAR, fill: SOFT_FILL, color: "auto" },
        margins: { top: 90, bottom: 90, left: 120, right: 120 },
        children: [
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            children: [
              new TextRun({
                text: value,
                font: FONT_FAMILY,
                bold: header,
                color: header ? BLUE : INK,
                size: 20,
              }),
            ],
          }),
        ],
      }),
    ),
  });
}

function tableBorders() {
  const border = { style: BorderStyle.SINGLE, color: LINE, size: 6 };
  return { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border };
}
