import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { contentInputSchema, isContentKind } from "@/lib/content";
import { hasSiteAccess, SITE_COOKIE } from "@/lib/site-session";
import { requireAdmin, logAdminActivity } from "@/lib/admin-session";
import { hasTrustedOrigin } from "@/lib/csrf";
import { deleteRepoFile, mutateJsonFile, readJsonFile, storeErrorMessage } from "@/lib/github-store";
import type { StoredContentEntry, StoredMediaAsset } from "@/lib/store-types";

const CONTENT_FILE = "data/content.json";
const MEDIA_FILE = "data/media.json";
const routeParams = z.object({ kind: z.string().min(1).max(40) });
const idSchema = z.string().uuid();

async function allowedToRead(request: NextRequest) {
  const admin = await requireAdmin(request.headers);
  return { admin, visitor: admin ? false : await hasSiteAccess(request.cookies.get(SITE_COOKIE)?.value) };
}

function attachMediaUrl(entry: StoredContentEntry): StoredContentEntry {
  const assetId = typeof entry.payload.assetId === "string" ? entry.payload.assetId : null;
  const externalUrl =
    typeof entry.payload.externalUrl === "string" && /^https?:\/\//i.test(entry.payload.externalUrl)
      ? entry.payload.externalUrl
      : typeof entry.payload.url === "string" && /^https?:\/\//i.test(entry.payload.url)
        ? entry.payload.url
        : null;

  if (assetId) {
    return { ...entry, payload: { ...entry.payload, signedUrl: `/api/media/file/${encodeURIComponent(assetId)}` } };
  }
  if (externalUrl) {
    return { ...entry, payload: { ...entry.payload, signedUrl: externalUrl } };
  }
  return entry;
}

export async function GET(request: NextRequest, context: { params: Promise<{ kind: string }> }) {
  const parsedKind = routeParams.safeParse(await context.params);
  if (!parsedKind.success || !isContentKind(parsedKind.data.kind)) {
    return NextResponse.json({ error: "نوع المحتوى غير موجود." }, { status: 404 });
  }
  const { kind } = parsedKind.data;
  const { admin, visitor } = await allowedToRead(request);
  if (!admin && !visitor) return NextResponse.json({ error: "يتطلب الدخول إلى SOMA WORLD." }, { status: 401 });

  try {
    const { data } = await readJsonFile<StoredContentEntry[]>(CONTENT_FILE, []);
    const now = Date.now();
    const filtered = data
      .filter((row) => {
        if (row.kind !== kind) return false;
        if (admin) return true;
        if (!row.isPublished) return false;
        if (row.startsAt && new Date(row.startsAt).getTime() > now) return false;
        if (row.endsAt && new Date(row.endsAt).getTime() <= now) return false;
        return true;
      })
      .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt))
      .map(attachMediaUrl);

    return NextResponse.json({ items: filtered }, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    const info = storeErrorMessage(error);
    return NextResponse.json({ error: info.message, items: [] }, { status: info.status });
  }
}

