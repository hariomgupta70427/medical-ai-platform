import Link from "next/link";
import { ArrowLeft, FlaskConical, ShieldCheck, Sparkles } from "lucide-react";
import { Logo } from "@/components/logo";
import type { ReactNode } from "react";

const PROOF = [
  {
    icon: ShieldCheck,
    title: "Red flags never wait for a model",
    body: "Fixed rules read every question first. Chest pain, breathing difficulty and stroke signs escalate immediately.",
  },
  {
    icon: FlaskConical,
    title: "Real data, named sources",
    body: "PubChem structures, openFDA labels and Europe PMC abstracts — each answer shows what it used.",
  },
  {
    icon: Sparkles,
    title: "No diagnosis, no personal dose",
    body: "You get general information, an urgency level and next steps. Never a condition label or a prescription.",
  },
];

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-[calc(100vh-4rem)] lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden border-r border-border bg-muted/30 lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-grid opacity-50 [mask-image:radial-gradient(80%_70%_at_30%_10%,black,transparent)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 top-1/3 h-72 w-72 rounded-full bg-primary/10 blur-3xl"
        />

        <div className="relative p-10 xl:p-14">
          <Logo />
          <p className="eyebrow mt-14">A calmer way to look things up</p>
          <h2 className="display mt-3 max-w-md text-[2.6rem] leading-[1.06] text-foreground xl:text-[3rem]">
            Health information that shows its work.
          </h2>
          <p className="mt-5 max-w-sm text-[14px] leading-7 text-muted-foreground">
            One account keeps your conversations, saved reading, medicine list and reminders together
            — private, exportable, and deletable in one click.
          </p>

          <ul className="mt-10 max-w-sm space-y-5">
            {PROOF.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.title} className="flex gap-3.5">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-primary/15 bg-primary/[0.07] text-primary">
                    <Icon className="h-4 w-4" strokeWidth={1.7} />
                  </span>
                  <div>
                    <p className="text-[13.5px] font-semibold text-foreground">{item.title}</p>
                    <p className="mt-1 text-[12.5px] leading-6 text-muted-foreground">{item.body}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="relative border-t border-border/70 p-10 xl:p-14">
          <p className="max-w-sm text-[11.5px] leading-5 text-muted-foreground">
            MediAI is general health information, not a doctor. In an emergency, call{" "}
            <a href="tel:112" className="font-semibold text-data-emergency hover:underline">
              112
            </a>{" "}
            (India) or your local emergency number.
          </p>
        </div>
      </aside>

      <div className="flex flex-col">
        <div className="flex items-center justify-between gap-4 px-5 py-4 lg:hidden">
          <Logo />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 py-10 sm:px-10 sm:py-14">
          <div className="w-full max-w-[25rem]">{children}</div>
        </div>

        <div className="hidden px-10 pb-8 lg:block">
          <p className="text-[11px] text-muted-foreground">
            © {new Date().getFullYear()} MediAI · Built on public medical data.
          </p>
        </div>
      </div>
    </div>
  );
}
