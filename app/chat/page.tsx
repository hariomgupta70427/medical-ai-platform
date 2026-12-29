import type { Metadata } from "next";
import { ChatShell } from "@/components/chat-shell";
import { getSessionUser } from "@/lib/auth";
import { getT } from "@/lib/locale-server";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const { t } = getT();
  return {
    title: t("chat.title"),
    description: t("meta.chatDesc"),
  };
}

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
