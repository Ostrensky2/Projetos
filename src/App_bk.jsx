
import React, { useState, useCallback, useEffect } from 'react';
import { Upload, FileSpreadsheet, Calculator, FolderOpen, CheckCircle, ArrowRight, DollarSign, FileText, AlertTriangle } from 'lucide-react';
import * as XLSX from 'xlsx';
import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, HeadingLevel, AlignmentType, WidthType, ShadingType, VerticalAlign } from 'docx';
import { saveAs } from 'file-saver';

// ===== Helpers de formatação (UI) =====
const formatCurrency = (value) => {
  if (typeof value !== 'number' || isNaN(value)) return 'R$ 0,00';
  return `R$ ${value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
const formatPercent = (value) => {
  if (typeof value !== 'number' || isNaN(value)) return '0,00%';
  return `${(value * 100).toFixed(2)}%`.replace('.', ',');
}

// ======== Componente principal ========
const ATGCBudgetGenerator = () => {
  const [currentStep, setCurrentStep] = useState('upload');
  const [uploadedFile, setUploadedFile] = useState(null);
  const [projectInfo, setProjectInfo] = useState({
    numeroOrcamento: '',
    nome: '',
    empresa: '',
    coordenador: '',
    responsavel: '',
    observacoes: ''
  });
  const [loading, setLoading] = useState(false);
  const [calculatedBudget, setCalculatedBudget] = useState(null);
  const [finalBudget, setFinalBudget] = useState(null);
  const [financialInputs, setFinancialInputs] = useState({
    impostos: 0,
    incubacao: 0,
    reserva: 0,
    investimentos: 0,
    lucro: 0,
  });
  const [validationError, setValidationError] = useState('');

  // ======= Lógica principal: cálculo com Gross-up correto =======
  useEffect(() => {
    if (!calculatedBudget) return;

    const custoTotalParcial = calculatedBudget.resumo.total;
    if (custoTotalParcial <= 0) {
      setFinalBudget(null);
      return;
    }

    const t_incubacao = financialInputs.incubacao / 100;
    const t_impostos  = financialInputs.impostos / 100;
    const perc_reserva = financialInputs.reserva / 100;
    const perc_invest  = financialInputs.investimentos / 100;
    const perc_lucro   = financialInputs.lucro / 100;

    const sum_net_perc = perc_reserva + perc_invest + perc_lucro;
    const sum_tax_perc = t_incubacao + t_impostos;

    if (sum_net_perc >= 1 || sum_tax_perc >= 1) {
      setValidationError(
        `Erro: Taxas inválidas. Soma dos percentuais líquidos: ${formatPercent(sum_net_perc)}, ` +
        `Soma das taxas: ${formatPercent(sum_tax_perc)}. Valores devem ser < 100%.`
      );
      setFinalBudget(null);
      return;
    }
    setValidationError('');

    // Valores líquidos (alvos) definidos como % do custo parcial
    const net_reserve = custoTotalParcial * perc_reserva;
    const net_invest  = custoTotalParcial * perc_invest;
    const net_profit  = custoTotalParcial * perc_lucro;

    // Receita líquida total (valores livres)
    const receitaLiquida = net_reserve + net_invest + net_profit;

    // Subtotal (custos + valores líquidos)
    const subtotalGeral = custoTotalParcial + receitaLiquida;

    // === GROSS-UP CORRETO ===
    // Se incubação (ι) e impostos (τ) incidem sobre o BRUTO, então:
    // Bruto = Subtotal / [ 1 - (ι + τ) ]
    const bruto = subtotalGeral / (1 - (t_incubacao + t_impostos));

    const taxaIncubacaoLiquida = bruto * t_incubacao;   // ι sobre o bruto
    const impostosGov          = bruto * t_impostos;    // τ sobre o bruto
    const impostosTotais       = taxaIncubacaoLiquida + impostosGov;

    const detalhes = {
      custoTotalParcial,
      valorBruto: bruto,
      taxaIncubacaoLiquida,
      impostosGov,
      impostosTotais,
      fundoReserva: net_reserve,
      fundoInvestimentos: net_invest,
      lucroContabil: net_profit,
      receitaLiquida,
      subtotalGeral,
      custoTotalFinal: bruto, // por clareza
      taxasNominais: {
        impostos: t_impostos,
        incubacao: t_incubacao,
        reserva: perc_reserva,
        investimentos: perc_invest,
        lucro: perc_lucro
      }
    };
    setFinalBudget(detalhes);
  }, [calculatedBudget, financialInputs]);

  // ======= Leitura do Excel de custos =======
  const parseExcelFile = useCallback((file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: 'array' });
          const sheets = {};
          workbook.SheetNames.forEach(sheetName => {
            const worksheet = workbook.Sheets[sheetName];
            sheets[sheetName] = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
          });
          resolve(sheets);
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });
  }, []);

  const handleFileUpload = async (file) => {
    setLoading(true);
    try {
      const parsedData = await parseExcelFile(file);
      setUploadedFile(parsedData);
    } catch (error) {
      alert('Erro ao processar arquivo: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // ======= Agregação de custos por aba =======
  const calculateBudget = () => {
    setLoading(true);
    let projectCosts = { MC: 0, MP: 0, ST: 0, VD: 0, PE: 0, OU: 0, total: 0 };

    if (uploadedFile) {
      ['MC', 'MP', 'ST', 'VD', 'PE', 'OU'].forEach(tabName => {
        const tab = uploadedFile[tabName];
        if (tab && tab.length > 1) {
          const headers = tab[0];
          const custoTotIndex = headers.indexOf('Custo_tot');
          if (custoTotIndex !== -1) {
            let sum = 0;
            for (let i = 1; i < tab.length; i++) {
              sum += parseFloat(tab[i][custoTotIndex]) || 0;
            }
            projectCosts[tabName] = parseFloat(sum.toFixed(2));
            projectCosts.total += projectCosts[tabName];
          }
        }
      });
    }

    const custoTotalParcial = parseFloat(projectCosts.total.toFixed(2));

    setCalculatedBudget({
      resumo: {
        totalMC: projectCosts.MC,
        totalMP: projectCosts.MP,
        totalPE: projectCosts.PE,
        totalST: projectCosts.ST,
        totalVD: projectCosts.VD,
        totalOU: projectCosts.OU,
        total: custoTotalParcial
      },
      detalhamento: {
        custos: {
          MC: projectCosts.MC,
          MP: projectCosts.MP,
          PE: projectCosts.PE,
          ST: projectCosts.ST,
          VD: projectCosts.VD,
          OU: projectCosts.OU,
          subtotal: projectCosts.total
        }
      }
    });
    setCurrentStep('results');
    setLoading(false);
  };

  // ======= Exportação XLSX com formatação =======
  const generateXLSX = () => {
    if (!calculatedBudget || !finalBudget) {
      alert("Não há dados de orçamento final para exportar.");
      return;
    }

    const wb = XLSX.utils.book_new();

    // ---------- Helpers internos (somente para formatação/saída) ----------
    const addMerge = (ws, startRef, endRef) => {
      if (!ws['!merges']) ws['!merges'] = [];
      ws['!merges'].push({
        s: XLSX.utils.decode_cell(startRef),
        e: XLSX.utils.decode_cell(endRef)
      });
    };

    const nowBR = () => new Date().toLocaleString('pt-BR');

    const applyFormats = (ws, moneyColIdx, percentColIdx) => {
      const range = XLSX.utils.decode_range(ws['!ref']);
      for (let R = range.s.r; R <= range.e.r; ++R) {
        for (let C = range.s.c; C <= range.e.c; ++C) {
          const addr = XLSX.utils.encode_cell({ r: R, c: C });
          const cell = ws[addr];
          if (!cell) continue;
          // Coluna de moeda
          if (C === moneyColIdx && typeof cell.v === 'number') {
            cell.t = 'n';
            cell.z = '_-"R$"* #,##0.00_-;-"R$"* #,##0.00_-;_-"R$"* "-"??_-';
          }
          // Coluna de percentual (0–1)
          if (C === percentColIdx) {
            if (cell.f || typeof cell.v === 'number') {
              cell.t = 'n';
              cell.z = '0.00%';
            }
          }
        }
      }
    };

    // ---------- 0) CAPA ----------
    const capaData = [
      ["ATGC – Genética Ambiental Ltda"],
      ["Aplicativo de Geração de Orçamentos"],
      [`Orçamento #${projectInfo.numeroOrcamento || 'SemNumero'}`],
      [""],
      ["Nome do Projeto:", projectInfo.nome || "—"],
      ["Empresa:", projectInfo.empresa || "—"],
      ["Coordenador ATGC:", projectInfo.coordenador || "—"],
      ["Responsável da Empresa:", projectInfo.responsavel || "—"],
      ["Data de Emissão:", nowBR()],
      [""],
      ["Observações:"],
      [projectInfo.observacoes || "—"]
    ];
    const wsCapa = XLSX.utils.aoa_to_sheet(capaData);
    wsCapa['!cols'] = [{ width: 28 }, { width: 90 }];
    addMerge(wsCapa, "A1", "B1");
    addMerge(wsCapa, "A2", "B2");
    addMerge(wsCapa, "A3", "B3");
    addMerge(wsCapa, "A12", "B12");
    XLSX.utils.book_append_sheet(wb, wsCapa, "0-Capa");

    // ---------- 1) RESUMO DO PROJETO ----------
    const compItems = [
      { name: 'Material Permanente', value: calculatedBudget.resumo.totalMP },
      { name: 'Material de Consumo', value: calculatedBudget.resumo.totalMC },
      { name: 'Pessoal', value: calculatedBudget.resumo.totalPE },
      { name: 'Serviços de Terceiros', value: calculatedBudget.resumo.totalST },
      { name: 'Viagens e Diárias', value: calculatedBudget.resumo.totalVD },
      { name: 'Outros', value: calculatedBudget.resumo.totalOU }
    ].filter(item => item.value > 0);

    const wsResumoData = [
      ["RESUMO DO PROJETO"],
      [],
      ["Número do Orçamento:", projectInfo.numeroOrcamento || "—"],
      ["Nome do Projeto:", projectInfo.nome || "—"],
      ["Empresa:", projectInfo.empresa || "—"],
      ["Coordenador ATGC:", projectInfo.coordenador || "—"],
      ["Responsável da Empresa:", projectInfo.responsavel || "—"],
      ["Data de Cálculo:", nowBR()],
      [],
      ["COMPOSIÇÃO ORÇAMENTÁRIA"],
      [],
      ["Rubrica", "Valor (R$)", "Percentual (%)"],
      // linhas de itens (inseridas abaixo)
    ];

    // Adiciona linhas dos itens com fórmula de percentual referenciando o total
    const inicioItens = wsResumoData.length + 1; // índice 1‑based no Excel (linha do primeiro item)
    compItems.forEach((item, idx) => {
      // O total estará depois; aqui apenas adicionamos o valor
      wsResumoData.push([item.name, Number(item.value.toFixed(2)), null]);
    });
    wsResumoData.push([]);
    const totalRowIndex = wsResumoData.length + 1; // após adicionar linha em branco
    wsResumoData.push(["TOTAL GERAL", Number(finalBudget.custoTotalParcial.toFixed(2)), 1]);

    const wsResumo = XLSX.utils.aoa_to_sheet(wsResumoData);
    wsResumo['!cols'] = [{ width: 36 }, { width: 20 }, { width: 16 }];
    // Mescla títulos
    const titulo1 = 1; // "RESUMO DO PROJETO"
    const titulo2 = 10; // "COMPOSIÇÃO ORÇAMENTÁRIA"
    addMerge(wsResumo, `A${titulo1}`, `C${titulo1}`);
    addMerge(wsResumo, `A${titulo2}`, `C${titulo2}`);

    // Inserir fórmulas de percentual (coluna C) para as linhas de itens
    compItems.forEach((item, idx) => {
      const row = inicioItens + idx;
      const totalRow = totalRowIndex;
      const addr = XLSX.utils.encode_cell({ r: row - 1, c: 2 }); // C[row]
      wsResumo[addr] = {
        f: `IFERROR(B${row}/$B$${totalRow},0)`,
        v: item.value / finalBudget.custoTotalParcial
      };
    });

    applyFormats(wsResumo, 1, 2);
    XLSX.utils.book_append_sheet(wb, wsResumo, "1-Resumo_Projeto");

    // ---------- 2) DEMONSTRATIVO FINAL ----------
    const wsFinalData = [
      ["DEMONSTRATIVO FINAL"],
      [],
      ["Descrição", "Valor (R$)", "Percentual"],
      ["Custo Total Parcial", Number(finalBudget.custoTotalParcial.toFixed(2)), null],
      ["Fundo de Reserva", Number(finalBudget.fundoReserva.toFixed(2)), null],
      ["Investimento", Number(finalBudget.fundoInvestimentos.toFixed(2)), null],
      ["Lucro", Number(finalBudget.lucroContabil.toFixed(2)), null],
      [],
      ["RECEITA LÍQUIDA (Reserva + Investimento + Lucro)", Number(finalBudget.receitaLiquida.toFixed(2)), null],
      [],
      ["SUBTOTAL", Number(finalBudget.subtotalGeral.toFixed(2)), null],
      [],
      ["Taxa Incubação/UFPR", Number(finalBudget.taxaIncubacaoLiquida.toFixed(2)), null],
      ["Impostos Legais", Number(finalBudget.impostosGov.toFixed(2)), null],
      ["Impostos e Taxas Totais", Number(finalBudget.impostosTotais.toFixed(2)), null],
      [],
      ["CUSTO TOTAL FINAL (Valor Bruto)", Number(finalBudget.custoTotalFinal.toFixed(2)), 1],
    ];
    const wsFinal = XLSX.utils.aoa_to_sheet(wsFinalData);
    wsFinal['!cols'] = [{ width: 42 }, { width: 20 }, { width: 16 }];
    addMerge(wsFinal, "A1", "C1");

    // Descobrir a linha do bruto (última linha de dados)
    const brutoRow = wsFinalData.length; // 1‑based
    // Preencher fórmulas de percentuais (coluna C) referenciando B[brutoRow]
    const linhasComFormula = [4,5,6,7,9,11,13,14,15];
    linhasComFormula.forEach(r => {
      const addr = XLSX.utils.encode_cell({ r: r - 1, c: 2 });
      const ref = `IFERROR(B${r}/$B$${brutoRow},0)`;
      let v = 0;
      const valor = wsFinalData[r-1][1];
      if (typeof valor === 'number' && finalBudget.custoTotalFinal) v = valor / finalBudget.custoTotalFinal;
      wsFinal[addr] = { f: ref, v };
    });

    applyFormats(wsFinal, 1, 2);
    XLSX.utils.book_append_sheet(wb, wsFinal, "2-Demonstrativo_Final");

    // ---------- 3) PARÂMETROS FINANCEIROS ----------
    const wsParamsData = [
      ["PARÂMETROS FINANCEIROS APLICADOS"],
      [],
      ["Descrição", "Percentual", "Base de Cálculo", "Valor (R$)"],
      ["Fundo de Reserva", (financialInputs.reserva || 0) / 100, "Custo Total Parcial", Number(finalBudget.fundoReserva.toFixed(2))],
      ["Investimento", (financialInputs.investimentos || 0) / 100, "Custo Total Parcial", Number(finalBudget.fundoInvestimentos.toFixed(2))],
      ["Lucro", (financialInputs.lucro || 0) / 100, "Custo Total Parcial", Number(finalBudget.lucroContabil.toFixed(2))],
      [],
      ["Taxa Incubação/UFPR", (financialInputs.incubacao || 0) / 100, "Valor Bruto", Number(finalBudget.taxaIncubacaoLiquida.toFixed(2))],
      ["Impostos Legais", (financialInputs.impostos || 0) / 100, "Valor Bruto", Number(finalBudget.impostosGov.toFixed(2))],
      ["Impostos e Taxas Totais", null, "Valor Bruto", Number(finalBudget.impostosTotais.toFixed(2))],
      [],
      ["Gross-up Composto", null, "=(Valor Bruto / Subtotal) - 1", (finalBudget.valorBruto - finalBudget.subtotalGeral) / finalBudget.subtotalGeral],
      [],
      ["Custo Total Parcial", null, "", Number(finalBudget.custoTotalParcial.toFixed(2))],
      ["Subtotal", null, "", Number(finalBudget.subtotalGeral.toFixed(2))],
      ["Valor Bruto (Custo Total Final)", null, "", Number(finalBudget.custoTotalFinal.toFixed(2))],
    ];
    const wsParams = XLSX.utils.aoa_to_sheet(wsParamsData);
    wsParams['!cols'] = [{ width: 38 }, { width: 16 }, { width: 30 }, { width: 20 }];
    addMerge(wsParams, "A1", "D1");

    // Aplicar formatos: percentuais na coluna B e moeda na coluna D
    const rangeParams = XLSX.utils.decode_range(wsParams['!ref']);
    for (let R = 0; R <= rangeParams.e.r; ++R) {
      const cellB = XLSX.utils.encode_cell({ r: R, c: 1 });
      const cellD = XLSX.utils.encode_cell({ r: R, c: 3 });
      if (wsParams[cellB] && (typeof wsParams[cellB].v === 'number')) {
        wsParams[cellB].t = 'n'; wsParams[cellB].z = '0.00%';
      }
      if (wsParams[cellD] && (typeof wsParams[cellD].v === 'number')) {
        wsParams[cellD].t = 'n'; wsParams[cellD].z = '_-"R$"* #,##0.00_-;-"R$"* #,##0.00_-;_-"R$"* "-"??_-';
      }
    }
    XLSX.utils.book_append_sheet(wb, wsParams, "3-Parametros_Financeiros");

    const fileName = `Orcamento_ATGC_${projectInfo.numeroOrcamento || 'SemNumero'}_Completo.xlsx`;
    XLSX.writeFile(wb, fileName);
  };

  // ======= Exportação DOCX (layout e rótulos coerentes) =======
  const generateDOCX = () => {
    if (!calculatedBudget || !finalBudget) {
      alert("Não há dados de orçamento final para exportar.");
      return;
    }

    const fontFamily = "Helvetica";
    const headerColor = "2563EB";
    const totalColor = "D1FAE5";
    const subtotalColor = "bae6fd";
    const redColor = "EF4444";
    const whiteColor = "FFFFFF";

    const createTableCell = (text, { bold = false, align = AlignmentType.LEFT, color = "000000", shading = {}, width = null } = {}) => {
      return new TableCell({
        children: [new Paragraph({
          children: [new TextRun({ text: String(text), bold, font: fontFamily, color })],
          alignment: align
        })],
        shading,
        width: width ? { size: width, type: WidthType.PERCENTAGE } : undefined,
        verticalAlign: VerticalAlign.CENTER,
      });
    };

    const sections = [];
    // CAPA / TÍTULOS
    sections.push(new Paragraph({ text: `ATGC – Genética Ambiental Ltda`, heading: HeadingLevel.HEADING_2, alignment: AlignmentType.CENTER }));
    sections.push(new Paragraph({ text: `Aplicativo de Geração de Orçamentos`, heading: HeadingLevel.HEADING_3, alignment: AlignmentType.CENTER }));
    sections.push(new Paragraph({ text: `Orçamento #${projectInfo.numeroOrcamento}`, heading: HeadingLevel.HEADING_1, alignment: AlignmentType.CENTER }));
    sections.push(new Paragraph({ text: "" }));

    // METADADOS DO PROJETO
    [
      { label: "Nome do Projeto:", value: projectInfo.nome },
      { label: "Empresa Solicitante:", value: projectInfo.empresa },
      { label: "Coordenador ATGC:", value: projectInfo.coordenador },
      { label: "Responsável da Empresa:", value: projectInfo.responsavel },
    ].forEach(info => sections.push(new Paragraph({
      children: [
        new TextRun({ text: info.label + " ", bold: true, font: fontFamily }),
        new TextRun({ text: info.value || "—", font: fontFamily }),
      ]
    })));
    sections.push(new Paragraph({ text: "" }));
    sections.push(new Paragraph({
      children: [
        new TextRun({ text: "Data de emissão: ", bold: true, font: fontFamily }),
        new TextRun({ text: new Date().toLocaleString('pt-BR'), font: fontFamily }),
      ]
    }));
    if (projectInfo.observacoes) {
      sections.push(new Paragraph({ text: "" }));
      sections.push(new Paragraph({
        children: [
          new TextRun({ text: "Observações: ", bold: true, font: fontFamily }),
          new TextRun({ text: projectInfo.observacoes, font: fontFamily }),
        ]
      }));
    }
    sections.push(new Paragraph({ text: "" }));

    // Tabela de composição (espelha a tabela do app)
    const custosRows = [
      new TableRow({
        children: [
          createTableCell("Rubrica Orçamentária", { bold: true, color: whiteColor, shading: { type: ShadingType.SOLID, fill: headerColor }, width: 50 }),
          createTableCell("Valor (R$)", { bold: true, align: AlignmentType.CENTER, color: whiteColor, shading: { type: ShadingType.SOLID, fill: headerColor }, width: 25 }),
          createTableCell("%", { bold: true, align: AlignmentType.CENTER, color: whiteColor, shading: { type: ShadingType.SOLID, fill: headerColor }, width: 25 }),
        ], tableHeader: true
      }),
      ...[
        { name: 'Material de Consumo', value: calculatedBudget.resumo.totalMC },
        { name: 'Material Permanente', value: calculatedBudget.resumo.totalMP },
        { name: 'Pessoal', value: calculatedBudget.resumo.totalPE },
        { name: 'Serviços de Terceiros', value: calculatedBudget.resumo.totalST },
        { name: 'Viagens e Diárias', value: calculatedBudget.resumo.totalVD },
        { name: 'Outros', value: calculatedBudget.resumo.totalOU },
      ].filter(row => row.value > 0).map(row => new TableRow({
        children: [
          createTableCell(row.name),
          createTableCell(formatCurrency(row.value), { align: AlignmentType.RIGHT }),
          createTableCell(formatPercent(row.value / finalBudget.custoTotalParcial), { align: AlignmentType.RIGHT }),
        ]
      })),
      new TableRow({
        children: [
          createTableCell("TOTAL DOS CUSTOS", { bold: true, shading: { type: ShadingType.SOLID, fill: subtotalColor } }),
          createTableCell(formatCurrency(calculatedBudget.detalhamento.custos.subtotal), { bold: true, align: AlignmentType.RIGHT, shading: { type: ShadingType.SOLID, fill: subtotalColor } }),
          createTableCell("100,00%", { bold: true, align: AlignmentType.RIGHT, shading: { type: ShadingType.SOLID, fill: subtotalColor } }),
        ]
      })
    ];
    sections.push(new Paragraph({ text: "SÍNTESE DOS CUSTOS DO PROJETO", heading: HeadingLevel.HEADING_2 }));
    sections.push(new Table({ rows: custosRows, width: { size: 100, type: WidthType.PERCENTAGE } }));
    sections.push(new Paragraph({ text: "" }));

    // Demonstrativo final (espelha o app)
    const demonstrativoRows = [
      new TableRow({
        children: [
          createTableCell("Descrição", { bold: true, color: whiteColor, shading: { type: ShadingType.SOLID, fill: headerColor }, width: 50 }),
          createTableCell("Valor (R$)", { bold: true, align: AlignmentType.CENTER, color: whiteColor, shading: { type: ShadingType.SOLID, fill: headerColor }, width: 25 }),
          createTableCell("Percentual", { bold: true, align: AlignmentType.CENTER, color: whiteColor, shading: { type: ShadingType.SOLID, fill: headerColor }, width: 25 }),
        ], tableHeader: true
      }),
      new TableRow({ children: [
        createTableCell("Custo Total Parcial"),
        createTableCell(formatCurrency(finalBudget.custoTotalParcial), { align: AlignmentType.RIGHT }),
        createTableCell(formatPercent(finalBudget.custoTotalParcial / finalBudget.valorBruto), { align: AlignmentType.RIGHT })
      ]}),
      new TableRow({ children: [
        createTableCell("Fundo de Reserva"),
        createTableCell(formatCurrency(finalBudget.fundoReserva), { align: AlignmentType.RIGHT }),
        createTableCell(formatPercent(finalBudget.fundoReserva / finalBudget.valorBruto), { align: AlignmentType.RIGHT })
      ]}),
      new TableRow({ children: [
        createTableCell("Investimento"),
        createTableCell(formatCurrency(finalBudget.fundoInvestimentos), { align: AlignmentType.RIGHT }),
        createTableCell(formatPercent(finalBudget.fundoInvestimentos / finalBudget.valorBruto), { align: AlignmentType.RIGHT })
      ]}),
      new TableRow({ children: [
        createTableCell("Lucro"),
        createTableCell(formatCurrency(finalBudget.lucroContabil), { align: AlignmentType.RIGHT }),
        createTableCell(formatPercent(finalBudget.lucroContabil / finalBudget.valorBruto), { align: AlignmentType.RIGHT })
      ]}),
      new TableRow({ children: [
        createTableCell("Receita Líquida", { bold: true }),
        createTableCell(formatCurrency(finalBudget.receitaLiquida), { align: AlignmentType.RIGHT, bold: true }),
        createTableCell(formatPercent(finalBudget.receitaLiquida / finalBudget.valorBruto), { align: AlignmentType.RIGHT, bold: true })
      ]}),
      new TableRow({ children: [
        createTableCell("SUBTOTAL", { bold: true, shading: { type: ShadingType.SOLID, fill: subtotalColor } }),
        createTableCell(formatCurrency(finalBudget.subtotalGeral), { bold: true, align: AlignmentType.RIGHT, shading: { type: ShadingType.SOLID, fill: subtotalColor } }),
        createTableCell(formatPercent(finalBudget.subtotalGeral / finalBudget.valorBruto), { bold: true, align: AlignmentType.RIGHT, shading: { type: ShadingType.SOLID, fill: subtotalColor } }),
      ]}),
      new TableRow({ children: [
        createTableCell("Taxa Incubação/UFPR", { color: redColor }),
        createTableCell(formatCurrency(finalBudget.taxaIncubacaoLiquida), { align: AlignmentType.RIGHT, color: redColor }),
        createTableCell(formatPercent(finalBudget.taxaIncubacaoLiquida / finalBudget.valorBruto), { align: AlignmentType.RIGHT, color: redColor })
      ]}),
      new TableRow({ children: [
        createTableCell("Impostos Legais", { color: redColor }),
        createTableCell(formatCurrency(finalBudget.impostosGov), { align: AlignmentType.RIGHT, color: redColor }),
        createTableCell(formatPercent(finalBudget.impostosGov / finalBudget.valorBruto), { align: AlignmentType.RIGHT, color: redColor })
      ]}),
      new TableRow({ children: [
        createTableCell("Impostos e Taxas Totais", { bold: true, color: redColor }),
        createTableCell(formatCurrency(finalBudget.impostosTotais), { align: AlignmentType.RIGHT, bold: true, color: redColor }),
        createTableCell(formatPercent(finalBudget.impostosTotais / finalBudget.valorBruto), { align: AlignmentType.RIGHT, bold: true, color: redColor })
      ]}),
      new TableRow({ children: [
        createTableCell("CUSTO TOTAL FINAL", { bold: true, shading: { type: ShadingType.SOLID, fill: totalColor } }),
        createTableCell(formatCurrency(finalBudget.custoTotalFinal), { bold: true, align: AlignmentType.RIGHT, shading: { type: ShadingType.SOLID, fill: totalColor } }),
        createTableCell("100,00%", { bold: true, align: AlignmentType.RIGHT, shading: { type: ShadingType.SOLID, fill: totalColor } }),
      ]}),
    ];
    sections.push(new Paragraph({ text: "DEMONSTRATIVO FINAL", heading: HeadingLevel.HEADING_2 }));
    sections.push(new Table({ rows: demonstrativoRows, width: { size: 100, type: WidthType.PERCENTAGE } }));
    sections.push(new Paragraph({ text: "" }));

    // PARÂMETROS FINANCEIROS (espelhando o painel "Custos Operacionais" do app)
    const paramsRows = [
      new TableRow({
        children: [
          createTableCell("Parâmetro", { bold: true, color: whiteColor, shading: { type: ShadingType.SOLID, fill: headerColor }, width: 40 }),
          createTableCell("Percentual", { bold: true, color: whiteColor, shading: { type: ShadingType.SOLID, fill: headerColor }, width: 20, align: AlignmentType.CENTER }),
          createTableCell("Base de Cálculo", { bold: true, color: whiteColor, shading: { type: ShadingType.SOLID, fill: headerColor }, width: 20, align: AlignmentType.CENTER }),
          createTableCell("Valor (R$)", { bold: true, color: whiteColor, shading: { type: ShadingType.SOLID, fill: headerColor }, width: 20, align: AlignmentType.CENTER }),
        ], tableHeader: true
      }),
      // líquidos (% do custo parcial)
      new TableRow({ children: [
        createTableCell("Fundo de Reserva"),
        createTableCell(formatPercent((financialInputs.reserva || 0)/100), { align: AlignmentType.RIGHT }),
        createTableCell("Custo Total Parcial", { align: AlignmentType.CENTER }),
        createTableCell(formatCurrency(finalBudget.fundoReserva), { align: AlignmentType.RIGHT }),
      ]}),
      new TableRow({ children: [
        createTableCell("Investimento"),
        createTableCell(formatPercent((financialInputs.investimentos || 0)/100), { align: AlignmentType.RIGHT }),
        createTableCell("Custo Total Parcial", { align: AlignmentType.CENTER }),
        createTableCell(formatCurrency(finalBudget.fundoInvestimentos), { align: AlignmentType.RIGHT }),
      ]}),
      new TableRow({ children: [
        createTableCell("Lucro"),
        createTableCell(formatPercent((financialInputs.lucro || 0)/100), { align: AlignmentType.RIGHT }),
        createTableCell("Custo Total Parcial", { align: AlignmentType.CENTER }),
        createTableCell(formatCurrency(finalBudget.lucroContabil), { align: AlignmentType.RIGHT }),
      ]}),
      // taxas sobre o bruto
      new TableRow({ children: [
        createTableCell("Taxa Incubação/UFPR"),
        createTableCell(formatPercent((financialInputs.incubacao || 0)/100), { align: AlignmentType.RIGHT }),
        createTableCell("Valor Bruto", { align: AlignmentType.CENTER }),
        createTableCell(formatCurrency(finalBudget.taxaIncubacaoLiquida), { align: AlignmentType.RIGHT }),
      ]}),
      new TableRow({ children: [
        createTableCell("Impostos Legais"),
        createTableCell(formatPercent((financialInputs.impostos || 0)/100), { align: AlignmentType.RIGHT }),
        createTableCell("Valor Bruto", { align: AlignmentType.CENTER }),
        createTableCell(formatCurrency(finalBudget.impostosGov), { align: AlignmentType.RIGHT }),
      ]}),
      new TableRow({ children: [
        createTableCell("Impostos e Taxas Totais", { bold: true }),
        createTableCell("", { align: AlignmentType.RIGHT }),
        createTableCell("Valor Bruto", { align: AlignmentType.CENTER }),
        createTableCell(formatCurrency(finalBudget.impostosTotais), { align: AlignmentType.RIGHT, bold: true }),
      ]}),
      new TableRow({ children: [
        createTableCell("Gross-up Composto", { bold: true }),
        createTableCell(`${(((finalBudget.valorBruto - finalBudget.subtotalGeral) / finalBudget.subtotalGeral) * 100).toFixed(2).replace('.', ',')}%`, { align: AlignmentType.RIGHT, bold: true }),
        createTableCell("—", { align: AlignmentType.CENTER }),
        createTableCell("—", { align: AlignmentType.CENTER }),
      ]}),
    ];
    sections.push(new Paragraph({ text: "PARÂMETROS FINANCEIROS", heading: HeadingLevel.HEADING_2 }));
    sections.push(new Table({ rows: paramsRows, width: { size: 100, type: WidthType.PERCENTAGE } }));
    sections.push(new Paragraph({ text: "" }));

    const doc = new Document({
      sections: [{
        properties: { page: { margin: { top: 720, right: 720, bottom: 720, left: 720 } } },
        children: sections,
      }],
    });

    Packer.toBlob(doc).then(blob => {
      const fileName = `Orcamento_ATGC_${projectInfo.numeroOrcamento || 'SemNumero'}_Relatorio.docx`;
      saveAs(blob, fileName);
    });
  };

  // ======= Inputs financeiros =======
  const handleFinancialInputChange = (e) => {
    const { name, value } = e.target;
    let numericValue = parseFloat(value);
    if (isNaN(numericValue) || numericValue < 0) numericValue = 0;
    if (numericValue > 99.99) numericValue = 99.99;
    setFinancialInputs(prev => ({ ...prev, [name]: numericValue }));
  };

  // ======= UI =======
  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4" style={{zoom: '125%'}}>
      <div className="flex flex-col md:flex-row items-center justify-center mb-8 max-w-5xl mx-auto">
        <div className="flex items-center space-x-6">
          <div className="flex-shrink-0">
            <img
              src="/ATGC_final.png"
              alt="ATGC Logo"
              className="h-16 md:h-20 w-auto object-contain"
              onError={(e) => { e.target.style.display = 'none'; console.log('Logo não encontrada. Certifique-se de que ATGC_final.png está na pasta public/'); }}
            />
          </div>
          <div className="text-center md:text-left">
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">Aplicativo de Geração de Orçamentos</h1>
            <p className="text-lg md:text-xl text-gray-600">ATGC – Genética Ambiental Ltda</p>
          </div>
        </div>
      </div>

      {loading && (
        <div className="fixed inset-0 bg-black bg-opacity-60 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-8 text-center shadow-2xl border border-blue-100">
            <div className="animate-spin rounded-full h-16 w-16 border-4 border-blue-100 border-t-blue-600 mx-auto mb-6"></div>
            <p className="text-xl font-semibold text-gray-800 mb-2">Processando dados...</p>
            <p className="text-sm text-gray-600">Aguarde um momento</p>
          </div>
        </div>
      )}

      {currentStep === 'upload' && (
        <div className="max-w-5xl mx-auto p-10 bg-white/80 backdrop-blur-sm rounded-3xl shadow-xl border border-white/50">
          <div className="text-center mb-8">
            <Upload className="w-16 h-16 mx-auto mb-4 text-blue-600" />
            <h2 className="text-3xl font-bold text-gray-800 mb-2">Upload do Arquivo de Custos</h2>
            <p className="text-gray-600">Envie o arquivo Custos.xlsx para gerar o orçamento</p>
          </div>

          <div className="max-w-md mx-auto">
            <label className="block text-sm font-semibold text-gray-700 mb-4">Arquivo Custos.xlsx *</label>
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={(e) => e.target.files[0] && handleFileUpload(e.target.files[0])}
              id="custosUpload"
              className="hidden"
            />
            <label
              htmlFor="custosUpload"
              className={`flex items-center justify-center w-full p-8 border-2 border-dashed rounded-xl cursor-pointer transition-all duration-200 ${
                uploadedFile ? 'border-emerald-400 bg-emerald-50 text-emerald-700' : 'border-gray-300 hover:border-blue-400 hover:bg-blue-50'
              }`}
            >
              {uploadedFile ? (
                <>
                  <CheckCircle className="w-6 h-6 mr-3" />
                  <span className="font-semibold">✓ Custos.xlsx Carregado</span>
                </>
              ) : (
                <>
                  <FileSpreadsheet className="w-6 h-6 mr-3 text-gray-500" />
                  <span>Clique para enviar Custos.xlsx</span>
                </>
              )}
            </label>
          </div>

          <div className="flex justify-center mt-10">
            <button
              onClick={() => setCurrentStep('projectInfo')}
              disabled={!uploadedFile}
              className={`flex items-center px-8 py-3 rounded-xl font-semibold transition-all duration-200 ${
                uploadedFile
                  ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-lg'
                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
              }`}
            >
              Continuar <ArrowRight className="w-5 h-5 ml-2" />
            </button>
          </div>
        </div>
      )}

      {currentStep === 'projectInfo' && (
        <div className="max-w-6xl mx-auto p-10 bg-white rounded-2xl shadow-xl">
          <div className="text-center mb-8">
            <FileText className="w-16 h-16 mx-auto mb-4 text-blue-600" />
            <h2 className="text-3xl font-bold text-gray-800 mb-2">Informações do Projeto</h2>
            <p className="text-gray-600">Preencha os dados básicos do orçamento</p>
          </div>

          <div className="grid md:grid-cols-2 gap-6 mb-8">
            <input
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all duration-200"
              type="text"
              value={projectInfo.numeroOrcamento}
              onChange={(e) => setProjectInfo(prev => ({...prev, numeroOrcamento: e.target.value}))}
              placeholder="Número do Orçamento *"
              required
            />
            <input
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all duration-200"
              type="text"
              value={projectInfo.nome}
              onChange={(e) => setProjectInfo(prev => ({...prev, nome: e.target.value}))}
              placeholder="Nome do Projeto *"
              required
            />
            <input
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all duration-200"
              type="text"
              value={projectInfo.empresa}
              onChange={(e) => setProjectInfo(prev => ({...prev, empresa: e.target.value}))}
              placeholder="Empresa Solicitante *"
              required
            />
            <input
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all duration-200"
              type="text"
              value={projectInfo.coordenador}
              onChange={(e) => setProjectInfo(prev => ({...prev, coordenador: e.target.value}))}
              placeholder="Coordenador ATGC"
            />
            <input
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all duration-200"
              type="text"
              value={projectInfo.responsavel}
              onChange={(e) => setProjectInfo(prev => ({...prev, responsavel: e.target.value}))}
              placeholder="Responsável da Empresa"
            />
            <textarea
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all duration-200 md:col-span-2"
              rows="4"
              value={projectInfo.observacoes}
              onChange={(e) => setProjectInfo(prev => ({...prev, observacoes: e.target.value}))}
              placeholder="Observações adicionais"
            ></textarea>
          </div>

          <div className="flex justify-between mt-10">
            <button
              onClick={() => setCurrentStep('upload')}
              className="flex items-center px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-all duration-200 font-semibold"
            >
              ← Voltar
            </button>
            <button
              onClick={calculateBudget}
              disabled={!projectInfo.numeroOrcamento || !projectInfo.nome || !projectInfo.empresa}
              className={`flex items-center px-8 py-3 rounded-xl font-semibold transition-all duration-200 ${
                projectInfo.numeroOrcamento && projectInfo.nome && projectInfo.empresa
                  ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-lg'
                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
              }`}
            >
              <Calculator className="w-5 h-5 mr-2" />
              Calcular Orçamento
            </button>
          </div>
        </div>
      )}

      {currentStep === 'results' && calculatedBudget && (
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="bg-white rounded-2xl shadow-lg overflow-hidden border border-gray-200">
            <div className="bg-gradient-to-r from-blue-600 to-indigo-700 p-6">
              <div className="flex justify-between items-center text-white">
                <div>
                  <h2 className="text-2xl font-bold">Orçamento #{projectInfo.numeroOrcamento}</h2>
                  <p className="opacity-80">{projectInfo.nome}</p>
                  <p className="text-sm opacity-70">{projectInfo.empresa}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">VALOR TOTAL FINAL</p>
                  <p className="text-4xl font-bold">{finalBudget ? formatCurrency(finalBudget.custoTotalFinal) : 'Calculando...'}</p>
                </div>
              </div>
            </div>
          </div>

          {validationError && (
            <div className="bg-red-50 border-l-4 border-red-400 p-4 rounded-r-xl">
              <div className="flex items-center">
                <AlertTriangle className="w-6 h-6 text-red-400 mr-3" />
                <p className="text-red-700 font-semibold">{validationError}</p>
              </div>
            </div>
          )}

          {calculatedBudget.detalhamento.custos.subtotal > 0 && (
            <div className="bg-white rounded-2xl shadow-lg p-6 border border-gray-200 max-w-4xl mx-auto">
              <h2 className="text-xl font-bold text-gray-800 mb-4 text-center">Síntese dos Custos do Projeto</h2>
              <div className="overflow-hidden rounded-lg border border-gray-200 mb-6">
                <table className="w-full">
                  <thead className="bg-gradient-to-r from-blue-50 to-blue-100">
                    <tr>
                      <th className="px-3 py-2 text-center text-sm font-semibold text-blue-800">
                        <div>Rubrica</div>
                        <div>Orçamentária</div>
                      </th>
                      <th className="px-3 py-2 text-center text-sm font-semibold text-blue-800">
                        <div>Valor</div>
                        <div>(R$)</div>
                      </th>
                      <th className="px-3 py-2 text-center text-sm font-semibold text-blue-800">
                        <div>Percentual</div>
                        <div>(%)</div>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {[
                      { key: 'MC', name: 'Material de Consumo', value: calculatedBudget.detalhamento.custos.MC },
                      { key: 'MP', name: 'Material Permanente', value: calculatedBudget.detalhamento.custos.MP },
                      { key: 'PE', name: 'Pessoal', value: calculatedBudget.detalhamento.custos.PE },
                      { key: 'ST', name: 'Serviços de Terceiros', value: calculatedBudget.detalhamento.custos.ST },
                      { key: 'VD', name: 'Viagens e Diárias', value: calculatedBudget.detalhamento.custos.VD },
                      { key: 'OU', name: 'Outros', value: calculatedBudget.detalhamento.custos.OU }
                    ].filter(item => item.value > 0).map(({ key, name, value }) => (
                      <tr key={key} className="hover:bg-gray-50">
                        <td className="px-3 py-2 text-sm text-gray-700 font-medium">{name}</td>
                        <td className="px-3 py-2 text-sm text-gray-900 text-right font-medium">{formatCurrency(value)}</td>
                        <td className="px-3 py-2 text-sm text-blue-600 text-right font-medium">
                          {formatPercent(value / calculatedBudget.detalhamento.custos.subtotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-gradient-to-r from-blue-100 to-blue-200">
                    <tr>
                      <td className="px-3 py-3 text-sm font-bold text-blue-800">TOTAL DOS CUSTOS</td>
                      <td className="px-3 py-3 text-sm font-bold text-blue-900 text-right">
                        {formatCurrency(calculatedBudget.detalhamento.custos.subtotal)}
                      </td>
                      <td className="px-3 py-3 text-sm font-bold text-blue-800 text-right">100,00%</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          <div className="bg-white rounded-2xl shadow-lg p-6 border border-gray-200 max-w-4xl mx-auto">
            <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center justify-center">
              <DollarSign className="w-5 h-5 mr-2 text-blue-600" />
              Custos Operacionais
            </h3>
            <div className="grid md:grid-cols-3 gap-4 mb-4">
              {['impostos', 'incubacao'].map((key) => (
                <div key={key} className="space-y-2">
                  <label htmlFor={key} className="block text-sm font-bold text-red-700">
                    {key === 'impostos' ? 'Impostos Legais' : 'Taxa de Incubação/UFPR'}
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      id={key}
                      name={key}
                      value={financialInputs[key]}
                      onChange={handleFinancialInputChange}
                      className="w-full pl-3 pr-12 py-2 border-2 border-red-200 bg-red-50 rounded-lg focus:border-red-400 focus:ring-2 focus:ring-red-100 transition-all duration-200 font-bold text-center"
                      step="0.1"
                      min="0"
                      max="99.99"
                    />
                    <span className="absolute inset-y-0 right-0 flex items-center pr-4 text-red-600 font-bold">%</span>
                  </div>
                </div>
              ))}
              {finalBudget && (
                <div className="space-y-2">
                  <label className="block text-sm font-bold text-green-700">Gross-up Composto (%)</label>
                  <div className="w-full pl-3 pr-3 py-2 border-2 border-green-300 rounded-lg bg-green-100 text-green-800 font-bold text-center">
                    {(((finalBudget.valorBruto - finalBudget.subtotalGeral) / finalBudget.subtotalGeral) * 100).toFixed(2)}%
                  </div>
                </div>
              )}
            </div>
            <div className="grid md:grid-cols-3 gap-4 mb-4">
              {['reserva', 'investimentos', 'lucro'].map((key) => (
                <div key={key} className="space-y-2">
                  <label htmlFor={key} className="block text-sm font-bold text-blue-700">
                    {key === 'reserva' ? 'Fundo de Reserva' : key === 'investimentos' ? 'Investimento' : 'Taxa de Lucro'}
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      id={key}
                      name={key}
                      value={financialInputs[key]}
                      onChange={handleFinancialInputChange}
                      className="w-full pl-3 pr-12 py-2 border-2 border-blue-400 bg-blue-50 rounded-lg focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all duration-200 font-bold text-center"
                      step="0.1"
                      min="0"
                      max="99.99"
                    />
                    <span className="absolute inset-y-0 right-0 flex items-center pr-4 text-blue-600 font-bold">%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {finalBudget && !validationError && (
            <div className="bg-white rounded-2xl shadow-lg p-8 border border-gray-200 max-w-4xl mx-auto">
              <h3 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
                <FileText className="w-5 h-5 mr-3 text-indigo-600" />
                Demonstrativo Final
              </h3>
              <div className="overflow-hidden rounded-lg border border-gray-200">
                <table className="w-full">
                  <thead className="bg-gradient-to-r from-indigo-50 to-indigo-100">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-indigo-800">Descrição</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-indigo-800">
                        <div>Valor</div>
                        <div>(R$)</div>
                      </th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-indigo-800">
                        <div>Percentual</div>
                        <div>(%)</div>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    <tr className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm text-gray-700">Custo Total Parcial</td>
                      <td className="px-4 py-3 text-sm text-gray-900 text-right font-medium">
                        {formatCurrency(finalBudget.custoTotalParcial)}
                      </td>
                      <td className="px-4 py-3 text-sm text-indigo-600 text-right font-medium">
                        {formatPercent(finalBudget.custoTotalParcial / finalBudget.valorBruto)}
                      </td>
                    </tr>
                    <tr className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm text-gray-700">Fundo de Reserva</td>
                      <td className="px-4 py-3 text-sm text-gray-900 text-right font-medium">
                        {formatCurrency(finalBudget.fundoReserva)}
                      </td>
                      <td className="px-4 py-3 text-sm text-indigo-600 text-right font-medium">
                        {formatPercent(finalBudget.fundoReserva / finalBudget.valorBruto)}
                      </td>
                    </tr>
                    <tr className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm text-gray-700">Investimento</td>
                      <td className="px-4 py-3 text-sm text-gray-900 text-right font-medium">
                        {formatCurrency(finalBudget.fundoInvestimentos)}
                      </td>
                      <td className="px-4 py-3 text-sm text-indigo-600 text-right font-medium">
                        {formatPercent(finalBudget.fundoInvestimentos / finalBudget.valorBruto)}
                      </td>
                    </tr>
                    <tr className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm text-gray-700">Lucro</td>
                      <td className="px-4 py-3 text-sm text-gray-900 text-right font-medium">
                        {formatCurrency(finalBudget.lucroContabil)}
                      </td>
                      <td className="px-4 py-3 text-sm text-indigo-600 text-right font-medium">
                        {formatPercent(finalBudget.lucroContabil / finalBudget.valorBruto)}
                      </td>
                    </tr>
                    <tr className="hover:bg-gray-50 border-t-2 border-gray-300">
                      <td className="px-4 py-3 text-sm font-semibold text-gray-800">Receita Líquida</td>
                      <td className="px-4 py-3 text-sm font-semibold text-gray-900 text-right">
                        {formatCurrency(finalBudget.receitaLiquida)}
                      </td>
                      <td className="px-4 py-3 text-sm font-semibold text-indigo-600 text-right">
                        {formatPercent(finalBudget.receitaLiquida / finalBudget.valorBruto)}
                      </td>
                    </tr>
                    <tr className="hover:bg-blue-50 border-t-2 border-blue-300">
                      <td className="px-4 py-3 text-sm font-bold text-blue-800">SUBTOTAL</td>
                      <td className="px-4 py-3 text-sm font-bold text-blue-900 text-right">
                        {formatCurrency(finalBudget.subtotalGeral)}
                      </td>
                      <td className="px-4 py-3 text-sm font-bold text-blue-600 text-right">
                        {formatPercent(finalBudget.subtotalGeral / finalBudget.valorBruto)}
                      </td>
                    </tr>
                    <tr className="hover:bg-red-50">
                      <td className="px-4 py-3 text-sm text-red-700">Taxa de Incubação/UFPR</td>
                      <td className="px-4 py-3 text-sm text-red-700 text-right font-medium">
                        {formatCurrency(finalBudget.taxaIncubacaoLiquida)}
                      </td>
                      <td className="px-4 py-3 text-sm text-red-600 text-right font-medium">
                        {formatPercent(finalBudget.taxaIncubacaoLiquida / finalBudget.valorBruto)}
                      </td>
                    </tr>
                    <tr className="hover:bg-red-50">
                      <td className="px-4 py-3 text-sm text-red-700">Impostos Legais</td>
                      <td className="px-4 py-3 text-sm text-red-700 text-right font-medium">
                        {formatCurrency(finalBudget.impostosGov)}
                      </td>
                      <td className="px-4 py-3 text-sm text-red-600 text-right font-medium">
                        {formatPercent(finalBudget.impostosGov / finalBudget.valorBruto)}
                      </td>
                    </tr>
                    <tr className="hover:bg-red-50 border-t border-red-200">
                      <td className="px-4 py-3 text-sm font-semibold text-red-800">Impostos e Taxas Totais</td>
                      <td className="px-4 py-3 text-sm font-semibold text-red-800 text-right">
                        {formatCurrency(finalBudget.impostosTotais)}
                      </td>
                      <td className="px-4 py-3 text-sm font-semibold text-red-600 text-right">
                        {formatPercent(finalBudget.impostosTotais / finalBudget.valorBruto)}
                      </td>
                    </tr>
                  </tbody>
                  <tfoot className="bg-gradient-to-r from-blue-100 to-blue-200">
                    <tr>
                      <td className="px-4 py-4 text-sm font-bold text-blue-800">CUSTO TOTAL FINAL</td>
                      <td className="px-4 py-4 text-sm font-bold text-blue-900 text-right">
                        {formatCurrency(finalBudget.custoTotalFinal)}
                      </td>
                      <td className="px-4 py-4 text-sm font-bold text-blue-800 text-right">100,00%</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-4 justify-center mt-8">
            <button
              onClick={generateXLSX}
              disabled={!finalBudget || validationError}
              className={`group flex items-center px-6 py-3 rounded-xl shadow-lg hover:shadow-xl transform hover:-translate-y-1 transition-all duration-200 font-semibold ${
                finalBudget && !validationError
                  ? 'bg-gradient-to-r from-emerald-500 to-green-600 text-white'
                  : 'bg-gray-400 text-gray-200 cursor-not-allowed'
              }`}
            >
              <FileSpreadsheet className="w-5 h-5 mr-2" />
              Baixar Planilha Completa (XLSX)
            </button>
            <button
              onClick={generateDOCX}
              disabled={!finalBudget || validationError}
              className={`group flex items-center px-6 py-3 rounded-xl shadow-lg hover:shadow-xl transform hover:-translate-y-1 transition-all duration-200 font-semibold ${
                finalBudget && !validationError
                  ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white'
                  : 'bg-gray-400 text-gray-200 cursor-not-allowed'
              }`}
            >
              <FileText className="w-5 h-5 mr-2" />
              Baixar Relatório (DOCX)
            </button>
            <button
              onClick={() => {
                setCurrentStep('upload');
                setUploadedFile(null);
                setCalculatedBudget(null);
                setFinalBudget(null);
                setValidationError('');
                setFinancialInputs({ impostos: 0, incubacao: 0, reserva: 0, investimentos: 0, lucro: 0 });
                setProjectInfo({
                  numeroOrcamento: '',
                  nome: '',
                  empresa: '',
                  coordenador: '',
                  responsavel: '',
                  observacoes: ''
                });
              }}
              className="group flex items-center px-6 py-3 bg-gray-600 text-white rounded-xl shadow-lg hover:shadow-xl transform hover:-translate-y-1 transition-all duration-200 font-semibold"
            >
              <FolderOpen className="w-5 h-5 mr-2" />
              Novo Orçamento
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ATGCBudgetGenerator;
