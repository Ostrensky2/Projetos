"use client";

import { Dispatch, SetStateAction, useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { CATALOG_ITEMS, CatalogItem } from "@/data/catalog";
import { BudgetInfo, BudgetItem, BudgetRates, BudgetStatus, calculateBudget, defaultRates } from "../budget";
import {
  ActiveModule,
  FundTracking,
  SavedBudget,
  STORAGE_KEYS,
  ToastType,
  TravelInputs,
  defaultTravelInputs,
  normalizeBudgetInfo,
  normalizeTravelInputs,
} from "../budget-types";
import { getBrowserSupabaseClient } from "../supabase";

export type UseBudgetPersistenceOptions = {
  user: User | null;
  addToast: (text: string, type: ToastType) => void;

  // current editing state (read)
  info: BudgetInfo;
  rates: BudgetRates;
  items: BudgetItem[];
  catalog: CatalogItem[];
  travelInputs: TravelInputs;
  calculation: ReturnType<typeof calculateBudget>;

  currentBudgetId: string | null;

  // setters used when (re)loading or resetting
  setInfo: Dispatch<SetStateAction<BudgetInfo>>;
  setRates: Dispatch<SetStateAction<BudgetRates>>;
  setItems: Dispatch<SetStateAction<BudgetItem[]>>;
  setTravelInputs: Dispatch<SetStateAction<TravelInputs>>;
  setCurrentBudgetId: (id: string | null) => void;
  setActiveModule: (module: ActiveModule) => void;

  resetWorkspace: () => void;
  setFundTracking: Dispatch<SetStateAction<FundTracking[]>>;
};

export type UseBudgetPersistenceReturn = {
  savedBudgets: SavedBudget[];
  setSavedBudgets: Dispatch<SetStateAction<SavedBudget[]>>;
  syncing: boolean;
  generateAutoNumber: () => string;
  saveLocalDraft: (successMessage?: string) => Promise<void>;
  loadSavedBudget: (saved: SavedBudget) => void;
  deleteSavedBudget: (id: string) => Promise<void>;
  duplicateBudget: (saved: SavedBudget) => Promise<void>;
  createNewVersion: (saved: SavedBudget) => Promise<void>;
  updateBudgetStatusAndAutoSave: (id: string, status: BudgetStatus) => Promise<void>;
  updateBudgetDateAndAutoSave: (id: string, date: string) => Promise<void>;
  loadSavedBudgetsFromCloud: () => Promise<void>;
};

export function useBudgetPersistence(opts: UseBudgetPersistenceOptions): UseBudgetPersistenceReturn {
  const {
    user, addToast,
    info, rates, items, catalog, travelInputs, calculation, currentBudgetId,
    setInfo, setRates, setItems, setTravelInputs, setCurrentBudgetId, setActiveModule,
    resetWorkspace, setFundTracking,
  } = opts;

  const [savedBudgets, setSavedBudgets] = useState<SavedBudget[]>([]);
  const [syncing, setSyncing] = useState(false);

  // Load saved budgets from localStorage on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem(STORAGE_KEYS.savedBudgets);
    if (!raw) return;
    try {
      setSavedBudgets(JSON.parse(raw));
    } catch (e) {
      console.error("Erro ao ler savedBudgets do localStorage:", e);
    }
  }, []);

  const syncBudgetToCloud = useCallback(async (saved: SavedBudget) => {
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
      const { error } = await supabase.from("budgets").upsert(payload, { onConflict: "id" });
      if (error) {
        console.error("Erro ao salvar orçamento no Supabase:", error.message || error, {
          details: error.details, hint: error.hint, code: error.code,
        });
        addToast(`Falha na sincronização em nuvem: ${error.message || ""}`, "error");
      }
    } catch (err) {
      console.error("Falha ao comunicar com Supabase:", err);
    }
  }, [user, addToast]);

  const deleteBudgetFromCloud = useCallback(async (id: string) => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase || !user) return;
    try {
      await supabase.from("budgets").delete().eq("id", id);
    } catch (err) {
      console.error("Erro ao apagar orçamento da nuvem:", err);
    }
  }, [user]);

  const loadSavedBudgetsFromCloud = useCallback(async () => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase || !user) return;

    setSyncing(true);
    const { data, error } = await supabase
      .from("budgets")
      .select("*")
      .order("updated_at", { ascending: false });

    if (error) {
      console.error("Erro ao carregar orçamentos:", error.message || error, {
        details: error.details, hint: error.hint, code: error.code,
      });
      addToast(`Erro ao carregar orçamentos da nuvem: ${error.message || ""}`, "error");
      setSyncing(false);
      return;
    }

    if (data) {
      const cloudBudgets: SavedBudget[] = data.map((record) => ({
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
        localStorage.setItem(STORAGE_KEYS.savedBudgets, JSON.stringify(mergedList));
        return mergedList;
      });
    }
    setSyncing(false);
  }, [user, addToast]);

  // Auto-load saved budgets from cloud when user logs in
  useEffect(() => {
    if (!user) return;
    loadSavedBudgetsFromCloud();
  }, [user, loadSavedBudgetsFromCloud]);

  const generateAutoNumber = useCallback((): string => {
    const currentYear = new Date().getFullYear();
    const prefix = `ORC-${currentYear}-`;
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
  }, [savedBudgets]);

  const saveLocalDraft = useCallback(async (successMessage = "Orçamento salvo com sucesso.") => {
    if (!user) {
      addToast("Usuário não autenticado.", "error");
      return;
    }

    setSyncing(true);
    const normalizedInfo = normalizeBudgetInfo(info);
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
    localStorage.setItem(STORAGE_KEYS.savedBudgets, JSON.stringify(next));

    await syncBudgetToCloud(draft);
    setSyncing(false);
    addToast(successMessage, "success");
  }, [user, addToast, info, setInfo, rates, items, catalog, travelInputs, calculation.grossTotal, currentBudgetId, savedBudgets, setCurrentBudgetId, generateAutoNumber, syncBudgetToCloud]);

  const loadSavedBudget = useCallback((saved: SavedBudget) => {
    setInfo(normalizeBudgetInfo({ ...saved.info, status: saved.status ?? saved.info.status }));
    setRates(saved.rates ?? defaultRates);
    setItems(saved.items ?? []);
    setTravelInputs(normalizeTravelInputs(saved.travelInputs));
    setCurrentBudgetId(saved.id);
    setActiveModule("PE");
    addToast(`Orçamento ${saved.info.number || "sem número"} carregado.`, "success");
  }, [setInfo, setRates, setItems, setTravelInputs, setCurrentBudgetId, setActiveModule, addToast]);

  const deleteSavedBudget = useCallback(async (id: string) => {
    setSavedBudgets((curr) => {
      const next = curr.filter((b) => b.id !== id);
      localStorage.setItem(STORAGE_KEYS.savedBudgets, JSON.stringify(next));
      return next;
    });
    setFundTracking((curr) => curr.filter((f) => f.budgetId !== id));

    await deleteBudgetFromCloud(id);
    if (currentBudgetId === id) {
      resetWorkspace();
    }
    addToast("Orçamento excluído permanentemente.", "success");
  }, [currentBudgetId, resetWorkspace, deleteBudgetFromCloud, addToast, setFundTracking]);

  const duplicateBudget = useCallback(async (saved: SavedBudget) => {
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
      localStorage.setItem(STORAGE_KEYS.savedBudgets, JSON.stringify(next));
      return next;
    });

    await syncBudgetToCloud(duplicated);
    setSyncing(false);
    addToast(`Orçamento duplicado com sucesso! Código: ${cleanNum}`, "success");
  }, [generateAutoNumber, syncBudgetToCloud, addToast]);

  const createNewVersion = useCallback(async (saved: SavedBudget) => {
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
      localStorage.setItem(STORAGE_KEYS.savedBudgets, JSON.stringify(next));
      return next;
    });

    await syncBudgetToCloud(versioned);
    setSyncing(false);
    addToast(`Versão ${versionedNum} criada com sucesso!`, "success");
  }, [syncBudgetToCloud, addToast]);

  const updateBudgetStatusAndAutoSave = useCallback(async (id: string, status: BudgetStatus) => {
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
      localStorage.setItem(STORAGE_KEYS.savedBudgets, JSON.stringify(next));
      return next;
    });

    if (currentBudgetId === id) {
      setInfo((curr) => ({ ...curr, status }));
    }
    addToast("Status do orçamento atualizado.", "success");
  }, [currentBudgetId, setInfo, syncBudgetToCloud, addToast]);

  const updateBudgetDateAndAutoSave = useCallback(async (id: string, date: string) => {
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
      localStorage.setItem(STORAGE_KEYS.savedBudgets, JSON.stringify(next));
      return next;
    });
    addToast("Data de confirmação atualizada.", "success");
  }, [syncBudgetToCloud, addToast]);

  return {
    savedBudgets,
    setSavedBudgets,
    syncing,
    generateAutoNumber,
    saveLocalDraft,
    loadSavedBudget,
    deleteSavedBudget,
    duplicateBudget,
    createNewVersion,
    updateBudgetStatusAndAutoSave,
    updateBudgetDateAndAutoSave,
    loadSavedBudgetsFromCloud,
  };
}
