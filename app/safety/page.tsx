export default function SafetyPage() {
  return (
    <section className="container py-16 sm:py-20">
      <h1 className="text-3xl font-semibold tracking-tight">How MediAI stays honest</h1>
      <div className="mt-6 grid max-w-3xl gap-6 sm:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-base font-semibold">Not a diagnosis</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            MediAI gives general health information. It never tells you that
            you have a condition. See a clinician for any concern.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-base font-semibold">Sourced, or labelled</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Every medical answer shows its source, or is clearly marked as
            general information only. Drug facts come from public databases,
            not a model guessing.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-base font-semibold">No personal doses</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            We never hand out a personal dose or prescription. What we say
            about a medicine is general information about it.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-base font-semibold">Red flags escalate</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Serious symptoms — chest pain, breathing difficulty, stroke signs —
            are caught by fixed rules and routed to emergency guidance, without
            waiting for any model.
          </p>
        </div>
      </div>
      <p className="mt-8 max-w-xl text-sm text-muted-foreground">
        If you think you have a medical emergency, call your local emergency
        number (in India, 112) or go to the nearest emergency room now.
      </p>
    </section>
  );
}