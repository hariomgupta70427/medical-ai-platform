import type { Metadata } from "next";
import { Inter, Source_Serif_4 } from "next/font/google";
import { cn } from "@/lib/utils";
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
          <header className="border-b border-border">
            <div className="container flex h-16 items-center justify-between">
              <a
                href="/"
                className="flex items-center gap-2 text-lg font-semibold tracking-tight"
              >
                <span aria-hidden className="flex h-8 w-8 items-center justify-center">
                  <BenzeneMark />
                </span>
                MediAI
              </a>
              <nav className="flex items-center gap-5 text-sm text-muted-foreground" aria-label="Primary">
                <a className="hover:text-foreground" href="/drugs">Drugs</a>
                <a className="hover:text-foreground" href="/articles">Articles</a>
                <a className="hover:text-foreground" href="/safety">Safety</a>
                <a
                  className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
                  href="/login"
                >
                  Sign in
                </a>
              </nav>
            </div>
          </header>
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

function BenzeneMark() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="MediAI benzene-ring mark"
    >
      <g stroke="hsl(var(--primary))" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 6 26 12v12L16 30 6 24V12Z" />
        <path d="M16 12v8" />
        <path d="M6 18h0" strokeWidth="3" />
      </g>
    </svg>
  );
}