import { HTMLAttributes, ReactNode } from "react";

type NoticeTone = "info" | "warning" | "danger" | "success";

type NoticeProps = HTMLAttributes<HTMLDivElement> & {
  tone?: NoticeTone;
  icon?: ReactNode;
};

export function Notice({ tone = "warning", icon, className, children, ...rest }: NoticeProps) {
  const cls = ["notice", tone === "danger" && "danger", className].filter(Boolean).join(" ");
  const style: React.CSSProperties = {};
  if (tone === "info") {
    style.background = "var(--info-light)";
    style.borderColor = "rgba(59, 130, 246, 0.25)";
    style.color = "var(--info)";
  } else if (tone === "success") {
    style.background = "var(--success-light)";
    style.borderColor = "rgba(16, 185, 129, 0.25)";
    style.color = "var(--success)";
  }
  return (
    <div className={cls} style={style} role={tone === "danger" ? "alert" : "status"} {...rest}>
      {icon ? <span aria-hidden style={{ marginRight: 8 }}>{icon}</span> : null}
      {children}
    </div>
  );
}
