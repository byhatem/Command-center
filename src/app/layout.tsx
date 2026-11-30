import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "EDUGO Command Center — CRM, CMS, Mode Projet & Facturation Tunisie",
  description:
    "Plateforme centralisée EDUGO : CRM 660 écoles privées tunisiennes par vagues, CMS formations 201 manuels CNP, pilotage roadmap app existante et facturation conforme Loi de Finances Tunisie (TND).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
