# TYGOS | تايجوس

منظومة ضيافة سحابية متكاملة للمطاعم والكافيهات والفنادق والقرى السياحية.

An integrated cloud hospitality ecosystem for restaurants, cafes, hotels, and resorts.

---

## 1. الروابط الرسمية | Official Links

- **الموقع الرسمي (الإنتاج)**: https://saas.tygos.workers.dev
- **لوحة قاعدة البيانات (Supabase)**: https://supabase.com/dashboard/project/nqittyufcmylatplnhki
- **محرر SQL في Supabase**: https://supabase.com/dashboard/project/nqittyufcmylatplnhki/sql/new
- **إعدادات روابط المصادقة (Auth URLs)**: https://supabase.com/dashboard/project/nqittyufcmylatplnhki/auth/url-configuration

---

## 2. التشغيل المحلي | Local Development

مدير الحزم الرسمي للمشروع هو **bun** (ملف القفل `bun.lock`).

```bash
bun install
bun run dev      # يعمل على المنفذ 3000 عبر server.ts + Vite
bun run lint     # فحص TypeScript (tsc --noEmit)
bun run build    # بناء نسخة الإنتاج داخل مجلد dist/
```

### متغيرات البيئة المطلوبة (Environment Variables)
انسخ `.env.example` ولا تضع أي مفاتيح سرية داخل الكود أو GitHub:

- `VITE_SUPABASE_URL` — رابط مشروع Supabase
- `VITE_SUPABASE_ANON_KEY` — المفتاح العام للمشروع
- `SUPABASE_SERVICE_ROLE_KEY` — مفتاح الخدمة السري (للسيرفر فقط داخل Secrets / Worker env)
- `GEMINI_API_KEY` — مفتاح الذكاء الاصطناعي (للسيرفر فقط)
- `APP_URL` — الرابط الرسمي للتطبيق (`https://saas.tygos.workers.dev`)

---

## 3. المعمارية والأمان | Architecture & Security

- **8 وحدات مترابطة في حساب واحد**: سفرة كيو آر، صالتي، تكاليفي، حساباتي، فريقي، عملائي، كيان، والقائد.
- **العزل الكامل بين المنشآت والفروع (Multi-Tenant RLS)**:
  - كل جداول التكاليف والمخزون والخزائن والمحاسبة والرواتب والفنادق (`tygos_*` — 28 جدول) معزولة بسياسات RLS بحيث لا يرى البيانات إلا **صاحب المنشأة** و**السوبر أدمن** (`tygosibs@gmail.com`).
  - جداول الطلبات، الموظفين، ونداءات الطاولة محمية، وتُدار وصول الضيوف والموظفين عبر دوال RPC آمنة.
  - بيانات الملاك (**الاسم، رقم الهاتف، البريد الإلكتروني، العنوان، اسم المنشأة**) محفوظة ومتاحة كاملة داخل لوحة السوبر أدمن وصاحب المنشأة مع مزامنة تلقائية في `public.profiles`.
  - سكربت إضافي اختياري لحماية قراءة `restaurants` مستقبلاً بدون المساس بتسجيل الدخول أو Google OAuth موجود في `supabase/public_restaurants_view.sql`.
- **طرق الدخول**:
  - البريد الإلكتروني + كلمة المرور
  - حساب Google
  - رقم الهاتف + كلمة المرور (بدون حاجة لمزود رسائل SMS مدفوع)
  - بوابة الموظفين (بكود المنشأة + اسم المستخدم + كلمة المرور)
- **تأسيس المنشأة الذكي**: يدعم رفع **PDF / صورة / جدول CSV / TSV / TXT** مع نموذج جاهز للتحميل (`Download CSV Template`).

---

## 4. تنزيل التطبيق والتحديث التلقائي | Multi-Platform Apps & Auto-Update

الأيقونة العلوية للتنزيل تعرض المنصات الـ 4 بهذا الترتيب الثابت:
1. **أندرويد (Android)** — هواتف وتابلت أندرويد *(قريباً — ملف `.apk` لم يُبنَ ويوقّع بعد)*
2. **آيفون وآيباد (iPhone & iPad)** — أجهزة أبل `iOS` و`iPadOS` عبر تثبيت PWA من سفاري (شغال حالياً)
3. **لينكس (Linux)** — أجهزة نقاط البيع ومحطات الفروع *(قريباً — ملف `.AppImage` لم يُنشر بعد)*
4. **الكمبيوتر (ويندوز)** — أجهزة الكاشير المكتبية *(قريباً — ملف `.exe` لم يُنشر بعد)*

