import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { getSessionUser } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create a free MediAI account to keep chats, saved articles, cabinet and reminders.",
};

export default async function SignupPage({
  searchParams,
}: {
  searchParams: { next?: string };
}) {
  const destination = safeNext(typeof searchParams.next === "string" ? searchParams.next : null);
  const user = await getSessionUser().catch(() => null);
  if (user) redirect(destination);

  const googleEnabled = Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
  );

  return (
    <AuthShell>
      <AuthForm mode="signup" next={destination} googleEnabled={googleEnabled} />
    </AuthShell>
  );
}
