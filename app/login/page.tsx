export default function LoginPage() {
  return (
    <section className="container flex justify-center py-16 sm:py-24">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Google sign-in is being set up in the next build phase.
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            disabled
            className="inline-flex h-11 items-center justify-center rounded-md border border-border bg-card text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60"
          >
            Continue with Google
          </button>
          <div className="my-1 text-center text-xs text-muted-foreground">or</div>
          <input
            type="email"
            placeholder="Email"
            disabled
            className="rounded-md border border-input bg-card px-4 py-3 text-sm disabled:cursor-not-allowed disabled:opacity-60"
          />
          <input
            type="password"
            placeholder="Password"
            disabled
            className="rounded-md border border-input bg-card px-4 py-3 text-sm disabled:cursor-not-allowed disabled:opacity-60"
          />
          <button
            type="button"
            disabled
            className="inline-flex h-11 items-center justify-center rounded-md bg-primary text-sm font-medium text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60"
          >
            Sign in
          </button>
        </div>
      </div>
    </section>
  );
}