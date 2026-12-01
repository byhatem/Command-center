import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "EDUGO Command Center",
  description: "EDUGO Command Center — Accès sécurisé",
  robots: { index: false, follow: false },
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
