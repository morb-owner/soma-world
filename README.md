# SOMA WORLD

موقع عربي خاص (**Mobile First** و **RTL**)، صُمم كهدية شخصية لسوما. يعمل **بدون أي قاعدة بيانات (بدون Supabase أو PostgreSQL)** — جميع البيانات والإعدادات والرسائل تُحفظ مباشرة في ملفات **JSON** داخل مجلد `data/` في مستودع **GitHub الخاص** عبر GitHub API (مع `[skip ci]` حتى لا يستهلك Deploy على Vercel مع كل حفظ).

التوثيق القديم (نسخة Supabase السابقة) محفوظ للمرجعية في [`docs/SOMA_WORLD_LEGACY.md`](./docs/SOMA_WORLD_LEGACY.md).

## هيكلة المشروع

```text
soma-world/
├── data/                        # قاعدة البيانات كملفات JSON داخل GitHub
│   ├── content.json             # الرسائل، الجوابات، الذكريات، الصور، المفاجآت...
│   ├── settings.json            # رسالة الترحيب والألوان وإعدادات المظهر
│   ├── media.json               # فهرس الملفات المرفوعة
│   ├── activity.json            # آخر تعديلات الأدمن
│   ├── auth.json                # كلمات مرور الموقع والأدمن (مشفرة تلقائيًا)
│   └── media/                   # الملفات المرفوعة (تُعرض فقط بعد تسجيل الدخول)
├── app/
│   ├── layout.tsx               # Root Layout (ar / rtl)
│   ├── globals.css              # التصميم الكوني والزجاجي
│   ├── icon.svg                 # أيقونة الموقع
│   ├── page.tsx                 # بوابة الدخول / تجربة SOMA WORLD
│   ├── admin/
│   │   ├── page.tsx             # لوحة التحكم الرئيسية
│   │   ├── login/page.tsx       # دخول الأدمن (كلمة مرور فقط)
│   │   └── [section]/page.tsx   # أقسام لوحة التحكم
│   └── api/
│       ├── access/route.ts      # دخول / خروج بوابة الموقع
│       ├── health/route.ts      # فحص جاهزية الجلسات والتخزين
│       ├── site-settings/       # قراءة إعدادات المظهر
│       ├── content/[kind]/      # إضافة / تعديل / حذف المحتوى في data/content.json
│       ├── media/upload/        # رفع الصور والصوتيات إلى data/media/
│       ├── media/file/[id]/     # عرض خاص للملفات بعد التحقق من الجلسة
│       └── admin/               # login, logout, stats, settings, change-password, export, import
├── components/
│   ├── access-gate.tsx
│   ├── soma-experience.tsx
│   └── admin-workspace.tsx
├── lib/
│   ├── github-store.ts          # القراءة والكتابة المباشرة في GitHub API + fallback محلي
│   ├── auth-store.ts            # التحقق من كلمات المرور وتحديثها
│   ├── admin-session.ts         # جلسات JWT للأدمن + سجل النشاط
│   ├── site-session.ts          # جلسات JWT لبوابة الموقع
│   ├── passwords.ts             # تشفير والتحقق الآمن
│   └── ...
└── tests/
```

## متغيرات البيئة المطلوبة في Vercel (بدون أي hash!)

افتح **Vercel → Settings → Environment Variables** وأضف:

| المتغير | الوصف |
|---|---|
| `SESSION_SECRET` | أي نص عشوائي بطول 32 حرفًا أو أكثر لتوقيع جلسات الدخول |
| `GITHUB_TOKEN` | Fine-grained GitHub Token مقفول على مستودع `morb-owner/soma-world` بصلاحية **Contents: Read and write** (لحفظ التعديلات في GitHub من لوحة الأدمن) |
| `GITHUB_REPO` | `morb-owner/soma-world` (قيمة افتراضية — اختياري) |
| `GITHUB_BRANCH` | `main` (قيمة افتراضية — اختياري) |
| `SITE_PASSWORD` | اختياري — لتعيين/تغيير كلمة سر الموقع نصيًا مباشرة من Vercel بدون hash |
| `ADMIN_PASSWORD` | اختياري — لتعيين/تغيير كلمة سر الأدمن نصيًا مباشرة من Vercel بدون hash |

> بعد إضافة المتغيرات اعمل **Redeploy** مرة واحدة في Vercel.  
> ولو ما أضفتش `SITE_PASSWORD` / `ADMIN_PASSWORD` في Vercel، الموقع يقرأ تلقائيًا من `data/auth.json`، وتقدر تغيّرهم مباشرة من **مركز الأمان** جوه لوحة الأدمن بدون أي hash يدوي!

## التشغيل المحلي

```bash
pnpm install
pnpm typecheck
pnpm test
pnpm build
pnpm dev
```

محليًا (بدون `GITHUB_TOKEN`)، القراءة والكتابة بتحصل مباشرة على مجلد `data/` على جهازك.

## ملاحظات مهمة

- **الفيديوهات الكبيرة:** GitHub مناسب للرسائل والإعدادات والصور والأغاني الخفيفة (حتى 10–15MB). للفيديوهات الكبيرة يمكنك لصق رابط خارجي داخل حقل JSON بالشكل:
  ```json
  { "externalUrl": "https://example.com/video.mp4" }
  ```
- **الخصوصية:** يجب أن يبقى مستودع GitHub **خاصًا (Private)** دائمًا.
- **التحليلات:** لا تُسجَّل زيارات الصفحات داخل Git لتفادي امتلاء سجل الـ commits (يمكن تفعيل Vercel Web Analytics عند الحاجة).
