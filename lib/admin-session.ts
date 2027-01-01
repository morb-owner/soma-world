import { randomUUID } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { mutateJsonFile } from "@/lib/github-store";
import type { StoredActivityLog } from "@/lib/store-types";

export const ADMIN_COOKIE = "soma_admin_session";
const ISSUER = "soma-world";
const AUDIENCE = "soma-admin";
const ACTIVITY_FILE = "data/activity.json";

const sessionSecret = () => {
  const secret = process.env.SESSION_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) return null;
  return new TextEncoder().encode(secret);
};

export type AdminSession = {
  user: {
    id: string;
    email: string;
    name: string;
    role: "admin";
  };
};

export function isSessionSecretConfigured(): boolean {
  return Boolean(sessionSecret());
}

export async function createAdminToken(): Promise<string> {
  const secret = sessionSecret();
  if (!secret) throw new Error("SESSION_SECRET_NOT_CONFIGURED");
  return new SignJWT({ role: "admin", email: process.env.ADMIN_LOGIN_EMAIL || "admin@soma.world" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setSubject("soma-admin")
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret);
}

function readCookieFromHeader(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

export async function getAdminSession(requestHeaders?: Headers): Promise<AdminSession | null> {
  const secret = sessionSecret();
  if (!secret) return null;
  try {
    const token = requestHeaders
      ? readCookieFromHeader(requestHeaders.get("cookie"), ADMIN_COOKIE)
      : (await cookies()).get(ADMIN_COOKIE)?.value;
    if (!token) return null;
    const verified = await jwtVerify(token, secret, { issuer: ISSUER, audience: AUDIENCE, algorithms: ["HS256"] });
    if (verified.payload.sub !== "soma-admin" || verified.payload.role !== "admin") return null;
    return {
      user: {
        id: "soma-admin",
        email: typeof verified.payload.email === "string" ? verified.payload.email : "admin@soma.world",
        name: "SOMA Admin",
        role: "admin",
      },
    };
  } catch {
    return null;
  }
}

export async function requireAdmin(requestHeaders: Headers): Promise<AdminSession | null> {
  return getAdminSession(requestHeaders);
}

export async function logAdminActivity(_actorId: string, action: string, entityType?: string, entityId?: string) {
  try {
    await mutateJsonFile<StoredActivityLog[]>(
      ACTIVITY_FILE,
      [],
      (current) => [
        {
          id: randomUUID(),
          action,
          entityType: entityType ?? null,
          entityId: entityId ?? null,
          createdAt: new Date().toISOString(),
        },
        ...current,
      ].slice(0, 100),
      `Log activity: ${action}`,
    );
  } catch {
    // Activity logging should never block primary admin actions.
  }
}
