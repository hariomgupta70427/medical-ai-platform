import { destroyCurrentSession } from "@/lib/auth";
import { apiError, isSameOrigin, json } from "@/lib/api";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return apiError("Invalid origin", 403);
  await destroyCurrentSession();
  return json({ ok: true });
}
