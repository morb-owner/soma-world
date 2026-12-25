import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { contentEntries, mediaAssets, siteSettings } from "@/drizzle/schema";
import { requireAdmin } from "@/lib/admin-session";

export async function GET(request: NextRequest) {
  const admin = await requireAdmin(request.headers);
  if (!admin) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "DATABASE_NOT_CONFIGURED" }, { status: 503 });
  const [content, settings, media] = await Promise.all([
    db.select().from(contentEntries),
    db.select({ key: siteSettings.key, value: siteSettings.value, updatedAt: siteSettings.updatedAt }).from(siteSettings),
    db.select().from(mediaAssets),
  ]);
  return NextResponse.json({ schemaVersion: 1, exportedAt: new Date().toISOString(), content, settings: settings.filter((item) => item.key !== "site_password_hash"), media }, {
    headers: { "content-disposition": `attachment; filename="soma-world-backup-${new Date().toISOString().slice(0, 10)}.json"`, "cache-control": "private, no-store" },
  });
}
