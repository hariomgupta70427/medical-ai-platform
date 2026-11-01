import type { Metadata, Viewport } from "next";
import { Inter, Source_Serif_4, Noto_Sans_Devanagari } from "next/font/google";
import { cn } from "@/lib/utils";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { LocaleProvider } from "@/components/locale-provider";
import { getLocale } from "@/lib/locale-server";
import { LOCALE_META } from "@/lib/i18n";
import "./globals.css";

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const serif = Source_Serif_4({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
});

const devanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600"],
  variable: "--font-devanagari",
  display: "swap",
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "MediAI — understand a medicine, a molecule, or a symptom",
    template: "%s · MediAI",
  },
  description:
    "MediAI is a general health-information assistant: search real PubChem drug data, open a 3D molecule, check symptoms with deterministic red-flag escalation, and read cited literature — in English, Hindi, or Hinglish. Not a diagnosis.",
  keywords: [
    "health information",
    "drug lookup",
    "PubChem",
    "symptom triage",
    "medicine information",
    "Hindi health",
    "Hinglish",
  ],
  authors: [{ name: "MediAI" }],
  openGraph: {
    title: "MediAI — health information, grounded in public data",
    description:
      "Search a medicine, open its real 3D structure, check a symptom with clear next steps. Public data, cited answers, no diagnosis.",
    type: "website",
    url: appUrl,
    siteName: "MediAI",
  },
  twitter: {
    card: "summary_large_image",
    title: "MediAI — health information, grounded in public data",
    description: "Public data. Cited answers. No diagnosis.",
  },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f5ee" },
    { media: "(prefers-color-scheme: dark)", color: "#0d1714" },
  ],
  width: "device-width",
  initialScale: 1,
};

const themeScript = `(function(){try{var t=localStorage.getItem('mediai-theme')||'system';var d=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = getLocale();

  return (
    <html lang={LOCALE_META[locale].htmlLang} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body
        className={cn(
          sans.variable,
          serif.variable,
          devanagari.variable,
          "font-sans"
        )}
      >
        <LocaleProvider initialLocale={locale}>
          <div className="flex min-h-screen flex-col">
            <SiteHeader />
            <main id="main" className="flex-1">
              {children}
            </main>
            <SiteFooter />
          </div>
        </LocaleProvider>
      </body>
    </html>
  );
}
