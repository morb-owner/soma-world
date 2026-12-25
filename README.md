# SOMA WORLD

موقع عربي خاص (**Mobile First** و **RTL**)، صُمم كهدية شخصية لسوما. يضم بوابة دخول محمية، تجربة كونية متحركة، عدّاد عيد الميلاد بتوقيت القاهرة، محتوى مجدولًا، ولوحة تحكم خاصة للأدمن.

التفاصيل الكاملة للمشروع محفوظة أيضًا في [`SOMA_WORLD.md`](./SOMA_WORLD.md).

## هيكلة المشروع

```text
soma-world/
├── app/
│   ├── layout.tsx                      # Root Layout (ar / rtl)
│   ├── globals.css                     # الأنماط العامة
│   ├── page.tsx                        # الصفحة الرئيسية (بوابة الدخول / تجربة سوما)
│   ├── admin/
│   │   ├── page.tsx                    # لوحة التحكم الرئيسية
│   │   ├── login/page.tsx              # تسجيل دخول الأدمن
│   │   └── [section]/page.tsx          # أقسام لوحة التحكم
│   └── api/
│       ├── access/route.ts             # تحقق بوابة الموقع وتسجيل الخروج
│       ├── health/route.ts             # فحص حالة الخدمة والإعدادات
│       ├── site-settings/route.ts      # قراءة إعدادات المظهر للموقع
│       ├── analytics/route.ts          # تسجيل التحليلات المجهولة
│       ├── auth/[...all]/route.ts      # Better Auth API
│       ├── content/[kind]/route.ts     # إدارة المحتوى (GET/POST/PATCH/DELETE)
│       ├── media/
│       │   ├── upload/route.ts         # إصدار رابط رفع موقّع لـ Supabase
│       │   └── complete/route.ts       # تسجيل الملف بعد رفعه
│       └── admin/
│           ├── stats/route.ts          # إحصائيات لوحة التحكم
│           ├── settings/route.ts       # حفظ الإعدادات وتغيير كلمة مرور الموقع
│           ├── change-password/route.ts# تغيير كلمة مرور الأدمن
│           ├── export/route.ts         # تصدير نسخة احتياطية JSON
│           └── import/route.ts         # استيراد نسخة احتياطية JSON
├── components/
│   ├── access-gate.tsx                 # واجهة بوابة الدخول
│   ├── soma-experience.tsx             # تجربة SOMA WORLD الكاملة
│   └── admin-workspace.tsx             # لوحة تحكم الأدمن
├── lib/
│   ├── db.ts                           # اتصال PostgreSQL / Drizzle
│   ├── auth.ts                         # إعداد Better Auth
│   ├── auth-client.ts                  # عميل Better Auth للواجهة
│   ├── admin-session.ts                # جلسات الأدمن وسجل النشاط
│   ├── site-session.ts                 # جلسة JWT لبوابة الموقع
│   ├── passwords.ts                    # تشفير والتحقق عبر scrypt
│   ├── rate-limit.ts                   # حماية من محاولات الدخول المتكررة
│   ├── csrf.ts                         # التحقق من Origin موثوق
│   ├── storage.ts                      # روابط Supabase Storage الموقعة
│   ├── content.ts                      # أنواع المحتوى و Zod schemas
│   └── birthday.ts                     # حساب العمر والعد التنازلي بتوقيت القاهرة
├── drizzle/
│   └── schema.ts                       # مخطط قاعدة البيانات (PostgreSQL)
├── scripts/
│   ├── hash-secret.ts                  # توليد scrypt hash تفاعليًا
│   └── bootstrap-admin.ts              # إنشاء حساب الأدمن لأول مرة
├── tests/
│   ├── birthday.test.ts                # اختبارات التوقيت والعد التنازلي
│   └── passwords.test.ts               # اختبارات تشفير كلمات المرور
├── docs/                               # أرشيف ملفات المنصة السابقة (Manus)
├── drizzle.config.ts
├── next.config.ts
├── pnpm-workspace.yaml
├── tsconfig.json
└── package.json
```

## التشغيل المحلي

```bash
pnpm install
cp .env.example .env.local
# املأ متغيرات البيئة داخل .env.local

pnpm typecheck
pnpm test
pnpm build
pnpm dev
```

## إعداد قاعدة البيانات والأدمن

```bash
# إنشاء hashes لكلمتي مرور الأدمن والموقع
pnpm secrets:hash

# تطبيق مخطط Drizzle على Supabase
pnpm db:push

# إنشاء أول حساب أدمن وإعداد hash بوابة الموقع (مرة واحدة فقط)
pnpm admin:bootstrap
```

## النشر على GitHub و Vercel

1. ارفع المشروع إلى **مستودع GitHub خاص** (تأكد أن `.env.local` غير مرفوع — محمي عبر `.gitignore`).
2. اربط المستودع بـ **Vercel** (إعدادات Next.js الافتراضية: `pnpm install` و `pnpm build`).
3. أضف جميع متغيرات البيئة الموجودة في `.env.example` داخل **Vercel → Settings → Environment Variables**.
4. اضبط `BETTER_AUTH_URL` و `APP_ORIGIN` على رابط Vercel النهائي (مثال: `https://your-project.vercel.app`).
5. أنشئ Storage Bucket خاص باسم `soma-private` في Supabase، ثم نفّذ `pnpm db:push` و `pnpm admin:bootstrap` لبيئة الإنتاج.

## ملاحظة بخصوص صورة الخلفية

ملف CSS (`app/globals.css`) يشير إلى `/images/red-cosmos-pexels.jpg`، وهذا الملف لم يكن مرفقًا في الأرشيف الأصلي. الموقع يعمل بتدرج كوني بديل جميل مباشرة، ويمكنك وضع الصورة في `public/images/red-cosmos-pexels.jpg` إذا كانت لديك.
