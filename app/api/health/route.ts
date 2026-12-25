import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/lib/db";
import { isStorageConfigured } from "@/lib/storage";

export async function GET() {
  return NextResponse.json({ status: "ok", databaseConfigured: isDatabaseConfigured, storageConfigured: isStorageConfigured(), sessionConfigured: Boolean(process.env.SESSION_SECRET && Buffer.byteLength(process.env.SESSION_SECRET) >= 32), checkedAt: new Date().toISOString() }, { headers: { "cache-control": "no-store" } });
}
