import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, sqlClient } from "@/lib/db";
import { account, siteSettings, user } from "@/drizzle/schema";
import { ADMIN_EMAIL } from "@/lib/auth";

function isScryptHash(value: string | undefined): value is string {
  return Boolean(value && /^scrypt\$16384\$8\$1\$[A-Za-z0-9_-]{22}\$[A-Za-z0-9_-]{86}$/.test(value));
}

async function main() {
  if (!db) throw new Error("DATABASE_URL غير مضبوط.");
  const adminHash = process.env.ADMIN_PASSWORD_HASH;
  const siteHash = process.env.SITE_PASSWORD_HASH;
  if (!isScryptHash(adminHash)) throw new Error("ADMIN_PASSWORD_HASH غير صالح؛ أنشئيه عبر pnpm secrets:hash.");
  if (!isScryptHash(siteHash)) throw new Error("SITE_PASSWORD_HASH غير صالح؛ أنشئيه عبر pnpm secrets:hash.");

  const existing = await db.select({ id: user.id }).from(user).where(eq(user.email, ADMIN_EMAIL)).limit(1);
  if (existing.length) throw new Error("حساب الأدمن موجود بالفعل. لم يتم استبدال كلمة مروره.");

  await db.transaction(async (tx) => {
    const userId = randomUUID();
    await tx.insert(user).values({ id: userId, name: "SOMA Admin", email: ADMIN_EMAIL, emailVerified: true, role: "admin" });
    await tx.insert(account).values({ id: randomUUID(), accountId: userId, providerId: "credential", userId, password: adminHash });
    await tx.insert(siteSettings).values({ key: "site_password_hash", value: { hash: siteHash } }).onConflictDoNothing({ target: siteSettings.key });
  });
  console.log(`تم إنشاء حساب الأدمن ${ADMIN_EMAIL} مع حماية عدم الاستبدال.`);
}

main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : "فشلت تهيئة الأدمن."); process.exitCode = 1; }).finally(async () => { await sqlClient?.end({ timeout: 2 }); });
