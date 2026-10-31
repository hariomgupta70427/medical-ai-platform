export default function DrugsPage() {
  return (
    <section className="container py-16 sm:py-20">
      <h1 className="text-3xl font-semibold tracking-tight">Drug search</h1>
      <p className="mt-4 max-w-xl text-muted-foreground">
        Look up a medicine by name and see real data from the public PubChem
        database — properties, an image, and a 3D molecule view. Drug search
        is being built out in this phase.
      </p>
      <div className="mt-8 max-w-md">
        <label htmlFor="drug-search" className="text-sm font-medium">
          Search a drug
        </label>
        <input
          id="drug-search"
          type="search"
          placeholder="e.g. aspirin"
          disabled
          className="mt-2 w-full rounded-md border border-input bg-card px-4 py-3 text-sm placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-60"
        />
        <p className="mt-2 text-xs text-muted-foreground">
          Search opens in the next build phase.
        </p>
      </div>
    </section>
  );
}