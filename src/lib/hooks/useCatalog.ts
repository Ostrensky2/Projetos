"use client";

import { Dispatch, SetStateAction, useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { CATALOG_ITEMS, CatalogItem } from "@/data/catalog";
import { BudgetItem, RubricCode } from "../budget";
import { ToastType, TravelInputs, buildBudgetItem, calculateTravelQuantity } from "../budget-types";
import { getBrowserSupabaseClient } from "../supabase";

export type UseCatalogOptions = {
  user: User | null;
  addToast: (text: string, type: ToastType) => void;
  setItems: Dispatch<SetStateAction<BudgetItem[]>>;
  travelInputs: TravelInputs;
};

export type UseCatalogReturn = {
  catalog: CatalogItem[];
  setCatalog: Dispatch<SetStateAction<CatalogItem[]>>;
  resetCatalog: () => void;
  loadCatalogFromCloud: () => Promise<void>;
  addCustomCatalogItem: (rubric: RubricCode) => Promise<void>;
  updateCatalogItem: (id: string, patch: Partial<CatalogItem>) => Promise<void>;
  deleteCatalogItem: (id: string) => Promise<void>;
  includeCatalogItem: (catalogItem: CatalogItem, checked: boolean) => void;
  findBudgetItem: (catalogItemId: string, items: BudgetItem[]) => BudgetItem | undefined;
  selectAllActiveCatalog: (rubric: RubricCode) => void;
  deselectAllActiveCatalog: (rubric: RubricCode) => void;
};

export function useCatalog({ user, addToast, setItems, travelInputs }: UseCatalogOptions): UseCatalogReturn {
  const [catalog, setCatalog] = useState<CatalogItem[]>(CATALOG_ITEMS);

  const resetCatalog = useCallback(() => setCatalog(CATALOG_ITEMS), []);

  const loadCatalogFromCloud = useCallback(async () => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase || !user) return;

    const { data, error } = await supabase
      .from("catalog_items")
      .select("*")
      .eq("active", true)
      .order("rubric", { ascending: true });

    if (error) {
      console.error("Erro ao carregar catálogo do Supabase:", error.message || error, {
        details: error.details, hint: error.hint, code: error.code,
      });
      addToast(`Erro ao carregar catálogo da nuvem: ${error.message || ""}`, "error");
      return;
    }

    if (data && data.length > 0) {
      const loaded: CatalogItem[] = data.map((item) => ({
        id: item.id,
        rubric: item.rubric as RubricCode,
        category: item.category,
        description: item.description,
        unit: item.unit,
        unitPrice: Number(item.unit_price) || 0,
        createdBy: item.created_by ?? undefined,
      }));
      setCatalog(loaded);
      return;
    }

    // Catálogo vazio na nuvem: faz seed apenas se o usuário tiver permissão
    // (em ambiente com a migration 004 aplicada só admin consegue inserir).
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
      console.error("Erro ao semear catálogo no banco:", seedError.message || seedError, {
        details: seedError.details, hint: seedError.hint, code: seedError.code,
      });
    } else {
      addToast("Catálogo inicial semeado com sucesso!", "success");
    }
  }, [user, addToast]);

  const addCustomCatalogItem = useCallback(async (rubric: RubricCode) => {
    const supabase = getBrowserSupabaseClient();
    const itemId = `${rubric}-custom-${crypto.randomUUID()}`;
    const newItem: CatalogItem = {
      id: itemId,
      rubric,
      category: "Novo item",
      description: "",
      unit: rubric === "PE" ? "mês" : "un",
      unitPrice: 0,
      createdBy: user?.id,
    };

    setCatalog((curr) => [newItem, ...curr]);
    setItems((curr) => [...curr, buildBudgetItem(newItem)]);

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
        console.error("Erro ao salvar novo item de catálogo na nuvem:", error.message || error, {
          details: error.details, hint: error.hint, code: error.code,
        });
      }
    }
    addToast("Novo item personalizado adicionado.", "success");
  }, [user, addToast, setItems]);

  const updateCatalogItem = useCallback(async (id: string, patch: Partial<CatalogItem>) => {
    setCatalog((curr) => curr.map((item) => (item.id === id ? { ...item, ...patch } : item)));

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
      const payload: Record<string, unknown> = {};
      if ("category" in patch) payload.category = patch.category;
      if ("description" in patch) payload.description = patch.description;
      if ("unit" in patch) payload.unit = patch.unit;
      if ("unitPrice" in patch) payload.unit_price = patch.unitPrice;

      const { error } = await supabase.from("catalog_items").update(payload).eq("id", id);
      if (error) {
        console.error("Erro ao sincronizar atualização do catálogo:", error.message || error, {
          details: error.details, hint: error.hint, code: error.code,
        });
      }
    }
  }, [user, setItems]);

  const deleteCatalogItem = useCallback(async (id: string) => {
    setCatalog((curr) => curr.filter((item) => item.id !== id));
    setItems((curr) => curr.filter((item) => item.catalogItemId !== id));

    const supabase = getBrowserSupabaseClient();
    if (supabase && user) {
      const { error } = await supabase.from("catalog_items").update({ active: false }).eq("id", id);
      if (error) {
        console.error("Erro ao apagar item de catálogo:", error.message || error, {
          details: error.details, hint: error.hint, code: error.code,
        });
      }
    }
    addToast("Item de catálogo removido.", "info");
  }, [user, addToast, setItems]);

  const includeCatalogItem = useCallback((catalogItem: CatalogItem, checked: boolean) => {
    if (checked) {
      setItems((curr) => {
        if (curr.some((item) => item.catalogItemId === catalogItem.id)) return curr;
        const item = buildBudgetItem(catalogItem);
        return [...curr, catalogItem.rubric === "VD" ? { ...item, quantity: calculateTravelQuantity(item, travelInputs) } : item];
      });
      return;
    }
    setItems((curr) => curr.filter((item) => item.catalogItemId !== catalogItem.id));
  }, [setItems, travelInputs]);

  const findBudgetItem = useCallback((catalogItemId: string, items: BudgetItem[]) => {
    return items.find((item) => item.catalogItemId === catalogItemId);
  }, []);

  const selectAllActiveCatalog = useCallback((rubric: RubricCode) => {
    setItems((curr) => {
      const existing = new Set(curr.map((item) => item.catalogItemId).filter(Boolean));
      const additions = catalog
        .filter((catalogItem) => catalogItem.rubric === rubric && !existing.has(catalogItem.id))
        .map((catalogItem) => {
          const item = buildBudgetItem(catalogItem);
          return catalogItem.rubric === "VD" ? { ...item, quantity: calculateTravelQuantity(item, travelInputs) } : item;
        });
      return [...curr, ...additions];
    });
    addToast(`Todos os itens de ${rubric} foram selecionados.`, "info");
  }, [catalog, travelInputs, addToast, setItems]);

  const deselectAllActiveCatalog = useCallback((rubric: RubricCode) => {
    setItems((curr) => curr.filter((item) => item.rubric !== rubric));
    addToast(`Itens de ${rubric} desmarcados.`, "info");
  }, [addToast, setItems]);

  // Auto-load catalog when user logs in (preserves original effect 3 behavior — catalog half)
  useEffect(() => {
    if (!user) return;
    loadCatalogFromCloud();
  }, [user, loadCatalogFromCloud]);

  return {
    catalog,
    setCatalog,
    resetCatalog,
    loadCatalogFromCloud,
    addCustomCatalogItem,
    updateCatalogItem,
    deleteCatalogItem,
    includeCatalogItem,
    findBudgetItem,
    selectAllActiveCatalog,
    deselectAllActiveCatalog,
  };
}
