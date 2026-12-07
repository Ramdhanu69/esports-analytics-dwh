import type { Metadata } from "next";
import "./globals.css";
import { GlobalScopeProvider } from "@/context/GlobalScopeContext";

export const metadata: Metadata = {
  title: "MATCH/INTEL — Tactical Intelligence for Esports",
  description: "Enterprise operational warehouse and tactical intelligence platform for esports match analytics.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="bg-canvas text-foreground min-h-screen antialiased selection:bg-teal selection:text-canvas">
        <GlobalScopeProvider>{children}</GlobalScopeProvider>
      </body>
    </html>
  );
}
