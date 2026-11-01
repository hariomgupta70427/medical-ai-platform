import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  FileText,
  FlaskConical,
  Languages,
  MessageSquare,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { getT } from "@/lib/locale-server";
import { DrugSearch } from "@/components/drug-search";
import { MoleculeViewer } from "@/components/molecule-viewer";
import { Reveal } from "@/components/reveal";
import { CAFFEINE_ATOMS, CAFFEINE_BONDS } from "@/lib/caffeine";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const DATA_SOURCES = [
  {
    icon: FlaskConical,
    name: "PubChem",
    org: "NIH / NLM",
    body: "Chemical structures, formulas and properties — including the real 3D record behind the molecule above.",
    href: "https://pubchem.ncbi.nlm.nih.gov/",
  },
  {
    icon: FileText,
    name: "openFDA",
    org: "US FDA",
    body: "Official US label sections, recalls and adverse-event reports. Clearly labelled as US information.",
    href: "https://open.fda.gov/",
  },
  {
    icon: BookOpen,
    name: "Europe PMC",
    org: "EMBL-EBI",
    body: "Open-access abstracts and citations you can read, verify and save to your own library.",
    href: "https://europepmc.org/",
  },
];

export default function HomePage() {
  const { t } = getT();

  return (
    <div>
      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-grid opacity-[0.55] [mask-image:radial-gradient(75%_60%_at_50%_0%,black,transparent)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-40 -top-40 -z-10 h-[520px] w-[520px] rounded-full bg-primary/[0.07] blur-3xl"
        />

        <div className="container grid items-center gap-12 pb-16 pt-10 sm:pt-14 lg:grid-cols-12 lg:gap-10 lg:pb-24 lg:pt-20">
          <div className="min-w-0 lg:col-span-6">
            <Reveal>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="teal" className="px-3 py-1">
                  <ShieldCheck className="h-3 w-3" />
                  {t("home.eyebrow")}
                </Badge>
              </div>
            </Reveal>

            <Reveal delay={0.04}>
              <h1 className="display mt-6 text-[clamp(2.65rem,7.2vw,4.7rem)] text-foreground">
                <span className="block">{t("home.titleA")}</span>
                <span className="mt-1 block text-primary">{t("home.titleB")}</span>
              </h1>
            </Reveal>

            <Reveal delay={0.09}>
              <p className="mt-6 max-w-[34rem] text-[15.5px] leading-7 text-muted-foreground sm:text-[16.5px]">
                {t("home.subtitle")}
              </p>
            </Reveal>

            <Reveal delay={0.14}>
              <div className="mt-8 max-w-xl">
                <DrugSearch size="lg" />
              </div>
            </Reveal>

            <Reveal delay={0.19}>
              <div className="mt-8 flex flex-wrap items-center gap-2.5">
                <Button asChild size="lg" className="gap-2">
                  <Link href="/chat">
                    <MessageSquare className="h-4 w-4" strokeWidth={1.8} />
                    {t("home.openChat")}
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="gap-2">
                  <Link href="/triage">
                    <Stethoscope className="h-4 w-4" strokeWidth={1.8} />
                    {t("home.openTriage")}
                  </Link>
                </Button>
              </div>
            </Reveal>

            <Reveal delay={0.24}>
              <p className="mt-7 flex items-center gap-2 text-[12px] text-muted-foreground">
                <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-data-self" />
                {t("home.trust")}
              </p>
            </Reveal>
          </div>

          {/* Specimen card */}
          <Reveal delay={0.12} className="min-w-0 lg:col-span-6">
            <div className="relative mx-auto w-full max-w-[560px]">
              <div
                aria-hidden
                className="absolute -inset-3 -z-10 rounded-[2rem] bg-primary/[0.05] blur-2xl"
              />
              <figure className="overflow-hidden rounded-[1.5rem] border border-border bg-card shadow-lift">
                <div className="flex items-center justify-between gap-3 border-b border-border/80 px-5 py-3.5">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary/50" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
                    </span>
                    <span className="text-[10.5px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                      Live specimen
                    </span>
                  </div>
                  <span className="font-mono text-[10.5px] text-muted-foreground/80">
                    CID 2519
                  </span>
                </div>

                <div className="relative h-[300px] w-full bg-[radial-gradient(70%_70%_at_50%_35%,hsl(var(--accent))_0%,transparent_75%)] sm:h-[380px]">
                  <MoleculeViewer
                    atoms={CAFFEINE_ATOMS}
                    bonds={CAFFEINE_BONDS}
                    label={t("home.heroNote")}
                    className="h-full w-full"
                  />
                  <span className="pointer-events-none absolute left-4 top-4 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground/70">
                    ball · stick
                  </span>
                </div>

                <figcaption className="grid gap-3 border-t border-border/80 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-foreground">
                      {t("home.heroNote")} · C₈H₁₀N₄O₂
                    </p>
                    <p className="mt-0.5 text-[11.5px] leading-5 text-muted-foreground">
                      {t("home.heroNoteBody")}
                    </p>
                  </div>
                  <Link
                    href="/drugs/caffeine"
                    className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-primary hover:underline"
                  >
                    Open record
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </figcaption>
              </figure>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── Three ways in ────────────────────────────────────────────── */}
      <section className="border-y border-border bg-muted/35">
        <div className="container py-14 sm:py-16">
          <div className="grid gap-10 lg:grid-cols-[0.8fr_2fr] lg:gap-14">
            <Reveal>
              <div>
                <p className="eyebrow">Start anywhere</p>
                <h2 className="display mt-3 text-[2rem] text-foreground sm:text-[2.4rem]">
                  Three ways to understand.
                </h2>
                <p className="mt-3 max-w-xs text-[13.5px] leading-6 text-muted-foreground">
                  A medicine, a question, or a symptom. Each path uses the same
                  public data and the same safety rules.
                </p>
              </div>
            </Reveal>

            <div className="grid gap-4 sm:grid-cols-3">
              {[
                {
                  href: "/drugs",
                  icon: FlaskConical,
                  kicker: "Look up",
                  title: "A medicine",
                  body: "Formula, label, recalls and a rotatable 3D structure.",
                },
                {
                  href: "/chat",
                  icon: MessageSquare,
                  kicker: "Ask",
                  title: "A question",
                  body: "A cited conversation, with red-flag checks before the model runs.",
                },
                {
                  href: "/triage",
                  icon: Stethoscope,
                  kicker: "Check",
                  title: "A symptom",
                  body: "A deterministic urgency level and clear next steps.",
                },
              ].map((item, i) => (
                <Reveal key={item.href} delay={0.05 * i}>
                  <Link
                    href={item.href}
                    className="group flex h-full flex-col rounded-2xl border border-border bg-card p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-card"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/8 text-primary">
                      <item.icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                    </span>
                    <span className="mt-4 text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                      {item.kicker}
                    </span>
                    <span className="mt-1 text-[17px] font-semibold tracking-tight text-foreground">
                      {item.title}
                    </span>
                    <span className="mt-2 flex-1 text-[12.5px] leading-5 text-muted-foreground">
                      {item.body}
                    </span>
                    <span className="mt-4 inline-flex items-center gap-1 text-[12px] font-medium text-primary">
                      Open
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </Link>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Grounded in sources ──────────────────────────────────────── */}
      <section className="container py-16 sm:py-20">
        <div className="grid gap-10 lg:grid-cols-[0.85fr_2fr] lg:gap-16">
          <Reveal>
            <div className="lg:sticky lg:top-24">
              <p className="eyebrow">The evidence layer</p>
              <h2 className="display mt-3 text-[2rem] text-foreground sm:text-[2.6rem]">
                Real sources,
                <br />
                not model guesses.
              </h2>
              <p className="mt-4 max-w-sm text-[14px] leading-6 text-muted-foreground">
                {t("home.proofBody")}
              </p>
              <Link
                href="/safety"
                className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-medium text-primary hover:underline"
              >
                How we stay honest
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </Reveal>

          <div className="grid gap-3">
            {DATA_SOURCES.map((source, i) => (
              <Reveal key={source.name} delay={0.05 * i}>
                <a
                  href={source.href}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="group grid grid-cols-[auto_1fr_auto] items-start gap-4 rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/30 hover:bg-accent/20"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/8 text-primary">
                    <source.icon className="h-5 w-5" strokeWidth={1.6} />
                  </span>
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <span className="text-[15px] font-semibold tracking-tight text-foreground">
                        {source.name}
                      </span>
                      <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                        {source.org}
                      </span>
                    </span>
                    <span className="mt-1 block text-[13px] leading-6 text-muted-foreground">
                      {source.body}
                    </span>
                  </span>
                  <ArrowUpRight
                    className="mt-1 h-4 w-4 text-muted-foreground/50 transition-colors group-hover:text-primary"
                    strokeWidth={1.6}
                  />
                </a>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Safety / language split ──────────────────────────────────── */}
      <section className="border-y border-border bg-muted/35">
        <div className="container grid gap-4 py-14 sm:py-16 lg:grid-cols-2">
          <Reveal>
            <div className="flex h-full flex-col rounded-2xl border border-data-emergency/20 bg-card p-6 sm:p-8">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-data-emergency/10 text-data-emergency">
                <ShieldCheck className="h-5 w-5" strokeWidth={1.7} />
              </span>
              <h3 className="mt-5 text-[22px] font-semibold tracking-tight text-foreground">
                {t("home.safetyTitle")}
              </h3>
              <p className="mt-2 max-w-md text-[13.5px] leading-6 text-muted-foreground">
                {t("home.safetyBody")}
              </p>
              <div className="mt-5 flex flex-wrap gap-1.5">
                {["Chest pain", "Breathing difficulty", "Stroke signs", "Severe bleeding"].map(
                  (flag) => (
                    <Badge key={flag} variant="danger">
                      {flag}
                    </Badge>
                  )
                )}
              </div>
              <Link
                href="/safety"
                className="mt-auto pt-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-primary hover:underline"
              >
                Read the safety model
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </Reveal>

          <Reveal delay={0.06}>
            <div className="flex h-full flex-col rounded-2xl border border-border bg-card p-6 sm:p-8">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/8 text-primary">
                <Languages className="h-5 w-5" strokeWidth={1.7} />
              </span>
              <h3 className="mt-5 text-[22px] font-semibold tracking-tight text-foreground">
                {t("home.voiceTitle")}
              </h3>
              <p className="mt-2 max-w-md text-[13.5px] leading-6 text-muted-foreground">
                {t("home.voiceBody")}
              </p>
              <div className="mt-5 flex flex-wrap gap-1.5">
                {["English", "हिंदी", "Hinglish"].map((lang) => (
                  <Badge key={lang} variant="teal">
                    {lang}
                  </Badge>
                ))}
              </div>
              <Link
                href="/chat"
                className="mt-auto pt-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-primary hover:underline"
              >
                Try the microphone
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── CTA ──────────────────────────────────────────────────────── */}
      <section className="container py-16 sm:py-20">
        <Reveal>
          <div className="relative overflow-hidden rounded-[1.75rem] border border-border bg-card px-6 py-12 shadow-soft sm:px-12 sm:py-16">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-primary/[0.09] blur-3xl"
            />
            <div className="relative max-w-2xl">
              <p className="eyebrow">{t("home.ctaTitle")}</p>
              <h2 className="display mt-3 text-[2.2rem] text-foreground sm:text-[3rem]">
                {t("home.ctaBody")}
              </h2>
              <div className="mt-7 flex flex-wrap gap-2.5">
                <Button asChild size="lg">
                  <Link href="/drugs">
                    <FlaskConical className="h-4 w-4" />
                    Search a medicine
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link href="/articles">
                    <BookOpen className="h-4 w-4" />
                    Browse the library
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
