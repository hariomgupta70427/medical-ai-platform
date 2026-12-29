import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MessageSquare } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { getT } from "@/lib/locale-server";
import { ChatHistoryManager, type ChatSummaryRow } from "@/components/chat-history-manager";
import { Badge } from "@/components/ui/badge";
import { LoadError } from "@/components/load-error";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const { t } = getT();
  return {
    title: t("chats.title"),
    description: t("meta.chatsDesc"),
    robots: { index: false, follow: false },
  };
}

export default async function ChatsPage() {
  const user = await requireUser("/chats");
  const { t } = getT();

  let chats: ChatSummaryRow[] = [];
  let loadFailed = false;
  try {
    // Same shape and scoping as GET /api/conversations, so the list the page
    // renders and the list the API returns can never disagree.
    chats = await query<ChatSummaryRow>(
      `SELECT c.id, c.title, c.updated_at,
              (SELECT m.content FROM messages m
                WHERE m.conversation_id = c.id AND m.user_id = c.user_id
                ORDER BY m.created_at DESC LIMIT 1) AS preview,
              (SELECT COUNT(*) FROM messages m2
                WHERE m2.conversation_id = c.id AND m2.user_id = c.user_id) AS message_count
         FROM conversations c
        WHERE c.user_id = ?
        ORDER BY c.updated_at DESC
        LIMIT 50`,
      [user.id]
    );
  } catch (err) {
    console.error("chats load failed", err instanceof Error ? err.message : err);
    loadFailed = true;
  }

  return (
    <div>
      <section className="relative overflow-hidden border-b border-border">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-grid opacity-40 [mask-image:radial-gradient(70%_80%_at_50%_0%,black,transparent)]"
        />
        <div className="container py-10 sm:py-14">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <Badge variant="teal" className="px-3 py-1">
                <MessageSquare className="h-3 w-3" />
                {t(chats.length === 1 ? "chats.countOne" : "chats.countOther", {
                  count: chats.length,
                })}
              </Badge>
              <h1 className="display mt-4 text-[2.4rem] text-foreground sm:text-[3.2rem]">
                {t("chats.title")}
              </h1>
              <p className="mt-3 max-w-xl text-[14px] leading-7 text-muted-foreground">
                {t("chats.subtitle")}
              </p>
            </div>

            <Link
              href="/chat"
              className="inline-flex items-center gap-1.5 self-start rounded-full border border-border bg-card px-4 py-2 text-[12.5px] font-medium text-foreground transition-colors hover:border-primary/35 hover:text-primary sm:self-auto"
            >
              <MessageSquare className="h-3.5 w-3.5" strokeWidth={1.8} />
              {t("common.newChat")}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      <section className="container py-8 sm:py-12">
        {loadFailed ? <LoadError href="/chats" /> : null}
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
          <ChatHistoryManager initialChats={chats} showFilter />
        </div>
      </section>
    </div>
  );
}