> **ملاحظة صادقة:** لا تُضاف أي روابط تحميل مباشرة داخل `src/lib/appDistribution.ts` إلا بعد بناء الملفات التنفيذية (`.apk` / `.AppImage` / `.exe`) ورفعها فعلياً على CDN/R2 أو مخزن توزيع معتمد لتجنب أي روابط 404.

### كيف يعمل التحديث التلقائي؟
- **الويب و PWA**: يتحقق التطبيق تلقائياً من `/version.json` ومن Service Worker، وعند وجود إصدار أحدث يعرض **علامة التحديث + إشعار للمستخدم**.
- **الكمبيوتر ويندوز ولينكس (`desktop/`)**: يقرأ الرابط من متغير البيئة `TYGOS_APP_URL` (الافتراضي `https://saas.tygos.workers.dev`) ويسجل حالة `electron-updater` بشكل واضح عند التشغيل كحزمة مثبّتة.

---

## 5. الخطوات اليدوية المطلوبة في اللوحات الخارجية

### أ) قاعدة البيانات (`supabase/migrations/`)
لا يتم تعديل قاعدة البيانات الحية تلقائياً من الكود. نفّذ ملفات الترحيل بالترتيب داخل Supabase SQL Editor بعد المراجعة:
1. `supabase/migrations/20260101_tygos_rls.sql` — تفعيل RLS وعزل المنشآت على كل جداول `tygos_*` الـ 28.
2. `supabase/migrations/20260102_staff_portal_security.sql` — تشفير كلمات مرور الموظفين بـ `pgcrypto` + Rate Limiting + جلسات 8 ساعات.
3. `supabase/migrations/20260103_guest_and_anon_hardening.sql` — تقليل بيانات `lookup_guest_profile` وسحب الكتابة المباشرة من `anon`.
4. `supabase/public_restaurants_view.sql` — إنشاء العرض العام الآمن أولاً، ثم (بعد التحويل في الكود والتحقق) فك التعليق عن إسقاط `restaurants_public_read`.

### ب) متغيرات Cloudflare Worker و GitHub Secrets
- في **Cloudflare Worker (`saas`)**: أضف `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `APP_URL`.
- في **GitHub → Settings → Secrets → Actions**: أضف `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`، ولتفعيل النشر التلقائي أضف `CLOUDFLARE_API_TOKEN` و`CLOUDFLARE_ACCOUNT_ID`.

### ج) التطبيقات الأصلية (Android / iOS)
- `capacitor.config.json` مضبوط الآن ليُحزّم ملفات `dist/` محلياً بدون `server.url` WebView خارجي.
- لإنشاء مشروعي الهاتف الأصليين يلزم جهاز به **Android SDK** (`npx cap add android && npx cap sync android`) وجهاز **Mac / Xcode** (`npx cap add ios && npx cap sync ios`).

---

## 6. خارطة تفكيك `AppContext.tsx` (خطة الصيانة المرحلية)

الملف الحالي `src/contexts/AppContext.tsx` يضم ~10,100 سطر ويُستهلك من ~50 مكوناً. لتقليل إعادة الرسم (re-renders) وتسهيل الصيانة بأمان بدون كسر الميزات الحالية، يُنصح بتفكيكه تدريجياً على 6 Contexts مستقلة يركّبها `AppProvider`:
1. `PlatformContext` — اللغة، الثيم، إعدادات المنصة، الثيمات المخصصة، والمصادقة العامة.
2. `RestaurantContext` — المنشآت، الفروع، الهوية، والإعدادات التشغيلية.
3. `MenuContext` — الأقسام، الأصناف، العروض، والبروموكود.
4. `OrdersContext` — الطلبات، الصالات، الطاولات، نداءات الخدمة، والـ KDS.
5. `StaffContext` — الموظفون، الصلاحيات (RBAC)، وبوابة الموظفين وجلساتها.
6. `FinanceContext` — الورديات، المصروفات، العملاء، والطباعة الحرارية.

