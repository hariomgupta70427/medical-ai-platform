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

export const metadata: Metadata = {
  title: "How MediAI stays honest",
  description:
    "MediAI's safety model: deterministic red-flag escalation, cited answers, no diagnosis, no personal dosing, and a degraded fallback instead of an error.",
};

const PRINCIPLES = [
  {
    icon: ShieldX,
    title: "It is not a diagnosis",
    body: "MediAI never tells you that you have a condition. It gives general health information, an urgency level and next steps. A clinician who can examine you makes the diagnosis.",
  },
  {
    icon: FileCheck2,
    title: "Sourced, or clearly labelled",
    body: "Drug facts come from PubChem and openFDA labels. Reading comes from Europe PMC. When a model writes an answer, it is told what those sources say and cites them inline.",
  },
  {
    icon: Scale,
    title: "No personal doses",
    body: "We do not calculate a dose for you. What appears about a medicine is the general label text, or what you recorded yourself in your cabinet.",
  },
  {
    icon: ShieldCheck,
    title: "Red flags never wait for a model",
    body: "A fixed, deterministic detector reads every question and symptom check before any AI call. Chest pain, breathing difficulty, stroke signs and self-harm language escalate immediately.",
  },
];

const FLOW = [
  {
    step: "01",
    title: "Your words are checked first",
    body: "A rule-based red-flag detector runs on the raw text. It does not depend on a model, a network call, or a provider being available.",
    icon: ShieldCheck,
  },
  {
    step: "02",
    title: "Real sources are retrieved",
    body: "PubChem for compounds, openFDA for label sections and recalls, Europe PMC for published abstracts. Retrieval happens before generation.",
    icon: Database,
  },
  {
    step: "03",
    title: "The model is constrained",
    body: "The prompt includes the retrieved passages and strict instructions: cite what you used, do not diagnose, do not give a personal dose, never lower an urgency level.",
    icon: BrainCircuit,
  },
  {
    step: "04",
    title: "If AI is unavailable, you still get an answer",
    body: "The multi-provider cascade has one shared deadline. When every leg is busy, MediAI shows a sourced, clearly-labelled general answer instead of an error page.",
    icon: Sparkles,
  },
];

const RED_FLAGS = [
  "Chest pain or pressure, especially spreading to the arm, jaw or back",
  "Severe difficulty breathing, or blue lips",
  "Face drooping, arm weakness, slurred speech — stroke signs",
  "Sudden worst-ever headache, or a seizure",
  "Heavy bleeding that will not stop",
  "A stiff neck with fever and rash",
  "Thoughts of harming yourself or someone else",
  "A baby who is floppy, not feeding, or has a high fever",
];

