import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Boxes,
  Braces,
  Database,
  FlaskConical,
  Globe2,
  HeartPulse,
  Layers,
  Mic,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Waves,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { getT } from "@/lib/locale-server";

export function generateMetadata(): Metadata {
  const { t } = getT();
  return {
    title: t("nav.about"),
    description: t("meta.aboutDesc"),
  };
}

const PILLARS = [
  {
    icon: ShieldCheck,
    titleKey: "about.pillar1Title",
    bodyKey: "about.pillar1Body",
  },
  {
    icon: Globe2,
    titleKey: "about.pillar2Title",
    bodyKey: "about.pillar2Body",
  },
  {
    icon: Boxes,
    titleKey: "about.pillar3Title",
    bodyKey: "about.pillar3Body",
  },
];

const STACK = [
  { name: "Next.js 14", roleKey: "about.stackNext", icon: Layers },
  { name: "Turso (libSQL)", roleKey: "about.stackTurso", icon: Database },
  { name: "PubChem", roleKey: "about.stackPubchem", icon: FlaskConical },
  { name: "openFDA", roleKey: "about.stackOpenfda", icon: BookOpen },
  { name: "Europe PMC", roleKey: "about.stackEpmc", icon: Braces },
  { name: "Sarvam", roleKey: "about.stackSarvam", icon: Mic },
];

const SURFACES = [
  {
    href: "/drugs",
    titleKey: "drugs.title",
    bodyKey: "about.drugsBody",
    icon: FlaskConical,
  },
  {
    href: "/chat",
    titleKey: "nav.chat",
    bodyKey: "about.chatBody",
    icon: Sparkles,
  },
  {
    href: "/triage",
    titleKey: "triage.title",
    bodyKey: "about.triageBody",
    icon: Stethoscope,
  },
  {
    href: "/library",
    titleKey: "articles.title",
    bodyKey: "about.libraryBody",
    icon: BookOpen,
  },
  {
    href: "/interactions",
    titleKey: "about.interactionsTitle",
    bodyKey: "about.interactionsBody",
    icon: ShieldCheck,
  },
  {
    href: "/voice",
    titleKey: "about.voiceTitle",
    bodyKey: "about.voiceBody",
    icon: Waves,
  },
];

export default function AboutPage() {
  const { t } = getT();

  return (
    <div>
      <section className="relative overflow-hidden border-b border-border">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-grid opacity-40 [mask-image:radial-gradient(70%_80%_at_50%_0%,black,transparent)]"
        />
        <div className="container py-14 sm:py-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <Logo size={32} />
              <Badge variant="teal" className="mt-6 px-3 py-1">
                <HeartPulse className="h-3 w-3" />
                {t("about.version")}
              </Badge>
              <h1 className="display mt-5 text-[2.6rem] leading-[1.03] text-foreground sm:text-[3.8rem]">
                {t("about.title")}
              </h1>
              <p className="mt-5 max-w-2xl text-[15px] leading-7 text-muted-foreground">
                {t("about.intro")}
              </p>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
                <p className="eyebrow">{t("about.promiseEyebrow")}</p>
                <p className="display mt-3 text-[1.5rem] leading-snug text-foreground">
                  {t("about.promiseQuote")}
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <Button asChild size="sm" className="gap-1.5">
                    <Link href="/chat">
                      {t("about.tryIt")}

                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link href="/safety">{t("home.readSafety")}</Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="container py-12 sm:py-16">
        <div className="grid gap-4 sm:grid-cols-3">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <article key={pillar.titleKey} className="rounded-2xl border border-border bg-card p-6 shadow-soft">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/[0.08] text-primary">
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.7} />
                </span>
                <h2 className="mt-4 text-[16px] font-semibold tracking-tight text-foreground">
                  {t(pillar.titleKey)}
                </h2>
                <p className="mt-2 text-[13px] leading-6 text-muted-foreground">{t(pillar.bodyKey)}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="border-y border-border bg-muted/25">
        <div className="container py-12 sm:py-16">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="eyebrow">{t("about.whyEyebrow")}</p>
              <h2 className="display mt-3 text-[2rem] leading-tight text-foreground">
                {t("about.whyTitle")}
              </h2>
              <p className="mt-4 text-[13px] leading-6 text-muted-foreground">
                {t("about.whyBody")}
              </p>
            </div>

            <div className="lg:col-span-8">
              <div className="grid gap-3 sm:grid-cols-2">
                {[1, 2, 3, 4]
                  .map((n) => ({
                    title: t(`about.shift${n}Title`),
                    body: t(`about.shift${n}Body`),
                  }))
                  .map((item) => (
                  <div key={item.title} className="rounded-2xl border border-border bg-card p-5">
                    <p className="text-[13.5px] font-semibold text-foreground">{item.title}</p>
                    <p className="mt-1.5 text-[12px] leading-5 text-muted-foreground">{item.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="container py-12 sm:py-16">
        <div className="max-w-2xl">
          <p className="eyebrow">{t("about.insideEyebrow")}</p>
          <h2 className="display mt-3 text-[2rem] leading-tight text-foreground sm:text-[2.5rem]">
            {t("about.insideTitle")}
          </h2>
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SURFACES.map((surface) => {
            const Icon = surface.icon;
            return (
              <Link
                key={surface.href}
                href={surface.href}
                className="lift press group flex flex-col rounded-2xl border border-border bg-card p-5 transition-[transform,border-color] duration-base ease-soft hover:border-primary/30"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/[0.08] text-primary">
                  <Icon className="h-4 w-4" strokeWidth={1.7} />
                </span>
                <p className="mt-3 flex items-center gap-1 text-[14px] font-semibold text-foreground group-hover:text-primary">
                  {t(surface.titleKey)}
                  <ArrowRight className="h-3.5 w-3.5 -rotate-45 opacity-0 transition-[transform,opacity] duration-base ease-soft group-hover:rotate-0 group-hover:opacity-100" />
                </p>
                <p className="mt-1.5 text-[12px] leading-5 text-muted-foreground">{t(surface.bodyKey)}</p>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="border-t border-border bg-muted/25">
        <div className="container py-12 sm:py-16">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="eyebrow">{t("about.builtEyebrow")}</p>
              <h2 className="display mt-3 text-[2rem] leading-tight text-foreground">
                {t("about.stackTitle")}
              </h2>
              <p className="mt-4 text-[13px] leading-6 text-muted-foreground">
                {t("about.stackBody")}
              </p>
            </div>

            <div className="lg:col-span-8">
              <ul className="grid gap-2 sm:grid-cols-2">
                {STACK.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li
                      key={item.name}
                      className="flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-3"
                    >
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/[0.07] text-primary">
                        <Icon className="h-3.5 w-3.5" strokeWidth={1.8} />
                      </span>
                      <div>
                        <p className="text-[12.5px] font-semibold text-foreground">{item.name}</p>
                        <p className="text-[11px] leading-5 text-muted-foreground">{t(item.roleKey)}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="container py-12 sm:py-16">
        <div className="rounded-3xl border border-border bg-card p-7 shadow-soft sm:p-10">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-xl">
              <p className="eyebrow">{t("about.lastEyebrow")}</p>
              <h2 className="display mt-2 text-[1.8rem] leading-snug text-foreground">
                {t("about.lastTitle")}
              </h2>
              <p className="mt-3 text-[13px] leading-6 text-muted-foreground">
                {t("about.lastBody")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="destructive" className="gap-2">
                <a href="tel:112">{t("common.call112")}</a>
              </Button>
              <Button asChild variant="outline">
                <Link href="/safety">{t("about.safetyModel")}</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
