import { NextRequest, NextResponse } from "next/server";
import { hasSiteAccess, SITE_COOKIE } from "@/lib/site-session";
import { hasTrustedOrigin } from "@/lib/csrf";

// Analytics events are intentionally not committed to GitHub to avoid filling Git history.
// Enable Vercel Web Analytics if you want visit metrics.
export async function POST(request: NextRequest) {
  if (!hasTrustedOrigin(request) || !(await hasSiteAccess(request.cookies.get(SITE_COOKIE)?.value))) {
    return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  }
  return NextResponse.json({ ok: true });
}
