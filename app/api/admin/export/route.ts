import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-session";
import { readJsonFile, storeErrorMessage } from "@/lib/github-store";
import type { StoredContentEntry, StoredMediaAsset, StoredSettings } from "@/lib/store-types";

export async function GET(request: NextRequest) {
  const admin = await requireAdmin(request.headers);
  if (!admin) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  try {
    const [{ data: content }, { data: settingsObj }, { data: media }] = await Promise.all([
      readJsonFile<StoredContentEntry[]>("data/content.json", []),
      readJsonFile<StoredSettings>("data/settings.json", {}),
      readJsonFile<StoredMediaAsset[]>("data/media.json", []),
    ]);
    const settings = Object.entries(settingsObj).map(([key, value]) => ({
      key,
      value,
      updatedAt: new Date().toISOString(),
    }));
    return NextResponse.json(
      { schemaVersion: 1, exportedAt: new Date().toISOString(), content, settings, media },
      {
        headers: {
          "content-disposition": `attachment; filename="soma-world-backup-${new Date().toISOString().slice(0, 10)}.json"`,
          "cache-control": "private, no-store",
        },
      },
    );
  } catch (error) {
    const info = storeErrorMessage(error);
    return NextResponse.json({ error: info.message }, { status: info.status });
  }
}
