import type { Metadata } from "next";
import { ChatShell } from "@/components/chat-shell";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ask MediAI",
  description:
    "Ask a health question in English, Hindi or Hinglish. Red-flag checks run before the model, every answer shows its sources, and nothing is stored unless you sign in.",
};

export default async function ChatPage({
  searchParams,
}: {
  searchParams: { q?: string };
}) {
  const user = await getSessionUser().catch(() => null);
  const question = typeof searchParams.q === "string" ? searchParams.q.slice(0, 500) : "";

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <ChatShell
        user={user ? { id: user.id, name: user.name } : null}
        initialQuestion={question}
      />
    </div>
  );
}
