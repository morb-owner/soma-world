import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, logAdminActivity } from "@/lib/admin-session";
import { hasTrustedOrigin } from "@/lib/csrf";
import { mutateJsonFile, storeErrorMessage } from "@/lib/github-store";
import type { StoredContentEntry, StoredMediaAsset, StoredSettings } from "@/lib/store-types";

const backupSchema = z.object({
  schemaVersion: z.literal(1),
  content: z.array(z.object({
    id: z.string().uuid(),
    kind: z.string().max(40),
    title: z.string().max(160),
    body: z.string().max(20_000),
    payload: z.record(z.string(), z.unknown()),
    startsAt: z.string().datetime().nullable().optional(),
    endsAt: z.string().datetime().nullable().optional(),
    isPublished: z.boolean(),
    sortOrder: z.number().int(),
  })).max(10_000),
  settings: z.array(z.object({ key: z.string().max(64), value: z.unknown() })).max(500).optional(),
  media: z.array(z.object({
    id: z.string().uuid(),
    storagePath: z.string().max(1024),
    fileName: z.string().max(255),
    contentType: z.string().max(120),
    byteSize: z.number().int().nonnegative(),
    caption: z.string().max(2000),
  })).max(10_000).optional(),
});

export async function POST(request: NextRequest) {
  const admin = await requireAdmin(request.headers);
  if (!admin) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  if (!hasTrustedOrigin(request)) return NextResponse.json({ error: "طلب غير موثوق." }, { status: 403 });
  const size = Number(request.headers.get("content-length") || 0);
  if (size > 5_000_000) return NextResponse.json({ error: "حجم النسخة يتجاوز 5 ميجابايت." }, { status: 413 });
  const parsed = backupSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "ملف النسخة غير صالح أو غير مدعوم." }, { status: 400 });

  try {
    const now = new Date().toISOString();
    await mutateJsonFile<StoredContentEntry[]>(
      "data/content.json",
      [],
      (current) => {
        const map = new Map(current.map((item) => [item.id, item]));
        for (const incoming of parsed.data.content) {
          const prev = map.get(incoming.id);
          map.set(incoming.id, {
            ...incoming,
            startsAt: incoming.startsAt ?? null,
            endsAt: incoming.endsAt ?? null,
            createdAt: prev?.createdAt ?? now,
            updatedAt: now,
          });
        }
        return Array.from(map.values());
      },
      `Import ${parsed.data.content.length} content items`,
    );

    if (parsed.data.settings?.length) {
      await mutateJsonFile<StoredSettings>(
        "data/settings.json",
        {},
        (current) => {
          const next = { ...current };
          for (const item of parsed.data.settings ?? []) {
            if (item.key === "site_password_hash") continue;
            if (typeof item.value === "string" || typeof item.value === "number" || typeof item.value === "boolean") {
              next[item.key] = item.value;
            }
          }
          return next;
        },
        "Import settings backup",
      );
    }

    if (parsed.data.media?.length) {
      await mutateJsonFile<StoredMediaAsset[]>(
        "data/media.json",
        [],
        (current) => {
          const map = new Map(current.map((item) => [item.id, item]));
          for (const item of parsed.data.media ?? []) {
            const prev = map.get(item.id);
            map.set(item.id, { ...item, createdAt: prev?.createdAt ?? now });
          }
          return Array.from(map.values());
        },
        "Import media index backup",
      );
    }

    await logAdminActivity(admin.user.id, "backup.import", "backup", String(parsed.data.content.length));
    return NextResponse.json({
      ok: true,
      imported: {
        content: parsed.data.content.length,
        settings: parsed.data.settings?.length ?? 0,
        media: parsed.data.media?.length ?? 0,
      },
    });
  } catch (error) {
    const info = storeErrorMessage(error);
    return NextResponse.json({ error: info.message }, { status: info.status });
  }
}
