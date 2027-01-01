import { NextRequest, NextResponse } from "next/server";
import { hasSiteAccess, SITE_COOKIE } from "@/lib/site-session";
import { readJsonFile } from "@/lib/github-store";
import type { StoredSettings } from "@/lib/store-types";

const PUBLIC_KEYS = ["home_message", "home_title", "birthday_message", "primary_color", "secondary_color", "background_style", "glass_opacity", "border_radius", "motion_style"];
const DEFAULT_MESSAGE = "أهلًا بسوما..\nيمكن العالم كبير جدًا، لكن النهارده حبيت أعملك عالم صغير مخصوص ليكي.";

export async function GET(request: NextRequest) {
  if (!await hasSiteAccess(request.cookies.get(SITE_COOKIE)?.value)) {
    return NextResponse.json({ error: "يتطلب الدخول." }, { status: 401 });
  }
  const { data } = await readJsonFile<StoredSettings>("data/settings.json", {});
  const settings: StoredSettings = {};
  for (const key of PUBLIC_KEYS) {
    if (key in data) settings[key] = data[key];
  }
  if (!settings.home_message) settings.home_message = DEFAULT_MESSAGE;
  return NextResponse.json({ settings }, { headers: { "cache-control": "private, no-store" } });
}
