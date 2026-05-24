import { HTMLAttributes, ReactNode } from "react";

type BadgeTone = "neutral" | "info" | "success" | "warning" | "danger";

type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  tone?: BadgeTone;
  children: ReactNode;
};

const TONE_STYLES: Record<BadgeTone, React.CSSProperties> = {
  neutral: { background: "#f1f5f9", color: "var(--ink-secondary)", borderColor: "var(--line)" },
  info: { background: "var(--info-light)", color: "var(--info)", borderColor: "rgba(59,130,246,0.25)" },
  success: { background: "var(--success-light)", color: "var(--success)", borderColor: "rgba(16,185,129,0.25)" },
  warning: { background: "var(--warning-light)", color: "#b45309", borderColor: "rgba(245,158,11,0.25)" },
  danger: { background: "var(--danger-light)", color: "var(--danger)", borderColor: "rgba(239,68,68,0.25)" },
};

export function Badge({ tone = "neutral", className, style, children, ...rest }: BadgeProps) {
  return (
    <span
      className={className}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "3px 10px",
        borderRadius: 9999,
        fontSize: 11,
        fontWeight: 700,
        letterSpacing: "0.03em",
        textTransform: "uppercase",
        border: "1px solid",
        ...TONE_STYLES[tone],
        ...style,
      }}
      {...rest}
    >
      {children}
    </span>
  );
}
