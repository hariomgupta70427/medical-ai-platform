import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { getSessionUser } from "@/lib/auth";
import { getT } from "@/lib/locale-server";
import { safeNext } from "@/lib/safe-next";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const { t } = getT();
  return {
    title: t("auth.signUp"),
    description: t("meta.signupDesc"),
  };
}

export default async function SignupPage({
  searchParams,
}: {
  searchParams: { next?: string; error?: string };
}) {
  const { t } = getT();
  const destination = safeNext(typeof searchParams.next === "string" ? searchParams.next : null);
  const user = await getSessionUser().catch(() => null);
  if (user) redirect(destination);

  const googleEnabled = Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
  );
  const initialError = searchParams.error?.startsWith("google_")
    ? searchParams.error === "google_unavailable"
      ? t("auth.googleUnavailable")
      : t("auth.googleFailed")
    : null;

  return (
    <AuthShell>
      <AuthForm
        mode="signup"
        next={destination}
        googleEnabled={googleEnabled}
        initialError={initialError}
      />
    </AuthShell>
  );
}
