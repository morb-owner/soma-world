import { mutateJsonFile, readJsonFile } from "@/lib/github-store";
import { verifyPassword, verifyPlainSecret } from "@/lib/passwords";
import type { StoredAuthConfig } from "@/lib/store-types";

const AUTH_FILE = "data/auth.json";

export async function verifySitePassword(input: string): Promise<{ ok: boolean; configured: boolean }> {
  const envPlain = process.env.SITE_PASSWORD?.trim();
  if (envPlain) return { ok: verifyPlainSecret(input, envPlain), configured: true };

  const { data } = await readJsonFile<StoredAuthConfig>(AUTH_FILE, {});
  const filePlain = typeof data.sitePassword === "string" ? data.sitePassword.trim() : "";
  if (filePlain) return { ok: verifyPlainSecret(input, filePlain), configured: true };

  const hash = data.sitePasswordHash || process.env.SITE_PASSWORD_HASH;
  if (!hash) return { ok: false, configured: false };
  return { ok: await verifyPassword(input, hash), configured: true };
}

export async function verifyAdminPassword(input: string): Promise<{ ok: boolean; configured: boolean }> {
  const envPlain = process.env.ADMIN_PASSWORD?.trim();
  if (envPlain) return { ok: verifyPlainSecret(input, envPlain), configured: true };

  const { data } = await readJsonFile<StoredAuthConfig>(AUTH_FILE, {});
  const filePlain = typeof data.adminPassword === "string" ? data.adminPassword.trim() : "";
  if (filePlain) return { ok: verifyPlainSecret(input, filePlain), configured: true };

  const hash = data.adminPasswordHash || process.env.ADMIN_PASSWORD_HASH;
  if (!hash) return { ok: false, configured: false };
  return { ok: await verifyPassword(input, hash), configured: true };
}

export async function isAuthConfigured(): Promise<{ admin: boolean; site: boolean }> {
  const { data } = await readJsonFile<StoredAuthConfig>(AUTH_FILE, {});
  return {
    admin: Boolean(
      process.env.ADMIN_PASSWORD?.trim() ||
        data.adminPassword?.trim() ||
        data.adminPasswordHash ||
        process.env.ADMIN_PASSWORD_HASH,
    ),
    site: Boolean(
      process.env.SITE_PASSWORD?.trim() ||
        data.sitePassword?.trim() ||
        data.sitePasswordHash ||
        process.env.SITE_PASSWORD_HASH,
    ),
  };
}

export async function updateSitePassword(newPassword: string): Promise<void> {
  await mutateJsonFile<StoredAuthConfig>(
    AUTH_FILE,
    {},
    (current) => {
      const next: StoredAuthConfig = {
        ...current,
        sitePassword: newPassword.trim(),
        updatedAt: new Date().toISOString(),
      };
      delete next.sitePasswordHash;
      return next;
    },
    "Update site password",
  );
}

export async function updateAdminPassword(newPassword: string): Promise<void> {
  await mutateJsonFile<StoredAuthConfig>(
    AUTH_FILE,
    {},
    (current) => {
      const next: StoredAuthConfig = {
        ...current,
        adminPassword: newPassword.trim(),
        updatedAt: new Date().toISOString(),
      };
      delete next.adminPasswordHash;
      return next;
    },
    "Update admin password",
  );
}
