"use client";

import { ChangeEvent, Dispatch, SetStateAction, useCallback, useEffect, useMemo, useState } from "react";
import {
  BudgetInfo,
  BudgetItem,
  BudgetRates,
  calculateBudget,
  defaultBudgetInfo,
  defaultRates,
} from "../budget";
import {
  ActiveModule,
  STORAGE_KEYS,
  ToastType,
  TravelInputs,
  calculateTravelQuantity,
  defaultTravelInputs,
  normalizeBudgetInfo,
  normalizeTravelInputs,
} from "../budget-types";
import { parseBudgetSpreadsheet } from "../spreadsheet";

export type UseBudgetStateOptions = {
  addToast: (text: string, type: ToastType) => void;
  isAuthenticated: boolean;
};

export type UseBudgetStateReturn = {
  info: BudgetInfo;
  setInfo: Dispatch<SetStateAction<BudgetInfo>>;
  rates: BudgetRates;
  setRates: Dispatch<SetStateAction<BudgetRates>>;
  items: BudgetItem[];
  setItems: Dispatch<SetStateAction<BudgetItem[]>>;
  travelInputs: TravelInputs;
  setTravelInputs: Dispatch<SetStateAction<TravelInputs>>;
  currentBudgetId: string | null;
  setCurrentBudgetId: (id: string | null) => void;
  activeModule: ActiveModule;
  setActiveModule: (module: ActiveModule) => void;
  calculation: ReturnType<typeof calculateBudget>;

  // actions
  resetWorkspace: () => void;
  updateBudgetItem: (id: string, patch: Partial<BudgetItem>) => void;
  togglePersonnelMonth: (item: BudgetItem, month: number) => void;
  setAllPersonnelMonths: (item: BudgetItem, checked: boolean) => void;
  handleImport: (event: ChangeEvent<HTMLInputElement>) => Promise<void>;
};

export function useBudgetState({ addToast, isAuthenticated }: UseBudgetStateOptions): UseBudgetStateReturn {
  const [info, setInfo] = useState<BudgetInfo>(defaultBudgetInfo);
  const [rates, setRates] = useState<BudgetRates>(defaultRates);
  const [items, setItems] = useState<BudgetItem[]>([]);
  const [travelInputs, setTravelInputs] = useState<TravelInputs>(defaultTravelInputs);
  const [currentBudgetId, setCurrentBudgetIdState] = useState<string | null>(null);
  const [activeModule, setActiveModuleState] = useState<ActiveModule>("PE");

  const setCurrentBudgetId = useCallback((id: string | null) => setCurrentBudgetIdState(id), []);
  const setActiveModule = useCallback((module: ActiveModule) => setActiveModuleState(module), []);

  const calculation = useMemo(() => calculateBudget(items, rates), [items, rates]);

  // Load draft from localStorage on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem(STORAGE_KEYS.draft);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      if (parsed.info) setInfo(normalizeBudgetInfo(parsed.info));
      if (parsed.rates) setRates(parsed.rates);
      if (parsed.items) setItems(parsed.items);
      if (parsed.travelInputs) setTravelInputs(normalizeTravelInputs(parsed.travelInputs));
    } catch (err) {
      console.error("Erro ao ler rascunho do localStorage:", err);
    }
  }, []);

  // Persist draft only while authenticated (mirrors original behaviour)
  useEffect(() => {
    if (typeof window === "undefined" || !isAuthenticated) return;
    const draft = { info: normalizeBudgetInfo(info), rates, items, travelInputs };
    localStorage.setItem(STORAGE_KEYS.draft, JSON.stringify(draft));
  }, [info, rates, items, travelInputs, isAuthenticated]);

  // Recalc travel quantities when inputs change
  useEffect(() => {
    setItems((current) =>
      current.map((item) => {
        if (item.rubric !== "VD" || !item.autoQuantity) return item;
        return { ...item, quantity: calculateTravelQuantity(item, travelInputs) };
      }),
    );
  }, [travelInputs]);

  const resetWorkspace = useCallback(() => {
    setInfo({ ...defaultBudgetInfo });
    setRates(defaultRates);
    setItems([]);
    setTravelInputs(defaultTravelInputs);
    setCurrentBudgetIdState(null);
    setActiveModuleState("PE");
  }, []);

  const updateBudgetItem = useCallback((id: string, patch: Partial<BudgetItem>) => {
    setItems((curr) => curr.map((item) => (item.id === id ? { ...item, ...patch, updatedAt: new Date().toISOString() } : item)));
  }, []);

  const togglePersonnelMonth = useCallback((item: BudgetItem, month: number) => {
    const selected = new Set(item.selectedMonths ?? []);
    if (selected.has(month)) selected.delete(month);
    else selected.add(month);
    const months = Array.from(selected).sort((a, b) => a - b);
    updateBudgetItem(item.id, { selectedMonths: months, quantity: months.length });
  }, [updateBudgetItem]);

  const setAllPersonnelMonths = useCallback((item: BudgetItem, checked: boolean) => {
    const months = checked ? Array.from({ length: info.projectMonths }, (_, index) => index + 1) : [];
    updateBudgetItem(item.id, { selectedMonths: months, quantity: months.length });
  }, [info.projectMonths, updateBudgetItem]);

  const handleImport = useCallback(async (event: ChangeEvent<HTMLInputElement>) => {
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
  }, [addToast]);

  return {
    info,
    setInfo,
    rates,
    setRates,
    items,
    setItems,
    travelInputs,
    setTravelInputs,
    currentBudgetId,
    setCurrentBudgetId,
    activeModule,
    setActiveModule,
    calculation,
    resetWorkspace,
    updateBudgetItem,
    togglePersonnelMonth,
    setAllPersonnelMonths,
    handleImport,
  };
}
