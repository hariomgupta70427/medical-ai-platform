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
import { entranceStyle } from "@/components/motion";
import { CAFFEINE_ATOMS, CAFFEINE_BONDS } from "@/lib/caffeine";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

/*
 * Home page.
 *
 * Motion plan, stated once so the rest of the file can be read quickly:
 *
 *   Above the fold → `motion-enter` + entranceStyle(). Pure CSS, no JS, no
 *   observer, so the headline is not waiting on hydration to become
 *   visible. Delays are kept at or under ~140ms because the h1 is the LCP
 *   candidate and a fill-mode entrance holds it at opacity 0 until its
 *   delay elapses.
 *
 *   Below the fold → <Reveal index={n}>. One shared IntersectionObserver
 *   for the whole page, one-shot, unobserved as soon as it fires.
 *
 *   Safety content → nothing. The red-flag card and its urgency legend are
 *   present from the first frame and are never wrapped in a reveal or an
 *   entrance. A warning that animates in is a warning that was, for a
 *   moment, not there.
 *
 * Every animation on this page is `opacity` and/or `transform`. The
 * decorative depth is radial gradients, not `filter: blur()` — same
 * picture, drawn by the GPU, no offscreen blur pass on resize or zoom.
 */

const DATA_SOURCES = [
  {
    icon: FlaskConical,
    name: "PubChem",
    org: "NIH / NLM",
    bodyKey: "home.sourcePubchem",
    href: "https://pubchem.ncbi.nlm.nih.gov/",
  },
  {
    icon: FileText,
    name: "openFDA",
    org: "US FDA",
    bodyKey: "home.sourceOpenfda",
    href: "https://open.fda.gov/",
  },
  {
    icon: BookOpen,
    name: "Europe PMC",
    org: "EMBL-EBI",
    bodyKey: "home.sourceEpmc",
    href: "https://europepmc.org/",
  },
];

/* The four urgency levels, in the four colours tuned for AA contrast in
   globals.css. Colour is spent on data here and nowhere else on the page. */
const URGENCY_SCALE = [
  { key: "triage.urgency.self-care", dot: "bg-data-self", text: "text-data-self" },
  { key: "triage.urgency.see-doctor-soon", dot: "bg-data-doctor", text: "text-data-doctor" },
  { key: "triage.urgency.urgent", dot: "bg-data-urgent", text: "text-data-urgent" },
  { key: "triage.urgency.emergency", dot: "bg-data-emergency", text: "text-data-emergency" },
];

