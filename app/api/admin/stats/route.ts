import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-session";
import { readJsonFile, storeErrorMessage } from "@/lib/github-store";
import type { StoredActivityLog, StoredContentEntry, StoredMediaAsset } from "@/lib/store-types";

export async function GET(request: NextRequest) {
  const admin = await requireAdmin(request.headers);
  if (!admin) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  try {
    const [{ data: content }, { data: media }, { data: activity }] = await Promise.all([
      readJsonFile<StoredContentEntry[]>("data/content.json", []),
      readJsonFile<StoredMediaAsset[]>("data/media.json", []),
      readJsonFile<StoredActivityLog[]>("data/activity.json", []),
    ]);

    const photoCount = content.filter((item) => item.kind === "photo").length;
    const songCount = content.filter((item) => item.kind === "song").length;
    const surpriseCount = content.filter((item) => item.kind === "surprise").length;
    const pageCount = content.filter((item) => item.kind === "section").length;

    return NextResponse.json(
      {
        totals: {
          visits: 0,
          dailyVisits: 0,
          messages: content.length,
          photos: photoCount,
          songs: songCount,
          surprises: surpriseCount,
          pages: pageCount,
          media: media.length,
        },
        latest: activity.slice(0, 8),
        popular: [],
      },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    const info = storeErrorMessage(error);
    return NextResponse.json({ error: info.message }, { status: info.status });
  }
}
