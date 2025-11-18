import React, { useState, useCallback, useEffect } from 'react';
import { Upload, FileSpreadsheet, Calculator, FolderOpen, CheckCircle, ArrowRight, DollarSign, FileText, AlertTriangle } from 'lucide-react';
import * as XLSX from 'xlsx';
import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, HeadingLevel, AlignmentType, WidthType, ShadingType, VerticalAlign } from 'docx';
import { saveAs } from 'file-saver';

const formatCurrency = (value) => {
    if (typeof value !== 'number' || isNaN(value)) return 'R$ 0,00';
    return `R$ ${value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
const formatPercent = (value) => {
    if (typeof value !== 'number' || isNaN(value)) return '0,00%';
    return `${(value * 100).toFixed(2)}%`.replace('.', ',');
}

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

  useEffect(() => {
    if (!calculatedBudget) return;

    const custoTotalParcial = calculatedBudget.resumo.total;
    if (custoTotalParcial <= 0) {
      setFinalBudget(null);
      return;
    }

    const t_incubacao = financialInputs.incubacao / 100;
    const t_impostos = financialInputs.impostos / 100;
    const perc_reserva = financialInputs.reserva / 100;
    const perc_investimentos = financialInputs.investimentos / 100;
    const perc_lucro = financialInputs.lucro / 100;

    const sum_net_perc = perc_reserva + perc_investimentos + perc_lucro;
    const sum_tax_perc = t_incubacao + t_impostos;

    if (sum_net_perc >= 1 || sum_tax_perc >= 1) {
      setValidationError(`Erro: Taxas inválidas. Soma dos percentuais líquidos: ${formatPercent(sum_net_perc)}, Soma das taxas: ${formatPercent(sum_tax_perc)}. Valores devem ser < 100%.`);
      setFinalBudget(null);
      return;
    }

    setValidationError('');

    const net_reserve = custoTotalParcial * perc_reserva;
    const net_invest = custoTotalParcial * perc_investimentos;
    const net_profit = custoTotalParcial * perc_lucro;

    const fundoReserva = net_reserve;
    const fundoInvestimentos = net_invest;
    const lucroContabil = net_profit;
    const receitaLiquida = fundoReserva + fundoInvestimentos + lucroContabil;

    const subtotalGeral = custoTotalParcial + receitaLiquida;

    const bruto = subtotalGeral / ((1 - t_incubacao) * (1 - t_impostos));
    
    const taxaIncubacaoLiquida = bruto * t_incubacao;
    const impostosGov = (bruto - taxaIncubacaoLiquida) * t_impostos;
    
    const impostosTotais = taxaIncubacaoLiquida + impostosGov;
    const custoTotalFinal = bruto;
    const valorBruto = bruto;

    const effectivePercImpostos = financialInputs.impostos > 0 ? (financialInputs.impostos / (100 - financialInputs.impostos)) : 0;
    const effectivePercIncubacao = financialInputs.incubacao > 0 ? (financialInputs.incubacao / (100 - financialInputs.incubacao)) : 0;
    const effective_tax = effectivePercImpostos + effectivePercIncubacao;

    const effectiveReserva = fundoReserva;
    const effectiveInvestimentos = fundoInvestimentos;
    const effectiveLucro = lucroContabil;
    const effectivePercReserva = perc_reserva;
    const effectivePercInvestimentos = perc_investimentos;
    const effectivePercLucro = perc_lucro;

    const detalhes = {
      custoTotalParcial, valorBruto, taxaIncubacaoLiquida, impostosGov, impostosTotais,
      fundoReserva, fundoInvestimentos, lucroContabil, receitaLiquida, subtotalGeral,
      custoTotalFinal, effective_tax, effectivePercImpostos, effectivePercIncubacao,
      effectiveReserva, effectiveInvestimentos, effectiveLucro, effectivePercReserva,
      effectivePercInvestimentos, effectivePercLucro,
      taxasNominais: { impostos: t_impostos, incubacao: t_incubacao, reserva: perc_reserva, investimentos: perc_investimentos, lucro: perc_lucro }
    };
    setFinalBudget(detalhes);
  }, [calculatedBudget, financialInputs]);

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

  const generateXLSX = () => {
    if (!calculatedBudget || !finalBudget) {
      alert("Não há dados de orçamento final para exportar.");
      return;
    }
    const wb = XLSX.utils.book_new();
    const headerStyle = { font: { bold: true, color: { rgb: "FFFFFF" }, name: 'Helvetica' }, fill: { fgColor: { rgb: "2563EB" } }, alignment: { horizontal: 'center' } };
    const totalStyle = { font: { bold: true, color: { rgb: "059669" }, name: 'Helvetica' }, fill: { fgColor: { rgb: "D1FAE5" } }, alignment: { horizontal: 'right' } };
    const sectionStyle = { font: { bold: true, name: 'Helvetica' }, fill: { fgColor: { rgb: "EBF8FF" } }, alignment: { horizontal: 'center' } };
    const redStyle = { font: { color: { rgb: "EF4444" }, name: 'Helvetica' }, fill: { fgColor: { rgb: "FEE2E2" } }, alignment: { horizontal: 'right' } };
    
    const projectItems = [
      { name: 'Material Permanente', value: calculatedBudget.resumo.totalMP },
      { name: 'Material de Consumo', value: calculatedBudget.resumo.totalMC },
      { name: 'Pessoal', value: calculatedBudget.resumo.totalPE },
      { name: 'Serviços de Terceiros', value: calculatedBudget.resumo.totalST },
      { name: 'Viagens e Diárias', value: calculatedBudget.resumo.totalVD },
      { name: 'Outros', value: calculatedBudget.resumo.totalOU }
    ].filter(item => item.value > 0);
    
    const ws0_data = [
      ["RESUMO DO PROJETO"], [],
      ["Número do Orçamento:", projectInfo.numeroOrcamento], 
      ["Nome do Projeto:", projectInfo.nome],
      ["Empresa:", projectInfo.empresa], 
      ["Coordenador ATGC:", projectInfo.coordenador], 
      ["Responsável da Empresa:", projectInfo.responsavel],
      [], ["COMPOSIÇÃO ORÇAMENTÁRIA"], [],
      ["Rubrica", "Valor (R$)", "Percentual (%)"],
      ...projectItems.map(item => [item.name, parseFloat(item.value.toFixed(2)), formatPercent(item.value / finalBudget.custoTotalParcial)]),
      [], ["TOTAL GERAL", parseFloat(finalBudget.custoTotalParcial.toFixed(2)), "100,00%"]
    ];
    const ws0 = XLSX.utils.aoa_to_sheet(ws0_data);
    ws0['!cols'] = [{ width: 30 }, { width: 18 }, { width: 15 }];
    
    const wsFinal_data = [
      ["DEMONSTRATIVO FINAL"], [],
      ["Descrição", "Valor (R$)", "Percentual"],
      ["Custo Total Parcial", parseFloat(finalBudget.custoTotalParcial.toFixed(2)), formatPercent(finalBudget.custoTotalParcial / finalBudget.valorBruto)],
      ["Fundo de Reserva", parseFloat(finalBudget.fundoReserva.toFixed(2)), formatPercent(finalBudget.fundoReserva / finalBudget.valorBruto)],
      ["Fundo de Investimentos", parseFloat(finalBudget.fundoInvestimentos.toFixed(2)), formatPercent(finalBudget.fundoInvestimentos / finalBudget.valorBruto)],
      ["Taxa de Lucro", parseFloat(finalBudget.lucroContabil.toFixed(2)), formatPercent(finalBudget.lucroContabil / finalBudget.valorBruto)],
      [], ["RECEITA LÍQUIDA (Fundos + Lucro)", parseFloat(finalBudget.receitaLiquida.toFixed(2)), formatPercent(finalBudget.receitaLiquida / finalBudget.valorBruto)],
      [], ["SUBTOTAL", parseFloat(finalBudget.subtotalGeral.toFixed(2)), formatPercent(finalBudget.subtotalGeral / finalBudget.valorBruto)],
      [], ["Taxa Incubação/UFPR", parseFloat(finalBudget.taxaIncubacaoLiquida.toFixed(2)), formatPercent(finalBudget.taxaIncubacaoLiquida / finalBudget.valorBruto)],
      ["Impostos Legais", parseFloat(finalBudget.impostosGov.toFixed(2)), formatPercent(finalBudget.impostosGov / finalBudget.valorBruto)],
      ["Impostos e Taxas Totais", parseFloat(finalBudget.impostosTotais.toFixed(2)), formatPercent(finalBudget.impostosTotais / finalBudget.valorBruto)],
      [], ["CUSTO TOTAL FINAL (Valor Bruto)", parseFloat(finalBudget.custoTotalFinal.toFixed(2)), "100,00%"],
    ];
    const wsFinal = XLSX.utils.aoa_to_sheet(wsFinal_data);
    wsFinal['!cols'] = [{ width: 35 }, { width: 20 }, { width: 15 }];
    
    XLSX.utils.book_append_sheet(wb, ws0, "0-Resumo_Projeto");
    XLSX.utils.book_append_sheet(wb, wsFinal, "1-Demonstrativo_Final");
    
    const fileName = `Orcamento_ATGC_${projectInfo.numeroOrcamento || 'SemNumero'}_Completo.xlsx`;
    XLSX.writeFile(wb, fileName);
  };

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
    sections.push(new Paragraph({ text: `Orçamento #${projectInfo.numeroOrcamento}`, heading: HeadingLevel.HEADING_1, alignment: AlignmentType.CENTER }));
    sections.push(new Paragraph({ text: projectInfo.nome, heading: HeadingLevel.HEADING_2, alignment: AlignmentType.CENTER }));
    sections.push(new Paragraph({ text: "" })); 
    
    [
      { label: "Empresa Solicitante:", value: projectInfo.empresa },
      { label: "Coordenador ATGC:", value: projectInfo.coordenador },
      { label: "Responsável da Empresa:", value: projectInfo.responsavel },
    ].forEach(info => sections.push(new Paragraph({
      children: [
        new TextRun({ text: info.label + " ", bold: true, font: fontFamily }),
        new TextRun({ text: info.value, font: fontFamily }),
      ]
    })));
    sections.push(new Paragraph({ text: "" }));
    
    const custosRows = [
      new TableRow({
        children: [
          createTableCell("Rubrica Orçamentária", { bold: true, color: whiteColor, shading: { type: ShadingType.SOLID, fill: headerColor }, width: 50 }),
          createTableCell("Valor (R$)", { bold: true, align: AlignmentType.CENTER, color: whiteColor, shading: { type: ShadingType.SOLID, fill: headerColor }, width: 25 }),
          createTableCell("%", { bold: true, align: AlignmentType.CENTER, color: whiteColor, shading: { type: ShadingType.SOLID, fill: headerColor }, width: 25 }),
        ], tableHeader: true
      }),
      ...[
          { name: 'Material Permanente', value: calculatedBudget.resumo.totalMP },
          { name: 'Material de Consumo', value: calculatedBudget.resumo.totalMC },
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
            createTableCell("CUSTO TOTAL PARCIAL", { bold: true, shading: { type: ShadingType.SOLID, fill: totalColor } }),
            createTableCell(formatCurrency(finalBudget.custoTotalParcial), { bold: true, align: AlignmentType.RIGHT, shading: { type: ShadingType.SOLID, fill: totalColor } }),
            createTableCell("100,00%", { bold: true, align: AlignmentType.RIGHT, shading: { type: ShadingType.SOLID, fill: totalColor } }),
        ]
      })
    ];
    sections.push(new Paragraph({ text: "COMPOSIÇÃO DOS CUSTOS", heading: HeadingLevel.HEADING_2 }));
    sections.push(new Table({ rows: custosRows, width: { size: 100, type: WidthType.PERCENTAGE } }));
    sections.push(new Paragraph({ text: "" }));
    
    const demonstrativoRows = [
        new TableRow({ children: [
            createTableCell("Descrição", { bold: true, color: whiteColor, shading: { type: ShadingType.SOLID, fill: headerColor }, width: 50 }),
            createTableCell("Valor (R$)", { bold: true, align: AlignmentType.CENTER, color: whiteColor, shading: { type: ShadingType.SOLID, fill: headerColor }, width: 25 }),
            createTableCell("Percentual", { bold: true, align: AlignmentType.CENTER, color: whiteColor, shading: { type: ShadingType.SOLID, fill: headerColor }, width: 25 }),
        ], tableHeader: true }),
        new TableRow({ children: [ createTableCell("Custo Total Parcial"), createTableCell(formatCurrency(finalBudget.custoTotalParcial), { align: AlignmentType.RIGHT }), createTableCell(formatPercent(finalBudget.custoTotalParcial / finalBudget.valorBruto), { align: AlignmentType.RIGHT }) ]}),
        new TableRow({ children: [ createTableCell("Fundo de Reserva"), createTableCell(formatCurrency(finalBudget.fundoReserva), { align: AlignmentType.RIGHT }), createTableCell(formatPercent(finalBudget.fundoReserva / finalBudget.valorBruto), { align: AlignmentType.RIGHT }) ]}),
        new TableRow({ children: [ createTableCell("Fundo de Investimentos"), createTableCell(formatCurrency(finalBudget.fundoInvestimentos), { align: AlignmentType.RIGHT }), createTableCell(formatPercent(finalBudget.fundoInvestimentos / finalBudget.valorBruto), { align: AlignmentType.RIGHT }) ]}),
        new TableRow({ children: [ createTableCell("Taxa de Lucro"), createTableCell(formatCurrency(finalBudget.lucroContabil), { align: AlignmentType.RIGHT }), createTableCell(formatPercent(finalBudget.lucroContabil / finalBudget.valorBruto), { align: AlignmentType.RIGHT }) ]}),
        new TableRow({ children: [ createTableCell("Receita Líquida", {bold: true}), createTableCell(formatCurrency(finalBudget.receitaLiquida), { align: AlignmentType.RIGHT, bold: true }), createTableCell(formatPercent(finalBudget.receitaLiquida / finalBudget.valorBruto), { align: AlignmentType.RIGHT, bold: true }) ]}),
        new TableRow({ children: [
            createTableCell("SUBTOTAL", { bold: true, shading: { type: ShadingType.SOLID, fill: subtotalColor } }),
            createTableCell(formatCurrency(finalBudget.subtotalGeral), { bold: true, align: AlignmentType.RIGHT, shading: { type: ShadingType.SOLID, fill: subtotalColor } }),
            createTableCell(formatPercent(finalBudget.subtotalGeral / finalBudget.valorBruto), { bold: true, align: AlignmentType.RIGHT, shading: { type: ShadingType.SOLID, fill: subtotalColor } }),
        ]}),
        new TableRow({ children: [ createTableCell("Taxa Incubação/UFPR", {color: redColor}), createTableCell(formatCurrency(finalBudget.taxaIncubacaoLiquida), { align: AlignmentType.RIGHT, color: redColor }), createTableCell(formatPercent(finalBudget.taxaIncubacaoLiquida / finalBudget.valorBruto), { align: AlignmentType.RIGHT, color: redColor }) ]}),
        new TableRow({ children: [ createTableCell("Impostos Legais", {color: redColor}), createTableCell(formatCurrency(finalBudget.impostosGov), { align: AlignmentType.RIGHT, color: redColor }), createTableCell(formatPercent(finalBudget.impostosGov / finalBudget.valorBruto), { align: AlignmentType.RIGHT, color: redColor }) ]}),
        new TableRow({ children: [ createTableCell("Impostos e Taxas Totais", {bold: true, color: redColor}), createTableCell(formatCurrency(finalBudget.impostosTotais), { align: AlignmentType.RIGHT, bold: true, color: redColor }), createTableCell(formatPercent(finalBudget.impostosTotais / finalBudget.valorBruto), { align: AlignmentType.RIGHT, bold: true, color: redColor }) ]}),
        new TableRow({ children: [
            createTableCell("CUSTO TOTAL FINAL", { bold: true, shading: { type: ShadingType.SOLID, fill: totalColor } }),
            createTableCell(formatCurrency(finalBudget.custoTotalFinal), { bold: true, align: AlignmentType.RIGHT, shading: { type: ShadingType.SOLID, fill: totalColor } }),
            createTableCell("100,00%", { bold: true, align: AlignmentType.RIGHT, shading: { type: ShadingType.SOLID, fill: totalColor } }),
        ]}),
    ];
    sections.push(new Paragraph({ text: "DEMONSTRATIVO FINAL", heading: HeadingLevel.HEADING_2 }));
    sections.push(new Table({ rows: demonstrativoRows, width: { size: 100, type: WidthType.PERCENTAGE } }));
    
    const doc = new Document({
      sections: [{
        properties: {
          page: { margin: { top: 720, right: 720, bottom: 720, left: 720 }, },
        },
        children: sections,
      }],
    });
    
    Packer.toBlob(doc).then(blob => {
      const fileName = `Orcamento_ATGC_${projectInfo.numeroOrcamento || 'SemNumero'}_Relatorio.docx`;
      saveAs(blob, fileName);
    });
  };

  const handleFinancialInputChange = (e) => {
    const { name, value } = e.target;
    let numericValue = parseFloat(value);
    if (isNaN(numericValue) || numericValue < 0) numericValue = 0;
    if (numericValue > 99.99) numericValue = 99.99;
    setFinancialInputs(prev => ({ ...prev, [name]: numericValue }));
  };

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
                    {key === 'reserva' ? 'Fundo de Reserva' : key === 'investimentos' ? 'Fundo de Investimentos' : 'Taxa de Lucro'}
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
                      <td className="px-4 py-3 text-sm text-gray-700">Fundo de Investimentos</td>
                      <td className="px-4 py-3 text-sm text-gray-900 text-right font-medium">
                        {formatCurrency(finalBudget.fundoInvestimentos)}
                      </td>
                      <td className="px-4 py-3 text-sm text-indigo-600 text-right font-medium">
                        {formatPercent(finalBudget.fundoInvestimentos / finalBudget.valorBruto)}
                      </td>
                    </tr>
                    <tr className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm text-gray-700">Taxa de Lucro</td>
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