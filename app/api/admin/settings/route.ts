import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, logAdminActivity } from "@/lib/admin-session";
import { updateSitePassword } from "@/lib/auth-store";
import { hasTrustedOrigin } from "@/lib/csrf";
import { mutateJsonFile, readJsonFile, storeErrorMessage } from "@/lib/github-store";
import type { StoredSettings } from "@/lib/store-types";

const SETTINGS_FILE = "data/settings.json";
const allowed = new Set(["home_message", "home_title", "birthday_message", "primary_color", "secondary_color", "background_style", "glass_opacity", "border_radius", "motion_style"]);

export async function GET(request: NextRequest) {
  const admin = await requireAdmin(request.headers);
  if (!admin) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  try {
    const { data } = await readJsonFile<StoredSettings>(SETTINGS_FILE, {});
    return NextResponse.json({ settings: data }, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    const info = storeErrorMessage(error);
    return NextResponse.json({ error: info.message }, { status: info.status });
  }
}

export async function POST(request: NextRequest) {
  const admin = await requireAdmin(request.headers);
  if (!admin) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  if (!hasTrustedOrigin(request)) return NextResponse.json({ error: "طلب غير موثوق." }, { status: 403 });
  const parsed = z.object({ key: z.string().max(64).optional(), value: z.unknown().optional(), sitePassword: z.string().min(4).max(128).optional() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "تحقق من القيم المدخلة (كلمة مرور الموقع 4 أحرف على الأقل)." }, { status: 400 });

  try {
    if (parsed.data.sitePassword) {
      if (process.env.SITE_PASSWORD?.trim()) {
        return NextResponse.json({ error: "كلمة مرور الموقع مضبوطة عبر متغير SITE_PASSWORD في Vercel؛ عدّلها من هناك." }, { status: 400 });
      }
      await updateSitePassword(parsed.data.sitePassword);
      await logAdminActivity(admin.user.id, "security.site_password_changed", "security");
      return NextResponse.json({ ok: true, message: "تم تغيير كلمة مرور الموقع." });
    }
    if (!parsed.data.key || !allowed.has(parsed.data.key) || parsed.data.value === undefined) {
      return NextResponse.json({ error: "إعداد غير مسموح." }, { status: 400 });
    }
    const valueSchema = z.union([z.string().max(4000), z.number().min(0).max(1), z.boolean()]);
    const value = valueSchema.safeParse(parsed.data.value);
    if (!value.success) return NextResponse.json({ error: "قيمة الإعداد غير صالحة." }, { status: 400 });

    const key = parsed.data.key;
    await mutateJsonFile<StoredSettings>(
      SETTINGS_FILE,
      {},
      (current) => ({ ...current, [key]: value.data }),
      `Update setting: ${key}`,
    );
    await logAdminActivity(admin.user.id, "settings.update", key);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const info = storeErrorMessage(error);
    return NextResponse.json({ error: info.message }, { status: info.status });
  }
}
