import { HTMLAttributes, ReactNode } from "react";

type CardVariant = "box" | "module-panel" | "project-card";

type CardProps = HTMLAttributes<HTMLDivElement> & {
  variant?: CardVariant;
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
};

export function Card({
  variant = "box",
  title,
  description,
  actions,
  className,
  children,
  ...rest
}: CardProps) {
  const classes = [variant, className].filter(Boolean).join(" ");
  return (
    <div className={classes} {...rest}>
      {(title || actions) && (
        <header className="card-header" style={{ marginBottom: 12 }}>
          <div>
            {title && <h3 style={{ margin: 0 }}>{title}</h3>}
            {description && <p style={{ margin: "4px 0 0", color: "var(--muted)", fontSize: "var(--font-sm)" }}>{description}</p>}
          </div>
          {actions && <div className="module-actions-row">{actions}</div>}
        </header>
      )}
      {children}
    </div>
  );
}
