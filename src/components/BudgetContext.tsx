"use client";

import React, { createContext, useContext, useState, useEffect, useMemo, ChangeEvent } from "react";
import { CATALOG_ITEMS, CatalogItem } from "@/data/catalog";
import {
  BudgetInfo,
  BudgetItem,
  BudgetRates,
  BudgetStatus,
  RubricCode,
  calculateBudget,
  defaultBudgetInfo,
  defaultRates,
  itemTotal,
} from "@/lib/budget";
import { getBrowserSupabaseClient } from "@/lib/supabase";
import { parseBudgetSpreadsheet } from "@/lib/spreadsheet";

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

export type ActiveModule = RubricCode | "SAVED" | "PARAMETERS" | "FUNDS" | "CATALOG" | "SETTINGS";

type BudgetContextType = {
  user: any | null;
  authLoading: boolean;
  activeModule: ActiveModule;
  setActiveModule: (module: ActiveModule) => void;
  info: BudgetInfo;
  setInfo: React.Dispatch<React.SetStateAction<BudgetInfo>>;
  rates: BudgetRates;
  setRates: React.Dispatch<React.SetStateAction<BudgetRates>>;
  items: BudgetItem[];
  setItems: React.Dispatch<React.SetStateAction<BudgetItem[]>>;
  catalog: CatalogItem[];
  setCatalog: React.Dispatch<React.SetStateAction<CatalogItem[]>>;
  travelInputs: TravelInputs;
  setTravelInputs: React.Dispatch<React.SetStateAction<TravelInputs>>;
  currentBudgetId: string | null;
  setCurrentBudgetId: (id: string | null) => void;
  savedBudgets: SavedBudget[];
  setSavedBudgets: React.Dispatch<React.SetStateAction<SavedBudget[]>>;
  fundTracking: FundTracking[];
  setFundTracking: React.Dispatch<React.SetStateAction<FundTracking[]>>;
  syncing: boolean;
  toasts: ToastMessage[];
  addToast: (text: string, type: ToastMessage["type"]) => void;
  removeToast: (id: string) => void;
  
  // Custom Modals
  confirmConfig: { open: boolean; title: string; message: string; onConfirm: () => void } | null;
  askConfirmation: (title: string, message: string, onConfirm: () => void) => void;
  closeConfirmation: () => void;

  // Actions
  calculation: ReturnType<typeof calculateBudget>;
  handleNewBudget: () => void;
  saveLocalDraft: (msg?: string) => Promise<void>;
  loadSavedBudget: (saved: SavedBudget) => void;
  deleteSavedBudget: (id: string) => Promise<void>;
  duplicateBudget: (saved: SavedBudget) => Promise<void>;
  createNewVersion: (saved: SavedBudget) => Promise<void>;
  updateBudgetStatusAndAutoSave: (id: string, status: BudgetStatus) => Promise<void>;
  updateBudgetDateAndAutoSave: (id: string, date: string) => Promise<void>;
  updateFundTracking: (budgetId: string, patch: Partial<FundTracking>) => void;
  handleImport: (event: ChangeEvent<HTMLInputElement>) => Promise<void>;
  
  // Catalog actions
  addCustomCatalogItem: (rubric: RubricCode) => Promise<void>;
  updateCatalogItem: (id: string, patch: Partial<CatalogItem>) => Promise<void>;
  deleteCatalogItem: (id: string) => Promise<void>;
  includeCatalogItem: (catalogItem: CatalogItem, checked: boolean) => void;
  findBudgetItem: (catalogItemId: string) => BudgetItem | undefined;
  selectAllActiveCatalog: (rubric: RubricCode) => void;
  deselectAllActiveCatalog: (rubric: RubricCode) => void;
  updateBudgetItem: (id: string, patch: Partial<BudgetItem>) => void;
  togglePersonnelMonth: (item: BudgetItem, month: number) => void;
  setAllPersonnelMonths: (item: BudgetItem, checked: boolean) => void;

  // Auth actions
  signOut: () => Promise<void>;
  generateAutoNumber: () => string;
};

const STORAGE_KEY = "atgc-budget-draft-v4";
const SAVED_BUDGETS_KEY = "atgc-saved-budgets-v1";
const FUND_TRACKING_KEY = "atgc-fund-tracking-v1";

