import { mutateJsonFile, readJsonFile } from "@/lib/github-store";
import { hashPassword, verifyPassword, verifyPlainSecret } from "@/lib/passwords";
import type { StoredAuthConfig } from "@/lib/store-types";

const AUTH_FILE = "data/auth.json";

export async function verifySitePassword(input: string): Promise<{ ok: boolean; configured: boolean }> {
  const envPlain = process.env.SITE_PASSWORD?.trim();
  if (envPlain) return { ok: verifyPlainSecret(input, envPlain), configured: true };

  const { data } = await readJsonFile<StoredAuthConfig>(AUTH_FILE, {});
  const hash = data.sitePasswordHash || process.env.SITE_PASSWORD_HASH;
  if (!hash) return { ok: false, configured: false };
  return { ok: await verifyPassword(input, hash), configured: true };
}

export async function verifyAdminPassword(input: string): Promise<{ ok: boolean; configured: boolean }> {
  const envPlain = process.env.ADMIN_PASSWORD?.trim();
  if (envPlain) return { ok: verifyPlainSecret(input, envPlain), configured: true };

  const { data } = await readJsonFile<StoredAuthConfig>(AUTH_FILE, {});
  const hash = data.adminPasswordHash || process.env.ADMIN_PASSWORD_HASH;
  if (!hash) return { ok: false, configured: false };
  return { ok: await verifyPassword(input, hash), configured: true };
}

export async function isAuthConfigured(): Promise<{ admin: boolean; site: boolean }> {
  const { data } = await readJsonFile<StoredAuthConfig>(AUTH_FILE, {});
  return {
    admin: Boolean(process.env.ADMIN_PASSWORD?.trim() || data.adminPasswordHash || process.env.ADMIN_PASSWORD_HASH),
    site: Boolean(process.env.SITE_PASSWORD?.trim() || data.sitePasswordHash || process.env.SITE_PASSWORD_HASH),
  };
}

export async function updateSitePassword(newPassword: string): Promise<void> {
  const sitePasswordHash = await hashPassword(newPassword);
  await mutateJsonFile<StoredAuthConfig>(
    AUTH_FILE,
    {},
    (current) => ({ ...current, sitePasswordHash, updatedAt: new Date().toISOString() }),
    "Update site password",
  );
}

export async function updateAdminPassword(newPassword: string): Promise<void> {
  const adminPasswordHash = await hashPassword(newPassword);
  await mutateJsonFile<StoredAuthConfig>(
    AUTH_FILE,
    {},
    (current) => ({ ...current, adminPasswordHash, updatedAt: new Date().toISOString() }),
    "Update admin password",
  );
}
