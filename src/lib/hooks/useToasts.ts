"use client";

import { useCallback, useState } from "react";
import { ToastMessage, ToastType } from "../budget-types";

export type UseToastsReturn = {
  toasts: ToastMessage[];
  addToast: (text: string, type: ToastType) => void;
  removeToast: (id: string) => void;
};

export function useToasts(autoDismissMs = 4000): UseToastsReturn {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((curr) => curr.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((text: string, type: ToastType) => {
    const id = crypto.randomUUID();
    setToasts((curr) => [...curr, { id, text, type }]);
    setTimeout(() => removeToast(id), autoDismissMs);
  }, [autoDismissMs, removeToast]);

  return { toasts, addToast, removeToast };
}
