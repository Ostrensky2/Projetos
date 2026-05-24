"use client";

import { useCallback, useState } from "react";
import { ConfirmConfig } from "../budget-types";

export type UseConfirmationReturn = {
  confirmConfig: ConfirmConfig;
  askConfirmation: (title: string, message: string, onConfirm: () => void) => void;
  closeConfirmation: () => void;
};

export function useConfirmation(): UseConfirmationReturn {
  const [confirmConfig, setConfirmConfig] = useState<ConfirmConfig>(null);

  const askConfirmation = useCallback((title: string, message: string, onConfirm: () => void) => {
    setConfirmConfig({
      open: true,
      title,
      message,
      onConfirm: () => {
        onConfirm();
        setConfirmConfig(null);
      },
    });
  }, []);

  const closeConfirmation = useCallback(() => setConfirmConfig(null), []);

  return { confirmConfig, askConfirmation, closeConfirmation };
}
