import { createHmac } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { loginAttempts } from "@/drizzle/schema";

export async function enforceLoginLimit(request: Request, action: string) {
  if (!db || !process.env.SESSION_SECRET) return { allowed: false as const, reason: "unavailable" as const };
  const address = request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const subjectHash = createHmac("sha256", process.env.SESSION_SECRET).update(`${action}:${address}`).digest("hex");
  const now = new Date();
  const windowStart = new Date(now.getTime() - 15 * 60 * 1000);
  const blockUntil = new Date(now.getTime() + 15 * 60 * 1000);
  const rows = await db.insert(loginAttempts).values({ subjectHash, attempts: 1, windowStart: now, blockedUntil: null })
    .onConflictDoUpdate({
      target: loginAttempts.subjectHash,
      set: {
        attempts: sql`case when ${loginAttempts.windowStart} < ${windowStart} then 1 else ${loginAttempts.attempts} + 1 end`,
        windowStart: sql`case when ${loginAttempts.windowStart} < ${windowStart} then ${now} else ${loginAttempts.windowStart} end`,
        blockedUntil: sql`case when ${loginAttempts.windowStart} < ${windowStart} then null when ${loginAttempts.attempts} >= 9 and (${loginAttempts.blockedUntil} is null or ${loginAttempts.blockedUntil} < ${now}) then ${blockUntil} else ${loginAttempts.blockedUntil} end`,
      },
    }).returning({ attempts: loginAttempts.attempts, blockedUntil: loginAttempts.blockedUntil });
  const current = rows[0];
  return { allowed: Boolean(current && current.attempts <= 10 && (!current.blockedUntil || current.blockedUntil < now)), reason: "limit" as const };
}
