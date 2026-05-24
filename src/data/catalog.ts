import type { RubricCode } from "@/lib/budget";

export type CatalogItem = {
  id: string;
  rubric: RubricCode;
  category: string;
  description: string;
  unit: string;
  unitPrice: number;
  /**
   * UID do criador no Supabase (catalog_items.created_by).
   * Undefined para itens do seed estático e versões antigas do app.
   * Usado pela UI para permitir que o dono edite o próprio item.
   * Autoridade final é a RLS na migration 004.
   */
  createdBy?: string;
};

export const CATALOG_ITEMS: CatalogItem[] = [
  {
    "id": "PE-1",
    "rubric": "PE",
    "category": "Doutora",
    "description": "Aline Horodesky - Coordenador - Campo",
    "unit": "mês",
    "unitPrice": 5940
  },
  {
    "id": "PE-2",
    "rubric": "PE",
    "category": "Técnica",
    "description": "Ana Helena Rohling - Auxiliar administrativo",
    "unit": "mês",
    "unitPrice": 13380
  },
  {
    "id": "PE-3",
    "rubric": "PE",
    "category": "Doutor",
    "description": "Antonio Ostrensky - Coordenador – Laboratório de Genética",
    "unit": "mês",
    "unitPrice": 16800
  },
  {
    "id": "PE-4",
    "rubric": "PE",
    "category": "Doutor",
    "description": "Marcio Roberto Pie - Coordenador de genética ambiental",
    "unit": "mês",
    "unitPrice": 5200
  },
  {
    "id": "PE-5",
    "rubric": "PE",
    "category": "Mestre",
    "description": "Otto Samuel Mader Neto - Coordenador Geral",
    "unit": "mês",
    "unitPrice": 5200
  },
  {
    "id": "PE-6",
    "rubric": "PE",
    "category": "Doutor",
    "description": "Giorgi Dal Pont - Pesquisador – Laboratório de Genética",
    "unit": "mês",
    "unitPrice": 5000
  },
  {
    "id": "PE-7",
    "rubric": "PE",
    "category": "Doutora",
    "description": "Nathieli Cozer - Pesquisador – Laboratório de Genética",
    "unit": "mês",
    "unitPrice": 5000
  },
  {
    "id": "PE-8",
    "rubric": "PE",
    "category": "Superior",
    "description": "Paula Stika - Pesquisadora – Laboratório de Genética",
    "unit": "mês",
    "unitPrice": 3100
  },
  {
    "id": "PE-9",
    "rubric": "PE",
    "category": "Mestre",
    "description": "Vilmar Biernaski - Campo",
    "unit": "mês",
    "unitPrice": 5000
  },
  {
    "id": "PE-10",
    "rubric": "PE",
    "category": "Doutor",
    "description": "Sandra Ludwig - Pesquisador – Laboratório de Genética",
    "unit": "mês",
    "unitPrice": 16800
  },
  {
    "id": "MC-1",
    "rubric": "MC",
    "category": "Combustível",
    "description": "Combustível para gerador",
    "unit": "L",
    "unitPrice": 6
  },
  {
    "id": "MC-2",
    "rubric": "MC",
    "category": "Descartáveis",
    "description": "Descartáveis (luva, seringas, microtubos, ponteiras, máscaras, papel toalha, filtros, placas, etc)",
    "unit": "conj",
    "unitPrice": 12000
  },
  {
    "id": "MC-3",
    "rubric": "MC",
    "category": "EPI",
    "description": "EPI",
    "unit": "un",
    "unitPrice": 4000
  },
  {
    "id": "MC-4",
    "rubric": "MC",
    "category": "Geral",
    "description": "Desinfecção",
    "unit": "un",
    "unitPrice": 5000
  },
  {
    "id": "MC-5",
    "rubric": "MC",
    "category": "Geral",
    "description": "Insumos de bioinformática",
    "unit": "un",
    "unitPrice": 25000
  },
  {
    "id": "MC-6",
    "rubric": "MC",
    "category": "Geral",
    "description": "Papel toalha",
    "unit": "fardo",
    "unitPrice": 50
  },
  {
    "id": "MC-7",
    "rubric": "MC",
    "category": "Geral (coleta)",
    "description": "Pipeta de pasteur",
    "unit": "pct 500",
    "unitPrice": 200
  },
  {
    "id": "MC-8",
    "rubric": "MC",
    "category": "Geral (coleta)",
    "description": "Frascos de coleta (500 ml)",
    "unit": "pct c/ 100",
    "unitPrice": 1.9
  },
  {
    "id": "MC-9",
    "rubric": "MC",
    "category": "Geral (coleta)",
    "description": "Luva",
    "unit": "cx",
    "unitPrice": 40
  },
  {
    "id": "MC-10",
    "rubric": "MC",
    "category": "Geral (coleta)",
    "description": "Membrana",
    "unit": "cx c/ 100",
    "unitPrice": 300
  },
  {
    "id": "MC-11",
    "rubric": "MC",
    "category": "Geral (coleta)",
    "description": "Pinças",
    "unit": "un",
    "unitPrice": 30
  },
  {
    "id": "MC-12",
    "rubric": "MC",
    "category": "Geral (coleta)",
    "description": "Alcool",
    "unit": "L",
    "unitPrice": 380
  },
  {
    "id": "MC-13",
    "rubric": "MC",
    "category": "Geral (coleta)",
    "description": "Caixa de armazenamento",
    "unit": "un",
    "unitPrice": 40
  },
  {
    "id": "MC-14",
    "rubric": "MC",
    "category": "Geral (coleta)",
    "description": "Caixa térmica",
    "unit": "un",
    "unitPrice": 150
  },
  {
    "id": "MC-15",
    "rubric": "MC",
    "category": "Geral (coleta)",
    "description": "Rack para microtubo",
    "unit": "un",
    "unitPrice": 30
  },
  {
    "id": "MC-16",
    "rubric": "MC",
    "category": "Geral (coleta)",
    "description": "Microtubos",
    "unit": "pct c/ 500",
    "unitPrice": 120
  },
  {
    "id": "MC-17",
    "rubric": "MC",
    "category": "Geral (coleta)",
    "description": "Frasco de spray",
    "unit": "un",
    "unitPrice": 10
  },
  {
    "id": "MC-18",
    "rubric": "MC",
    "category": "Geral (coleta)",
    "description": "Sacos plásticos",
    "unit": "pct c/ 100",
    "unitPrice": 150
  },
  {
    "id": "MC-19",
    "rubric": "MC",
    "category": "Geral (coleta)",
    "description": "Caneta permanente",
    "unit": "un",
    "unitPrice": 17
  },
  {
    "id": "MC-20",
    "rubric": "MC",
    "category": "Geral (coleta)",
    "description": "Hipoclorito",
    "unit": "galão 5 l",
    "unitPrice": 20
  },
  {
    "id": "MC-21",
    "rubric": "MC",
    "category": "Geral (coleta)",
    "description": "Galão 5L",
    "unit": "un",
    "unitPrice": 15
  },
  {
    "id": "MC-22",
    "rubric": "MC",
    "category": "Instrumental",
    "description": "Tesouras",
    "unit": "un",
    "unitPrice": 10
  },
  {
    "id": "MC-23",
    "rubric": "MC",
    "category": "Instrumental",
    "description": "Pinças",
    "unit": "un",
    "unitPrice": 40
  },
  {
    "id": "MC-24",
    "rubric": "MC",
    "category": "Iscas para moscas",
    "description": "Iscas para moscas",
    "unit": "un",
    "unitPrice": 300
  },
  {
    "id": "MC-25",
    "rubric": "MC",
    "category": "Material de escritório",
    "description": "Material de escritório",
    "unit": "conj",
    "unitPrice": 3000
  },
  {
    "id": "MC-26",
    "rubric": "MC",
    "category": "Material de informática",
    "description": "Material de informática",
    "unit": "Vários",
    "unitPrice": 1000
  },
  {
    "id": "MC-27",
    "rubric": "MC",
    "category": "Material de limpeza",
    "description": "Material de limpeza",
    "unit": "Vários",
    "unitPrice": 3500
  },
  {
    "id": "MC-28",
    "rubric": "MC",
    "category": "Material descartável",
    "description": "Microtubos",
    "unit": "un",
    "unitPrice": 120
  },
  {
    "id": "MC-29",
    "rubric": "MC",
    "category": "Material descartável",
    "description": "Rack para microtubo",
    "unit": "un",
    "unitPrice": 40
  },
  {
    "id": "MC-30",
    "rubric": "MC",
    "category": "Material descartável",
    "description": "Caixa térmica",
    "unit": "un",
    "unitPrice": 80
  },
  {
    "id": "MC-31",
    "rubric": "MC",
    "category": "Material para manutenção de animais",
    "description": "Material para manutenção de animais",
    "unit": "conj",
    "unitPrice": 4000
  },
  {
    "id": "MC-32",
    "rubric": "MC",
    "category": "Material plástico",
    "description": "Balde",
    "unit": "un",
    "unitPrice": 50
  },
  {
    "id": "MC-33",
    "rubric": "MC",
    "category": "Peixes",
    "description": "Peixes para experimentos",
    "unit": "unid",
    "unitPrice": 1.8
  },
  {
    "id": "MC-34",
    "rubric": "MC",
    "category": "Químicos e reagentes",
    "description": "Kits Bioanalyzer",
    "unit": "un",
    "unitPrice": 17
  },
  {
    "id": "MC-35",
    "rubric": "MC",
    "category": "Químicos e reagentes",
    "description": "Formol",
    "unit": "litro",
    "unitPrice": 20
  },
  {
    "id": "MC-36",
    "rubric": "MC",
    "category": "Químicos e reagentes",
    "description": "Álcool etílico",
    "unit": "litro",
    "unitPrice": 130
  },
  {
    "id": "MC-37",
    "rubric": "MC",
    "category": "Químicos e reagentes",
    "description": "Reagentes e químicos - Outros",
    "unit": "conj",
    "unitPrice": 100000
  },
  {
    "id": "MC-38",
    "rubric": "MC",
    "category": "Químicos e reagentes (Bioanalyzer)",
    "description": "Kits DNA",
    "unit": "un",
    "unitPrice": 6000
  },
  {
    "id": "MC-39",
    "rubric": "MC",
    "category": "Químicos e reagentes (Geral)",
    "description": "Reagentes",
    "unit": "un",
    "unitPrice": 150000
  },
  {
    "id": "MC-40",
    "rubric": "MC",
    "category": "Químicos e reagentes (Sanger)",
    "description": "POP 7",
    "unit": "un",
    "unitPrice": 1750
  },
  {
    "id": "MC-41",
    "rubric": "MC",
    "category": "Químicos e reagentes (Sanger)",
    "description": "PHIX",
    "unit": "un",
    "unitPrice": 3000
  },
  {
    "id": "MC-42",
    "rubric": "MC",
    "category": "Químicos e reagentes (Sanger)",
    "description": "Hi-Di™ Formamide for 3500 Dx/3500xl Dx Genetic Analyzers (CE-IVD)",
    "unit": "un",
    "unitPrice": 250
  },
  {
    "id": "MC-43",
    "rubric": "MC",
    "category": "Químicos e reagentes (Sanger)",
    "description": "Placa de sequenciamento",
    "unit": "cx",
    "unitPrice": 620
  },
  {
    "id": "MC-44",
    "rubric": "MC",
    "category": "Químicos e reagentes (Sequenciamento)",
    "description": "Sequenciamento experimentos",
    "unit": "un",
    "unitPrice": 89000
  },
  {
    "id": "MC-45",
    "rubric": "MC",
    "category": "Químicos e reagentes (Sequenciamento)",
    "description": "Sequenciamento monitoramento",
    "unit": "un",
    "unitPrice": 545000
  },
  {
    "id": "MC-46",
    "rubric": "MC",
    "category": "Redes",
    "description": "Redes de espera",
    "unit": "un",
    "unitPrice": 60
  },
  {
    "id": "MC-47",
    "rubric": "MC",
    "category": "Redes",
    "description": "Tarrafa",
    "unit": "un",
    "unitPrice": 600
  },
  {
    "id": "MC-48",
    "rubric": "MC",
    "category": "Vidrarias",
    "description": "Vidrarias",
    "unit": "conj",
    "unitPrice": 5000
  },
  {
    "id": "MP-1",
    "rubric": "MP",
    "category": "Armadilhas",
    "description": "Armadilhas para moscas",
    "unit": "un",
    "unitPrice": 150
  },
  {
    "id": "MP-2",
    "rubric": "MP",
    "category": "Dados",
    "description": "Leitor de qr code",
    "unit": "un",
    "unitPrice": 500
  },
  {
    "id": "MP-3",
    "rubric": "MP",
    "category": "Dados",
    "description": "Impressora de etiquetas",
    "unit": "un",
    "unitPrice": 1500
  },
  {
    "id": "MP-4",
    "rubric": "MP",
    "category": "EPI",
    "description": "EPI",
    "unit": "un",
    "unitPrice": 3000
  },
  {
    "id": "MP-5",
    "rubric": "MP",
    "category": "Equipamento de campo",
    "description": "pHmetro de campo",
    "unit": "un",
    "unitPrice": 800
  },
  {
    "id": "MP-6",
    "rubric": "MP",
    "category": "Equipamento de campo",
    "description": "Oximetro",
    "unit": "un",
    "unitPrice": 8000
  },
  {
    "id": "MP-7",
    "rubric": "MP",
    "category": "Equipamento de campo",
    "description": "Condutivímetro",
    "unit": "un",
    "unitPrice": 800
  },
  {
    "id": "MP-8",
    "rubric": "MP",
    "category": "Equipamento de campo",
    "description": "Turbidímetro",
    "unit": "un",
    "unitPrice": 2500
  },
  {
    "id": "MP-9",
    "rubric": "MP",
    "category": "Equipamento de campo",
    "description": "Bomba a vácuo/carregador/bateria",
    "unit": "un",
    "unitPrice": 7500
  },
  {
    "id": "MP-10",
    "rubric": "MP",
    "category": "Equipamento de campo",
    "description": "Sistema de filtração",
    "unit": "un",
    "unitPrice": 2690
  },
  {
    "id": "MP-11",
    "rubric": "MP",
    "category": "Equipamento de campo",
    "description": "Mesa dobrável",
    "unit": "un",
    "unitPrice": 500
  },
  {
    "id": "MP-12",
    "rubric": "MP",
    "category": "Informática",
    "description": "Computador desktop",
    "unit": "un",
    "unitPrice": 9000
  },
  {
    "id": "MP-13",
    "rubric": "MP",
    "category": "Informática",
    "description": "SSD",
    "unit": "un",
    "unitPrice": 1250
  },
  {
    "id": "MP-14",
    "rubric": "MP",
    "category": "Informática",
    "description": "Impressora",
    "unit": "un",
    "unitPrice": 1500
  },
  {
    "id": "MP-15",
    "rubric": "MP",
    "category": "Informática",
    "description": "Monitor de 24 pol",
    "unit": "un",
    "unitPrice": 1500
  },
  {
    "id": "MP-16",
    "rubric": "MP",
    "category": "Manutenção dos animais",
    "description": "Estruturas para manutenção dos animais no laboratório",
    "unit": "un",
    "unitPrice": 6000
  },
  {
    "id": "MP-17",
    "rubric": "MP",
    "category": "Midia",
    "description": "Câmera Gopro",
    "unit": "un",
    "unitPrice": 3500
  },
  {
    "id": "MP-18",
    "rubric": "MP",
    "category": "Midia",
    "description": "Dji Osmo Pocket",
    "unit": "un",
    "unitPrice": 2200
  },
  {
    "id": "ST-1",
    "rubric": "ST",
    "category": "Assistente administrativo",
    "description": "Assistente administrativo",
    "unit": "Mensalidade",
    "unitPrice": 2500
  },
  {
    "id": "ST-2",
    "rubric": "ST",
    "category": "Certificação",
    "description": "Certificação",
    "unit": "anual",
    "unitPrice": 3500
  },
  {
    "id": "ST-3",
    "rubric": "ST",
    "category": "Assistência contábil",
    "description": "Contador",
    "unit": "Mensalidade",
    "unitPrice": 700
  },
  {
    "id": "ST-4",
    "rubric": "ST",
    "category": "Serviços de eletricista",
    "description": "Instalação de sistema UV",
    "unit": "un",
    "unitPrice": 12000
  },
  {
    "id": "ST-5",
    "rubric": "ST",
    "category": "Envio de amostras",
    "description": "Envio de amostras",
    "unit": "conj",
    "unitPrice": 400
  },
  {
    "id": "ST-6",
    "rubric": "ST",
    "category": "Manutenção de veículo",
    "description": "Manutenção de veículo",
    "unit": "anual",
    "unitPrice": 3800
  },
  {
    "id": "ST-7",
    "rubric": "ST",
    "category": "Manutenção site",
    "description": "Manutenção site",
    "unit": "anual",
    "unitPrice": 3500
  },
  {
    "id": "ST-8",
    "rubric": "ST",
    "category": "Seguro",
    "description": "Seguro do laboratório",
    "unit": "Anuidade",
    "unitPrice": 6000
  },
  {
    "id": "ST-9",
    "rubric": "ST",
    "category": "Seguro",
    "description": "Seguro Duster",
    "unit": "Anuidade",
    "unitPrice": 3000
  },
  {
    "id": "ST-10",
    "rubric": "ST",
    "category": "Seguro",
    "description": "Seguro",
    "unit": "Seguro de vida",
    "unitPrice": 80
  },
  {
    "id": "ST-11",
    "rubric": "ST",
    "category": "Sequenciamento de DNA",
    "description": "Sequenciamento Illumina monitoramento",
    "unit": "conj",
    "unitPrice": 500
  },
  {
    "id": "ST-12",
    "rubric": "ST",
    "category": "Sequenciamento de DNA",
    "description": "Sequenciamento Illumina experimentos",
    "unit": "conj",
    "unitPrice": 250
  },
  {
    "id": "ST-13",
    "rubric": "ST",
    "category": "Taxa de inscrição em eventos científicos",
    "description": "Taxa de inscrição em eventos científicos",
    "unit": "un",
    "unitPrice": 1500
  },
  {
    "id": "ST-14",
    "rubric": "ST",
    "category": "Taxas",
    "description": "Taxa fixa Inovação/UFPR",
    "unit": "Mensalidade",
    "unitPrice": 450
  },
  {
    "id": "ST-15",
    "rubric": "ST",
    "category": "Troca de filtros sistema de filtragem de água ultrapura",
    "description": "Troca de filtros sistema de filtragem de água ultrapura",
    "unit": "conj",
    "unitPrice": 7000
  },
  {
    "id": "ST-16",
    "rubric": "ST",
    "category": "Vinícius Abilhoa",
    "description": "Identificação sistemática+",
    "unit": "un",
    "unitPrice": 5000
  },
  {
    "id": "ST-17",
    "rubric": "ST",
    "category": "Transporte",
    "description": "Envio de material",
    "unit": "un",
    "unitPrice": 2200
  },
  {
    "id": "ST-18",
    "rubric": "ST",
    "category": "Coleta",
    "description": "Locação de embarcação",
    "unit": "un",
    "unitPrice": 500
  },
  {
    "id": "VD-1",
    "rubric": "VD",
    "category": "Alimentação",
    "description": "Alimentação",
    "unit": "refeições",
    "unitPrice": 130
  },
  {
    "id": "VD-2",
    "rubric": "VD",
    "category": "Hospedagem",
    "description": "Hospedagem",
    "unit": "diárias de hotel",
    "unitPrice": 250
  },
  {
    "id": "VD-3",
    "rubric": "VD",
    "category": "Deslocamento",
    "description": "Combustível",
    "unit": "L",
    "unitPrice": 7.2
  },
  {
    "id": "VD-4",
    "rubric": "VD",
    "category": "Outros",
    "description": "Seguro viagem",
    "unit": "diárias",
    "unitPrice": 15
  },
  {
    "id": "VD-5",
    "rubric": "VD",
    "category": "Deslocamento",
    "description": "Aluguel de veículo + taxa de limpeza + seguro",
    "unit": "diárias",
    "unitPrice": 390
  },
  {
    "id": "VD-6",
    "rubric": "VD",
    "category": "Deslocamento",
    "description": "Pedágio",
    "unit": "un",
    "unitPrice": 25
  }
];
