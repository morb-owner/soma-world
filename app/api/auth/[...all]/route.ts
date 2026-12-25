import { NextRequest, NextResponse } from "next/server";
import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth";
import { enforceLoginLimit } from "@/lib/rate-limit";
import { hasTrustedOrigin } from "@/lib/csrf";

export async function GET(request: NextRequest) {
  try {
    return await toNextJsHandler(getAuth()).GET(request);
  } catch {
    return NextResponse.json({ error: "مصادقة الأدمن غير مهيأة." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const pathname = new URL(request.url).pathname.replace(/\/+$/, "");
  if (pathname.endsWith("/sign-up/email") || pathname.endsWith("/sign-up/username") || pathname.includes("/sign-up")) {
    return NextResponse.json({ error: "التسجيل الذاتي مغلق." }, { status: 403 });
  }
  if (pathname.endsWith("/sign-in/email")) {
    if (!hasTrustedOrigin(request)) return NextResponse.json({ error: "طلب غير موثوق." }, { status: 403 });
    const limit = await enforceLoginLimit(request, "admin-login");
    if (!limit.allowed) return NextResponse.json({ error: limit.reason === "unavailable" ? "قاعدة البيانات غير مهيأة." : "محاولات كثيرة. انتظر 15 دقيقة ثم أعد المحاولة." }, { status: limit.reason === "unavailable" ? 503 : 429 });
  }
  try {
    return await toNextJsHandler(getAuth()).POST(request);
  } catch {
    return NextResponse.json({ error: "مصادقة الأدمن غير مهيأة." }, { status: 503 });
  }
}
