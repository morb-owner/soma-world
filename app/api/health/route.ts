import { NextRequest, NextResponse } from "next/server";
import { getStorageMode, isGitHubConfigured } from "@/lib/github-store";
import { isAuthConfigured } from "@/lib/auth-store";
import { isSessionSecretConfigured } from "@/lib/admin-session";

export async function GET(_request: NextRequest) {
  const auth = await isAuthConfigured().catch(() => ({ admin: false, site: false }));
  const storageMode = getStorageMode();
  const githubConfigured = isGitHubConfigured();
  const sessionConfigured = isSessionSecretConfigured();
  return NextResponse.json(
    {
      status: "ok",
      storageMode,
      githubConfigured,
      sessionConfigured,
      authConfigured: auth.admin && auth.site,
      adminPasswordConfigured: auth.admin,
      sitePasswordConfigured: auth.site,
      checkedAt: new Date().toISOString(),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
