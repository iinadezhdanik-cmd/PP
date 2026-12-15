import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Manrope, Playfair_Display } from "next/font/google";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-manrope",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-playfair",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Тарелка — Гарвардский баланс питания без весов",
  description:
    "Стильное приложение по методу гарвардской тарелки без взвешивания еды: ориентир по КБЖУ, планирование меню с умными подсказками, динамика веса и замеров тела.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru" className={`${manrope.variable} ${playfair.variable}`}>
      <body className="min-h-screen bg-[#FAF8F4] font-sans text-[#23201C] antialiased selection:bg-[#3E6B48]/15 selection:text-[#23201C]">
        {children}
      </body>
    </html>
  );
}
