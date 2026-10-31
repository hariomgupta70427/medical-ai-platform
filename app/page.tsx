"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, FlaskConical, MessageCircle, Languages, ArrowRight } from "lucide-react";
import { Reveal } from "@/components/reveal";
import { MoleculeViewer } from "@/components/molecule-viewer";

const PROOF = [
  "Real 3D structure from PubChem",
  "English · हिंदी · Hinglish",
  "Sources shown on every answer",
  "0 MB of model on first load",
];

const FEATURES = [
  {
    icon: FlaskConical,
    title: "Drug lookup, from real data",
    body: "Search a medicine and read properties straight from the public PubChem database — formula, weight, an image, and a rotatable 3D molecule.",
    href: "/drugs",
    cta: "Search a drug",
  },
  {
    icon: MessageCircle,
    title: "Symptom triage with guardrails",
    body: "A structured interview with clear next steps and deterministic red-flag escalation. General information only, never a diagnosis.",
    href: "/safety",
    cta: "How we stay safe",
  },
  {
    icon: Languages,
    title: "In your language, by voice",
    body: "Ask by text or push-to-talk voice in English, Hindi, or Hinglish. The whole site reads in your language, not just chat.",
    href: "/articles",
    cta: "Browse the library",
  },
];

export default function HomePage() {
  const [q, setQ] = useState("");

  return (
    <main>
      {/* Hero */}
      <section className="container pt-10 pb-16 sm:pt-16 sm:pb-20 lg:grid lg:grid-cols-12 lg:items-center lg:gap-12">
        <div className="lg:col-span-6">
          <Reveal>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">
              General health information
            </p>
          </Reveal>
          <Reveal delay={0.05}>
            <h1 className="mt-4 max-w-xl text-4xl font-semibold leading-[1.05] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Understand a medicine, a molecule, or a symptom.
            </h1>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted-foreground">
              MediAI looks up a drug from real public sources, opens its
              molecule in 3D, or walks you through a symptom with clear next
              steps — in English, Hindi, or Hinglish.
            </p>
          </Reveal>

          <Reveal delay={0.15}>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/drugs"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground shadow-soft transition hover:bg-primary/90"
              >
                Search a drug <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/articles"
                className="inline-flex h-11 items-center justify-center rounded-md border border-border bg-card px-6 text-sm font-medium text-foreground transition hover:bg-muted"
              >
                Browse the library
              </Link>
            </div>
          </Reveal>

          <Reveal delay={0.2}>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2">
              {PROOF.map((p) => (
                <li key={p} className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="h-1 w-1 rounded-full bg-primary" aria-hidden />
                  {p}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>

        <Reveal delay={0.1} className="mt-10 lg:col-span-6 lg:mt-0">
          <div className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-card">
            <div className="h-[340px] w-full sm:h-[420px]">
              <MoleculeViewer className="h-full w-full" />
            </div>
            <div className="border-t border-border px-5 py-3">
              <p className="text-xs text-muted-foreground">
                Caffeine · CID 2519 — real 3D structure from PubChem (NLM/NIH), C8H10N4O2
              </p>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Try-it interaction */}
      <section className="border-y border-border bg-muted/40">
        <div className="container py-14">
          <Reveal>
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                Look up a drug right now
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Enter a name — e.g. aspirin, paracetamol, caffeine — and open
                its real PubChem record.
              </p>
              <form
                className="mt-6 flex flex-col gap-3 sm:flex-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (q.trim()) window.location.href = `/drugs?q=${encodeURIComponent(q.trim())}`;
                }}
              >
                <input
                  type="text"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="e.g. aspirin"
                  aria-label="Drug name"
                  className="h-11 flex-1 rounded-md border border-input bg-card px-4 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <button
                  type="submit"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
                >
                  <Search className="h-4 w-4" /> Look up
                </button>
              </form>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Features */}
      <section className="container py-16 sm:py-20">
        <Reveal>
          <h2 className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
            Built for a real health question.
          </h2>
        </Reveal>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={0.05 * i}>
              <div className="flex h-full flex-col rounded-2xl border border-border bg-card p-6 shadow-soft">
                <span className="flex h-10 w-10 items-center justify-center rounded-md bg-accent text-primary">
                  <f.icon className="h-5 w-5" strokeWidth={1.75} />
                </span>
                <h3 className="mt-4 text-lg font-semibold tracking-tight">{f.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
                <Link href={f.href} className="mt-5 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                  {f.cta} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </Reveal>
          ))}
        </div>
      </section>
    </main>
  );
}