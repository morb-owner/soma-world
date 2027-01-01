export function getCookieOptions(maxAge: number) {
  const isProduction = process.env.NODE_ENV === "production";
  const sameSite: "none" | "lax" = process.env.ALLOW_CROSS_SITE_COOKIES === "true" && isProduction ? "none" : "lax";
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite,
    path: "/",
    maxAge,
  };
}