const SOURCES = [
  {
    name: "PubChem (NIH)",
    href: "https://pubchem.ncbi.nlm.nih.gov/",
    body: "Compound identity, names, molecular formula, 2D and 3D structures, and safety summaries.",
    icon: FlaskConical,
  },
  {
    name: "openFDA",
    href: "https://open.fda.gov/",
    body: "Official US drug label sections, boxed warnings, contraindications, interactions and recalls.",
    icon: FileCheck2,
  },
  {
    name: "Europe PMC",
    href: "https://europepmc.org/",
    body: "Open-access biomedical literature, citation metadata and published abstracts.",
    icon: BookOpen,
  },
  {
    name: "MedlinePlus",
    href: "https://medlineplus.gov/",
    body: "Plain-language reference material used to keep general explanations grounded.",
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
              Safety model
            </Badge>
            <h1 className="display mt-5 text-[2.6rem] leading-[1.04] text-foreground sm:text-[3.6rem]">
              How MediAI stays honest.
            </h1>
            <p className="mt-5 max-w-2xl text-[15px] leading-7 text-muted-foreground">
              A health product earns trust by being clear about what it cannot do. These are the rules
              the product is built on — not marketing claims, but constraints in the code.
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
                Why this exists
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
                key={item.title}
                className="rounded-2xl border border-border bg-card p-6 shadow-soft"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/[0.08] text-primary">
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.7} />
                </span>
                <h2 className="mt-4 text-[16px] font-semibold tracking-tight text-foreground">
                  {item.title}
                </h2>
                <p className="mt-2 text-[13px] leading-6 text-muted-foreground">{item.body}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="border-y border-border bg-muted/25">
        <div className="container py-12 sm:py-16">
          <div className="max-w-2xl">
            <p className="eyebrow">What happens when you ask</p>
            <h2 className="display mt-3 text-[2rem] leading-tight text-foreground sm:text-[2.5rem]">
              Rules, then sources, then a constrained model.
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
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-[12px] leading-5 text-muted-foreground">{item.body}</p>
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
                Red flags that always escalate
              </h2>
            </div>
            <p className="mt-3 max-w-xl text-[13px] leading-6 text-muted-foreground">
              If any of these appear, MediAI stops the normal flow and shows emergency guidance. It
              does not wait for an AI provider, and no model is allowed to soften the result.
            </p>

            <ul className="mt-5 grid gap-2 sm:grid-cols-2">
              {RED_FLAGS.map((flag) => (
                <li
                  key={flag}
                  className="flex items-start gap-2.5 rounded-xl border border-data-emergency/15 bg-data-emergency/[0.04] px-3.5 py-2.5 text-[12px] leading-5 text-foreground/85"
                >
                  <span aria-hidden className="mt-[0.55em] h-1 w-1 shrink-0 rounded-full bg-data-emergency" />
                  {flag}
                </li>
              ))}
            </ul>
          </div>

          <aside className="lg:col-span-5">
            <div className="rounded-2xl border border-data-emergency/25 bg-data-emergency/[0.05] p-5">
              <p className="flex items-center gap-2 text-[13px] font-semibold text-foreground">
                <Phone className="h-4 w-4 text-data-emergency" strokeWidth={1.9} />
                In an emergency
              </p>
              <p className="mt-2 text-[12px] leading-5 text-muted-foreground">
                Call your local emergency number now. In India, dial 112. Do not wait for an app to
                decide whether it is serious.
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
                Your data
              </p>
              <ul className="mt-3 space-y-2.5 text-[12px] leading-5 text-muted-foreground">
                <li>No ads, no data resale, no third-party analytics profiles.</li>
                <li>Chats are stored only if you are signed in; guests are not persisted.</li>
                <li>Symptom records are pseudonymised — no name or phone number is attached.</li>
                <li>You can export everything as JSON, or delete the account in one action.</li>
              </ul>
            </div>
          </aside>
        </div>
      </section>

      <section className="border-y border-border bg-muted/25">
        <div className="container py-12 sm:py-16">
          <div className="max-w-2xl">
            <p className="eyebrow">Where the facts come from</p>
            <h2 className="display mt-3 text-[2rem] leading-tight text-foreground sm:text-[2.5rem]">
              Public data, named in the open.
            </h2>
            <p className="mt-3 text-[13px] leading-6 text-muted-foreground">
              Every answer that uses a source links to it. If a record is missing, the product says so
              rather than inventing one.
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
                  className="group rounded-2xl border border-border bg-card p-5 transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-card"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/[0.08] text-primary">
                    <Icon className="h-4 w-4" strokeWidth={1.7} />
                  </span>
                  <p className="mt-3 flex items-center gap-1 text-[13px] font-semibold text-foreground group-hover:text-primary">
                    {source.name}
                    <ArrowRight className="h-3 w-3 -rotate-45 opacity-0 transition-opacity group-hover:opacity-100" />
                  </p>
                  <p className="mt-1.5 text-[11.5px] leading-5 text-muted-foreground">{source.body}</p>
                </a>
              );
            })}
          </div>
        </div>
      </section>

      <section className="container py-12 sm:py-16">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
            <p className="eyebrow">Known limits</p>
            <h2 className="mt-2 text-[18px] font-semibold tracking-tight text-foreground">
              What this product cannot do
            </h2>
            <ul className="mt-4 space-y-3">
              {[
                "It cannot examine you, order tests, or see your full history.",
                "It does not replace a pharmacist for interaction checks — labels are not a pairwise database.",
                "It cannot guarantee that an AI answer is complete; the cited source is the authority.",
                "Reminders are best-effort while the browser is open, not a medical-grade alarm.",
                "It is not a prescribing tool. Doses in your cabinet are what you typed.",
              ].map((limit) => (
                <li key={limit} className="flex gap-2.5 text-[12.5px] leading-6 text-muted-foreground">
                  <span aria-hidden className="mt-[0.62em] h-1 w-1 shrink-0 rounded-full bg-primary/60" />
                  {limit}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-border bg-muted/30 p-6">
            <div>
              <p className="eyebrow">The short version</p>
              <p className="display mt-3 text-[1.6rem] leading-snug text-foreground">
                “Here is what the sources say, here is how urgent it sounds, and here is when to stop
                reading and get help.”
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
                <Link href="/about">About MediAI</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
