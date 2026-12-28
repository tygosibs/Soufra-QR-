# TYGOS | تايجوس

منظومة ضيافة سحابية متكاملة للمطاعم والكافيهات والفنادق والقرى السياحية.

An integrated cloud hospitality ecosystem for restaurants, cafes, hotels, and resorts.

---

## 1. الروابط الرسمية | Official Links

- **الموقع الرسمي (الإنتاج)**: https://saas.tygos.workers.dev
- **مستودع GitHub**: https://github.com/tygosibs/Soufra-QR-
- **أحدث الإصدارات (ثابت لا يتغير)**: https://github.com/tygosibs/Soufra-QR-/releases/latest
- **لوحة قاعدة البيانات (Supabase)**: https://supabase.com/dashboard/project/nqittyufcmylatplnhki
- **محرر SQL في Supabase**: https://supabase.com/dashboard/project/nqittyufcmylatplnhki/sql/new
- **إعدادات روابط المصادقة (Auth URLs)**: https://supabase.com/dashboard/project/nqittyufcmylatplnhki/auth/url-configuration

---

## 2. التشغيل المحلي | Local Development

```bash
npm install
npm run dev      # يعمل على المنفذ 3000 عبر server.ts + Vite
npm run lint     # فحص TypeScript (tsc --noEmit)
npm run build    # بناء نسخة الإنتاج داخل مجلد dist/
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
1. **أندرويد (Android)** — هواتف وتابلت أندرويد (`TYGOS-Android.apk`)
2. **آيفون وآيباد (iPhone & iPad)** — أجهزة أبل `iOS` و`iPadOS` عبر سفاري
3. **لينكس (Linux)** — أجهزة نقاط البيع ومحطات الفروع (`TYGOS-Linux.AppImage`)
4. **الكمبيوتر (ويندوز)** — أجهزة الكاشير المكتبية (`TYGOS-Windows-Setup.exe`)

### الروابط الثابتة (لا تتغير بين الإصدارات)
- `https://github.com/tygosibs/Soufra-QR-/releases/latest/download/TYGOS-Android.apk`
- `https://github.com/tygosibs/Soufra-QR-/releases/latest/download/TYGOS-Linux.AppImage`
- `https://github.com/tygosibs/Soufra-QR-/releases/latest/download/TYGOS-Windows-Setup.exe`

### كيف يعمل التحديث التلقائي بدون إعادة التثبيت؟
- **الويب وتطبيقات الهاتف (`capacitor.config.json` + PWA)**: تتحقق تلقائياً من `/version.json` ومن Service Worker عند فتح التطبيق أو العودة إليه، وعند وجود تحديث جديد تظهر **علامة داونلود/تحديث + رسالة «يوجد تحديث جديد — برجاء التحديث الآن»**.
- **الكمبيوتر ويندوز ولينكس (`desktop/`)**: يفتح التطبيق الرابط الرسمي مباشرة `https://saas.tygos.workers.dev` (فأي تحديث ويب يصل فوراً!)، كما يفحص `electron-updater` أحدث Release على GitHub لتحديث نسخة سطح المكتب تلقائياً.

---

## 5. الخطوات اليدوية البسيطة بعد الرفع على GitHub

1. أضف في **GitHub → Settings → Secrets and variables → Actions** مفتاحي:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
2. لإطلاق نسخة جديدة (ويندوز + لينكس + ويب تلقائياً):
   - حدّث رقم `version` في `src/lib/appDistribution.ts` و`public/version.json` و`desktop/package.json`.
   - أنشئ Tag وارْفعه، مثل: `git tag v2026.12.2 && git push origin v2026.12.2`.
   - سيبني GitHub Actions ملفات **Windows EXE** و**Linux AppImage** وينشرها تلقائياً على رابط `releases/latest`.
3. لملف **Android (`TYGOS-Android.apk`)** و**iOS**:
   - استخدم `capacitor.config.json` الجاهز لإنشاء مشروعي `android/` و`ios/` (`npx cap add android` و`npx cap add ios`).
   - ارفع `TYGOS-Android.apk` الموقع داخل نفس GitHub Release باسمه الثابت حتى يعمل رابط التحميل فوراً (ونشر متجر App Store يتطلب حساب مطور Apple وجهاز Mac / Xcode).
