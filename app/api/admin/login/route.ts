import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN_COOKIE, createAdminToken, isSessionSecretConfigured, logAdminActivity } from "@/lib/admin-session";
import { verifyAdminPassword } from "@/lib/auth-store";
import { hasTrustedOrigin } from "@/lib/csrf";
import { enforceLoginLimit } from "@/lib/rate-limit";
import { getCookieOptions } from "@/lib/session-cookies";

const bodySchema = z.object({ password: z.string().min(1).max(128) });
const cookieOptions = getCookieOptions(60 * 60 * 24 * 7);

export async function POST(request: NextRequest) {
  if (!hasTrustedOrigin(request)) return NextResponse.json({ error: "طلب غير موثوق." }, { status: 403 });
  if (!isSessionSecretConfigured()) {
    return NextResponse.json({ error: "أضف متغير SESSION_SECRET في Vercel (32 حرفًا أو أكثر) لتفعيل دخول الأدمن." }, { status: 503 });
  }
  try {
    const limit = await enforceLoginLimit(request, "admin-login");
    if (!limit.allowed) return NextResponse.json({ error: "محاولات كثيرة. انتظر 15 دقيقة ثم أعد المحاولة." }, { status: 429 });
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "أدخل كلمة مرور الأدمن." }, { status: 400 });
    const result = await verifyAdminPassword(parsed.data.password);
    if (!result.configured) return NextResponse.json({ error: "لم تُهيّأ كلمة مرور الأدمن بعد." }, { status: 503 });
    if (!result.ok) return NextResponse.json({ error: "كلمة مرور الأدمن غير صحيحة." }, { status: 401 });
    const token = await createAdminToken();
    await logAdminActivity("soma-admin", "admin.login", "security");
    const response = NextResponse.json({ ok: true });
    response.cookies.set(ADMIN_COOKIE, token, cookieOptions);
    return response;
  } catch (error) {
    console.error("[api/admin/login] failed", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json({ error: "تعذّر تسجيل الدخول حاليًا." }, { status: 503 });
  }
}
