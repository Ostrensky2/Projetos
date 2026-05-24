import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ATGC Orçamentos",
  description: "Sistema operacional de elaboração de orçamentos da ATGC Genética Ambiental.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
