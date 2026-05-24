"use client";

import React, { ChangeEvent, createContext, useCallback, useContext } from "react";
import type { User } from "@supabase/supabase-js";
import { CATALOG_ITEMS, CatalogItem } from "@/data/catalog";
import {
  BudgetInfo,
  BudgetItem,
  BudgetRates,
  BudgetStatus,
  RubricCode,
  calculateBudget,
  defaultBudgetInfo,
} from "@/lib/budget";
import {
  ActiveModule,
  ConfirmConfig,
  FundTracking,
  SavedBudget,
  ToastMessage,
  TravelInputs,
} from "@/lib/budget-types";
import { useToasts } from "@/lib/hooks/useToasts";
import { useConfirmation } from "@/lib/hooks/useConfirmation";
import { useFundTracking } from "@/lib/hooks/useFundTracking";
import { useBudgetState } from "@/lib/hooks/useBudgetState";
import { useCatalog } from "@/lib/hooks/useCatalog";
import { useBudgetPersistence } from "@/lib/hooks/useBudgetPersistence";
import { useSupabaseAuth } from "@/lib/hooks/useSupabaseAuth";

// Re-exports de tipos e helpers — consumidores existentes continuam funcionando.
export type { TravelInputs, SavedBudget, FundTracking, ToastMessage, ActiveModule } from "@/lib/budget-types";
export { mapRubricCategoryToStructural } from "@/lib/budget-types";

type BudgetContextType = {
  user: User | null;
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

  confirmConfig: ConfirmConfig;
  askConfirmation: (title: string, message: string, onConfirm: () => void) => void;
  closeConfirmation: () => void;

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

  signOut: () => Promise<void>;
  generateAutoNumber: () => string;
};

const BudgetContext = createContext<BudgetContextType | undefined>(undefined);

export function BudgetProvider({ children }: { children: React.ReactNode }) {
  const { user, authLoading, signOutSession } = useSupabaseAuth();
  const { toasts, addToast, removeToast } = useToasts();
  const { confirmConfig, askConfirmation, closeConfirmation } = useConfirmation();
  const { fundTracking, setFundTracking, updateFundTracking } = useFundTracking(addToast);

  const budgetState = useBudgetState({ addToast, isAuthenticated: Boolean(user) });
  const {
    info, setInfo, rates, setRates, items, setItems, travelInputs, setTravelInputs,
    currentBudgetId, setCurrentBudgetId, activeModule, setActiveModule,
    calculation, resetWorkspace,
    updateBudgetItem, togglePersonnelMonth, setAllPersonnelMonths, handleImport,
  } = budgetState;

  const catalog = useCatalog({ user, addToast, setItems, travelInputs });
  const {
    catalog: catalogList, setCatalog,
    addCustomCatalogItem, updateCatalogItem, deleteCatalogItem,
    includeCatalogItem, selectAllActiveCatalog, deselectAllActiveCatalog,
    resetCatalog,
  } = catalog;

  const persistence = useBudgetPersistence({
    user, addToast,
    info, rates, items, catalog: catalogList, travelInputs, calculation,
    currentBudgetId,
    setInfo, setRates, setItems, setTravelInputs, setCurrentBudgetId, setActiveModule,
    resetWorkspace, setFundTracking,
  });
  const {
    savedBudgets, setSavedBudgets, syncing,
    generateAutoNumber, saveLocalDraft, loadSavedBudget,
    deleteSavedBudget, duplicateBudget, createNewVersion,
    updateBudgetStatusAndAutoSave, updateBudgetDateAndAutoSave,
  } = persistence;

  // Cross-hook actions: precisam combinar várias fatias do estado.
  const handleNewBudget = useCallback(() => {
    resetWorkspace();
    const newNum = generateAutoNumber();
    setInfo({ ...defaultBudgetInfo, number: newNum });
    addToast(`Novo orçamento iniciado (${newNum}).`, "info");
  }, [resetWorkspace, generateAutoNumber, setInfo, addToast]);

  const signOut = useCallback(async () => {
    await signOutSession();
    resetWorkspace();
    setSavedBudgets([]);
    resetCatalog();
    addToast("Sessão encerrada com sucesso.", "info");
  }, [signOutSession, resetWorkspace, setSavedBudgets, resetCatalog, addToast]);

  // findBudgetItem injetando items correntes (mantém a API original do contexto)
  const findBudgetItem = useCallback(
    (catalogItemId: string) => items.find((item) => item.catalogItemId === catalogItemId),
    [items],
  );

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
        catalog: catalogList,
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

// Constante utilizada para resetar o estado do catálogo após logout — mantida
// aqui apenas para retro-compatibilidade caso algum consumidor importe.
export { CATALOG_ITEMS };

export function useBudget() {
  const context = useContext(BudgetContext);
  if (!context) {
    throw new Error("useBudget deve ser usado sob um BudgetProvider");
  }
  return context;
}
