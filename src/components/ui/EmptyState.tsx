import { ReactNode } from "react";

type EmptyStateProps = {
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
};

export function EmptyState({ title, description, action, icon }: EmptyStateProps) {
  return (
    <div className="empty-state" style={{ display: "grid", justifyItems: "center", gap: 12, textAlign: "center" }}>
      {icon && <div aria-hidden>{icon}</div>}
      {title && <strong style={{ color: "var(--ink)", fontSize: "var(--font-base)" }}>{title}</strong>}
      {description && <p style={{ margin: 0 }}>{description}</p>}
      {action}
    </div>
  );
}
