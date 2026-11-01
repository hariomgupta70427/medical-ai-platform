export default function Loading() {
  return (
    <div className="container py-16">
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="h-3 w-28 animate-shimmer rounded-full" />
        <div className="h-10 w-3/4 animate-shimmer rounded-full" />
        <div className="h-4 w-1/2 animate-shimmer rounded-full" />
        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          <div className="h-28 animate-shimmer rounded-2xl" />
          <div className="h-28 animate-shimmer rounded-2xl" />
          <div className="h-28 animate-shimmer rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
