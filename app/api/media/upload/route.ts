import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-session";
import { hasTrustedOrigin } from "@/lib/csrf";
import { getStorageClient } from "@/lib/storage";

const inputSchema = z.object({ kind: z.enum(["photo", "video", "song"]), fileName: z.string().min(1).max(180), contentType: z.string().max(120), byteSize: z.number().int().positive() });
const limits: Record<string, { max: number; types: string[] }> = {
  photo: { max: 15 * 1024 * 1024, types: ["image/jpeg", "image/png", "image/webp", "image/avif"] },
  video: { max: 180 * 1024 * 1024, types: ["video/mp4", "video/webm", "video/quicktime"] },
  song: { max: 45 * 1024 * 1024, types: ["audio/mpeg", "audio/mp4", "audio/aac", "audio/ogg", "audio/wav", "audio/webm"] },
};

export async function POST(request: NextRequest) {
  const admin = await requireAdmin(request.headers);
  if (!admin) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  if (!hasTrustedOrigin(request)) return NextResponse.json({ error: "طلب غير موثوق." }, { status: 403 });
  const parsed = inputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "بيانات الملف غير صالحة." }, { status: 400 });
  const limit = limits[parsed.data.kind];
  if (!limit.types.includes(parsed.data.contentType) || parsed.data.byteSize > limit.max) return NextResponse.json({ error: "نوع الملف أو حجمه غير مسموح." }, { status: 415 });
  const bucket = process.env.SUPABASE_PRIVATE_BUCKET || "soma-private";
  const safeName = parsed.data.fileName.normalize("NFKC").replace(/[^\p{L}\p{N}._-]+/gu, "_").slice(-100);
  const path = `${parsed.data.kind}/${randomUUID()}_${safeName}`;
  try {
    const { data, error } = await getStorageClient().storage.from(bucket).createSignedUploadUrl(path, { upsert: false });
    if (error || !data?.token) return NextResponse.json({ error: "تعذّر إنشاء إذن الرفع. تحققي من إعداد الحاوية." }, { status: 502 });
    return NextResponse.json({ path, token: data.token, bucket, storageUrl: process.env.SUPABASE_URL, anonKey: process.env.SUPABASE_ANON_KEY, maxBytes: limit.max }, { headers: { "cache-control": "private, no-store" } });
  } catch { return NextResponse.json({ error: "خدمة التخزين غير مهيأة." }, { status: 503 }); }
}
