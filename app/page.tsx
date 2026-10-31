export default function HomePage() {
  return (
    <section className="container py-16 sm:py-24">
      <div className="max-w-2xl">
        <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
          Understand a medicine, a molecule, or a symptom.
        </h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">
          MediAI is a general health-information assistant. Look up a drug
          with real sources, open its molecule in 3D, or describe a symptom
          and get clear next steps — in English, Hindi, or Hinglish.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <a
            href="/drugs"
            className="inline-flex h-11 items-center justify-center rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground"
          >
            Search a drug
          </a>
          <a
            href="/articles"
            className="inline-flex h-11 items-center justify-center rounded-md border border-border bg-card px-6 text-sm font-medium"
          >
            Browse the library
          </a>
        </div>
      </div>

      <div className="mt-16 border-t border-border pt-8">
        <h2 className="text-sm font-medium uppercase tracking-widest text-muted-foreground">
          What you can do here
        </h2>
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <h3 className="text-base font-semibold">Drug lookup</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Real data from the public PubChem database — properties, an
              image, and a 3D molecule view.
            </p>
          </div>
          <div>
            <h3 className="text-base font-semibold">Symptom triage</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              A structured interview with clear next steps and red-flag
              escalation. General information only, never a diagnosis.
            </p>
          </div>
          <div>
            <h3 className="text-base font-semibold">In your language</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              The whole site reads in English, Hindi, or Hinglish — by text,
              and by voice where available.
            </p>
          </div>
          <div>
            <h3 className="text-base font-semibold">With sources</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Every medical answer shows where it came from, or is clearly
              labelled as general information only.
            </p>
          </div>
          <div>
            <h3 className="text-base font-semibold">Sourced, never invented</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Drug facts come from public databases, not a model guessing.
              We never present anything as a personal dose or a diagnosis.
            </p>
          </div>
          <div>
            <h3 className="text-base font-semibold">On your phone</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Built for slow connections — no large model downloads on first
              load, and usable with 3D turned off.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}