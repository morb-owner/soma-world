import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, logAdminActivity } from "@/lib/admin-session";
import { updateAdminPassword, verifyAdminPassword } from "@/lib/auth-store";
import { hasTrustedOrigin } from "@/lib/csrf";
import { storeErrorMessage } from "@/lib/github-store";

const input = z.object({ currentPassword: z.string().min(1).max(128), newPassword: z.string().min(6).max(128) });

export async function POST(request: NextRequest) {
  const admin = await requireAdmin(request.headers);
  if (!admin) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  if (!hasTrustedOrigin(request)) return NextResponse.json({ error: "طلب غير موثوق." }, { status: 403 });
  const body = input.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل." }, { status: 400 });
  if (process.env.ADMIN_PASSWORD?.trim()) {
    return NextResponse.json({ error: "كلمة مرور الأدمن مضبوطة عبر متغير ADMIN_PASSWORD في Vercel؛ عدّلها من هناك." }, { status: 400 });
  }
  const verified = await verifyAdminPassword(body.data.currentPassword);
  if (!verified.ok) return NextResponse.json({ error: "كلمة المرور الحالية غير صحيحة." }, { status: 400 });
  try {
    await updateAdminPassword(body.data.newPassword);
    await logAdminActivity(admin.user.id, "security.admin_password_changed", "security");
    return NextResponse.json({ ok: true });
  } catch (error) {
    const info = storeErrorMessage(error);
    return NextResponse.json({ error: info.message }, { status: info.status });
  }
}
