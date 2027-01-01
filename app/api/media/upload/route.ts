import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, logAdminActivity } from "@/lib/admin-session";
import { hasTrustedOrigin } from "@/lib/csrf";
import { mutateJsonFile, storeErrorMessage, writeBinaryFile } from "@/lib/github-store";
import type { StoredContentEntry, StoredMediaAsset } from "@/lib/store-types";

const limits: Record<string, { max: number; types: string[] }> = {
  photo: { max: 10 * 1024 * 1024, types: ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"] },
  video: { max: 15 * 1024 * 1024, types: ["video/mp4", "video/webm", "video/quicktime"] },
  song: { max: 15 * 1024 * 1024, types: ["audio/mpeg", "audio/mp4", "audio/aac", "audio/ogg", "audio/wav", "audio/webm"] },
};

export async function POST(request: NextRequest) {
  const admin = await requireAdmin(request.headers);
  if (!admin) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  if (!hasTrustedOrigin(request)) return NextResponse.json({ error: "طلب غير موثوق." }, { status: 403 });

  const formData = await request.formData().catch(() => null);
  const kind = String(formData?.get("kind") ?? "");
  const file = formData?.get("file");

  if (!limits[kind] || !(file instanceof File)) {
    return NextResponse.json({ error: "بيانات الملف غير صالحة." }, { status: 400 });
  }
  const limit = limits[kind];
  if (!limit.types.includes(file.type) || file.size <= 0 || file.size > limit.max) {
    return NextResponse.json(
      { error: `نوع الملف غير مدعوم أو الحجم أكبر من ${Math.round(limit.max / (1024 * 1024))} ميجابايت.` },
      { status: 415 },
    );
  }

  const assetId = randomUUID();
  const safeName = file.name.normalize("NFKC").replace(/[^\p{L}\p{N}._-]+/gu, "_").slice(-80) || "file";
  const storagePath = `data/media/${kind}_${assetId}_${safeName}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  const now = new Date().toISOString();
  const title = file.name.replace(/\.[^.]+$/, "").slice(0, 160) || "ملف جديد";

  try {
    await writeBinaryFile(storagePath, buffer, `Upload ${kind}: ${safeName}`);

    const asset: StoredMediaAsset = {
      id: assetId,
      storagePath,
      fileName: file.name.slice(0, 180),
      contentType: file.type,
      byteSize: file.size,
      caption: "",
      createdAt: now,
    };

    await mutateJsonFile<StoredMediaAsset[]>(
      "data/media.json",
      [],
      (current) => [...current, asset],
      `Index media: ${safeName}`,
    );

    const entry: StoredContentEntry = {
      id: randomUUID(),
      kind,
      title,
      body: "",
      payload: {
        storagePath,
        assetId,
        contentType: file.type,
        fileName: asset.fileName,
      },
      startsAt: null,
      endsAt: null,
      isPublished: false,
      sortOrder: 0,
      createdAt: now,
      updatedAt: now,
    };

    await mutateJsonFile<StoredContentEntry[]>(
      "data/content.json",
      [],
      (current) => [...current, entry],
      `Add ${kind} draft: ${title.slice(0, 48)}`,
    );

    await logAdminActivity(admin.user.id, "media.upload", kind, entry.id);
    return NextResponse.json({ item: entry }, { status: 201 });
  } catch (error) {
    const info = storeErrorMessage(error);
    return NextResponse.json({ error: info.message }, { status: info.status });
  }
}
