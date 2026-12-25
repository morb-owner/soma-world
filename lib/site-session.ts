import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const SITE_COOKIE = "soma_site_access";
const ISSUER = "soma-world";
const AUDIENCE = "soma-site";
const sessionSecret = () => {
  const secret = process.env.SESSION_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) return null;
  return new TextEncoder().encode(secret);
};

export async function createSiteToken(): Promise<string> {
  const secret = sessionSecret();
  if (!secret) throw new Error("SESSION_SECRET_NOT_CONFIGURED");
  return new SignJWT({ role: "visitor" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setSubject("site-visitor")
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret);
}

export async function hasSiteAccess(token?: string): Promise<boolean> {
  const secret = sessionSecret();
  if (!secret) return false;
  try {
    const cookieJar = token ? null : await cookies();
    const value = token ?? cookieJar?.get(SITE_COOKIE)?.value;
    if (!value) return false;
    const verified = await jwtVerify(value, secret, { issuer: ISSUER, audience: AUDIENCE, algorithms: ["HS256"] });
    return verified.payload.sub === "site-visitor" && verified.payload.role === "visitor";
  } catch {
    return false;
  }
}
