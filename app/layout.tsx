import type { Metadata } from "next";
import { Inter, Source_Serif_4 } from "next/font/google";
import { cn } from "@/lib/utils";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const grotesk = Inter({
  subsets: ["latin"],
  variable: "--font-grotesk",
  display: "swap",
});

const humanist = Source_Serif_4({
  subsets: ["latin"],
  variable: "--font-humanist",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "MediAI — health information, in your language",
    template: "%s · MediAI",
  },
  description:
    "MediAI is a general health-information assistant: understand a medicine, a molecule, or a symptom — with sources, in English or Hindi. Not a diagnosis.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={cn(grotesk.variable, humanist.variable, "font-sans")}>
        <div className="flex min-h-screen flex-col">
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <footer className="border-t border-border py-8 text-sm text-muted-foreground">
            <div className="container flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p>MediAI — general health information only, not a diagnosis.</p>
              <p>© {new Date().getFullYear()} MediAI</p>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}