"use client";

import { Dispatch, SetStateAction, useCallback, useEffect, useState } from "react";
import { FundTracking, STORAGE_KEYS, ToastType } from "../budget-types";

export type UseFundTrackingReturn = {
  fundTracking: FundTracking[];
  setFundTracking: Dispatch<SetStateAction<FundTracking[]>>;
  updateFundTracking: (budgetId: string, patch: Partial<FundTracking>) => void;
};

export function useFundTracking(addToast: (text: string, type: ToastType) => void): UseFundTrackingReturn {
  const [fundTracking, setFundTracking] = useState<FundTracking[]>([]);

  // Load from localStorage once on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem(STORAGE_KEYS.fundTracking);
    if (!raw) return;
    try {
      setFundTracking(JSON.parse(raw));
    } catch (e) {
      console.error("Erro ao ler fundTracking do localStorage:", e);
    }
  }, []);

  // Persist on every change
  useEffect(() => {
    if (typeof window === "undefined") return;
    localStorage.setItem(STORAGE_KEYS.fundTracking, JSON.stringify(fundTracking));
  }, [fundTracking]);

  const updateFundTracking = useCallback((budgetId: string, patch: Partial<FundTracking>) => {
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
  }, [addToast]);

  return { fundTracking, setFundTracking, updateFundTracking };
}
