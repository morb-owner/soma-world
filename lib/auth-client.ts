"use client";

import { createAuthClient } from "better-auth/react";

export const ADMIN_EMAIL = process.env.NEXT_PUBLIC_ADMIN_LOGIN_EMAIL || "admin@soma.world";
export const authClient = createAuthClient({ baseURL: typeof window === "undefined" ? undefined : window.location.origin });
