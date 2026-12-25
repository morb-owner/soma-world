import { NextRequest, NextResponse } from "next/server";
import { inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { siteSettings } from "@/drizzle/schema";
import { hasSiteAccess } from "@/lib/site-session";

const PUBLIC_KEYS = ["home_message", "home_title", "birthday_message", "primary_color", "secondary_color", "background_style", "glass_opacity", "border_radius", "motion_style"];

export async function GET(request: NextRequest) {
  if (!await hasSiteAccess(request.cookies.get("soma_site_access")?.value)) return NextResponse.json({ error: "يتطلب الدخول." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "DATABASE_NOT_CONFIGURED" }, { status: 503 });
  const rows = await db.select({ key: siteSettings.key, value: siteSettings.value }).from(siteSettings).where(inArray(siteSettings.key, PUBLIC_KEYS));
  const settings = Object.fromEntries(rows.map(({ key, value }) => [key, value]));
  if (!settings.home_message) settings.home_message = "أهلًا بسوما..\nيمكن العالم كبير جدًا، لكن النهارده حبيت أعملك عالم صغير مخصوص ليكي.";
  return NextResponse.json({ settings }, { headers: { "cache-control": "private, no-store" } });
}
