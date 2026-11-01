import { getSessionUser, publicUser } from "@/lib/auth";
import { json } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  return json({ user: user ? publicUser(user) : null });
}
