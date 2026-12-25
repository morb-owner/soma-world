import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { contentEntries, mediaAssets, siteSettings } from "@/drizzle/schema";
import { db } from "@/lib/db";
import { requireAdmin, logAdminActivity } from "@/lib/admin-session";
import { hasTrustedOrigin } from "@/lib/csrf";

const backupSchema = z.object({
  schemaVersion: z.literal(1),
  content: z.array(z.object({ id: z.string().uuid(), kind: z.string().max(40), title: z.string().max(160), body: z.string().max(20_000), payload: z.record(z.string(), z.unknown()), startsAt: z.string().datetime().nullable().optional(), endsAt: z.string().datetime().nullable().optional(), isPublished: z.boolean(), sortOrder: z.number().int() })).max(10_000),
  settings: z.array(z.object({ key: z.string().max(64), value: z.unknown() })).max(500).optional(),
  media: z.array(z.object({ id: z.string().uuid(), storagePath: z.string().max(1024), fileName: z.string().max(255), contentType: z.string().max(120), byteSize: z.number().int().nonnegative(), caption: z.string().max(2000) })).max(10_000).optional(),
});

export async function POST(request: NextRequest) {
  const admin = await requireAdmin(request.headers);
  if (!admin) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "DATABASE_NOT_CONFIGURED" }, { status: 503 });
  if (!hasTrustedOrigin(request)) return NextResponse.json({ error: "طلب غير موثوق." }, { status: 403 });
  const size = Number(request.headers.get("content-length") || 0);
  if (size > 5_000_000) return NextResponse.json({ error: "حجم النسخة يتجاوز 5 ميجابايت." }, { status: 413 });
  const parsed = backupSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "ملف النسخة غير صالح أو غير مدعوم." }, { status: 400 });
  await db.transaction(async (tx) => {
    for (const item of parsed.data.content) {
      await tx.insert(contentEntries).values({ ...item, startsAt: item.startsAt ? new Date(item.startsAt) : null, endsAt: item.endsAt ? new Date(item.endsAt) : null })
        .onConflictDoUpdate({ target: contentEntries.id, set: { title: item.title, body: item.body, payload: item.payload, startsAt: item.startsAt ? new Date(item.startsAt) : null, endsAt: item.endsAt ? new Date(item.endsAt) : null, isPublished: item.isPublished, sortOrder: item.sortOrder, updatedAt: new Date() } });
    }
    for (const item of parsed.data.settings ?? []) {
      if (item.key === "site_password_hash") continue;
      await tx.insert(siteSettings).values(item).onConflictDoUpdate({ target: siteSettings.key, set: { value: item.value, updatedAt: new Date() } });
    }
    for (const item of parsed.data.media ?? []) await tx.insert(mediaAssets).values(item).onConflictDoUpdate({ target: mediaAssets.id, set: { caption: item.caption } });
  });
  await logAdminActivity(admin.user.id, "backup.import", "backup", String(parsed.data.content.length));
  return NextResponse.json({ ok: true, imported: { content: parsed.data.content.length, settings: parsed.data.settings?.length ?? 0, media: parsed.data.media?.length ?? 0 } });
}