export async function POST(request: NextRequest, context: { params: Promise<{ kind: string }> }) {
  if (!hasTrustedOrigin(request)) return NextResponse.json({ error: "طلب غير موثوق." }, { status: 403 });
  const parsedKind = routeParams.safeParse(await context.params);
  if (!parsedKind.success || !isContentKind(parsedKind.data.kind)) {
    return NextResponse.json({ error: "نوع المحتوى غير موجود." }, { status: 404 });
  }
  const { kind } = parsedKind.data;
  const admin = await requireAdmin(request.headers);
  if (!admin) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const parsed = contentInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "تحقق من الحقول المدخلة." }, { status: 400 });

  const cleanPayload = { ...parsed.data.payload };
  delete cleanPayload.signedUrl;
  const now = new Date().toISOString();
  const created: StoredContentEntry = {
    id: randomUUID(),
    kind,
    title: parsed.data.title,
    body: parsed.data.body,
    payload: cleanPayload,
    startsAt: parsed.data.startsAt ?? null,
    endsAt: parsed.data.endsAt ?? null,
    isPublished: parsed.data.isPublished,
    sortOrder: parsed.data.sortOrder,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await mutateJsonFile<StoredContentEntry[]>(
      CONTENT_FILE,
      [],
      (current) => [...current, created],
      `Add ${kind}: ${created.title.slice(0, 48)}`,
    );
    await logAdminActivity(admin.user.id, "content.create", kind, created.id);
    return NextResponse.json({ item: attachMediaUrl(created) }, { status: 201 });
  } catch (error) {
    const info = storeErrorMessage(error);
    return NextResponse.json({ error: info.message }, { status: info.status });
  }
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ kind: string }> }) {
  if (!hasTrustedOrigin(request)) return NextResponse.json({ error: "طلب غير موثوق." }, { status: 403 });
  const parsedKind = routeParams.safeParse(await context.params);
  if (!parsedKind.success || !isContentKind(parsedKind.data.kind)) {
    return NextResponse.json({ error: "نوع المحتوى غير موجود." }, { status: 404 });
  }
  const { kind } = parsedKind.data;
  const admin = await requireAdmin(request.headers);
  if (!admin) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const body = z.object({ id: idSchema, data: contentInputSchema }).safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "تحقق من الحقول المدخلة." }, { status: 400 });

  try {
    let updated: StoredContentEntry | null = null;
    await mutateJsonFile<StoredContentEntry[]>(
      CONTENT_FILE,
      [],
      (current) =>
        current.map((item) => {
          if (item.id !== body.data.id || item.kind !== kind) return item;
          const cleanPayload = { ...body.data.data.payload };
          delete cleanPayload.signedUrl;
          updated = {
            ...item,
            title: body.data.data.title,
            body: body.data.data.body,
            payload: cleanPayload,
            startsAt: body.data.data.startsAt ?? null,
            endsAt: body.data.data.endsAt ?? null,
            isPublished: body.data.data.isPublished,
            sortOrder: body.data.data.sortOrder,
            updatedAt: new Date().toISOString(),
          };
          return updated;
        }),
      `Update ${kind}: ${body.data.data.title.slice(0, 48)}`,
    );
    if (!updated) return NextResponse.json({ error: "المحتوى غير موجود." }, { status: 404 });
    const entry: StoredContentEntry = updated;
    await logAdminActivity(admin.user.id, "content.update", kind, entry.id);
    return NextResponse.json({ item: attachMediaUrl(entry) });
  } catch (error) {
    const info = storeErrorMessage(error);
    return NextResponse.json({ error: info.message }, { status: info.status });
  }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ kind: string }> }) {
  if (!hasTrustedOrigin(request)) return NextResponse.json({ error: "طلب غير موثوق." }, { status: 403 });
  const parsedKind = routeParams.safeParse(await context.params);
  if (!parsedKind.success || !isContentKind(parsedKind.data.kind)) {
    return NextResponse.json({ error: "نوع المحتوى غير موجود." }, { status: 404 });
  }
  const { kind } = parsedKind.data;
  const admin = await requireAdmin(request.headers);
  if (!admin) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const body = z.object({ id: idSchema }).safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "معرّف غير صحيح." }, { status: 400 });

  try {
    let removed: StoredContentEntry | null = null;
    await mutateJsonFile<StoredContentEntry[]>(
      CONTENT_FILE,
      [],
      (current) =>
        current.filter((item) => {
          if (item.id === body.data.id && item.kind === kind) {
            removed = item;
            return false;
          }
          return true;
        }),
      `Delete ${kind}: ${body.data.id.slice(0, 8)}`,
    );
    if (!removed) return NextResponse.json({ error: "المحتوى غير موجود." }, { status: 404 });
    const removedEntry: StoredContentEntry = removed;

    const assetId = typeof removedEntry.payload.assetId === "string" ? removedEntry.payload.assetId : null;
    if (assetId) {
      let storagePath: string | null = null;
      await mutateJsonFile<StoredMediaAsset[]>(
        MEDIA_FILE,
        [],
        (current) =>
          current.filter((asset) => {
            if (asset.id === assetId) {
              storagePath = asset.storagePath;
              return false;
            }
            return true;
          }),
        `Remove media metadata: ${assetId.slice(0, 8)}`,
      ).catch(() => undefined);
      if (storagePath) {
        await deleteRepoFile(storagePath, `Delete media file: ${assetId.slice(0, 8)}`).catch(() => undefined);
      }
    }

    await logAdminActivity(admin.user.id, "content.delete", kind, removedEntry.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const info = storeErrorMessage(error);
    return NextResponse.json({ error: info.message }, { status: info.status });
  }
}
