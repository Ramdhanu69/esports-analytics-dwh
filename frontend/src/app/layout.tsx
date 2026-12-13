import type { Metadata } from "next";
import { Urbanist, Barlow_Semi_Condensed } from "next/font/google";
import "./globals.css";
import { GlobalScopeProvider } from "@/context/GlobalScopeContext";
import { preferencesBootScript } from "@/lib/preferences";
import AppLayout from "@/components/AppLayout";

// Urbanist for all text; Barlow Semi Condensed for figures (it has tabular digits, Urbanist does not)
const urbanist = Urbanist({ subsets: ["latin"], variable: "--font-urbanist", display: "swap" });
const barlow = Barlow_Semi_Condensed({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-barlow",
  display: "swap",
});

export const metadata: Metadata = {
  title: "MATCH/INTEL — Esports match analytics",
  description: "Player rankings, form, team comparisons and integrity alerts for esports matches.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`dark ${urbanist.variable} ${barlow.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: preferencesBootScript }} />
      </head>
      <body className="min-h-screen bg-canvas font-sans text-fg antialiased">
        <GlobalScopeProvider>
          <AppLayout>{children}</AppLayout>
        </GlobalScopeProvider>
      </body>
    </html>
  );
}
