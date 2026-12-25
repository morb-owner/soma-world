import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { getAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { activityLogs } from "@/drizzle/schema";

export async function getAdminSession(requestHeaders?: Headers) {
  if (!db || !process.env.SESSION_SECRET) return null;
  try {
    const active = await getAuth().api.getSession({ headers: requestHeaders ?? await headers() });
    if (!active || (active.user as typeof active.user & { role?: string }).role !== "admin") return null;
    return active;
  } catch { return null; }
}

export async function requireAdmin(requestHeaders: Headers) {
  return getAdminSession(requestHeaders);
}

export async function logAdminActivity(actorId: string, action: string, entityType?: string, entityId?: string) {
  if (!db) return;
  await db.insert(activityLogs).values({ actorId, action, entityType: entityType ?? null, entityId: entityId ?? null });
}

export async function adminUserExists(email: string) {
  if (!db) return false;
  const { user } = await import("@/drizzle/schema");
  const rows = await db.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1);
  return rows.length > 0;
}
