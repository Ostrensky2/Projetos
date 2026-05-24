"use client";

import { useState } from "react";
import { formatCurrency, parseBrazilianNumber } from "@/lib/budget";

type CurrencyInputProps = {
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  className?: string;
};

export function CurrencyInput({ value, onChange, disabled = false, className = "" }: CurrencyInputProps) {
  const [focused, setFocused] = useState(false);
  
  return (
    <input
      className={`currency-input ${className}`}
      inputMode="decimal"
      disabled={disabled}
      value={focused ? String(value).replace(".", ",") : formatCurrency(value)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onChange={(event) => onChange(parseBrazilianNumber(event.target.value))}
    />
  );
}
