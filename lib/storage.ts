import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let serviceClient: SupabaseClient | null = null;
export function getStorageClient() {
  const url = process.env.SUPABASE_URL;
  const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRole) throw new Error("SUPABASE_STORAGE_NOT_CONFIGURED");
  if (!serviceClient) serviceClient = createClient(url, serviceRole, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  return serviceClient;
}

export async function getSignedMediaUrl(storagePath: string, expiresIn = 300) {
  const bucket = process.env.SUPABASE_PRIVATE_BUCKET || "soma-private";
  if (!storagePath || storagePath.includes("..") || storagePath.startsWith("/")) throw new Error("INVALID_STORAGE_PATH");
  const { data, error } = await getStorageClient().storage.from(bucket).createSignedUrl(storagePath, expiresIn);
  if (error || !data?.signedUrl) throw new Error("MEDIA_SIGNING_FAILED");
  return data.signedUrl;
}

export function isStorageConfigured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}
