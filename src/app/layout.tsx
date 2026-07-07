import type { Metadata } from "next";
import { Golos_Text, Geist_Mono } from "next/font/google";
import "./globals.css";
import { CartBar } from "./CartBar";

// Golos Text — RU/KZ-friendly grotesque (Golden Hour identity). Cyrillic subset
// covers both Russian and Kazakh; weights 400–900 back the heavy display headings.
const golos = Golos_Text({
  variable: "--font-golos",
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600", "700", "800", "900"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Завтраки от Айгерим",
  description: "Домашние завтраки с доставкой соседям и коллегам",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ru"
      className={`${golos.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <CartBar />
      </body>
    </html>
  );
}
