import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  BrainCircuit,
  Database,
  FileCheck2,
  FlaskConical,
  HeartPulse,
  Lock,
  Phone,
  Scale,
  ShieldCheck,
  ShieldX,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { getT } from "@/lib/locale-server";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function generateMetadata(): Metadata {
  const { t } = getT();
  return {
    title: t("safety.title"),
    description: t("meta.safetyDesc"),
  };
}

const PRINCIPLES = [
  {
    icon: ShieldX,
    titleKey: "safety.p1Title",
    bodyKey: "safety.p1Body",
  },
  {
    icon: FileCheck2,
    titleKey: "safety.p2Title",
    bodyKey: "safety.p2Body",
  },
  {
    icon: Scale,
    titleKey: "safety.p3Title",
    bodyKey: "safety.p3Body",
  },
  {
    icon: ShieldCheck,
    titleKey: "safety.p4Title",
    bodyKey: "safety.p4Body",
  },
];

const FLOW = [
  {
    step: "01",
    titleKey: "safety.f1Title",
    bodyKey: "safety.f1Body",
    icon: ShieldCheck,
  },
  {
    step: "02",
    titleKey: "safety.f2Title",
    bodyKey: "safety.f2Body",
    icon: Database,
  },
  {
    step: "03",
    titleKey: "safety.f3Title",
    bodyKey: "safety.f3Body",
    icon: BrainCircuit,
  },
  {
    step: "04",
    titleKey: "safety.f4Title",
    bodyKey: "safety.f4Body",
    icon: Sparkles,
  },
];

const RED_FLAG_KEYS = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `safety.flag${n}`);

const SOURCES = [
  {
    name: "PubChem (NIH)",
    href: "https://pubchem.ncbi.nlm.nih.gov/",
    bodyKey: "safety.sourcePubchem",
    icon: FlaskConical,
  },
  {
    name: "openFDA",
    href: "https://open.fda.gov/",
    bodyKey: "safety.sourceOpenfda",
    icon: FileCheck2,
  },
  {
    name: "Europe PMC",
    href: "https://europepmc.org/",
    bodyKey: "safety.sourceEpmc",
    icon: BookOpen,
  },
  {
    name: "MedlinePlus",
    href: "https://medlineplus.gov/",
    bodyKey: "safety.sourceMedline",
    icon: HeartPulse,
  },
];

