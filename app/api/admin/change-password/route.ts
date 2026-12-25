import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { requireAdmin, logAdminActivity } from "@/lib/admin-session";
import { hasTrustedOrigin } from "@/lib/csrf";

const input = z.object({ currentPassword: z.string().min(1).max(128), newPassword: z.string().min(12).max(128) });
export async function POST(request: NextRequest) {
  const admin = await requireAdmin(request.headers);
  if (!admin) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "DATABASE_NOT_CONFIGURED" }, { status: 503 });
  if (!hasTrustedOrigin(request)) return NextResponse.json({ error: "طلب غير موثوق." }, { status: 403 });
  const body = input.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "كلمة المرور الجديدة يجب أن تكون 12 حرفًا على الأقل." }, { status: 400 });
  try {
    await getAuth().api.changePassword({ headers: request.headers, body: { currentPassword: body.data.currentPassword, newPassword: body.data.newPassword, revokeOtherSessions: true } });
    await logAdminActivity(admin.user.id, "security.admin_password_changed", "security");
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: "تعذّر تغيير كلمة المرور. تحققي من كلمة المرور الحالية." }, { status: 400 }); }
}
