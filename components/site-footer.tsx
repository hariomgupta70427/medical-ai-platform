import Link from "next/link";
import { getT } from "@/lib/locale-server";
import { Logo } from "@/components/logo";

const DATA_SOURCES = [
  { label: "PubChem (NIH)", href: "https://pubchem.ncbi.nlm.nih.gov/" },
  { label: "openFDA", href: "https://open.fda.gov/" },
  { label: "Europe PMC", href: "https://europepmc.org/" },
  { label: "MedlinePlus", href: "https://medlineplus.gov/" },
];

export function SiteFooter() {
  const { t } = getT();

  return (
    <footer className="mt-auto border-t border-border bg-muted/30">
      <div className="container py-12 sm:py-16">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <Logo />
            <p className="mt-4 max-w-sm text-[13.5px] leading-6 text-muted-foreground">
              {t("footer.tagline")} {t("footer.disclaimer")}
            </p>
            <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-data-emergency/20 bg-data-emergency/8 px-3 py-1.5 text-[11.5px] font-medium text-data-emergency">
              {t("footer.emergency")}
            </p>
          </div>

          <div className="md:col-span-2">
            <p className="eyebrow">{t("footer.product")}</p>
            <ul className="mt-4 space-y-2.5 text-[13.5px]">
              {[
                { href: "/drugs", label: t("nav.drugs") },
                { href: "/chat", label: t("nav.chat") },
                { href: "/triage", label: t("nav.triage") },
                { href: "/articles", label: t("nav.library") },
                { href: "/interactions", label: t("nav.interactions") },
              ].map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="link-underline text-muted-foreground hover:text-foreground">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-2">
            <p className="eyebrow">{t("footer.data")}</p>
            <ul className="mt-4 space-y-2.5 text-[13.5px]">
              {DATA_SOURCES.map((s) => (
                <li key={s.href}>
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="link-underline text-muted-foreground hover:text-foreground"
                  >
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3">
            <p className="eyebrow">{t("footer.safety")}</p>
            <ul className="mt-4 space-y-2.5 text-[13.5px]">
              <li>
                <Link href="/safety" className="link-underline text-muted-foreground hover:text-foreground">
                  {t("nav.safety")}
                </Link>
              </li>
              <li>
                <Link href="/about" className="link-underline text-muted-foreground hover:text-foreground">
                  {t("nav.about")}
                </Link>
              </li>
              <li>
                <Link href="/login" className="link-underline text-muted-foreground hover:text-foreground">
                  {t("common.signIn")}
                </Link>
              </li>
            </ul>
            <p className="mt-5 text-[11.5px] leading-5 text-muted-foreground/80">{t("footer.builtWith")}</p>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-border pt-6 text-[11.5px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} MediAI. {t("footer.rights")}
          </p>
          <p className="max-w-md sm:text-right">{t("footer.disclaimer")}</p>
        </div>
      </div>
    </footer>
  );
}
