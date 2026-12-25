import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { siteSettings } from "@/drizzle/schema";
import { createSiteToken, SITE_COOKIE } from "@/lib/site-session";
import { verifyPassword } from "@/lib/passwords";
import { enforceLoginLimit } from "@/lib/rate-limit";
import { hasTrustedOrigin } from "@/lib/csrf";

const bodySchema = z.object({ password: z.string().min(1).max(128) });
const isProduction = process.env.NODE_ENV === "production";
const cookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: (process.env.ALLOW_CROSS_SITE_COOKIES === "true" && isProduction ? "none" : "lax") as "none" | "lax",
  path: "/",
  maxAge: 60 * 60 * 24 * 7,
};

export async function POST(request: NextRequest) {
  if (!hasTrustedOrigin(request)) return NextResponse.json({ error: "طلب غير موثوق." }, { status: 403 });
  if (!db || !process.env.SESSION_SECRET) return NextResponse.json({ error: "الدخول غير متاح قبل تهيئة قاعدة البيانات ومفتاح الجلسة." }, { status: 503 });
  try {
    const limit = await enforceLoginLimit(request, "site-access");
    if (!limit.allowed) return NextResponse.json({ error: limit.reason === "unavailable" ? "بوابة الموقع تحتاج إلى تهيئة قاعدة البيانات." : "محاولات كثيرة. انتظري قليلًا ثم حاولي مجددًا." }, { status: limit.reason === "unavailable" ? 503 : 429 });
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "أدخلي كلمة المرور." }, { status: 400 });
    const setting = await db.select({ value: siteSettings.value }).from(siteSettings).where(eq(siteSettings.key, "site_password_hash")).limit(1);
    const value = setting[0]?.value as { hash?: string } | undefined;
    const hash = value?.hash || process.env.SITE_PASSWORD_HASH;
    if (!hash) return NextResponse.json({ error: "لم تُهيّأ كلمة مرور الموقع بعد." }, { status: 503 });
    const accepted = await verifyPassword(parsed.data.password, hash);
    if (!accepted) return NextResponse.json({ error: "كلمة المرور غير صحيحة. حاولي مرة أخرى." }, { status: 401 });
    const token = await createSiteToken();
    const response = NextResponse.json({ ok: true });
    response.cookies.set(SITE_COOKIE, token, cookieOptions);
    return response;
  } catch (error) {
    console.error("[api/access] request failed", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json({ error: "بوابة الدخول غير متاحة مؤقتًا بسبب مشكلة في قاعدة البيانات. حاولي لاحقًا." }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!hasTrustedOrigin(request)) return NextResponse.json({ error: "طلب غير موثوق." }, { status: 403 });
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SITE_COOKIE, "", { ...cookieOptions, maxAge: 0 });
  return response;
}
