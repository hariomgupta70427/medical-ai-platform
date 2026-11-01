import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Pill, ShieldAlert } from "lucide-react";
import { getT } from "@/lib/locale-server";
import { InteractionChecker } from "@/components/interaction-checker";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Drug interaction check",
  description:
    "Read the interaction, warning and contraindication sections of official US FDA labels for two medicines. Label-based, not a pairwise interaction database.",
};

export default function InteractionsPage({
  searchParams,
}: {
  searchParams: { a?: string; b?: string };
}) {
  const { t } = getT();
  const initialA = typeof searchParams.a === "string" ? searchParams.a.slice(0, 80) : "";
  const initialB = typeof searchParams.b === "string" ? searchParams.b.slice(0, 80) : "";

  return (
    <div>
      <section className="relative overflow-hidden border-b border-border">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-grid opacity-40 [mask-image:radial-gradient(70%_80%_at_50%_0%,black,transparent)]"
        />
        <div className="container py-12 sm:py-16">
          <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
            <div>
              <Badge variant="teal" className="px-3 py-1">
                <Pill className="h-3 w-3" />
                openFDA · label sections
              </Badge>
              <h1 className="display mt-5 text-[2.5rem] text-foreground sm:text-[3.4rem]">
                {t("interactions.title")}
              </h1>
              <p className="mt-4 max-w-xl text-[14.5px] leading-7 text-muted-foreground">
                {t("interactions.subtitle")}
              </p>
            </div>

            <div className="rounded-2xl border border-data-emergency/20 bg-data-emergency/[0.05] p-4">
              <p className="flex items-center gap-2 text-[12.5px] font-semibold text-foreground">
                <ShieldAlert className="h-4 w-4 text-data-emergency" strokeWidth={1.9} />
                What this tool cannot do
              </p>
              <p className="mt-1.5 text-[11.5px] leading-5 text-muted-foreground">
                It cannot prove two medicines are safe together. A label that does not mention a
                pairing is not evidence of safety. For warfarin, lithium, anti-epileptics and
                immunosuppressants, ask a pharmacist before combining anything.
              </p>
            </div>
          </div>

          <div className="mt-8 max-w-4xl">
            <InteractionChecker initialA={initialA} initialB={initialB} />
          </div>
        </div>
      </section>

      <section className="container py-10 sm:py-12">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            {
              title: "What you are reading",
              body: "The drug-interactions, warnings and contraindications sections of the official US label, one medicine at a time.",
            },
            {
              title: "Why not a checker",
              body: "A real pairwise database is licensed clinical content. We will not pretend a label search is one.",
            },
            {
              title: "What to do instead",
              body: "Show your full medicine list to a pharmacist. They can check the combination against your history and dose.",
            },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl border border-border bg-muted/25 p-4">
              <p className="text-[13px] font-semibold text-foreground">{item.title}</p>
              <p className="mt-1 text-[12px] leading-5 text-muted-foreground">{item.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-4">
          <p className="text-[12.5px] text-muted-foreground">
            Want the full record for one medicine — structure, label and recalls?
          </p>
          <Link
            href="/drugs"
            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-primary hover:underline"
          >
            Open drug lookup <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>
    </div>
  );
}
