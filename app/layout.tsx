import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Süper Casus | Süper Lig Oyuncu Tahmin Oyunu",
  description:
    "4 kişilik, tek telefonla oynanan Süper Lig temalı casus bulma partisi oyunu. Bir oyuncu casustur ve sadece takımı bilir!",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#052e16",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr">
      <body className="text-white antialiased">{children}</body>
    </html>
  );
}