const defaultTravelInputs: TravelInputs = {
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

const BudgetContext = createContext<BudgetContextType | undefined>(undefined);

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

export function BudgetProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeModule, setActiveModule] = useState<ActiveModule>("PE");
  const [syncing, setSyncing] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmConfig, setConfirmConfig] = useState<BudgetContextType["confirmConfig"]>(null);

  // Core Edit States
  const [info, setInfo] = useState<BudgetInfo>(defaultBudgetInfo);
  const [rates, setRates] = useState<BudgetRates>(defaultRates);
  const [items, setItems] = useState<BudgetItem[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>(CATALOG_ITEMS);
  const [travelInputs, setTravelInputs] = useState<TravelInputs>(defaultTravelInputs);
  const [currentBudgetId, setCurrentBudgetId] = useState<string | null>(null);
  
  // Secondary collections
  const [savedBudgets, setSavedBudgets] = useState<SavedBudget[]>([]);
  const [fundTracking, setFundTracking] = useState<FundTracking[]>([]);

  // Calculo automático
  const calculation = useMemo(() => calculateBudget(items, rates), [items, rates]);

  // Toast Helpers
  const addToast = (text: string, type: ToastMessage["type"]) => {
    const id = crypto.randomUUID();
    setToasts((curr) => [...curr, { id, text, type }]);
    setTimeout(() => removeToast(id), 4000);
  };

  const removeToast = (id: string) => {
    setToasts((curr) => curr.filter((t) => t.id !== id));
  };

  // Custom Confirmation Modals
  const askConfirmation = (title: string, message: string, onConfirm: () => void) => {
    setConfirmConfig({ open: true, title, message, onConfirm: () => {
      onConfirm();
      setConfirmConfig(null);
    }});
  };

  const closeConfirmation = () => setConfirmConfig(null);

  // Geração Automática de Código Sequencial
  const generateAutoNumber = (): string => {
    const currentYear = new Date().getFullYear();
    const prefix = `ORC-${currentYear}-`;
    
    // Filtra orçamentos do ano atual
    const yearBudgets = savedBudgets.filter((b) => b.info.number && b.info.number.startsWith(prefix));
    
    let maxSeq = 0;
    yearBudgets.forEach((b) => {
      const parts = b.info.number.split("-");
      if (parts.length === 3) {
        const seq = parseInt(parts[2], 10);
        if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
      }
    });

    const nextSeq = String(maxSeq + 1).padStart(3, "0");
    return `${prefix}${nextSeq}`;
  };

  // 1. Ouvir estado de autenticação
  useEffect(() => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  // 2. Carregar rascunho rápido local e coleções
  useEffect(() => {
    if (typeof window === "undefined") return;
    
    const draftRaw = localStorage.getItem(STORAGE_KEY);
    if (draftRaw) {
      try {
        const parsed = JSON.parse(draftRaw);
        if (parsed.info) setInfo(normalizeBudgetInfo(parsed.info));
        if (parsed.rates) setRates(parsed.rates);
        if (parsed.items) setItems(parsed.items);
        if (parsed.travelInputs) setTravelInputs(normalizeTravelInputs(parsed.travelInputs));
      } catch (err) {
        console.error("Erro ao ler rascunho do localStorage:", err);
      }
    }

    const savedRaw = localStorage.getItem(SAVED_BUDGETS_KEY);
    if (savedRaw) {
      try {
        setSavedBudgets(JSON.parse(savedRaw));
      } catch (e) {
        console.error(e);
      }
    }

    const fundsRaw = localStorage.getItem(FUND_TRACKING_KEY);
    if (fundsRaw) {
      try {
        setFundTracking(JSON.parse(fundsRaw));
      } catch (e) {
        console.error(e);
      }
    }
  }, []);

  // 3. Sincronizar catálogo e orçamentos do Supabase se o usuário estiver logado
  useEffect(() => {
    if (!user) return;
    
    async function loadCatalogAndBudgets() {
      const supabase = getBrowserSupabaseClient();
      if (!supabase) return;

      setSyncing(true);

      // A. Carregar Catálogo
      const { data: catData, error: catError } = await supabase
        .from("catalog_items")
        .select("*")
        .eq("active", true)
        .order("rubric", { ascending: true });

      if (catError) {
        console.error("Erro ao carregar catálogo do Supabase:", catError.message || catError, { details: catError.details, hint: catError.hint, code: catError.code });
        addToast(`Erro ao carregar catálogo da nuvem: ${catError.message || ""}`, "error");
      } else if (catData && catData.length > 0) {
        const loadedCatalog: CatalogItem[] = catData.map((item) => ({
          id: item.id,
          rubric: item.rubric as RubricCode,
          category: item.category,
          description: item.description,
          unit: item.unit,
          unitPrice: Number(item.unit_price) || 0,
        }));
        setCatalog(loadedCatalog);
      } else {
        // Se a tabela de catálogo estiver vazia no banco de dados, faz o seed inicial
        addToast("Populando catálogo inicial no banco de dados...", "info");
        const payload = CATALOG_ITEMS.map((item) => ({
          id: item.id,
          rubric: item.rubric,
          category: item.category,
          description: item.description,
          unit: item.unit,
          unit_price: item.unitPrice,
          active: true,
          created_by: user.id,
        }));

        const { error: seedError } = await supabase.from("catalog_items").insert(payload);
        if (seedError) {
          console.error("Erro ao semear catálogo no banco:", seedError.message || seedError, { details: seedError.details, hint: seedError.hint, code: seedError.code });
        } else {
          addToast("Catálogo inicial semeado com sucesso!", "success");
        }
      }

      // B. Carregar Orçamentos do Usuário
      const { data: budgetsData, error: budgetsError } = await supabase
        .from("budgets")
        .select("*")
        .order("updated_at", { ascending: false });

      if (budgetsError) {
        console.error("Erro ao carregar orçamentos:", budgetsError.message || budgetsError, { details: budgetsError.details, hint: budgetsError.hint, code: budgetsError.code });
        addToast(`Erro ao carregar orçamentos da nuvem: ${budgetsError.message || ""}`, "error");
      } else if (budgetsData) {
        const cloudBudgets: SavedBudget[] = budgetsData.map((record) => ({
          id: record.id,
          info: {
            number: record.number || "",
            projectName: record.project_name || "",
            client: record.client || "",
            coordinator: record.coordinator || "",
            owner: record.owner_name || "",
            notes: record.notes || "",
            status: record.status as BudgetStatus,
            projectMonths: (record.rates?.projectMonths as number) || 12,
          },
          rates: (record.rates as BudgetRates) || defaultRates,
          items: (record.items as BudgetItem[]) || [],
          catalog: CATALOG_ITEMS,
          travelInputs: defaultTravelInputs,
          savedAt: record.updated_at,
          status: record.status as BudgetStatus,
          statusConfirmedAt: record.updated_at ? record.updated_at.slice(0, 10) : "",
          calculationTotal: (record.calculation?.grossTotal as number) || 0,
        }));

        setSavedBudgets((currentLocal) => {
          const mergedMap = new Map<string, SavedBudget>();
          cloudBudgets.forEach((b) => mergedMap.set(b.id, b));
          currentLocal.forEach((b) => {
            const existing = mergedMap.get(b.id);
            if (!existing || new Date(b.savedAt) > new Date(existing.savedAt)) {
              mergedMap.set(b.id, b);
            }
          });
          const mergedList = Array.from(mergedMap.values());
          localStorage.setItem(SAVED_BUDGETS_KEY, JSON.stringify(mergedList));
          return mergedList;
        });
      }

      setSyncing(false);
    }

    loadCatalogAndBudgets();
  }, [user]);

  // 4. Salvar Auto-Rascunho Local sempre que editar
  useEffect(() => {
    if (!user) return;
    const draft = { info: normalizeBudgetInfo(info), rates, items, catalog, travelInputs };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  }, [info, rates, items, catalog, travelInputs, user]);

  // 5. Salvar Fundos no localStorage
  useEffect(() => {
    localStorage.setItem(FUND_TRACKING_KEY, JSON.stringify(fundTracking));
  }, [fundTracking]);

  // Escuta inputs de viagem para recalculação de quantitativos baseados nas categorias estruturadas
  useEffect(() => {
    setItems((current) =>
      current.map((item) => {
        if (item.rubric !== "VD" || !item.autoQuantity) return item;
        return { ...item, quantity: calculateTravelQuantity(item, travelInputs) };
      })
    );
  }, [travelInputs]);

  // Cálculo de quantitativos operacionais de viagem baseados em categorias estruturadas
  function calculateTravelQuantity(item: BudgetItem, inputs: TravelInputs) {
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

  // Sincronizar Orçamento com Nuvem (Supabase)
  async function syncBudgetToCloud(saved: SavedBudget) {
    const supabase = getBrowserSupabaseClient();
    if (!supabase || !user) return;

    try {
      const payload = {
        id: saved.id,
        number: saved.info.number,
        project_name: saved.info.projectName,
        client: saved.info.client,
        coordinator: saved.info.coordinator,
        owner_name: saved.info.owner,
        notes: saved.info.notes,
        status: saved.status,
        rates: {
          ...saved.rates,
          projectMonths: saved.info.projectMonths,
        },
        items: saved.items,
        calculation: {
          subtotal: saved.calculationTotal,
          grossTotal: saved.calculationTotal,
        },
        created_by: user.id,
      };

      const { error } = await supabase
        .from("budgets")
        .upsert(payload, { onConflict: "id" });

      if (error) {
        console.error("Erro ao salvar orçamento no Supabase:", error.message || error, { details: error.details, hint: error.hint, code: error.code });
        addToast(`Falha na sincronização em nuvem: ${error.message || ""}`, "error");
      }
    } catch (err) {
      console.error("Falha ao comunicar com Supabase:", err);
    }
  }

  async function deleteBudgetFromCloud(id: string) {
    const supabase = getBrowserSupabaseClient();
    if (!supabase || !user) return;
    try {
      await supabase.from("budgets").delete().eq("id", id);
    } catch (err) {
      console.error("Erro ao apagar orçamento da nuvem:", err);
    }
  }

  // AÇÕES OPERACIONAIS DO WORKSPACE

  function handleNewBudget() {
    resetWorkspace();
    const newNum = generateAutoNumber();
    setInfo({ ...defaultBudgetInfo, number: newNum });
    addToast(`Novo orçamento iniciado (${newNum}).`, "info");
  }

  function resetWorkspace() {
    setInfo({ ...defaultBudgetInfo });
    setRates(defaultRates);
    setItems([]);
    setTravelInputs(defaultTravelInputs);
    setCurrentBudgetId(null);
    setActiveModule("PE");
  }

  async function saveLocalDraft(successMessage = "Orçamento salvo com sucesso.") {
    if (!user) {
      addToast("Usuário não autenticado.", "error");
      return;
    }

    setSyncing(true);
    const normalizedInfo = normalizeBudgetInfo(info);
    
    // Se o orçamento não tiver número, gera automaticamente
    if (!normalizedInfo.number.trim()) {
      normalizedInfo.number = generateAutoNumber();
      setInfo(normalizedInfo);
    }

    const id = currentBudgetId || crypto.randomUUID();
    const existing = savedBudgets.find((b) => b.id === id);

    const draft: SavedBudget = {
      id,
      info: normalizedInfo,
      rates,
      items,
      catalog,
      travelInputs,
      savedAt: new Date().toISOString(),
      status: normalizedInfo.status,
      statusConfirmedAt: existing?.statusConfirmedAt,
      calculationTotal: calculation.grossTotal,
    };

    const next = [draft, ...savedBudgets.filter((b) => b.id !== id)].slice(0, 50);
    setCurrentBudgetId(id);
    setSavedBudgets(next);
    localStorage.setItem(SAVED_BUDGETS_KEY, JSON.stringify(next));

    await syncBudgetToCloud(draft);
    setSyncing(false);
    addToast(successMessage, "success");
  }

  function loadSavedBudget(saved: SavedBudget) {
    setInfo(normalizeBudgetInfo({ ...defaultBudgetInfo, ...saved.info, status: saved.status ?? saved.info.status }));
    setRates(saved.rates ?? defaultRates);
    setItems(saved.items ?? []);
    setTravelInputs(normalizeTravelInputs(saved.travelInputs));
    setCurrentBudgetId(saved.id);
    setActiveModule("PE");
    addToast(`Orçamento ${saved.info.number || "sem número"} carregado.`, "success");
  }

  async function deleteSavedBudget(id: string) {
    setSavedBudgets((curr) => {
      const next = curr.filter((b) => b.id !== id);
      localStorage.setItem(SAVED_BUDGETS_KEY, JSON.stringify(next));
      return next;
    });
    setFundTracking((curr) => curr.filter((f) => f.budgetId !== id));
    
    await deleteBudgetFromCloud(id);
    if (currentBudgetId === id) {
      resetWorkspace();
    }
    addToast("Orçamento excluído permanentemente.", "success");
  }

  // Duplicar orçamento
  async function duplicateBudget(saved: SavedBudget) {
    setSyncing(true);
    const newId = crypto.randomUUID();
    const cleanNum = generateAutoNumber();
    
    const duplicated: SavedBudget = {
      ...saved,
      id: newId,
      info: {
        ...saved.info,
        number: cleanNum,
        projectName: `${saved.info.projectName} (Cópia)`,
        status: "em_preparacao",
      },
      status: "em_preparacao",
      savedAt: new Date().toISOString(),
      statusConfirmedAt: undefined,
    };

    setSavedBudgets((curr) => {
      const next = [duplicated, ...curr];
      localStorage.setItem(SAVED_BUDGETS_KEY, JSON.stringify(next));
      return next;
    });

    await syncBudgetToCloud(duplicated);
    setSyncing(false);
    addToast(`Orçamento duplicado com sucesso! Código: ${cleanNum}`, "success");
  }

  // Versionamento
  async function createNewVersion(saved: SavedBudget) {
    setSyncing(true);
    const nextId = crypto.randomUUID();
    const matches = (saved.info.number || "").match(/^(.*)-V(\d+)$/);
    let baseNum = saved.info.number;
    let nextVersionNum = 2;
    
    if (matches) {
      baseNum = matches[1];
      nextVersionNum = parseInt(matches[2], 10) + 1;
    }

    const versionedNum = `${baseNum}-V${nextVersionNum}`;

    const versioned: SavedBudget = {
      ...saved,
      id: nextId,
      info: {
        ...saved.info,
        number: versionedNum,
        notes: `${saved.info.notes}\n[Versão criada a partir de ${saved.info.number}]`,
      },
      savedAt: new Date().toISOString(),
      parentVersionId: saved.id,
    };

    setSavedBudgets((curr) => {
      const next = [versioned, ...curr];
      localStorage.setItem(SAVED_BUDGETS_KEY, JSON.stringify(next));
      return next;
    });

    await syncBudgetToCloud(versioned);
    setSyncing(false);
    addToast(`Versão ${versionedNum} criada com sucesso!`, "success");
  }

  async function updateBudgetStatusAndAutoSave(id: string, status: BudgetStatus) {
    setSavedBudgets((curr) => {
      const next = curr.map((b) => {
        if (b.id !== id) return b;
        const updated = {
          ...b,
          status,
          info: { ...b.info, status },
          savedAt: new Date().toISOString(),
        };
        syncBudgetToCloud(updated);
        return updated;
      });
      localStorage.setItem(SAVED_BUDGETS_KEY, JSON.stringify(next));
      return next;
    });

    if (currentBudgetId === id) {
      setInfo((curr) => ({ ...curr, status }));
    }
    addToast("Status do orçamento atualizado.", "success");
  }

  async function updateBudgetDateAndAutoSave(id: string, date: string) {
    setSavedBudgets((curr) => {
      const next = curr.map((b) => {
        if (b.id !== id) return b;
        const updated = {
          ...b,
          statusConfirmedAt: date,
          savedAt: new Date().toISOString(),
        };
        syncBudgetToCloud(updated);
        return updated;
      });
      localStorage.setItem(SAVED_BUDGETS_KEY, JSON.stringify(next));
      return next;
    });
    addToast("Data de confirmação atualizada.", "success");
  }

  function updateFundTracking(budgetId: string, patch: Partial<FundTracking>) {
    setFundTracking((curr) => {
      const existing = curr.find((t) => t.budgetId === budgetId) ?? {
        budgetId,
        paidAmount: 0,
        legalTaxesPaid: 0,
        incubationPaid: 0,
        reserveSpent: 0,
        investmentSpent: 0,
      };
      const nextTracking = { ...existing, ...patch };
      return [nextTracking, ...curr.filter((t) => t.budgetId !== budgetId)];
    });
    addToast("Lançamento financeiro atualizado.", "success");
  }

  async function handleImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const imported = await parseBudgetSpreadsheet(file);
      setItems((curr) => [...curr, ...imported]);
      addToast(`${imported.length} itens importados de ${file.name}.`, "success");
    } catch (err) {
      console.error(err);
      addToast("Erro ao importar planilha. Verifique a formatação.", "error");
    }
    event.target.value = "";
  }

  // AÇÕES DO CATÁLOGO E SELEÇÃO DE ITENS

  async function addCustomCatalogItem(rubric: RubricCode) {
    const supabase = getBrowserSupabaseClient();
    const itemId = `${rubric}-custom-${crypto.randomUUID()}`;
    const newItem: CatalogItem = {
      id: itemId,
      rubric,
      category: "Novo item",
      description: "",
      unit: rubric === "PE" ? "mês" : "un",
      unitPrice: 0,
    };

    setCatalog((curr) => [newItem, ...curr]);
    setItems((curr) => [...curr, buildItem(newItem)]);

    if (supabase && user) {
      const { error } = await supabase.from("catalog_items").insert({
        id: newItem.id,
        rubric: newItem.rubric,
        category: newItem.category,
        description: newItem.description,
        unit: newItem.unit,
        unit_price: newItem.unitPrice,
        active: true,
        created_by: user.id,
      });
      if (error) {
        console.error("Erro ao salvar novo item de catálogo na nuvem:", error.message || error, { details: error.details, hint: error.hint, code: error.code });
      }
    }
    addToast("Novo item personalizado adicionado.", "success");
  }

  async function updateCatalogItem(id: string, patch: Partial<CatalogItem>) {
    setCatalog((curr) => curr.map((item) => (item.id === id ? { ...item, ...patch } : item)));
    
    // Se o item estiver selecionado no orçamento corrente, atualiza os dados dele
    setItems((curr) => curr.map((item) => {
      if (item.catalogItemId !== id) return item;
      const updatedItem = { ...item };
      if ("description" in patch) updatedItem.description = patch.description!;
      if ("category" in patch) updatedItem.category = patch.category!;
      if ("unit" in patch) updatedItem.unit = patch.unit!;
      if ("unitPrice" in patch) updatedItem.unitPrice = patch.unitPrice!;
      return updatedItem;
    }));

    const supabase = getBrowserSupabaseClient();
    if (supabase && user) {
      const payload: any = {};
      if ("category" in patch) payload.category = patch.category;
      if ("description" in patch) payload.description = patch.description;
      if ("unit" in patch) payload.unit = patch.unit;
      if ("unitPrice" in patch) payload.unit_price = patch.unitPrice;
      
      const { error } = await supabase.from("catalog_items").update(payload).eq("id", id);
      if (error) {
        console.error("Erro ao sincronizar atualização do catálogo:", error.message || error, { details: error.details, hint: error.hint, code: error.code });
      }
    }
  }

  async function deleteCatalogItem(id: string) {
    setCatalog((curr) => curr.filter((item) => item.id !== id));
    setItems((curr) => curr.filter((item) => item.catalogItemId !== id));

    const supabase = getBrowserSupabaseClient();
    if (supabase && user) {
      // Faz soft delete alterando para active = false
      const { error } = await supabase.from("catalog_items").update({ active: false }).eq("id", id);
      if (error) {
        console.error("Erro ao apagar item de catálogo:", error.message || error, { details: error.details, hint: error.hint, code: error.code });
      }
    }
    addToast("Item de catálogo removido.", "info");
  }

  function findBudgetItem(catalogItemId: string) {
    return items.find((item) => item.catalogItemId === catalogItemId);
  }

  function includeCatalogItem(catalogItem: CatalogItem, checked: boolean) {
    if (checked) {
      setItems((curr) => {
        if (curr.some((item) => item.catalogItemId === catalogItem.id)) return curr;
        const item = buildItem(catalogItem);
        return [...curr, catalogItem.rubric === "VD" ? { ...item, quantity: calculateTravelQuantity(item, travelInputs) } : item];
      });
      return;
    }
    setItems((curr) => curr.filter((item) => item.catalogItemId !== catalogItem.id));
  }

  function selectAllActiveCatalog(rubric: RubricCode) {
    setItems((curr) => {
      const existing = new Set(curr.map((item) => item.catalogItemId).filter(Boolean));
      const activeCatalog = catalog.filter((item) => item.rubric === rubric);
      const additions = activeCatalog
        .filter((catalogItem) => !existing.has(catalogItem.id))
        .map((catalogItem) => {
          const item = buildItem(catalogItem);
          return catalogItem.rubric === "VD" ? { ...item, quantity: calculateTravelQuantity(item, travelInputs) } : item;
        });
      return [...curr, ...additions];
    });
    addToast(`Todos os itens de ${rubric} foram selecionados.`, "info");
  }

  function deselectAllActiveCatalog(rubric: RubricCode) {
    setItems((curr) => curr.filter((item) => item.rubric !== rubric));
    addToast(`Itens de ${rubric} desmarcados.`, "info");
  }

  function updateBudgetItem(id: string, patch: Partial<BudgetItem>) {
    setItems((curr) => curr.map((item) => (item.id === id ? { ...item, ...patch, updatedAt: new Date().toISOString() } : item)));
  }

  function togglePersonnelMonth(item: BudgetItem, month: number) {
    const selected = new Set(item.selectedMonths ?? []);
    if (selected.has(month)) selected.delete(month);
    else selected.add(month);
    updateBudgetItem(item.id, { selectedMonths: Array.from(selected).sort((a, b) => a - b), quantity: selected.size });
  }

  function setAllPersonnelMonths(item: BudgetItem, checked: boolean) {
    const selectedMonths = checked ? Array.from({ length: info.projectMonths }, (_, index) => index + 1) : [];
    updateBudgetItem(item.id, { selectedMonths, quantity: selectedMonths.length });
  }

  // SUPABASE AUTH MANAGEMENT

  async function signOut() {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    
    setAuthLoading(true);
    await supabase.auth.signOut();
    setUser(null);
    resetWorkspace();
    setSavedBudgets([]);
    setCatalog(CATALOG_ITEMS);
    setAuthLoading(false);
    addToast("Sessão encerrada com sucesso.", "info");
  }

  function buildItem(catalogItem: CatalogItem): BudgetItem {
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

  return (
    <BudgetContext.Provider
      value={{
        user,
        authLoading,
        activeModule,
        setActiveModule,
        info,
        setInfo,
        rates,
        setRates,
        items,
        setItems,
        catalog,
        setCatalog,
        travelInputs,
        setTravelInputs,
        currentBudgetId,
        setCurrentBudgetId,
        savedBudgets,
        setSavedBudgets,
        fundTracking,
        setFundTracking,
        syncing,
        toasts,
        addToast,
        removeToast,
        confirmConfig,
        askConfirmation,
        closeConfirmation,
        calculation,
        handleNewBudget,
        saveLocalDraft,
        loadSavedBudget,
        deleteSavedBudget,
        duplicateBudget,
        createNewVersion,
        updateBudgetStatusAndAutoSave,
        updateBudgetDateAndAutoSave,
        updateFundTracking,
        handleImport,
        addCustomCatalogItem,
        updateCatalogItem,
        deleteCatalogItem,
        includeCatalogItem,
        findBudgetItem,
        selectAllActiveCatalog,
        deselectAllActiveCatalog,
        updateBudgetItem,
        togglePersonnelMonth,
        setAllPersonnelMonths,
        signOut,
        generateAutoNumber,
      }}
    >
      {children}
    </BudgetContext.Provider>
  );
}

export function useBudget() {
  const context = useContext(BudgetContext);
  if (!context) {
    throw new Error("useBudget deve ser usado sob um BudgetProvider");
  }
  return context;
}

// Helpers
function normalizeBudgetInfo(info: Partial<BudgetInfo>): BudgetInfo {
  return {
    ...defaultBudgetInfo,
    ...info,
    status: normalizeBudgetStatus(info.status),
    projectMonths: Math.max(1, Math.min(60, Number(info.projectMonths) || defaultBudgetInfo.projectMonths)),
  };
}

function normalizeBudgetStatus(status: unknown): BudgetStatus {
  if (status === "aprovado") return "aprovado";
  if (status === "em_analise_cliente" || status === "proposta" || status === "enviado") return "em_analise_cliente";
  return "em_preparacao";
}

function normalizeTravelInputs(inputs?: Partial<TravelInputs>): TravelInputs {
  return { ...defaultTravelInputs, ...(inputs ?? {}) };
}