/** Section index + eyebrow + hairline. Static, costs one gradient. */
function SectionMark({ n, label }: { n: string; label: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="label-mono numeral text-primary/70">{n}</span>
      <span aria-hidden className="rule h-px w-8 shrink-0" />
      <span className="eyebrow">{label}</span>
    </div>
  );
}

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
        {/* Was `blur-3xl` on a 520px box — a filter: blur(64px) the browser
            rasterises offscreen and redoes on every resize and zoom. This
            is the same glow as a radial gradient: no filter, no offscreen
            pass, and it costs the GPU nothing to draw. */}
        <div
          aria-hidden
          className="glow-primary pointer-events-none absolute -right-48 -top-56 -z-10 h-[620px] w-[620px] rounded-full"
        />

        <div className="container grid items-center gap-12 pb-16 pt-10 sm:pt-14 lg:grid-cols-12 lg:gap-10 lg:pb-24 lg:pt-20">
          <div className="min-w-0 lg:col-span-6">
            <div className="motion-enter flex flex-wrap items-center gap-2" style={entranceStyle(0)}>
              <Badge variant="teal" className="px-3 py-1.5">
                <ShieldCheck className="h-3 w-3 shrink-0" strokeWidth={2} />
                {t("home.eyebrow")}
              </Badge>
            </div>

            {/* index 0: the LCP candidate waits for nothing. */}
            <h1
              className="display motion-enter mt-6 text-[clamp(2.65rem,7.2vw,4.7rem)] text-foreground"
              style={entranceStyle(0)}
            >
              <span className="block">{t("home.titleA")}</span>
              <span className="mt-1 block text-primary">{t("home.titleB")}</span>
            </h1>

            <p
              className="motion-enter mt-6 max-w-[34rem] text-[15.5px] leading-7 text-muted-foreground sm:text-[16.5px]"
              style={entranceStyle(1, 70)}
            >
              {t("home.subtitle")}
            </p>

            <div className="motion-enter mt-8 max-w-xl" style={entranceStyle(2, 70)}>
              <DrugSearch size="lg" />
            </div>

            <div
              className="motion-enter mt-8 flex flex-wrap items-center gap-2.5"
              style={entranceStyle(3, 70)}
            >
              <Button asChild size="lg" className="group/a gap-2">
                <Link href="/chat">
                  <MessageSquare className="h-4 w-4" strokeWidth={1.8} />
                  {t("home.openChat")}
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-base ease-soft group-hover/a:translate-x-nudge"
                    strokeWidth={1.8}
                  />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="gap-2">
                <Link href="/triage">
                  <Stethoscope className="h-4 w-4" strokeWidth={1.8} />
                  {t("home.openTriage")}
                </Link>
              </Button>
            </div>

            <p
              className="motion-enter mt-7 flex items-start gap-2.5 text-[12px] leading-5 text-muted-foreground"
              style={entranceStyle(4, 70)}
            >
              <span
                aria-hidden
                className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-data-self"
              />
              {t("home.trust")}
            </p>
          </div>

          {/* Specimen card */}
          <div className="motion-enter min-w-0 lg:col-span-6" style={entranceStyle(1, 70)}>
            <div className="relative mx-auto w-full max-w-[560px]">
              <div
                aria-hidden
                className="glow-primary-soft pointer-events-none absolute -inset-6 -z-10 rounded-[2.5rem]"
              />
              <figure className="overflow-hidden rounded-[1.5rem] border border-border bg-card shadow-lift">
                <div className="flex items-center justify-between gap-3 border-b border-border/80 px-5 py-3.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    {/* Opacity-only breath, 3.2s. The old marker was
                        Tailwind's `animate-ping` — a 2x scale pulse, which
                        on a health product reads as an alert rather than as
                        "this is live". Stops entirely under reduced motion. */}
                    <span
                      aria-hidden
                      className="animate-pulse-soft h-2 w-2 shrink-0 rounded-full bg-primary"
                    />
                    <span className="label-mono">{t("home.liveSpecimen")}</span>
                  </div>
                  <span className="numeral shrink-0 font-mono text-[10.5px] text-muted-foreground/80">
                    CID 2519
                  </span>
                </div>

                <div className="glow-accent relative h-[300px] w-full sm:h-[380px]">
                  <MoleculeViewer
                    zoom={false}
                    atoms={CAFFEINE_ATOMS}
                    bonds={CAFFEINE_BONDS}
                    label={t("home.heroNote")}
                    className="h-full w-full"
                  />
                  <span className="label-mono pointer-events-none absolute left-4 top-4 text-muted-foreground/70">
                    {t("home.ballStick")}
                  </span>
                </div>

                <figcaption className="grid gap-3 border-t border-border/80 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium leading-6 text-foreground">
                      {t("home.heroNote")} · <span className="numeral">C₈H₁₀N₄O₂</span>
                    </p>
                    <p className="mt-0.5 text-[11.5px] leading-5 text-muted-foreground">
                      {t("home.heroNoteBody")}
                    </p>
                  </div>
                  <Link
                    href="/drugs/caffeine"
                    className="group/r inline-flex shrink-0 items-center gap-1 py-1 text-[12px] font-medium leading-6 text-primary hover:underline"
                  >
                    {t("chat.openRecord")}
                    <ArrowUpRight
                      className="h-3.5 w-3.5 transition-transform duration-base ease-soft group-hover/r:translate-x-nudge"
                    />
                  </Link>
                </figcaption>
              </figure>
            </div>
          </div>
        </div>
      </section>

      {/* ── Three ways in ────────────────────────────────────────────── */}
      <section className="border-y border-border bg-muted/35">
        <div className="container py-14 sm:py-16">
          <div className="grid gap-10 lg:grid-cols-[0.8fr_2fr] lg:gap-14">
            <Reveal>
              <div>
                <SectionMark n="01" label={t("home.startAnywhere")} />
                <h2 className="display mt-4 text-[2rem] text-foreground sm:text-[2.4rem]">
                  {t("home.threeWays")}
                </h2>
                <p className="mt-3 max-w-xs text-[13.5px] leading-6 text-muted-foreground">
                  {t("home.threeWaysBody")}
                </p>
              </div>
            </Reveal>

            <div className="grid gap-4 sm:grid-cols-3">
              {[
                {
                  href: "/drugs",
                  icon: FlaskConical,
                  n: "01",
                  kicker: t("home.way1Kicker"),
                  title: t("home.way1Title"),
                  body: t("home.way1Body"),
                },
                {
                  href: "/chat",
                  icon: MessageSquare,
                  n: "02",
                  kicker: t("home.way2Kicker"),
                  title: t("home.way2Title"),
                  body: t("home.way2Body"),
                },
                {
                  href: "/triage",
                  icon: Stethoscope,
                  n: "03",
                  kicker: t("home.way3Kicker"),
                  title: t("home.way3Title"),
                  body: t("home.way3Body"),
                },
              ].map((item, i) => (
                <Reveal key={item.href} index={i}>
                  {/* Lift is `transform` and the border is a colour. The old
                      rule was `transition-all` + `hover:shadow-card`, which
                      repainted a 60px shadow blur on every frame. */}
                  <Link
                    href={item.href}
                    className="lift press group flex h-full touch-manipulation flex-col rounded-2xl border border-border bg-card p-5 transition-[transform,border-color,background-color] duration-base ease-soft hover:border-primary/30"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/8 text-primary transition-colors duration-base ease-out group-hover:bg-primary/15">
                        <item.icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                      </span>
                      <span className="label-mono numeral text-muted-foreground/60">{item.n}</span>
                    </div>
                    <span className="mt-4 block text-[10px] font-medium uppercase leading-4 tracking-[0.18em] text-muted-foreground">
                      {item.kicker}
                    </span>
                    <span className="mt-1 block text-[17px] font-semibold leading-7 tracking-tight text-foreground">
                      {item.title}
                    </span>
                    <span className="mt-2 block flex-1 text-[12.5px] leading-5 text-muted-foreground">
                      {item.body}
                    </span>
                    <span className="mt-4 inline-flex items-center gap-1 text-[12px] font-medium leading-5 text-primary">
                      {t("home.open")}
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform duration-base ease-soft group-hover:translate-x-nudge"
                      />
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
              <SectionMark n="02" label={t("home.evidenceLayer")} />
              <h2 className="display mt-4 text-[2rem] text-foreground sm:text-[2.6rem]">
                {t("home.proofTitleA")}
                <br />
                {t("home.proofTitleB")}
              </h2>
              <p className="mt-4 max-w-sm text-[14px] leading-6 text-muted-foreground">
                {t("home.proofBody")}
              </p>
              <Link
                href="/safety"
                className="group/h mt-5 inline-flex items-center gap-1.5 py-1 text-[13px] font-medium leading-6 text-primary hover:underline"
              >
                {t("home.howHonest")}
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-base ease-soft group-hover/h:translate-x-nudge"
                />
              </Link>
            </div>
          </Reveal>

          <div className="grid gap-3">
            {DATA_SOURCES.map((source, i) => (
              <Reveal key={source.name} index={i}>
                <a
                  href={source.href}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="group grid grid-cols-[auto_1fr_auto] items-start gap-4 rounded-2xl border border-border bg-card p-5 transition-colors duration-base ease-out hover:border-primary/30 hover:bg-accent/20"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/8 text-primary transition-colors duration-base ease-out group-hover:bg-primary/15">
                    <source.icon className="h-5 w-5" strokeWidth={1.6} />
                  </span>
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <span className="text-[15px] font-semibold leading-6 tracking-tight text-foreground">
                        {source.name}
                      </span>
                      <span className="label-mono">{source.org}</span>
                    </span>
                    <span className="mt-1 block text-[13px] leading-6 text-muted-foreground">
                      {t(source.bodyKey)}
                    </span>
                  </span>
                  <ArrowUpRight
                    className="mt-1 h-4 w-4 shrink-0 text-muted-foreground/50 transition-colors duration-base ease-out group-hover:text-primary"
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
          {/*
            No <Reveal>, no `motion-enter`, no transition on this card.

            This is the red-flag card. It states what the product escalates
            and lists the four urgency levels. It is painted with the first
            frame, at full opacity, whether or not JavaScript ever runs —
            and it stays put. Nothing about a safety claim should depend on
            an observer firing, and nothing about it should move.
          */}
          <div className="flex h-full flex-col rounded-2xl border border-data-emergency/25 bg-card p-6 sm:p-8">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-data-emergency/10 text-data-emergency">
              <ShieldCheck className="h-5 w-5" strokeWidth={1.7} />
            </span>
            <h3 className="mt-5 text-[22px] font-semibold leading-8 tracking-tight text-foreground">
              {t("home.safetyTitle")}
            </h3>
            <p className="mt-2 max-w-md text-[13.5px] leading-6 text-muted-foreground">
              {t("home.safetyBody")}
            </p>

            <div className="mt-5 flex flex-wrap gap-1.5">
              {["home.flagChest", "home.flagBreathing", "home.flagStroke", "home.flagBleeding"].map(
                (key) => (
                  <Badge key={key} variant="danger">
                    {t(key)}
                  </Badge>
                )
              )}
            </div>

            {/* The urgency scale, in the data colours from globals.css.
                Those four were tuned for AA against this card in both
                themes; they are used here unmodified. */}
            <div className="mt-6 border-t border-border/70 pt-5">
              <p className="eyebrow">{t("home.urgencyScale")}</p>
              <ul className="mt-3 grid gap-x-4 gap-y-2 sm:grid-cols-2">
                {URGENCY_SCALE.map((level) => (
                  <li key={level.key} className="flex items-start gap-2.5">
                    <span
                      aria-hidden
                      className={`mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full ${level.dot}`}
                    />
                    <span className={`text-[12.5px] font-medium leading-5 ${level.text}`}>
                      {t(level.key)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href="/safety"
              className="group/s mt-auto inline-flex items-center gap-1.5 pt-6 text-[13px] font-medium leading-6 text-primary hover:underline"
            >
              {t("home.readSafety")}
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform duration-base ease-soft group-hover/s:translate-x-nudge"
              />
            </Link>
          </div>

          <Reveal className="h-full">
            <div className="flex h-full flex-col rounded-2xl border border-border bg-card p-6 sm:p-8">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/8 text-primary">
                <Languages className="h-5 w-5" strokeWidth={1.7} />
              </span>
              <h3 className="mt-5 text-[22px] font-semibold leading-8 tracking-tight text-foreground">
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
                className="group/m mt-auto inline-flex items-center gap-1.5 pt-6 text-[13px] font-medium leading-6 text-primary hover:underline"
              >
                {t("home.tryMic")}
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-base ease-soft group-hover/m:translate-x-nudge"
                />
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
              className="pointer-events-none absolute inset-0 bg-grid bg-grid-fine opacity-60 [mask-image:linear-gradient(to_right,black,transparent_70%)]"
            />
            {/* Gradient, not blur — see the hero. */}
            <div
              aria-hidden
              className="glow-primary pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full"
            />
            <div className="relative max-w-2xl">
              <SectionMark n="03" label={t("home.ctaTitle")} />
              <h2 className="display mt-4 text-[2.2rem] text-foreground sm:text-[3rem]">
                {t("home.ctaBody")}
              </h2>
              <div className="mt-7 flex flex-wrap gap-2.5">
                <Button asChild size="lg" className="group/c gap-2">
                  <Link href="/drugs">
                    <FlaskConical className="h-4 w-4" strokeWidth={1.8} />
                    {t("home.searchMedicine")}
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-base ease-soft group-hover/c:translate-x-nudge"
                      strokeWidth={1.8}
                    />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="gap-2">
                  <Link href="/articles">
                    <BookOpen className="h-4 w-4" strokeWidth={1.8} />
                    {t("dashboard.browseLibrary")}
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
