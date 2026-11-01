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

export const metadata: Metadata = {
  title: "About",
  description:
    "Why MediAI 2.0 exists: a calm, cited, honest health-information product built on public medical data.",
};

const PILLARS = [
  {
    icon: ShieldCheck,
    title: "Honesty is the feature",
    body: "Most health AI fails by sounding certain. MediAI is designed to show its sources, name its limits, and escalate emergencies before a model can say anything.",
  },
  {
    icon: Globe2,
    title: "Built for how India asks",
    body: "English, Hindi and Hinglish — in the interface, in the answer, in speech-to-text and in the voice reply. Not an afterthought translation layer.",
  },
  {
    icon: Boxes,
    title: "Free-tier, no invented data",
    body: "Public APIs and free model tiers only. If a source has no record, the product says so. Nothing is fabricated to look complete.",
  },
];

const STACK = [
  { name: "Next.js 14", role: "App Router, server components, streaming", icon: Layers },
  { name: "Turso (libSQL)", role: "Users, sessions, chats, records, quota", icon: Database },
  { name: "PubChem", role: "Compounds, names, 2D/3D structures", icon: FlaskConical },
  { name: "openFDA", role: "Labels, boxed warnings, recalls", icon: BookOpen },
  { name: "Europe PMC", role: "Open-access literature and citations", icon: Braces },
  { name: "Sarvam", role: "Hindi and Hinglish speech", icon: Mic },
];

const SURFACES = [
  {
    href: "/drugs",
    title: "Drug lookup",
    body: "Search a compound, read its label, rotate the real 3D structure.",
    icon: FlaskConical,
  },
  {
    href: "/chat",
    title: "Ask MediAI",
    body: "A conversation with citations and a red-flag check before every answer.",
    icon: Sparkles,
  },
  {
    href: "/triage",
    title: "Symptom check",
    body: "A deterministic urgency level, with next steps instead of a diagnosis.",
    icon: Stethoscope,
  },
  {
    href: "/library",
    title: "Health library",
    body: "Open-access abstracts you can read, cite and save.",
    icon: BookOpen,
  },
  {
    href: "/interactions",
    title: "Interaction check",
    body: "The label sections that matter, with an honest disclaimer.",
    icon: ShieldCheck,
  },
  {
    href: "/voice",
    title: "Voice",
    body: "Push-to-talk in three languages, answered back out loud.",
    icon: Waves,
  },
];

export default function AboutPage() {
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
                Version 2.0
              </Badge>
              <h1 className="display mt-5 text-[2.6rem] leading-[1.03] text-foreground sm:text-[3.8rem]">
                A health reference that admits what it doesn&apos;t know.
              </h1>
              <p className="mt-5 max-w-2xl text-[15px] leading-7 text-muted-foreground">
                MediAI is an independent product built on public medical data. It is not a hospital,
                not a clinic, and not a replacement for one. It is a careful reading companion for the
                moments before and after you speak to a clinician.
              </p>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
                <p className="eyebrow">The promise, in one line</p>
                <p className="display mt-3 text-[1.5rem] leading-snug text-foreground">
                  “Show the source, name the limit, and never let a model outrank an emergency.”
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <Button asChild size="sm" className="gap-1.5">
                    <Link href="/chat">
                      Try it
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link href="/safety">Read the safety model</Link>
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
              <article key={pillar.title} className="rounded-2xl border border-border bg-card p-6 shadow-soft">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/[0.08] text-primary">
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.7} />
                </span>
                <h2 className="mt-4 text-[16px] font-semibold tracking-tight text-foreground">
                  {pillar.title}
                </h2>
                <p className="mt-2 text-[13px] leading-6 text-muted-foreground">{pillar.body}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="border-y border-border bg-muted/25">
        <div className="container py-12 sm:py-16">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="eyebrow">Why 2.0</p>
              <h2 className="display mt-3 text-[2rem] leading-tight text-foreground">
                The first version looked like every other AI product.
              </h2>
              <p className="mt-4 text-[13px] leading-6 text-muted-foreground">
                Version 2.0 is a deliberate rebuild: a warm editorial design, a real molecule in the
                hero, and flows that finish. The point was not to add more features — it was to make
                every existing one trustworthy.
              </p>
            </div>

            <div className="lg:col-span-8">
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  {
                    title: "From chatbot to reference",
                    body: "Answers now start with retrieved sources, not a blank prompt. The model is a writer, not the authority.",
                  },
                  {
                    title: "From guess to rule",
                    body: "Urgency is computed deterministically. A model may add context, but it cannot lower the level.",
                  },
                  {
                    title: "From demo to product",
                    body: "Auth, saved reading, a medicine cabinet, reminders, export and account deletion all work end to end.",
                  },
                  {
                    title: "From English-only to three languages",
                    body: "The locale follows the whole stack: UI, prompts, speech recognition and speech synthesis.",
                  },
                ].map((item) => (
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
          <p className="eyebrow">What is inside</p>
          <h2 className="display mt-3 text-[2rem] leading-tight text-foreground sm:text-[2.5rem]">
            Six surfaces, one standard.
          </h2>
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SURFACES.map((surface) => {
            const Icon = surface.icon;
            return (
              <Link
                key={surface.href}
                href={surface.href}
                className="group flex flex-col rounded-2xl border border-border bg-card p-5 transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-card"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/[0.08] text-primary">
                  <Icon className="h-4 w-4" strokeWidth={1.7} />
                </span>
                <p className="mt-3 flex items-center gap-1 text-[14px] font-semibold text-foreground group-hover:text-primary">
                  {surface.title}
                  <ArrowRight className="h-3.5 w-3.5 -rotate-45 opacity-0 transition-all group-hover:rotate-0 group-hover:opacity-100" />
                </p>
                <p className="mt-1.5 text-[12px] leading-5 text-muted-foreground">{surface.body}</p>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="border-t border-border bg-muted/25">
        <div className="container py-12 sm:py-16">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="eyebrow">Built with</p>
              <h2 className="display mt-3 text-[2rem] leading-tight text-foreground">
                A small, legible stack.
              </h2>
              <p className="mt-4 text-[13px] leading-6 text-muted-foreground">
                Every layer is something you can inspect or replace. Secrets stay server-side; the
                browser never receives a provider key.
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
                        <p className="text-[11px] leading-5 text-muted-foreground">{item.role}</p>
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
              <p className="eyebrow">A last thing</p>
              <h2 className="display mt-2 text-[1.8rem] leading-snug text-foreground">
                If something feels wrong, close the app and get help.
              </h2>
              <p className="mt-3 text-[13px] leading-6 text-muted-foreground">
                No product should stand between you and care. MediAI is here for the reading, the
                questions and the preparation — not for the emergency.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="destructive" className="gap-2">
                <a href="tel:112">Call 112</a>
              </Button>
              <Button asChild variant="outline">
                <Link href="/safety">Safety model</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
