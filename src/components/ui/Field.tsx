"use client";

import { InputHTMLAttributes, ReactNode, useId } from "react";

type FieldProps = {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  className?: string;
  children?: ReactNode;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "children">;

export function Field({ label, hint, error, className, children, ...inputProps }: FieldProps) {
  const id = useId();
  const inputId = inputProps.id ?? id;
  return (
    <label className={className} htmlFor={inputId}>
      <span>{label}</span>
      {children ?? <input id={inputId} {...inputProps} />}
      {hint && !error && (
        <small style={{ color: "var(--muted)", fontWeight: 500, textTransform: "none", letterSpacing: 0 }}>{hint}</small>
      )}
      {error && (
        <small role="alert" style={{ color: "var(--danger)", fontWeight: 600, textTransform: "none", letterSpacing: 0 }}>
          {error}
        </small>
      )}
    </label>
  );
}