export default function SafetyPage() {
  const { t } = getT();

  return (
    <div>
      <section className="relative overflow-hidden border-b border-border">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-grid opacity-40 [mask-image:radial-gradient(70%_80%_at_50%_0%,black,transparent)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 top-0 h-80 w-80 rounded-full bg-primary/[0.07] blur-3xl"
        />
        <div className="container py-14 sm:py-20">
          <div className="max-w-3xl">
            <Badge variant="teal" className="px-3 py-1">
              <ShieldCheck className="h-3 w-3" />
              {t("safety.badge")}

            </Badge>
            <h1 className="display mt-5 text-[2.6rem] leading-[1.04] text-foreground sm:text-[3.6rem]">
              {t("safety.title")}

            </h1>
            <p className="mt-5 max-w-2xl text-[15px] leading-7 text-muted-foreground">
              {t("safety.intro")}
            </p>
          </div>

          <div className="mt-9 flex flex-wrap gap-2">
            <Button asChild className="gap-2">
              <Link href="/chat">
                <Stethoscope className="h-4 w-4" strokeWidth={1.8} />
                {t("nav.chat")}
              </Link>
            </Button>
            <Button asChild variant="outline" className="gap-2">
              <Link href="/about">
                {t("safety.why")}
                <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="container py-12 sm:py-16">
        <div className="grid gap-4 sm:grid-cols-2">
          {PRINCIPLES.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.titleKey}
                className="rounded-2xl border border-border bg-card p-6 shadow-soft"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/[0.08] text-primary">
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.7} />
                </span>
                <h2 className="mt-4 text-[16px] font-semibold tracking-tight text-foreground">
                  {t(item.titleKey)}
                </h2>
                <p className="mt-2 text-[13px] leading-6 text-muted-foreground">{t(item.bodyKey)}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="border-y border-border bg-muted/25">
        <div className="container py-12 sm:py-16">
          <div className="max-w-2xl">
            <p className="eyebrow">{t("safety.flowEyebrow")}</p>
            <h2 className="display mt-3 text-[2rem] leading-tight text-foreground sm:text-[2.5rem]">
              {t("safety.flowTitle")}
            </h2>
          </div>

          <ol className="mt-9 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {FLOW.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.step} className="relative rounded-2xl border border-border bg-card p-5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-semibold tracking-[0.16em] text-primary">
                      {item.step}
                    </span>
                    <Icon className="h-4 w-4 text-muted-foreground/70" strokeWidth={1.7} />
                  </div>
                  <h3 className="mt-3 text-[14px] font-semibold leading-5 text-foreground">
                    {t(item.titleKey)}
                  </h3>
                  <p className="mt-1.5 text-[12px] leading-5 text-muted-foreground">{t(item.bodyKey)}</p>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <section className="container py-12 sm:py-16">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-data-emergency/12 text-data-emergency">
                <AlertTriangle className="h-4 w-4" strokeWidth={1.9} />
              </span>
              <h2 className="text-[19px] font-semibold tracking-tight text-foreground">
                {t("safety.redFlagsTitle")}
              </h2>
            </div>
            <p className="mt-3 max-w-xl text-[13px] leading-6 text-muted-foreground">
              {t("safety.redFlagsBody")}
            </p>

            <ul className="mt-5 grid gap-2 sm:grid-cols-2">
              {RED_FLAG_KEYS.map((key) => (
                <li
                  key={key}
                  className="flex items-start gap-2.5 rounded-xl border border-data-emergency/15 bg-data-emergency/[0.04] px-3.5 py-2.5 text-[12px] leading-5 text-foreground/85"
                >
                  <span aria-hidden className="mt-[0.55em] h-1 w-1 shrink-0 rounded-full bg-data-emergency" />
                  {t(key)}
                </li>
              ))}
            </ul>
          </div>

          <aside className="lg:col-span-5">
            <div className="rounded-2xl border border-data-emergency/25 bg-data-emergency/[0.05] p-5">
              <p className="flex items-center gap-2 text-[13px] font-semibold text-foreground">
                <Phone className="h-4 w-4 text-data-emergency" strokeWidth={1.9} />
                {t("safety.emergencyTitle")}

              </p>
              <p className="mt-2 text-[12px] leading-5 text-muted-foreground">
                {t("safety.emergencyBody")}
              </p>
              <a
                href="tel:112"
                className="mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-data-emergency px-5 text-[12.5px] font-medium text-white transition-opacity hover:opacity-90"
              >
                {t("common.call112")}
              </a>
            </div>

            <div className="mt-4 rounded-2xl border border-border bg-card p-5">
              <p className="flex items-center gap-2 text-[13px] font-semibold text-foreground">
                <Lock className="h-4 w-4 text-primary" strokeWidth={1.8} />
                {t("safety.dataTitle")}

              </p>
              <ul className="mt-3 space-y-2.5 text-[12px] leading-5 text-muted-foreground">
                <li>{t("safety.data1")}</li>
                <li>{t("safety.data2")}</li>
                <li>{t("safety.data3")}</li>
                <li>{t("safety.data4")}</li>
              </ul>
            </div>
          </aside>
        </div>
      </section>

      <section className="border-y border-border bg-muted/25">
        <div className="container py-12 sm:py-16">
          <div className="max-w-2xl">
            <p className="eyebrow">{t("safety.sourcesEyebrow")}</p>
            <h2 className="display mt-3 text-[2rem] leading-tight text-foreground sm:text-[2.5rem]">
              {t("safety.sourcesTitle")}
            </h2>
            <p className="mt-3 text-[13px] leading-6 text-muted-foreground">
              {t("safety.sourcesBody")}
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SOURCES.map((source) => {
              const Icon = source.icon;
              return (
                <a
                  key={source.name}
                  href={source.href}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="lift press group rounded-2xl border border-border bg-card p-5 transition-[transform,border-color] duration-base ease-soft hover:border-primary/30"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/[0.08] text-primary">
                    <Icon className="h-4 w-4" strokeWidth={1.7} />
                  </span>
                  <p className="mt-3 flex items-center gap-1 text-[13px] font-semibold text-foreground group-hover:text-primary">
                    {source.name}
                    <ArrowRight className="h-3 w-3 -rotate-45 opacity-0 transition-opacity group-hover:opacity-100" />
                  </p>
                  <p className="mt-1.5 text-[11.5px] leading-5 text-muted-foreground">{t(source.bodyKey)}</p>
                </a>
              );
            })}
          </div>
        </div>
      </section>

      <section className="container py-12 sm:py-16">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
            <p className="eyebrow">{t("safety.limitsEyebrow")}</p>
            <h2 className="mt-2 text-[18px] font-semibold tracking-tight text-foreground">
              {t("safety.limitsTitle")}
            </h2>
            <ul className="mt-4 space-y-3">
              {[1, 2, 3, 4, 5]
                .map((n) => t(`safety.limit${n}`))
                .map((limit) => (
                <li key={limit} className="flex gap-2.5 text-[12.5px] leading-6 text-muted-foreground">
                  <span aria-hidden className="mt-[0.62em] h-1 w-1 shrink-0 rounded-full bg-primary/60" />
                  {limit}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-border bg-muted/30 p-6">
            <div>
              <p className="eyebrow">{t("safety.shortEyebrow")}</p>
              <p className="display mt-3 text-[1.6rem] leading-snug text-foreground">
                {t("safety.shortQuote")}
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              <Button asChild className="gap-2">
                <Link href="/triage">
                  <Stethoscope className="h-4 w-4" strokeWidth={1.8} />
                  {t("nav.triage")}
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/about">{t("safety.aboutLink")}</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
