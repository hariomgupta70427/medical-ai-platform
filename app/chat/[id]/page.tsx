import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ChatShell, type ChatMessage } from "@/components/chat-shell";
import { getSessionUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { getT } from "@/lib/locale-server";
import type { EmergencyPayload, Source } from "@/lib/types";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const { t } = getT();
  return { title: t("meta.yourChat"), robots: { index: false, follow: false } };
}

type ConversationRow = { id: string; title: string; created_at: string };

type MessageRow = {
  id: string;
  role: string;
  content: string;
  sources_json: string | null;
  triage_json: string | null;
  degraded: number;
};

function parseSources(value: string | null): Source[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as Source[]) : [];
  } catch {
    return [];
  }
}

function parseEmergency(value: string | null): EmergencyPayload | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as EmergencyPayload;
    return parsed && Array.isArray(parsed.flags) ? parsed : null;
  } catch {
    return null;
  }
}

export default async function ChatDetailPage({ params }: { params: { id: string } }) {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect(`/login?next=${encodeURIComponent(`/chat/${params.id}`)}`);

  let conversation: ConversationRow | undefined;
  let rows: MessageRow[] = [];

  try {
    const found = await query<ConversationRow>(
      "SELECT id, title, created_at FROM conversations WHERE id = ? AND user_id = ? LIMIT 1",
      [params.id, user.id]
    );
    conversation = found[0];
    if (conversation) {
      rows = await query<MessageRow>(
        `SELECT id, role, content, sources_json, triage_json, degraded
           FROM messages
          WHERE conversation_id = ? AND user_id = ?
          ORDER BY created_at ASC`,
        [params.id, user.id]
      );
    }
  } catch (err) {
    console.error("chat page load failed", err instanceof Error ? err.message : err);
  }

  if (!conversation) notFound();

  const initialMessages: ChatMessage[] = rows.map((row) => ({
    id: row.id,
    role: row.role === "assistant" ? "assistant" : "user",
    content: row.content,
    sources: parseSources(row.sources_json),
    degraded: Boolean(row.degraded),
    emergency: parseEmergency(row.triage_json),
  }));

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <ChatShell
        user={{ id: user.id, name: user.name }}
        initialMessages={initialMessages}
        initialConversationId={conversation.id}
        initialTitle={conversation.title}
      />
    </div>
  );
}
