import { createHmac, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { analyticsEvents } from "@/drizzle/schema";
import { db } from "@/lib/db";
import { hasSiteAccess, SITE_COOKIE } from "@/lib/site-session";
import { hasTrustedOrigin } from "@/lib/csrf";

const eventSchema = z.object({ eventType: z.enum(["page_view", "surprise_open", "song_play", "letter_open", "memory_open"]), route: z.string().max(120).regex(/^\/[a-zA-Z0-9/_-]*$/) });
export async function POST(request: NextRequest) {
  if (!db || !process.env.SESSION_SECRET) return NextResponse.json({ error: "تعذر تسجيل التحليلات قبل إعداد قاعدة البيانات." }, { status: 503 });
  if (!hasTrustedOrigin(request) || !(await hasSiteAccess(request.cookies.get(SITE_COOKIE)?.value))) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const parsed = eventSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "حدث غير صالح." }, { status: 400 });
  const existing = request.cookies.get("soma_visitor")?.value;
  const visitorToken = existing && /^[A-Za-z0-9_-]{32,96}$/.test(existing) ? existing : randomBytes(32).toString("base64url");
  const visitorHash = createHmac("sha256", process.env.SESSION_SECRET).update(visitorToken).digest("hex");
  await db.insert(analyticsEvents).values({ ...parsed.data, visitorHash, metadata: {} });
  const response = NextResponse.json({ ok: true });
  const isProduction = process.env.NODE_ENV === "production";
  if (!existing) response.cookies.set("soma_visitor", visitorToken, { httpOnly: true, secure: isProduction, sameSite: process.env.ALLOW_CROSS_SITE_COOKIES === "true" && isProduction ? "none" : "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  return response;
}
