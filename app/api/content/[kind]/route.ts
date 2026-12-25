import { and, asc, eq, isNull, lte, or, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { contentEntries } from "@/drizzle/schema";
import { db } from "@/lib/db";
import { contentInputSchema, isContentKind } from "@/lib/content";
import { hasSiteAccess } from "@/lib/site-session";
import { requireAdmin, logAdminActivity } from "@/lib/admin-session";
import { hasTrustedOrigin } from "@/lib/csrf";
import { getSignedMediaUrl } from "@/lib/storage";

const routeParams = z.object({ kind: z.string().min(1).max(40) });
const idSchema = z.string().uuid();

async function allowedToRead(request: NextRequest) {
  const admin = await requireAdmin(request.headers);
  return { admin, visitor: admin ? false : await hasSiteAccess(request.cookies.get("soma_site_access")?.value) };
}

export async function GET(request: NextRequest, context: { params: Promise<{ kind: string }> }) {
  if (!db) return NextResponse.json({ error: "DATABASE_NOT_CONFIGURED", items: [] }, { status: 503 });
  const parsedKind = routeParams.safeParse(await context.params);
  if (!parsedKind.success || !isContentKind(parsedKind.data.kind)) return NextResponse.json({ error: "نوع المحتوى غير موجود." }, { status: 404 });
  const { kind } = parsedKind.data;
  const { admin, visitor } = await allowedToRead(request);
  if (!admin && !visitor) return NextResponse.json({ error: "يتطلب الدخول إلى SOMA WORLD." }, { status: 401 });
  const now = new Date();
  const filters = [eq(contentEntries.kind, kind)];
  if (!admin) {
    filters.push(eq(contentEntries.isPublished, true));
    filters.push(or(isNull(contentEntries.startsAt), lte(contentEntries.startsAt, now))!);
    filters.push(or(isNull(contentEntries.endsAt), sql`${contentEntries.endsAt} > ${now}`)!);
  }
  const rows = await db.select().from(contentEntries).where(and(...filters)).orderBy(asc(contentEntries.sortOrder), asc(contentEntries.createdAt));
  const items = await Promise.all(rows.map(async (row) => {
    const storagePath = typeof row.payload.storagePath === "string" ? row.payload.storagePath : null;
    if (!storagePath) return row;
    try { return { ...row, payload: { ...row.payload, signedUrl: await getSignedMediaUrl(storagePath, 300) } }; }
    catch { return { ...row, payload: { ...row.payload, signedUrl: null } }; }
  }));
  return NextResponse.json({ items }, { headers: { "cache-control": "private, no-store" } });
}

export async function POST(request: NextRequest, context: { params: Promise<{ kind: string }> }) {
  if (!db) return NextResponse.json({ error: "DATABASE_NOT_CONFIGURED" }, { status: 503 });
  if (!hasTrustedOrigin(request)) return NextResponse.json({ error: "طلب غير موثوق." }, { status: 403 });
  const parsedKind = routeParams.safeParse(await context.params);
  if (!parsedKind.success || !isContentKind(parsedKind.data.kind)) return NextResponse.json({ error: "نوع المحتوى غير موجود." }, { status: 404 });
  const { kind } = parsedKind.data;
  const admin = await requireAdmin(request.headers);
  if (!admin) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const parsed = contentInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "تحققي من الحقول المدخلة." }, { status: 400 });
  const [created] = await db.insert(contentEntries).values({ kind, ...parsed.data, startsAt: parsed.data.startsAt ? new Date(parsed.data.startsAt) : null, endsAt: parsed.data.endsAt ? new Date(parsed.data.endsAt) : null }).returning();
  await logAdminActivity(admin.user.id, "content.create", kind, created.id);
  return NextResponse.json({ item: created }, { status: 201 });
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ kind: string }> }) {
  if (!db) return NextResponse.json({ error: "DATABASE_NOT_CONFIGURED" }, { status: 503 });
  if (!hasTrustedOrigin(request)) return NextResponse.json({ error: "طلب غير موثوق." }, { status: 403 });
  const parsedKind = routeParams.safeParse(await context.params);
  if (!parsedKind.success || !isContentKind(parsedKind.data.kind)) return NextResponse.json({ error: "نوع المحتوى غير موجود." }, { status: 404 });
  const { kind } = parsedKind.data;
  const admin = await requireAdmin(request.headers);
  if (!admin) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const body = z.object({ id: idSchema, data: contentInputSchema }).safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "تحققي من الحقول المدخلة." }, { status: 400 });
  const [updated] = await db.update(contentEntries).set({ ...body.data.data, startsAt: body.data.data.startsAt ? new Date(body.data.data.startsAt) : null, endsAt: body.data.data.endsAt ? new Date(body.data.data.endsAt) : null, updatedAt: new Date() }).where(and(eq(contentEntries.id, body.data.id), eq(contentEntries.kind, kind))).returning();
  if (!updated) return NextResponse.json({ error: "المحتوى غير موجود." }, { status: 404 });
  await logAdminActivity(admin.user.id, "content.update", kind, updated.id);
  return NextResponse.json({ item: updated });
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ kind: string }> }) {
  if (!db) return NextResponse.json({ error: "DATABASE_NOT_CONFIGURED" }, { status: 503 });
  if (!hasTrustedOrigin(request)) return NextResponse.json({ error: "طلب غير موثوق." }, { status: 403 });
  const parsedKind = routeParams.safeParse(await context.params);
  if (!parsedKind.success || !isContentKind(parsedKind.data.kind)) return NextResponse.json({ error: "نوع المحتوى غير موجود." }, { status: 404 });
  const { kind } = parsedKind.data;
  const admin = await requireAdmin(request.headers);
  if (!admin) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const body = z.object({ id: idSchema }).safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "معرّف غير صحيح." }, { status: 400 });
  const [removed] = await db.delete(contentEntries).where(and(eq(contentEntries.id, body.data.id), eq(contentEntries.kind, kind))).returning();
  if (!removed) return NextResponse.json({ error: "المحتوى غير موجود." }, { status: 404 });
  await logAdminActivity(admin.user.id, "content.delete", kind, removed.id);
  return NextResponse.json({ ok: true });
}
