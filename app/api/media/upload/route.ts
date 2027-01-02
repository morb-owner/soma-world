import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, logAdminActivity } from "@/lib/admin-session";
import { hasTrustedOrigin } from "@/lib/csrf";
import { mutateJsonFile, storeErrorMessage, writeBinaryFile } from "@/lib/github-store";
import type { StoredContentEntry, StoredMediaAsset } from "@/lib/store-types";

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // Safe under Vercel's 4.5 MB serverless request body limit
const limits: Record<string, { max: number; types: string[] }> = {
  photo: { max: MAX_UPLOAD_BYTES, types: ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/avif", "image/gif"] },
  video: { max: MAX_UPLOAD_BYTES, types: ["video/mp4", "video/webm", "video/quicktime"] },
  song: { max: MAX_UPLOAD_BYTES, types: ["audio/mpeg", "audio/mp3", "audio/x-mpeg", "audio/mp4", "audio/x-m4a", "audio/m4a", "audio/aac", "audio/ogg", "audio/wav", "audio/x-wav", "audio/webm"] },
};

export async function POST(request: NextRequest) {
  const admin = await requireAdmin(request.headers);
  if (!admin) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  if (!hasTrustedOrigin(request)) return NextResponse.json({ error: "طلب غير موثوق." }, { status: 403 });

  const formData = await request.formData().catch(() => null);
  const kind = String(formData?.get("kind") ?? "");
  const file = formData?.get("file");
  const publishNow = String(formData?.get("publish") ?? "1") === "1";

  if (!limits[kind] || !(file instanceof File)) {
    return NextResponse.json({ error: "بيانات الملف غير صالحة." }, { status: 400 });
  }
  const limit = limits[kind];
  if (file.size <= 0 || file.size > limit.max) {
    return NextResponse.json(
      { error: "الحد الأقصى للرفع المباشر على Vercel هو 4 ميجابايت. للملفات الأكبر الصق رابطًا مباشرًا في خانة JSON بالشكل {\"externalUrl\":\"https://...\"}." },
      { status: 413 },
    );
  }
  if (!limit.types.includes(file.type)) {
    return NextResponse.json(
      { error: `نوع الملف (${file.type || "غير معروف"}) غير مدعوم.` },
      { status: 415 },
    );
  }

  const normalizedContentType =
    file.type === "audio/mp3" || file.type === "audio/x-mpeg"
      ? "audio/mpeg"
      : file.type === "audio/x-m4a" || file.type === "audio/m4a"
        ? "audio/mp4"
        : file.type === "image/jpg"
          ? "image/jpeg"
          : file.type;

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
      contentType: normalizedContentType,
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
        contentType: normalizedContentType,
        fileName: asset.fileName,
      },
      startsAt: null,
      endsAt: null,
      isPublished: publishNow,
      sortOrder: 0,
      createdAt: now,
      updatedAt: now,
    };

    await mutateJsonFile<StoredContentEntry[]>(
      "data/content.json",
      [],
      (current) => [...current, entry],
      `Add ${kind}: ${title.slice(0, 48)}`,
    );

    await logAdminActivity(admin.user.id, "media.upload", kind, entry.id);
    return NextResponse.json(
      { item: { ...entry, payload: { ...entry.payload, signedUrl: `/api/media/file/${encodeURIComponent(assetId)}` } } },
      { status: 201 },
    );
  } catch (error) {
    const info = storeErrorMessage(error);
    return NextResponse.json({ error: info.message }, { status: info.status });
  }
}
