import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/lib/db";
import { schema } from "@/drizzle/schema";

function getTrustedOrigins(): string[] {
  const origins = ["https://*.manus.computer", "https://*.vercel.app", "http://localhost:3000", "http://127.0.0.1:3000"];
  if (process.env.APP_ORIGIN) origins.push(process.env.APP_ORIGIN.replace(/\/+$/, ""));
  if (process.env.BETTER_AUTH_URL) origins.push(process.env.BETTER_AUTH_URL.replace(/\/+$/, ""));
  if (process.env.VERCEL_URL) origins.push(`https://${process.env.VERCEL_URL}`);
  return Array.from(new Set(origins));
}

function createAuthInstance() {
  if (!db) throw new Error("DATABASE_NOT_CONFIGURED");
  if (!process.env.SESSION_SECRET || Buffer.byteLength(process.env.SESSION_SECRET) < 32) {
    throw new Error("SESSION_SECRET_NOT_CONFIGURED");
  }
  const isProduction = process.env.NODE_ENV === "production";
  const sameSite = process.env.ALLOW_CROSS_SITE_COOKIES === "true" && isProduction ? "none" : "lax";
  return betterAuth({
    appName: "SOMA WORLD",
    secret: process.env.SESSION_SECRET,
    baseURL: process.env.BETTER_AUTH_URL || {
      allowedHosts: ["*.manus.computer", "*.vercel.app", "localhost:*", "127.0.0.1:*"],
      protocol: isProduction ? "https" : "http",
      fallback: "http://localhost:3000",
    },
    database: drizzleAdapter(db, { provider: "pg", schema }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      password: {
        hash: (password) => import("@/lib/passwords").then(({ hashPassword }) => hashPassword(password)),
        verify: ({ hash, password }) => import("@/lib/passwords").then(({ verifyPassword }) => verifyPassword(password, hash)),
      },
    },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 12, cookieCache: { enabled: true, maxAge: 60 * 5 } },
    user: {
      additionalFields: {
        role: { type: "string", required: true, defaultValue: "admin", input: false },
      },
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 30,
      customRules: { "/sign-in/email": { window: 60, max: 8 } },
      storage: "memory",
    },
    advanced: {
      trustedProxyHeaders: true,
      useSecureCookies: isProduction,
      defaultCookieAttributes: { httpOnly: true, secure: isProduction, sameSite },
      cookiePrefix: "soma-admin",
    },
    plugins: [nextCookies()],
    trustedOrigins: getTrustedOrigins(),
  });
}

type AuthInstance = ReturnType<typeof createAuthInstance>;
let singleton: AuthInstance | undefined;

export function getAuth(): AuthInstance {
  if (!singleton) singleton = createAuthInstance();
  return singleton;
}

export const ADMIN_EMAIL = process.env.ADMIN_LOGIN_EMAIL || "admin@soma.world";
