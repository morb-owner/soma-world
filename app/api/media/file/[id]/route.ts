import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-session";
import { hasSiteAccess, SITE_COOKIE } from "@/lib/site-session";
import { readBinaryFile, readJsonFile } from "@/lib/github-store";
import type { StoredMediaAsset } from "@/lib/store-types";

const idSchema = z.string().uuid();

function parseByteRange(rangeHeader: string | null, totalLength: number): { start: number; end: number } | "invalid" | null {
  if (!rangeHeader) return null;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) return "invalid";
  const [, startText, endText] = match;
  if (!startText && !endText) return "invalid";

  if (!startText) {
    const suffix = Number(endText);
    if (!Number.isFinite(suffix) || suffix <= 0) return "invalid";
    const start = Math.max(0, totalLength - suffix);
    return { start, end: totalLength - 1 };
  }

  const start = Number(startText);
  const end = endText ? Number(endText) : totalLength - 1;
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= totalLength || end < start) {
    return "invalid";
  }
  return { start, end: Math.min(end, totalLength - 1) };
}

async function loadAsset(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request.headers);
  const visitor = admin ? false : await hasSiteAccess(request.cookies.get(SITE_COOKIE)?.value);
  if (!admin && !visitor) {
    return { error: NextResponse.json({ error: "غير مصرح." }, { status: 401 }) };
  }

  const parsed = idSchema.safeParse((await context.params).id);
  if (!parsed.success) {
    return { error: NextResponse.json({ error: "معرّف غير صالح." }, { status: 400 }) };
  }

  const { data: mediaList } = await readJsonFile<StoredMediaAsset[]>("data/media.json", []);
  const asset = mediaList.find((item) => item.id === parsed.data);
  if (!asset || !asset.storagePath.startsWith("data/media/") || asset.storagePath.includes("..")) {
    return { error: NextResponse.json({ error: "الملف غير موجود." }, { status: 404 }) };
  }

  const bytes = await readBinaryFile(asset.storagePath).catch(() => null);
  if (!bytes) {
    return { error: NextResponse.json({ error: "الملف غير موجود." }, { status: 404 }) };
  }

  return { asset, bytes };
}

export async function HEAD(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const loaded = await loadAsset(request, context);
  if ("error" in loaded) return loaded.error;
  const { asset, bytes } = loaded;
  return new NextResponse(null, {
    status: 200,
    headers: {
      "Content-Type": asset.contentType || "application/octet-stream",
      "Content-Length": String(bytes.byteLength),
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const loaded = await loadAsset(request, context);
  if ("error" in loaded) return loaded.error;
  const { asset, bytes } = loaded;
  const totalLength = bytes.byteLength;
  const contentType = asset.contentType || "application/octet-stream";

  const range = parseByteRange(request.headers.get("range"), totalLength);
  if (range === "invalid") {
    return new NextResponse(null, {
      status: 416,
      headers: {
        "Content-Range": `bytes */${totalLength}`,
        "Accept-Ranges": "bytes",
      },
    });
  }

  if (range) {
    const chunk = bytes.subarray(range.start, range.end + 1);
    return new NextResponse(new Uint8Array(chunk), {
      status: 206,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(chunk.byteLength),
        "Content-Range": `bytes ${range.start}-${range.end}/${totalLength}`,
        "Accept-Ranges": "bytes",
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(totalLength),
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
