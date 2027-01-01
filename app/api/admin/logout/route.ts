import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE } from "@/lib/admin-session";
import { hasTrustedOrigin } from "@/lib/csrf";
import { getCookieOptions } from "@/lib/session-cookies";

export async function POST(request: NextRequest) {
  if (!hasTrustedOrigin(request)) return NextResponse.json({ error: "طلب غير موثوق." }, { status: 403 });
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_COOKIE, "", { ...getCookieOptions(0), maxAge: 0 });
  return response;
}
