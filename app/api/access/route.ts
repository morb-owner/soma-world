import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSiteToken, SITE_COOKIE } from "@/lib/site-session";
import { verifySitePassword } from "@/lib/auth-store";
import { isSessionSecretConfigured } from "@/lib/admin-session";
import { enforceLoginLimit } from "@/lib/rate-limit";
import { hasTrustedOrigin } from "@/lib/csrf";
import { getCookieOptions } from "@/lib/session-cookies";

const bodySchema = z.object({ password: z.string().min(1).max(128) });
const cookieOptions = getCookieOptions(60 * 60 * 24 * 7);

export async function POST(request: NextRequest) {
  if (!hasTrustedOrigin(request)) return NextResponse.json({ error: "طلب غير موثوق." }, { status: 403 });
  if (!isSessionSecretConfigured()) {
    return NextResponse.json({ error: "أضيفي متغير SESSION_SECRET في Vercel (32 حرفًا أو أكثر) لتفعيل تسجيل الدخول." }, { status: 503 });
  }
  try {
    const limit = await enforceLoginLimit(request, "site-access");
    if (!limit.allowed) return NextResponse.json({ error: "محاولات كثيرة. انتظري قليلًا ثم حاولي مجددًا." }, { status: 429 });
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "أدخلي كلمة المرور." }, { status: 400 });
    const result = await verifySitePassword(parsed.data.password);
    if (!result.configured) return NextResponse.json({ error: "لم تُهيّأ كلمة مرور الموقع بعد." }, { status: 503 });
    if (!result.ok) return NextResponse.json({ error: "كلمة المرور غير صحيحة. حاولي مرة أخرى." }, { status: 401 });
    const token = await createSiteToken();
    const response = NextResponse.json({ ok: true });
    response.cookies.set(SITE_COOKIE, token, cookieOptions);
    return response;
  } catch (error) {
    console.error("[api/access] request failed", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json({ error: "تعذّر التحقق من الدخول مؤقتًا. حاولي لاحقًا." }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!hasTrustedOrigin(request)) return NextResponse.json({ error: "طلب غير موثوق." }, { status: 403 });
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SITE_COOKIE, "", { ...cookieOptions, maxAge: 0 });
  return response;
}
