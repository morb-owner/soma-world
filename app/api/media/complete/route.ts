import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { contentEntries, mediaAssets } from "@/drizzle/schema";
import { db } from "@/lib/db";
import { requireAdmin, logAdminActivity } from "@/lib/admin-session";
import { hasTrustedOrigin } from "@/lib/csrf";

const schema = z.object({ kind: z.enum(["photo", "video", "song"]), path: z.string().max(1024).regex(/^(photo|video|song)\//), title: z.string().trim().min(1).max(160), body: z.string().max(4000).default(""), fileName: z.string().max(180), contentType: z.string().max(120), byteSize: z.number().int().positive(), payload: z.record(z.string(), z.unknown()).default({}) });

export async function POST(request: NextRequest) {
  const admin = await requireAdmin(request.headers);
  if (!admin) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  if (!hasTrustedOrigin(request)) return NextResponse.json({ error: "طلب غير موثوق." }, { status: 403 });
  if (!db) return NextResponse.json({ error: "DATABASE_NOT_CONFIGURED" }, { status: 503 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "بيانات الملف غير صالحة." }, { status: 400 });
  const { kind, path, title, body, fileName, contentType, byteSize, payload } = parsed.data;
  if (!path.startsWith(`${kind}/`) || path.includes("..")) return NextResponse.json({ error: "مسار الملف غير متطابق مع النوع." }, { status: 400 });
  const item = await db.transaction(async (tx) => {
    const [asset] = await tx.insert(mediaAssets).values({ storagePath: path, fileName, contentType, byteSize, caption: body }).returning();
    const [entry] = await tx.insert(contentEntries).values({ kind, title, body, payload: { ...payload, storagePath: path, assetId: asset.id, contentType, fileName }, isPublished: false }).returning();
    return entry;
  });
  await logAdminActivity(admin.user.id, "media.upload", kind, item.id);
  return NextResponse.json({ item }, { status: 201 });
}
