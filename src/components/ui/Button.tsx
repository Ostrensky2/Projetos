"use client";

import { ButtonHTMLAttributes, forwardRef, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "mini" | "ghost-danger";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  icon?: ReactNode;
  loading?: boolean;
};

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: "button primary",
  secondary: "button secondary",
  mini: "mini-button",
  "ghost-danger": "ghost-danger",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", icon, loading, disabled, className, children, type = "button", ...rest },
  ref,
) {
  const classes = [VARIANT_CLASS[variant], className].filter(Boolean).join(" ");
  return (
    <button ref={ref} type={type} className={classes} disabled={disabled || loading} {...rest}>
      {icon ? <span aria-hidden>{icon}</span> : null}
      {loading ? "Carregando…" : children}
    </button>
  );
});
