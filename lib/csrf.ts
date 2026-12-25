export function hasTrustedOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const parsedOrigin = new URL(origin);
    const configured = process.env.APP_ORIGIN;
    if (configured) return parsedOrigin.origin === new URL(configured).origin;
    const forwarded = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const host = request.headers.get("host");
    const acceptedHosts = [forwarded, host].filter((value): value is string => Boolean(value));
    return acceptedHosts.includes(parsedOrigin.host);
  } catch {
    return false;
  }
}
