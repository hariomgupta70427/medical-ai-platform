import type { Metadata } from "next";
import { Stethoscope } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { getT } from "@/lib/locale-server";
import { TriageForm } from "@/components/triage-form";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Symptom check",
  description:
    "A structured symptom check with deterministic red-flag escalation. It gives an urgency level and next steps — never a diagnosis.",
};

export default async function TriagePage() {
  const user = await getSessionUser().catch(() => null);
  const { t } = getT();

  return (
    <div>
      <section className="relative overflow-hidden border-b border-border">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-grid opacity-40 [mask-image:radial-gradient(70%_80%_at_50%_0%,black,transparent)]"
        />
        <div className="container py-12 sm:py-16">
          <div className="max-w-2xl">
            <Badge variant="teal" className="px-3 py-1">
              <Stethoscope className="h-3 w-3" />
              {t("common.generalInfo")} · {t("common.notDiagnosis")}
            </Badge>
            <h1 className="display mt-5 text-[2.5rem] text-foreground sm:text-[3.4rem]">
              {t("triage.title")}
            </h1>
            <p className="mt-4 max-w-xl text-[14.5px] leading-7 text-muted-foreground">
              {t("triage.subtitle")}
            </p>
          </div>
        </div>
      </section>

      <section className="container py-8 sm:py-12">
        <TriageForm signedIn={Boolean(user)} />
      </section>
    </div>
  );
}
