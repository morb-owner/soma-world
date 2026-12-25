import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { siteSettings } from "@/drizzle/schema";
import { requireAdmin, logAdminActivity } from "@/lib/admin-session";
import { hasTrustedOrigin } from "@/lib/csrf";
import { hashPassword } from "@/lib/passwords";

const allowed = new Set(["home_message", "home_title", "birthday_message", "primary_color", "secondary_color", "background_style", "glass_opacity", "border_radius", "motion_style"]);

export async function GET(request: NextRequest) {
  const admin = await requireAdmin(request.headers);
  if (!admin) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "DATABASE_NOT_CONFIGURED" }, { status: 503 });
  const all = await db.select({ key: siteSettings.key, value: siteSettings.value }).from(siteSettings);
  return NextResponse.json({ settings: Object.fromEntries(all.filter((row) => row.key !== "site_password_hash").map(({ key, value }) => [key, value])) });
}

export async function POST(request: NextRequest) {
  const admin = await requireAdmin(request.headers);
  if (!admin) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "DATABASE_NOT_CONFIGURED" }, { status: 503 });
  if (!hasTrustedOrigin(request)) return NextResponse.json({ error: "طلب غير موثوق." }, { status: 403 });
  const parsed = z.object({ key: z.string().max(64).optional(), value: z.unknown().optional(), sitePassword: z.string().min(12).max(128).optional() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "كلمة مرور الموقع الجديدة يجب أن تكون 12 حرفًا على الأقل." }, { status: 400 });
  if (parsed.data.sitePassword) {
    const hash = await hashPassword(parsed.data.sitePassword);
    await db.insert(siteSettings).values({ key: "site_password_hash", value: { hash } }).onConflictDoUpdate({ target: siteSettings.key, set: { value: { hash }, updatedAt: new Date() } });
    await logAdminActivity(admin.user.id, "security.site_password_changed", "security");
    return NextResponse.json({ ok: true, message: "تم تغيير كلمة مرور الموقع." });
  }
  if (!parsed.data.key || !allowed.has(parsed.data.key) || parsed.data.value === undefined) return NextResponse.json({ error: "إعداد غير مسموح." }, { status: 400 });
  const valueSchema = z.union([z.string().max(4000), z.number().min(0).max(1), z.boolean()]);
  const value = valueSchema.safeParse(parsed.data.value);
  if (!value.success) return NextResponse.json({ error: "قيمة الإعداد غير صالحة." }, { status: 400 });
  await db.insert(siteSettings).values({ key: parsed.data.key, value: value.data }).onConflictDoUpdate({ target: siteSettings.key, set: { value: value.data, updatedAt: new Date() } });
  await logAdminActivity(admin.user.id, "settings.update", parsed.data.key);
  return NextResponse.json({ ok: true });
}
