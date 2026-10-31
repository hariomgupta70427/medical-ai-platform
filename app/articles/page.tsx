export default function ArticlesPage() {
  return (
    <section className="container py-16 sm:py-20">
      <h1 className="text-3xl font-semibold tracking-tight">Health library</h1>
      <p className="mt-4 max-w-xl text-muted-foreground">
        A reading list of sourced, citable articles — saved with a citation,
        source link, and saved date. The library is built out in a later phase.
      </p>
      <div className="mt-8 max-w-xl border border-dashed border-border rounded-lg p-10 text-center text-sm text-muted-foreground">
        No articles saved yet. Saved articles will appear here.
      </div>
    </section>
  );
}