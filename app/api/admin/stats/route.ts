import { and, count, desc, eq, gte, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { activityLogs, analyticsEvents, contentEntries, mediaAssets } from "@/drizzle/schema";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-session";
import { cairoLocalToUtc, getCairoClock } from "@/lib/birthday";

export async function GET(request: NextRequest) {
  const admin = await requireAdmin(request.headers);
  if (!admin) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "DATABASE_NOT_CONFIGURED" }, { status: 503 });
  const now = new Date();
  const cairo = getCairoClock(now);
  const start = cairoLocalToUtc(cairo.year, cairo.month, cairo.day);
  const [totalVisits] = await db.select({ value: count() }).from(analyticsEvents).where(eq(analyticsEvents.eventType, "page_view"));
  const [todayVisits] = await db.select({ value: count() }).from(analyticsEvents).where(and(eq(analyticsEvents.eventType, "page_view"), gte(analyticsEvents.createdAt, start)));
  const [contentCount] = await db.select({ value: count() }).from(contentEntries);
  const [photoCount] = await db.select({ value: count() }).from(contentEntries).where(eq(contentEntries.kind, "photo"));
  const [songCount] = await db.select({ value: count() }).from(contentEntries).where(eq(contentEntries.kind, "song"));
  const [surpriseCount] = await db.select({ value: count() }).from(contentEntries).where(eq(contentEntries.kind, "surprise"));
  const [mediaCount] = await db.select({ value: count() }).from(mediaAssets);
  const [pageCount] = await db.select({ value: count() }).from(contentEntries).where(eq(contentEntries.kind, "section"));
  const latest = await db.select({ action: activityLogs.action, entityType: activityLogs.entityType, createdAt: activityLogs.createdAt }).from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(5);
  const popular = await db.select({ route: analyticsEvents.route, views: count() }).from(analyticsEvents).where(eq(analyticsEvents.eventType, "page_view")).groupBy(analyticsEvents.route).orderBy(desc(sql`count(*)`)).limit(5);
  return NextResponse.json({
    totals: { visits: totalVisits.value, dailyVisits: todayVisits.value, messages: contentCount.value, photos: photoCount.value, songs: songCount.value, surprises: surpriseCount.value, pages: pageCount.value, media: mediaCount.value },
    latest, popular,
  }, { headers: { "cache-control": "private, no-store" } });
}
