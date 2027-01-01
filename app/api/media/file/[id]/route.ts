import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-session";
import { hasSiteAccess, SITE_COOKIE } from "@/lib/site-session";
import { readBinaryFile, readJsonFile } from "@/lib/github-store";
import type { StoredMediaAsset } from "@/lib/store-types";

const idSchema = z.string().uuid();

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request.headers);
  const visitor = admin ? false : await hasSiteAccess(request.cookies.get(SITE_COOKIE)?.value);
  if (!admin && !visitor) {
    return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  }

  const parsed = idSchema.safeParse((await context.params).id);
  if (!parsed.success) return NextResponse.json({ error: "معرّف غير صالح." }, { status: 400 });

  const { data: mediaList } = await readJsonFile<StoredMediaAsset[]>("data/media.json", []);
  const asset = mediaList.find((item) => item.id === parsed.data);
  if (!asset || !asset.storagePath.startsWith("data/media/") || asset.storagePath.includes("..")) {
    return NextResponse.json({ error: "الملف غير موجود." }, { status: 404 });
  }

  const bytes = await readBinaryFile(asset.storagePath).catch(() => null);
  if (!bytes) return NextResponse.json({ error: "الملف غير موجود." }, { status: 404 });

  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": asset.contentType || "application/octet-stream",
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
