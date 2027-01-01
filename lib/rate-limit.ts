import { createHmac } from "node:crypto";

type AttemptRecord = {
  attempts: number;
  windowStart: number;
  blockedUntil: number | null;
};

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const attemptsStore = new Map<string, AttemptRecord>();

export async function enforceLoginLimit(request: Request, action: string) {
  const address =
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  const secret = process.env.SESSION_SECRET || "local-rate-limit-key";
  const key = createHmac("sha256", secret).update(`${action}:${address}`).digest("hex");
  const now = Date.now();

  const existing = attemptsStore.get(key);
  if (!existing || now - existing.windowStart > WINDOW_MS) {
    attemptsStore.set(key, { attempts: 1, windowStart: now, blockedUntil: null });
    return { allowed: true as const, reason: "ok" as const };
  }

  existing.attempts += 1;
  if (existing.attempts >= MAX_ATTEMPTS && (!existing.blockedUntil || existing.blockedUntil < now)) {
    existing.blockedUntil = now + WINDOW_MS;
  }

  if (existing.attempts > MAX_ATTEMPTS || (existing.blockedUntil && existing.blockedUntil > now)) {
    return { allowed: false as const, reason: "limit" as const };
  }

  return { allowed: true as const, reason: "ok" as const };
}
