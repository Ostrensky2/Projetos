import React, { useState, useCallback, useEffect } from 'react';
import { Upload, FileSpreadsheet, Calculator, FolderOpen, CheckCircle, ArrowRight, DollarSign, FileText, AlertTriangle, List } from 'lucide-react';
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
  const [detailedItems, setDetailedItems] = useState(null); // NOVO: itens detalhados por rubrica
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

    // Taxas nominais (valores inseridos pelo usuário)
    const t_incubacao_nominal = financialInputs.incubacao / 100;
    const t_impostos_nominal  = financialInputs.impostos / 100;
    const perc_reserva = financialInputs.reserva / 100;
    const perc_invest  = financialInputs.investimentos / 100;
    const perc_lucro   = financialInputs.lucro / 100;

    // Validação básica
    const sum_net_perc = perc_reserva + perc_invest + perc_lucro;
    const soma_taxas_nominal = t_impostos_nominal + t_incubacao_nominal;

    if (sum_net_perc >= 1 || soma_taxas_nominal >= 1) {
      setValidationError(
        `Erro: Taxas inválidas. Soma dos percentuais líquidos: ${formatPercent(sum_net_perc)}, ` +
        `Soma das taxas: ${formatPercent(soma_taxas_nominal)}. Valores devem ser < 100%.`
      );
      setFinalBudget(null);
      return;
    }
    setValidationError('');

    // === NOVA LÓGICA CORRETA ===
    // Quando emitimos NF, pagamos impostos sobre o valor da NF
    // Queremos que APÓS pagar impostos, sobre X para margem/fundos
    
    // Percentuais desejados líquidos (aplicados sobre custos)
    const percentual_total_desejado = perc_reserva + perc_invest + perc_lucro;
    
    // Valor líquido desejado para margem/fundos
    const valor_liquido_desejado = custoTotalParcial * percentual_total_desejado;
    
    // Para obter esse valor líquido APÓS pagar impostos, precisamos faturar:
    // ValorBruto = (Custos + ValorLiquidoDesejado) / (1 - soma_taxas)
    // Isso porque: ValorBruto × (1 - taxa) = líquido após impostos
    
    const subtotalAntesImpostos = custoTotalParcial + valor_liquido_desejado;
    const valorBruto = subtotalAntesImpostos / (1 - soma_taxas_nominal);
    
    // Impostos pagos (sobre o valor bruto da NF)
    const impostos_totais_pagos = valorBruto * soma_taxas_nominal;
    const impostos_legais = valorBruto * t_impostos_nominal;
    const taxa_incubacao = valorBruto * t_incubacao_nominal;
    
    // Verificação: ValorBruto - Impostos = Custos + Margem/Fundos
    const valor_liquido_apos_impostos = valorBruto - impostos_totais_pagos;
    
    // Distribuição proporcional dos valores líquidos
    const net_reserve = custoTotalParcial * perc_reserva;
    const net_invest  = custoTotalParcial * perc_invest;
    const net_profit  = custoTotalParcial * perc_lucro;
    const receitaLiquida = net_reserve + net_invest + net_profit;

    const detalhes = {
      custoTotalParcial,
      valorBruto: valorBruto,
      taxaIncubacaoLiquida: taxa_incubacao,
      impostosGov: impostos_legais,
      impostosTotais: impostos_totais_pagos,
      fundoReserva: net_reserve,
      fundoInvestimentos: net_invest,
      lucroContabil: net_profit,
      receitaLiquida: receitaLiquida,
      subtotalGeral: subtotalAntesImpostos, // custo + margem/fundos antes dos impostos
      custoTotalFinal: valorBruto,
      taxasNominais: {
        impostos: t_impostos_nominal,
        incubacao: t_incubacao_nominal,
        reserva: perc_reserva,
        investimentos: perc_invest,
        lucro: perc_lucro
      },
      grossups: {
        impostos: t_impostos_nominal / (1 - t_impostos_nominal),
        incubacao: t_incubacao_nominal / (1 - t_incubacao_nominal),
        composto: soma_taxas_nominal / (1 - soma_taxas_nominal)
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

  // ======= NOVA FUNÇÃO: Extração de itens detalhados por rubrica =======
  const extractDetailedItems = () => {
    const details = { PE: [], MC: [], MP: [], ST: [], VD: [], OU: [] };
    
    // Mapeamento de colunas de descrição por rubrica
    const descriptionColumns = {
      PE: 'Nome',           // Pessoal usa "Nome"
      MC: 'Especificacao',  // Material de Consumo usa "Especificacao"
      MP: 'Especificacao',  // Material Permanente usa "Especificacao"
      ST: 'Especificacao',  // Serviços de Terceiros usa "Especificacao"
      VD: 'Especificacao',  // Viagens e Diárias usa "Especificacao"
      OU: 'Especificacao'   // Outros usa "Especificacao"
    };
    
    if (uploadedFile) {
      ['PE', 'MC', 'MP', 'ST', 'VD', 'OU'].forEach(tabName => {
        const tab = uploadedFile[tabName];
        if (tab && tab.length > 1) {
          const headers = tab[0];
          const descColumn = descriptionColumns[tabName];
          const descIndex = headers.indexOf(descColumn);
          const custoTotIndex = headers.indexOf('Custo_tot');
          
          if (custoTotIndex !== -1) {
            for (let i = 1; i < tab.length; i++) {
              const custoItem = parseFloat(tab[i][custoTotIndex]) || 0;
              if (custoItem > 0) {
                details[tabName].push({
                  descricao: descIndex !== -1 ? (tab[i][descIndex] || `Item ${i}`) : `Item ${i}`,
                  custo: custoItem
                });
              }
            }
          }
        }
      });
    }
    
    return details;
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
      }
    });
    
    // NOVO: Extrai itens detalhados
    const itemsDetail = extractDetailedItems();
    setDetailedItems(itemsDetail);

    setLoading(false);
  };

  // ======= Geração XLSX (atualizada para incluir detalhamento) =======
  const generateXLSX = () => {
    const wb = XLSX.utils.book_new();
    
    // ABA 1: Informações do Projeto
    const infoData = [
      ['INFORMAÇÕES DO PROJETO'],
      [],
      ['Número do Orçamento', projectInfo.numeroOrcamento],
      ['Nome do Projeto', projectInfo.nome],
      ['Empresa', projectInfo.empresa],
      ['Coordenador', projectInfo.coordenador],
      ['Responsável pela Elaboração', projectInfo.responsavel],
      ['Observações', projectInfo.observacoes]
    ];
    const wsInfo = XLSX.utils.aoa_to_sheet(infoData);
    XLSX.utils.book_append_sheet(wb, wsInfo, 'Informações');

    // ABA 2: NOVO - Detalhamento por Rubrica
    const detailData = [['DETALHAMENTO POR RUBRICA'], []];
    
    const rubricaNames = {
      PE: 'Pessoal (PE)',
      MC: 'Material de Consumo (MC)',
      MP: 'Material Permanente (MP)',
      ST: 'Serviços de Terceiros (ST)',
      VD: 'Viagens e Diárias (VD)',
      OU: 'Outros (OU)'
    };
    
    ['PE', 'MC', 'MP', 'ST', 'VD', 'OU'].forEach(rubrica => {
      if (detailedItems[rubrica] && detailedItems[rubrica].length > 0) {
        detailData.push([rubricaNames[rubrica]]);
        detailData.push(['Descrição', 'Valor (R$)']);
        
        detailedItems[rubrica].forEach(item => {
          detailData.push([item.descricao, item.custo]);
        });
        
        const total = detailedItems[rubrica].reduce((sum, item) => sum + item.custo, 0);
        detailData.push(['SUBTOTAL', total]);
        detailData.push([]);
      }
    });
    
    const wsDetail = XLSX.utils.aoa_to_sheet(detailData);
    XLSX.utils.book_append_sheet(wb, wsDetail, 'Detalhamento');

    // ABA 3: Síntese de Custos (apenas totais)
    const resumoData = [
      ['SÍNTESE DE CUSTOS POR RUBRICA'],
      [],
      ['Rubrica', 'Valor (R$)'],
      ['Pessoal (PE)', calculatedBudget.resumo.totalPE],
      ['Material de Consumo (MC)', calculatedBudget.resumo.totalMC],
      ['Material Permanente (MP)', calculatedBudget.resumo.totalMP],
      ['Serviços de Terceiros (ST)', calculatedBudget.resumo.totalST],
      ['Viagens e Diárias (VD)', calculatedBudget.resumo.totalVD],
      ['Outros (OU)', calculatedBudget.resumo.totalOU],
      [],
      ['CUSTO TOTAL PARCIAL', calculatedBudget.resumo.total]
    ];
    const wsResumo = XLSX.utils.aoa_to_sheet(resumoData);
    XLSX.utils.book_append_sheet(wb, wsResumo, 'Síntese de Custos');

    // ABA 4: Demonstrativo Final
    const finalData = [
      ['DEMONSTRATIVO FINANCEIRO FINAL'],
      [],
      ['Descrição', 'Valor (R$)', 'Percentual (%)'],
      ['Custo Total Parcial', finalBudget.custoTotalParcial, (finalBudget.custoTotalParcial / finalBudget.valorBruto * 100).toFixed(2)],
      ['Fundo de Reserva', finalBudget.fundoReserva, (finalBudget.fundoReserva / finalBudget.valorBruto * 100).toFixed(2)],
      ['Investimento', finalBudget.fundoInvestimentos, (finalBudget.fundoInvestimentos / finalBudget.valorBruto * 100).toFixed(2)],
      ['Lucro', finalBudget.lucroContabil, (finalBudget.lucroContabil / finalBudget.valorBruto * 100).toFixed(2)],
      ['Receita Líquida', finalBudget.receitaLiquida, (finalBudget.receitaLiquida / finalBudget.valorBruto * 100).toFixed(2)],
      ['SUBTOTAL', finalBudget.subtotalGeral, (finalBudget.subtotalGeral / finalBudget.valorBruto * 100).toFixed(2)],
      ['Taxa de Incubação/UFPR', finalBudget.taxaIncubacaoLiquida, (finalBudget.taxaIncubacaoLiquida / finalBudget.valorBruto * 100).toFixed(2)],
      ['Impostos Legais', finalBudget.impostosGov, (finalBudget.impostosGov / finalBudget.valorBruto * 100).toFixed(2)],
      ['Impostos e Taxas Totais', finalBudget.impostosTotais, (finalBudget.impostosTotais / finalBudget.valorBruto * 100).toFixed(2)],
      ['CUSTO TOTAL FINAL', finalBudget.custoTotalFinal, 100.00]
    ];
    const wsFinal = XLSX.utils.aoa_to_sheet(finalData);
    XLSX.utils.book_append_sheet(wb, wsFinal, 'Demonstrativo Final');

    XLSX.writeFile(wb, `Orcamento_${projectInfo.numeroOrcamento || 'ATGC'}.xlsx`);
  };

  // ======= Geração DOCX (atualizada para incluir detalhamento) =======
  const generateDOCX = async () => {
    const rubricaNames = {
      PE: 'Pessoal (PE)',
      MC: 'Material de Consumo (MC)',
      MP: 'Material Permanente (MP)',
      ST: 'Serviços de Terceiros (ST)',
      VD: 'Viagens e Diárias (VD)',
      OU: 'Outros (OU)'
    };

    const sections = [];

    // Seção 1: Informações do Projeto
    sections.push(
      new Paragraph({
        text: 'INFORMAÇÕES DO PROJETO',
        heading: HeadingLevel.HEADING_1,
        alignment: AlignmentType.CENTER
      }),
      new Paragraph({ text: '' }),
      new Paragraph({ text: `Número do Orçamento: ${projectInfo.numeroOrcamento}` }),
      new Paragraph({ text: `Nome do Projeto: ${projectInfo.nome}` }),
      new Paragraph({ text: `Empresa: ${projectInfo.empresa}` }),
      new Paragraph({ text: `Coordenador: ${projectInfo.coordenador}` }),
      new Paragraph({ text: `Responsável: ${projectInfo.responsavel}` }),
      new Paragraph({ text: `Observações: ${projectInfo.observacoes}` }),
      new Paragraph({ text: '', spacing: { after: 400 } })
    );

    // Seção 2: NOVO - Detalhamento por Rubrica
    sections.push(
      new Paragraph({
        text: 'DETALHAMENTO POR RUBRICA',
        heading: HeadingLevel.HEADING_1,
        alignment: AlignmentType.CENTER,
        spacing: { before: 400, after: 200 }
      })
    );

    ['PE', 'MC', 'MP', 'ST', 'VD', 'OU'].forEach(rubrica => {
      if (detailedItems[rubrica] && detailedItems[rubrica].length > 0) {
        sections.push(
          new Paragraph({
            text: rubricaNames[rubrica],
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 300, after: 150 }
          })
        );

        const itemRows = detailedItems[rubrica].map(item => 
          new TableRow({
            children: [
              new TableCell({
                children: [new Paragraph({ text: item.descricao })],
                width: { size: 70, type: WidthType.PERCENTAGE }
              }),
              new TableCell({
                children: [new Paragraph({ 
                  text: formatCurrency(item.custo),
                  alignment: AlignmentType.RIGHT
                })],
                width: { size: 30, type: WidthType.PERCENTAGE }
              })
            ]
          })
        );

        const total = detailedItems[rubrica].reduce((sum, item) => sum + item.custo, 0);

        const detailTable = new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  children: [new Paragraph({ text: 'Descrição', bold: true })],
                  shading: { fill: 'D9E2F3' }
                }),
                new TableCell({
                  children: [new Paragraph({ text: 'Valor (R$)', bold: true, alignment: AlignmentType.RIGHT })],
                  shading: { fill: 'D9E2F3' }
                })
              ]
            }),
            ...itemRows,
            new TableRow({
              children: [
                new TableCell({
                  children: [new Paragraph({ text: 'SUBTOTAL', bold: true })],
                  shading: { fill: 'F2F2F2' }
                }),
                new TableCell({
                  children: [new Paragraph({ 
                    text: formatCurrency(total),
                    bold: true,
                    alignment: AlignmentType.RIGHT
                  })],
                  shading: { fill: 'F2F2F2' }
                })
              ]
            })
          ]
        });

        sections.push(detailTable, new Paragraph({ text: '' }));
      }
    });

    // Seção 3: Síntese de Custos
    sections.push(
      new Paragraph({
        text: 'SÍNTESE DE CUSTOS POR RUBRICA',
        heading: HeadingLevel.HEADING_1,
        alignment: AlignmentType.CENTER,
        spacing: { before: 400, after: 200 }
      })
    );

    const resumoTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              children: [new Paragraph({ text: 'Rubrica', bold: true })],
              shading: { fill: 'D9E2F3' }
            }),
            new TableCell({
              children: [new Paragraph({ text: 'Valor (R$)', bold: true, alignment: AlignmentType.RIGHT })],
              shading: { fill: 'D9E2F3' }
            })
          ]
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph('Pessoal (PE)')] }),
            new TableCell({ children: [new Paragraph({ text: formatCurrency(calculatedBudget.resumo.totalPE), alignment: AlignmentType.RIGHT })] })
          ]
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph('Material de Consumo (MC)')] }),
            new TableCell({ children: [new Paragraph({ text: formatCurrency(calculatedBudget.resumo.totalMC), alignment: AlignmentType.RIGHT })] })
          ]
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph('Material Permanente (MP)')] }),
            new TableCell({ children: [new Paragraph({ text: formatCurrency(calculatedBudget.resumo.totalMP), alignment: AlignmentType.RIGHT })] })
          ]
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph('Serviços de Terceiros (ST)')] }),
            new TableCell({ children: [new Paragraph({ text: formatCurrency(calculatedBudget.resumo.totalST), alignment: AlignmentType.RIGHT })] })
          ]
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph('Viagens e Diárias (VD)')] }),
            new TableCell({ children: [new Paragraph({ text: formatCurrency(calculatedBudget.resumo.totalVD), alignment: AlignmentType.RIGHT })] })
          ]
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph('Outros (OU)')] }),
            new TableCell({ children: [new Paragraph({ text: formatCurrency(calculatedBudget.resumo.totalOU), alignment: AlignmentType.RIGHT })] })
          ]
        }),
        new TableRow({
          children: [
            new TableCell({
              children: [new Paragraph({ text: 'CUSTO TOTAL PARCIAL', bold: true })],
              shading: { fill: 'F2F2F2' }
            }),
            new TableCell({
              children: [new Paragraph({ 
                text: formatCurrency(calculatedBudget.resumo.total),
                bold: true,
                alignment: AlignmentType.RIGHT
              })],
              shading: { fill: 'F2F2F2' }
            })
          ]
        })
      ]
    });

    sections.push(resumoTable, new Paragraph({ text: '' }));

    // Seção 4: Demonstrativo Final
    sections.push(
      new Paragraph({
        text: 'DEMONSTRATIVO FINANCEIRO FINAL',
        heading: HeadingLevel.HEADING_1,
        alignment: AlignmentType.CENTER,
        spacing: { before: 400, after: 200 }
      })
    );

    const finalTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: 'Descrição', bold: true })], shading: { fill: 'D9E2F3' } }),
            new TableCell({ children: [new Paragraph({ text: 'Valor (R$)', bold: true, alignment: AlignmentType.RIGHT })], shading: { fill: 'D9E2F3' } }),
            new TableCell({ children: [new Paragraph({ text: 'Percentual (%)', bold: true, alignment: AlignmentType.RIGHT })], shading: { fill: 'D9E2F3' } })
          ]
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph('Custo Total Parcial')] }),
            new TableCell({ children: [new Paragraph({ text: formatCurrency(finalBudget.custoTotalParcial), alignment: AlignmentType.RIGHT })] }),
            new TableCell({ children: [new Paragraph({ text: formatPercent(finalBudget.custoTotalParcial / finalBudget.valorBruto), alignment: AlignmentType.RIGHT })] })
          ]
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph('Fundo de Reserva')] }),
            new TableCell({ children: [new Paragraph({ text: formatCurrency(finalBudget.fundoReserva), alignment: AlignmentType.RIGHT })] }),
            new TableCell({ children: [new Paragraph({ text: formatPercent(finalBudget.fundoReserva / finalBudget.valorBruto), alignment: AlignmentType.RIGHT })] })
          ]
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph('Investimento')] }),
            new TableCell({ children: [new Paragraph({ text: formatCurrency(finalBudget.fundoInvestimentos), alignment: AlignmentType.RIGHT })] }),
            new TableCell({ children: [new Paragraph({ text: formatPercent(finalBudget.fundoInvestimentos / finalBudget.valorBruto), alignment: AlignmentType.RIGHT })] })
          ]
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph('Lucro')] }),
            new TableCell({ children: [new Paragraph({ text: formatCurrency(finalBudget.lucroContabil), alignment: AlignmentType.RIGHT })] }),
            new TableCell({ children: [new Paragraph({ text: formatPercent(finalBudget.lucroContabil / finalBudget.valorBruto), alignment: AlignmentType.RIGHT })] })
          ]
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: 'Receita Líquida', bold: true })], shading: { fill: 'F2F2F2' } }),
            new TableCell({ children: [new Paragraph({ text: formatCurrency(finalBudget.receitaLiquida), bold: true, alignment: AlignmentType.RIGHT })], shading: { fill: 'F2F2F2' } }),
            new TableCell({ children: [new Paragraph({ text: formatPercent(finalBudget.receitaLiquida / finalBudget.valorBruto), bold: true, alignment: AlignmentType.RIGHT })], shading: { fill: 'F2F2F2' } })
          ]
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: 'SUBTOTAL', bold: true })], shading: { fill: 'D6EAF8' } }),
            new TableCell({ children: [new Paragraph({ text: formatCurrency(finalBudget.subtotalGeral), bold: true, alignment: AlignmentType.RIGHT })], shading: { fill: 'D6EAF8' } }),
            new TableCell({ children: [new Paragraph({ text: formatPercent(finalBudget.subtotalGeral / finalBudget.valorBruto), bold: true, alignment: AlignmentType.RIGHT })], shading: { fill: 'D6EAF8' } })
          ]
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph('Taxa de Incubação/UFPR')] }),
            new TableCell({ children: [new Paragraph({ text: formatCurrency(finalBudget.taxaIncubacaoLiquida), alignment: AlignmentType.RIGHT })] }),
            new TableCell({ children: [new Paragraph({ text: formatPercent(finalBudget.taxaIncubacaoLiquida / finalBudget.valorBruto), alignment: AlignmentType.RIGHT })] })
          ]
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph('Impostos Legais')] }),
            new TableCell({ children: [new Paragraph({ text: formatCurrency(finalBudget.impostosGov), alignment: AlignmentType.RIGHT })] }),
            new TableCell({ children: [new Paragraph({ text: formatPercent(finalBudget.impostosGov / finalBudget.valorBruto), alignment: AlignmentType.RIGHT })] })
          ]
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: 'Impostos e Taxas Totais', bold: true })], shading: { fill: 'F2F2F2' } }),
            new TableCell({ children: [new Paragraph({ text: formatCurrency(finalBudget.impostosTotais), bold: true, alignment: AlignmentType.RIGHT })], shading: { fill: 'F2F2F2' } }),
            new TableCell({ children: [new Paragraph({ text: formatPercent(finalBudget.impostosTotais / finalBudget.valorBruto), bold: true, alignment: AlignmentType.RIGHT })], shading: { fill: 'F2F2F2' } })
          ]
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: 'CUSTO TOTAL FINAL', bold: true })], shading: { fill: 'D6EAF8' } }),
            new TableCell({ children: [new Paragraph({ text: formatCurrency(finalBudget.custoTotalFinal), bold: true, alignment: AlignmentType.RIGHT })], shading: { fill: 'D6EAF8' } }),
            new TableCell({ children: [new Paragraph({ text: '100,00%', bold: true, alignment: AlignmentType.RIGHT })], shading: { fill: 'D6EAF8' } })
          ]
        })
      ]
    });

    sections.push(finalTable);

    const doc = new Document({
      sections: [{
        properties: {},
        children: sections
      }]
    });

    const blob = await Packer.toBlob(doc);
    saveAs(blob, `Orcamento_${projectInfo.numeroOrcamento || 'ATGC'}.docx`);
  };

  // ======= RENDERIZAÇÃO =======
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-8">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <h1 className="text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600 mb-4">
            Gerador de Orçamentos ATGC
          </h1>
          <p className="text-gray-600 text-lg">Sistema integrado de gestão orçamentária</p>
        </div>

        {/* Indicador de progresso */}
        <div className="mb-12">
          <div className="flex items-center justify-center space-x-4">
            {[
              { id: 'upload', label: 'Upload', icon: Upload },
              { id: 'info', label: 'Informações', icon: FileText },
              { id: 'details', label: 'Detalhamento', icon: List },
              { id: 'costs', label: 'Custos', icon: Calculator }
            ].map((step, index, array) => (
              <React.Fragment key={step.id}>
                <div className={`flex flex-col items-center ${
                  currentStep === step.id ? 'scale-110' : ''
                } transition-transform duration-200`}>
                  <div className={`w-14 h-14 rounded-full flex items-center justify-center mb-2 shadow-lg ${
                    currentStep === step.id
                      ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white'
                      : calculatedBudget || ['upload', 'info'].includes(step.id)
                      ? 'bg-green-500 text-white'
                      : 'bg-gray-300 text-gray-600'
                  }`}>
                    <step.icon className="w-6 h-6" />
                  </div>
                  <span className={`text-sm font-medium ${
                    currentStep === step.id ? 'text-indigo-700' : 'text-gray-600'
                  }`}>
                    {step.label}
                  </span>
                </div>
                {index < array.length - 1 && (
                  <ArrowRight className={`w-6 h-6 ${
                    calculatedBudget || index === 0 ? 'text-green-500' : 'text-gray-400'
                  }`} />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* ETAPA 1: Upload */}
        {currentStep === 'upload' && (
          <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-200">
            <h2 className="text-sm font-medium text-gray-800 mb-6 flex items-center">
              <Upload className="w-6 h-6 mr-3 text-blue-600" />
              Upload da Planilha de Custos
            </h2>
            <div className="border-2 border-dashed border-blue-300 rounded-xl p-12 text-center hover:border-blue-500 transition-colors duration-200 bg-blue-50">
              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={(e) => {
                  if (e.target.files?.[0]) handleFileUpload(e.target.files[0]);
                }}
                className="hidden"
                id="file-upload"
              />
              <label
                htmlFor="file-upload"
                className="cursor-pointer flex flex-col items-center"
              >
                <FileSpreadsheet className="w-16 h-16 text-blue-500 mb-4" />
                <p className="text-lg font-semibold text-gray-700 mb-2">
                  Clique para selecionar a planilha
                </p>
                <p className="text-sm text-gray-500">Formatos aceitos: .xlsx, .xls</p>
              </label>
            </div>
            {uploadedFile && (
              <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg">
                <div className="flex items-center text-green-700">
                  <CheckCircle className="w-5 h-5 mr-2" />
                  <span className="font-medium">Arquivo carregado com sucesso!</span>
                </div>
                <button
                  onClick={() => setCurrentStep('info')}
                  className="mt-4 w-full bg-gradient-to-r from-blue-500 to-indigo-600 text-white py-3 rounded-lg font-semibold hover:shadow-lg transform hover:-translate-y-1 transition-all duration-200"
                >
                  Continuar para Informações do Projeto
                </button>
              </div>
            )}
          </div>
        )}

        {/* ETAPA 2: Informações do Projeto */}
        {currentStep === 'info' && (
          <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-200">
            <h2 className="text-sm font-medium text-gray-800 mb-6 flex items-center">
              <FileText className="w-6 h-6 mr-3 text-indigo-600" />
              Informações do Projeto
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { key: 'numeroOrcamento', label: 'Número do Orçamento', type: 'text' },
                { key: 'nome', label: 'Nome do Projeto', type: 'text' },
                { key: 'empresa', label: 'Empresa', type: 'text' },
                { key: 'coordenador', label: 'Coordenador', type: 'text' },
                { key: 'responsavel', label: 'Responsável pela Elaboração', type: 'text' }
              ].map(field => (
                <div key={field.key}>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    {field.label}
                  </label>
                  <input
                    type={field.type}
                    value={projectInfo[field.key]}
                    onChange={(e) => setProjectInfo({ ...projectInfo, [field.key]: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  />
                </div>
              ))}
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Observações
                </label>
                <textarea
                  value={projectInfo.observacoes}
                  onChange={(e) => setProjectInfo({ ...projectInfo, observacoes: e.target.value })}
                  rows={4}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>
            </div>
            <div className="flex gap-4 mt-8">
              <button
                onClick={() => setCurrentStep('upload')}
                className="flex-1 bg-gray-500 text-white py-3 rounded-lg font-semibold hover:bg-gray-600 transition-colors duration-200"
              >
                Voltar
              </button>
              <button
                onClick={() => {
                  calculateBudget();
                  setCurrentStep('details');
                }}
                className="flex-1 bg-gradient-to-r from-blue-500 to-indigo-600 text-white py-3 rounded-lg font-semibold hover:shadow-lg transform hover:-translate-y-1 transition-all duration-200"
              >
                Calcular e Ver Detalhamento
              </button>
            </div>
          </div>
        )}

        {/* ETAPA 3: NOVA - Detalhamento por Rubrica */}
        {currentStep === 'details' && detailedItems && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-200">
              <h2 className="text-sm font-medium text-gray-800 mb-6 flex items-center">
                <List className="w-6 h-6 mr-3 text-indigo-600" />
                Detalhamento por Rubrica
              </h2>

              {['PE', 'MC', 'MP', 'ST', 'VD', 'OU'].map(rubrica => {
                const rubricaNames = {
                  PE: 'Pessoal',
                  MC: 'Material de Consumo',
                  MP: 'Material Permanente',
                  ST: 'Serviços de Terceiros',
                  VD: 'Viagens e Diárias',
                  OU: 'Outros'
                };

                const items = detailedItems[rubrica] || [];
                if (items.length === 0) return null;

                const total = items.reduce((sum, item) => sum + item.custo, 0);

                return (
                  <div key={rubrica} className="mb-8">
                    <h3 className="text-xl font-bold text-gray-800 mb-4 pb-2 border-b-2 border-indigo-200">
                      {rubricaNames[rubrica]} ({rubrica})
                    </h3>
                    <div className="overflow-hidden rounded-lg border border-gray-200">
                      <table className="w-full">
                        <thead className="bg-gradient-to-r from-indigo-50 to-indigo-100">
                          <tr>
                            <th className="px-4 py-3 text-left text-sm font-semibold text-indigo-800">
                              Descrição
                            </th>
                            <th className="px-4 py-3 text-right text-sm font-semibold text-indigo-800">
                              Valor (R$)
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                          {items.map((item, idx) => (
                            <tr key={idx} className="hover:bg-gray-50">
                              <td className="px-4 py-3 text-sm text-gray-700">
                                {item.descricao}
                              </td>
                              <td className="px-4 py-3 text-sm text-gray-900 text-right font-medium">
                                {formatCurrency(item.custo)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="bg-gradient-to-r from-gray-100 to-gray-200">
                          <tr>
                            <td className="px-4 py-3 text-sm font-bold text-gray-800">
                              SUBTOTAL
                            </td>
                            <td className="px-4 py-3 text-sm font-bold text-gray-900 text-right">
                              {formatCurrency(total)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex gap-4">
              <button
                onClick={() => setCurrentStep('info')}
                className="flex-1 bg-gray-500 text-white py-3 rounded-lg font-semibold hover:bg-gray-600 transition-colors duration-200"
              >
                Voltar
              </button>
              <button
                onClick={() => setCurrentStep('costs')}
                className="flex-1 bg-gradient-to-r from-blue-500 to-indigo-600 text-white py-3 rounded-lg font-semibold hover:shadow-lg transform hover:-translate-y-1 transition-all duration-200"
              >
                Continuar para Síntese de Custos
              </button>
            </div>
          </div>
        )}

        {/* ETAPA 4: Síntese de Custos (apenas totais) */}
        {currentStep === 'costs' && calculatedBudget && (
          <div className="space-y-8">
            {/* Síntese por Rubrica - Apenas Totais */}
            <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-200">
              <h2 className="text-sm font-medium text-gray-800 mb-6 flex items-center">
                <Calculator className="w-6 h-6 mr-3 text-indigo-600" />
                Síntese de Custos por Rubrica
              </h2>
              <div className="overflow-hidden rounded-lg border border-gray-200">
                <table className="w-full">
                  <thead className="bg-gradient-to-r from-indigo-50 to-indigo-100">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-indigo-800">Rubrica</th>
                      <th className="px-4 py-3 text-right text-sm font-semibold text-indigo-800">Valor (R$)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {[
                      { label: 'Pessoal (PE)', value: calculatedBudget.resumo.totalPE },
                      { label: 'Material de Consumo (MC)', value: calculatedBudget.resumo.totalMC },
                      { label: 'Material Permanente (MP)', value: calculatedBudget.resumo.totalMP },
                      { label: 'Serviços de Terceiros (ST)', value: calculatedBudget.resumo.totalST },
                      { label: 'Viagens e Diárias (VD)', value: calculatedBudget.resumo.totalVD },
                      { label: 'Outros (OU)', value: calculatedBudget.resumo.totalOU }
                    ].map((item, idx) => (
                      <tr key={idx} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm text-gray-700">{item.label}</td>
                        <td className="px-4 py-3 text-sm text-gray-900 text-right font-medium">
                          {formatCurrency(item.value)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-gradient-to-r from-blue-100 to-blue-200">
                    <tr>
                      <td className="px-4 py-4 text-sm font-bold text-blue-800">CUSTO TOTAL PARCIAL</td>
                      <td className="px-4 py-4 text-sm font-bold text-blue-900 text-right">
                        {formatCurrency(calculatedBudget.resumo.total)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Custos Operacionais */}
            <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-200">
              <h3 className="text-xl font-bold text-gray-800 mb-6 flex items-center">
                <DollarSign className="w-6 h-6 mr-3 text-blue-600" />
                Custos Operacionais
              </h3>
              
              {/* Primeira Linha: Impostos Legais e Taxa de Incubação */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                {/* Impostos Legais */}
                <div>
                  <label className="block text-sm font-semibold text-red-700 mb-3">
                    Impostos Legais
                  </label>
                  <div className="relative bg-red-50 border-2 border-red-300 rounded-lg p-3">
                    <input
                      type="number"
                      step="0.01"
                      value={financialInputs.impostos}
                      onChange={(e) => setFinancialInputs({
                        ...financialInputs,
                        impostos: parseFloat(e.target.value) || 0
                      })}
                      className="w-full text-sm font-medium text-center bg-transparent border-none focus:outline-none focus:ring-0 text-gray-800"
                    />
                    <span className="absolute right-6 top-1/2 transform -translate-y-1/2 text-sm font-medium text-red-600">%</span>
                  </div>
                </div>

                {/* Taxa de Incubação/UFPR */}
                <div>
                  <label className="block text-sm font-semibold text-red-700 mb-3">
                    Taxa de Incubação/UFPR
                  </label>
                  <div className="relative bg-red-50 border-2 border-red-300 rounded-lg p-3">
                    <input
                      type="number"
                      step="0.01"
                      value={financialInputs.incubacao}
                      onChange={(e) => setFinancialInputs({
                        ...financialInputs,
                        incubacao: parseFloat(e.target.value) || 0
                      })}
                      className="w-full text-sm font-medium text-center bg-transparent border-none focus:outline-none focus:ring-0 text-gray-800"
                    />
                    <span className="absolute right-6 top-1/2 transform -translate-y-1/2 text-sm font-medium text-red-600">%</span>
                  </div>
                </div>
              </div>


              {/* Segunda Linha: Gross-ups calculados automaticamente */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                {/* Gross-up Impostos Legais */}
                <div>
                  <label className="block text-sm font-semibold text-orange-700 mb-3">
                    Gross-up Impostos Legais (%)
                  </label>
                  <div className="bg-orange-50 border-2 border-orange-400 rounded-lg p-3">
                    <div className="text-lg font-semibold text-center text-orange-700">
                      {(() => {
                        const t_impostos = financialInputs.impostos / 100;
                        const grossup_impostos = t_impostos < 1 ? (t_impostos / (1 - t_impostos)) * 100 : 0;
                        return grossup_impostos.toFixed(2);
                      })()}%
                    </div>
                  </div>
                </div>

                {/* Gross-up Taxa de Incubação */}
                <div>
                  <label className="block text-sm font-semibold text-orange-700 mb-3">
                    Gross-up Incubação (%)
                  </label>
                  <div className="bg-orange-50 border-2 border-orange-400 rounded-lg p-3">
                    <div className="text-lg font-semibold text-center text-orange-700">
                      {(() => {
                        const t_incubacao = financialInputs.incubacao / 100;
                        const grossup_incubacao = t_incubacao < 1 ? (t_incubacao / (1 - t_incubacao)) * 100 : 0;
                        return grossup_incubacao.toFixed(2);
                      })()}%
                    </div>
                  </div>
                </div>

                {/* Gross-up Composto Total */}
                <div>
                  <label className="block text-sm font-semibold text-orange-700 mb-3">
                    Gross-up Composto (%)
                  </label>
                  <div className="bg-orange-50 border-2 border-orange-400 rounded-lg p-3">
                    <div className="text-lg font-semibold text-center text-orange-700">
                      {(() => {
                        const t_impostos = financialInputs.impostos / 100;
                        const t_incubacao = financialInputs.incubacao / 100;
                        const soma_impostos = t_impostos + t_incubacao;
                        const grossup_composto = soma_impostos < 1 ? (soma_impostos / (1 - soma_impostos)) * 100 : 0;
                        return grossup_composto.toFixed(2);
                      })()}%
                    </div>
                  </div>
                </div>
              </div>

              {/* Terceira Linha: Fundo de Reserva, Fundo de Investimento e Margem de Lucro */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Fundo de Reserva */}
                <div>
                  <label className="block text-sm font-semibold text-blue-700 mb-3">
                    Fundo de Reserva
                  </label>
                  <div className="relative bg-blue-50 border-2 border-blue-300 rounded-lg p-3">
                    <input
                      type="number"
                      step="0.01"
                      value={financialInputs.reserva}
                      onChange={(e) => setFinancialInputs({
                        ...financialInputs,
                        reserva: parseFloat(e.target.value) || 0
                      })}
                      className="w-full text-sm font-medium text-center bg-transparent border-none focus:outline-none focus:ring-0 text-gray-800"
                    />
                    <span className="absolute right-6 top-1/2 transform -translate-y-1/2 text-sm font-medium text-blue-600">%</span>
                  </div>
                </div>

                {/* Fundo de Investimento */}
                <div>
                  <label className="block text-sm font-semibold text-blue-700 mb-3">
                    Fundo de Investimento
                  </label>
                  <div className="relative bg-blue-50 border-2 border-blue-300 rounded-lg p-3">
                    <input
                      type="number"
                      step="0.01"
                      value={financialInputs.investimentos}
                      onChange={(e) => setFinancialInputs({
                        ...financialInputs,
                        investimentos: parseFloat(e.target.value) || 0
                      })}
                      className="w-full text-sm font-medium text-center bg-transparent border-none focus:outline-none focus:ring-0 text-gray-800"
                    />
                    <span className="absolute right-6 top-1/2 transform -translate-y-1/2 text-sm font-medium text-blue-600">%</span>
                  </div>
                </div>

                {/* Margem de Lucro */}
                <div>
                  <label className="block text-sm font-semibold text-blue-700 mb-3">
                    Margem de Lucro
                  </label>
                  <div className="relative bg-blue-50 border-2 border-blue-300 rounded-lg p-3">
                    <input
                      type="number"
                      step="0.01"
                      value={financialInputs.lucro}
                      onChange={(e) => setFinancialInputs({
                        ...financialInputs,
                        lucro: parseFloat(e.target.value) || 0
                      })}
                      className="w-full text-sm font-medium text-center bg-transparent border-none focus:outline-none focus:ring-0 text-gray-800"
                    />
                    <span className="absolute right-6 top-1/2 transform -translate-y-1/2 text-sm font-medium text-blue-600">%</span>
                  </div>
                </div>
              </div>

              {validationError && (
                <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start">
                  <AlertTriangle className="w-5 h-5 text-red-600 mr-3 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-red-700">{validationError}</p>
                </div>
              )}
            </div>

            {/* Demonstrativo Final */}
            {finalBudget && !validationError && (
              <div className="bg-white rounded-2xl shadow-lg p-8 border border-gray-200">
                <h3 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
                  <FileText className="w-5 h-5 mr-3 text-indigo-600" />
                  Demonstrativo Final
                </h3>
                <div className="overflow-hidden rounded-lg border border-gray-200">
                  <table className="w-full">
                    <thead className="bg-gradient-to-r from-indigo-50 to-indigo-100">
                      <tr>
                        <th className="px-4 py-4 text-left text-base font-bold text-indigo-900">Descrição</th>
                        <th className="px-4 py-4 text-center text-base font-bold text-indigo-900">
                          <div>Valor</div>
                          <div>(R$)</div>
                        </th>
                        <th className="px-4 py-4 text-center text-base font-bold text-indigo-900">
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
                        <td className="px-4 py-4 text-base font-bold text-gray-900">Receita Líquida</td>
                        <td className="px-4 py-4 text-base font-bold text-gray-900 text-right">
                          {formatCurrency(finalBudget.receitaLiquida)}
                        </td>
                        <td className="px-4 py-4 text-base font-bold text-indigo-700 text-right">
                          {formatPercent(finalBudget.receitaLiquida / finalBudget.valorBruto)}
                        </td>
                      </tr>
                      <tr className="hover:bg-blue-50 border-t-2 border-blue-300">
                        <td className="px-4 py-4 text-base font-bold text-blue-900">SUBTOTAL</td>
                        <td className="px-4 py-4 text-base font-bold text-blue-900 text-right">
                          {formatCurrency(finalBudget.subtotalGeral)}
                        </td>
                        <td className="px-4 py-4 text-sm font-semibold text-blue-700 text-right">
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
                        <td className="px-4 py-4 text-base font-bold text-red-900">Impostos e Taxas Totais</td>
                        <td className="px-4 py-4 text-base font-bold text-red-900 text-right">
                          {formatCurrency(finalBudget.impostosTotais)}
                        </td>
                        <td className="px-4 py-4 text-sm font-semibold text-red-700 text-right">
                          {formatPercent(finalBudget.impostosTotais / finalBudget.valorBruto)}
                        </td>
                      </tr>
                    </tbody>
                    <tfoot className="bg-gradient-to-r from-blue-100 to-blue-200">
                      <tr>
                        <td className="px-4 py-4 text-base font-bold text-blue-900">CUSTO TOTAL FINAL</td>
                        <td className="px-4 py-4 text-base font-bold text-blue-900 text-right">
                          {formatCurrency(finalBudget.custoTotalFinal)}
                        </td>
                        <td className="px-4 py-4 text-base font-bold text-blue-900 text-right">100,00%</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}

            {/* Botões de ação */}
            <div className="flex flex-wrap gap-4 justify-center">
              <button
                onClick={() => setCurrentStep('details')}
                className="group flex items-center px-6 py-3 bg-gray-500 text-white rounded-xl shadow-lg hover:shadow-xl transform hover:-translate-y-1 transition-all duration-200 font-semibold"
              >
                Voltar ao Detalhamento
              </button>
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
                  setDetailedItems(null);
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
    </div>
  );
};

export default ATGCBudgetGenerator;
