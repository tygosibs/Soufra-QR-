import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Search,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';

export interface GuideArticle {
  id: string;
  targetTab: string;
  categoryAr: string;
  categoryEn: string;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  stepsAr: string[];
  stepsEn: string[];
}

const RESTAURANT_GUIDE_ARTICLES: GuideArticle[] = [
  {
    id: 'guide-analytics',
    targetTab: 'analytics',
    categoryAr: 'التشغيل اليومي',
    categoryEn: 'Daily Ops',
    titleAr: 'التحليلات والتقارير وتصدير PDF',
    titleEn: 'Analytics & PDF Shift Reports',
    summaryAr: 'راقب إجمالي مبيعات اليوم، متوسط الفاتورة، والأصناف الأعلى مبيعاً مع تصدير PDF بضغطة زر.',
    summaryEn: 'Track daily gross sales, average ticket size, and top sellers with one-click PDF export.',
    stepsAr: [
      'افتح تبويب التحليلات لمتابعة مقارنة المبيعات بين الصالة والتوصيل والاستلام.',
      'اختر الفترة أو الفرع لعرض الرسوم البيانية المحدثة لحظياً.',
      'اضغط تصدير التقرير للحصول على نسخة PDF رسمية جاهزة للطباعة أو المراجعة.',
    ],
    stepsEn: [
      'Open Analytics to inspect Dine-in, Delivery, and Pickup revenue splits.',
      'Filter by active branch to inspect real-time item velocity.',
      'Click Export PDF for a clean executive summary ready to archive.',
    ],
  },
  {
    id: 'guide-cashier',
    targetTab: 'cashier_pos',
    categoryAr: 'التشغيل اليومي',
    categoryEn: 'Daily Ops',
    titleAr: 'الكاشير ودرج النقدية وتقفيل الوردية',
    titleEn: 'Cashier POS, Cash Drawer & Shift Closing',
    summaryAr: 'ابدأ الوردية برصيد العهدة، سجّل المصروفات النقدية، وسدّد الشيكات كاش أو فيزا أو مقسّم.',
    summaryEn: 'Start shifts with opening float, record drawer expenses, and settle checks by Cash, Visa, or Split.',
    stepsAr: [
      'ابدأ بفتح الوردية وتحديد قيمة العهدة الافتتاحية في الدرج.',
      'سجّل أي مصروف نثري مباشرة من درج النقدية ليتم خصمه من الصافي المتوقع.',
      'عند إغلاق أي طاولة اختر الدفع النقدي أو الفيزا أو المقسّم مع طباعة الشيك الحراري.',
    ],
    stepsEn: [
      'Open a shift first with your verified opening drawer float.',
      'Log any petty-cash expenses immediately so expected drawer cash stays accurate.',
      'Settle open table or takeaway checks via Cash, Visa, or Split tender and print receipts.',
    ],
  },
  {
    id: 'guide-captain',
    targetTab: 'captain_floor',
    categoryAr: 'التشغيل اليومي',
    categoryEn: 'Daily Ops',
    titleAr: 'شاشة الكابتن وإدارة طلبات الطاولات',
    titleEn: 'Captain Floor & Live Table Service',
    summaryAr: 'أضف أطباقاً جديدة لأي طاولة بالأسعار واضغط على نداءات الخدمة وطلبات الشيك فور ظهورها.',
    summaryEn: 'Place table orders with full pricing and resolve guest service calls or check requests live.',
    stepsAr: [
      'تابع الطاولات والصالات الموزعة لك يومياً في أعلى الشاشة.',
      'أضف الأصناف مع تسجيل اسم الضيف لفصل حساب كل شخص على نفس الطاولة.',
      'استجب لطلبات الكابتن والمناديل وتنظيف الطاولة وطلب الشيك لحظياً.',
    ],
    stepsEn: [
      'Review your assigned floor halls and active occupied tables.',
      'Attach guest names to order items when splitting bills on a shared table.',
      'Acknowledge Waiter, Napkins, Cleaning, and Check calls in real time.',
    ],
  },
  {
    id: 'guide-host',
    targetTab: 'host_floor',
    categoryAr: 'التشغيل اليومي',
    categoryEn: 'Daily Ops',
    titleAr: 'شاشة الهوست وتسكين الضيوف',
    titleEn: 'Host & Reception Table Seating',
    summaryAr: 'راقب الطاولات المتاحة والمشغولة والوقت المنقضي منذ الجلوس لتوزيع الضيوف بسلاسة.',
    summaryEn: 'Monitor vacant vs occupied tables and seating durations to seat incoming guests cleanly.',
    stepsAr: [
      'استعرض خريطة الصالات لمعرفة المقاعد المتاحة فور وصول الضيوف.',
      'حدد الطاولة المناسبة وحوّل حالتها إلى مشغولة لبدء متابعة زمن الجلسة.',
      'انتبه لتنبيهات تجاوز الوقت المحدد لإعادة تهيئة الطاولة بعد مغادرة الضيوف.',
    ],
    stepsEn: [
      'Scan indoor, outdoor, and VIP halls for open seating capacity.',
      'Mark tables occupied upon seating to track live session duration.',
      'Watch overdue table alerts to coordinate quick table turnover.',
    ],
  },
  {
    id: 'guide-accountant',
    targetTab: 'accountant_audit',
    categoryAr: 'الإدارة والكادر',
    categoryEn: 'Management & Staff',
    titleAr: 'المحاسب والمراجعة وتدقيق الشيكات المغلقة',
    titleEn: 'Accountant Audit & Closed Check Controls',
    summaryAr: 'راجع تقارير كل وردية وفوارق النقدية، وتحكم في إعادة فتح أو تعديل الشيكات المغلقة بسبب موثّق.',
    summaryEn: 'Audit shift variances, drawer counts, and mandatory-reason edits on closed checks.',
    stepsAr: [
      'افحص مطابقة الكاش الفعلي مع المتوقع لكل وردية مغلقة ومصروفاتها.',
      'أي تعديل على شيك مغلق أو خصم يتطلب كتابة سبب إلزامي يُحفظ في سجل التدقيق.',
    ],
    stepsEn: [
      'Verify blind closing cash counts against expected drawer cash and Visa totals.',
      'Any reopen or adjustment requires an audit reason logged with user and timestamp.',
    ],
  },
  {
    id: 'guide-customers',
    targetTab: 'customers',
    categoryAr: 'الإدارة والكادر',
    categoryEn: 'Management & Staff',
    titleAr: 'العملاء والعروض وأكواد الخصم',
    titleEn: 'Customer CRM, Loyalty Offers & Promos',
    summaryAr: 'ابحث عن أي عميل برقم هاتفه، فعّل أكواد الخصم الترويجية، وأطلق عروض أعياد الميلاد.',
    summaryEn: 'Search repeat guests by phone, configure promo codes, and launch targeted menu offers.',
    stepsAr: [
      'تابع عدد طلبات كل عميل وتاريخ آخر زيارة وأطباقه المفضلة.',
      'أضف عروضاً متحركة أعلى المنيو أو رسائل ترحيبية مع كود خصم مباشر.',
    ],
    stepsEn: [
      'Inspect customer visit counts, birthdays, and favorite ordered items.',
      'Publish promo codes or animated offer banners placed directly in the QR menu.',
    ],
  },
  {
    id: 'guide-staff',
    targetTab: 'staff',
    categoryAr: 'الإدارة والكادر',
    categoryEn: 'Management & Staff',
    titleAr: 'الموظفين والصلاحيات وتوزيع الصالات اليومي',
    titleEn: 'Staff RBAC Permissions & Daily Floor Roster',
    summaryAr: 'أنشئ حسابات الموظفين بأكواد دخول خاصة، حدد ٢١ صلاحية بدقة، ووزع الكباتن على الصالات يومياً.',
    summaryEn: 'Provision employee portal accounts with granular 21-key RBAC permissions and daily hall shifts.',
    stepsAr: [
      'أضف موظفاً وحدد دوره (كاشير / كابتن / شيف قسم / محاسب / مدير فرع).',
      'شارك رابط الدخول الخاص بالموظف ليفتح شاشته المخصصة فقط بدون تشتيت.',
      'من توزيع الصالات اليومي يمكنك تغيير صالة وطاولات كل كابتن في أي وردية.',
    ],
    stepsEn: [
      'Add staff accounts and assign exact roles and allowed station/dashboard screens.',
      'Share their personal portal link or temporary password to sign in securely.',
      'Assign captains dynamically per hall and shift in Daily Hall Assignments.',
    ],
  },
  {
    id: 'guide-menu',
    targetTab: 'menu',
    categoryAr: 'الهوية والإعدادات',
    categoryEn: 'Menu & Branding',
    titleAr: 'محرر المنيو والأقسام والأسعار والمسودات',
    titleEn: 'Menu Catalog Builder, Categories & Draft Publish',
    summaryAr: 'أضف الأقسام والأصناف بالصور، عيّن الأحجام والإضافات، واعتمد النشر الرسمي للمنيو عند الجاهزية.',
    summaryEn: 'Manage photo categories, items, sizes, add-ons, and publish menu drafts cleanly.',
    stepsAr: [
      'ارفع صورة واضحة لكل قسم وكل صنف واربطه بمحطة المطبخ المسؤولة (جريل / بار / حلويات).',
      'يمكنك تجربة التعديلات كمسودة ثم الضغط على "نشر التغييرات للمنيو العام" عند الانتهاء.',
    ],
    stepsEn: [
      'Upload dish & category photos and link each dish to its KDS prep station.',
      'Preview updates first, then click Publish Changes to update public guest QR links.',
    ],
  },
  {
    id: 'guide-tables',
    targetTab: 'tables_qr',
    categoryAr: 'الهوية والإعدادات',
    categoryEn: 'Menu & Branding',
    titleAr: 'الصالات والطاولات وتصميم وطباعة QR',
    titleEn: 'Halls, Tables & Branded QR Tent Cards',
    summaryAr: 'أنشئ الصالات والطاولات، خصّص ألوان ونمط نقاط الـ QR مع الشعار، واطبع كروت الطاولات فوراً.',
    summaryEn: 'Configure dining halls, customize branded QR dot styles & logos, and print table cards.',
    stepsAr: [
      'أنشئ الصالات (داخلي / خارجي / VIP) ثم أضف أرقام الطاولات وعدد الكراسي.',
      'اختر شكل نقاط الـ QR والألوان واضغط "طباعة كارت الطاولة" لتجهيزه للطباعة فوراً.',
    ],
    stepsEn: [
      'Create halls and add numbered tables with seat counts.',
      'Customize QR styling with your establishment logo and print ready table tent cards.',
    ],
  },
  {
    id: 'guide-themes',
    targetTab: 'themes',
    categoryAr: 'الهوية والإعدادات',
    categoryEn: 'Menu & Branding',
    titleAr: 'ثيمات المنيو والألوان المستقلة (فاتح / داكن)',
    titleEn: 'Menu Themes & Independent Light/Dark Palettes',
    summaryAr: 'بدّل بين أكثر من ١٠ ثيمات، وخصّص ألوان الوضع الفاتح والداكن بشكل منفصل تماماً مع ضمان وضوح القراءة.',
    summaryEn: 'Switch between 10+ distinct menu layouts and customize Light & Dark color sets independently.',
    stepsAr: [
      'اختر الثيم المناسب لهوية مطعمك من الشبكة أو المعاينة الحية.',
      'انتقل بين "ألوان الوضع الفاتح" و"ألوان الوضع الداكن" لضبط كل وضع بشكل مستقل ومؤمّن بالتباين.',
    ],
    stepsEn: [
      'Click any theme card to apply its layout and recommended colors immediately.',
      'Switch between Light Mode Palette and Dark Mode Palette tabs to tune colors independently.',
    ],
  },
  {
    id: 'guide-stations',
    targetTab: 'stations',
    categoryAr: 'الهوية والإعدادات',
    categoryEn: 'Menu & Branding',
    titleAr: 'محطات وشاشات المطبخ (KDS)',
    titleEn: 'Kitchen Prep Stations & Displays',
    summaryAr: 'عرّف محطات التحضير (مطبخ ساخن، بار عصائر، حلويات) وحدد تنبيهات التأخير ومقاس الطابعة.',
    summaryEn: 'Set up KDS prep stations, thermal ticket paper sizes, and overdue prep timers.',
    stepsAr: [
      'أضف شاشة لكل قسم تحضير مع لون مميز وعرض أو إخفاء الأسعار.',
      'ضبط دقائق التنبيه يُلون التذاكر المتأخرة تلقائياً أمام الشيف والكابتن.',
    ],
    stepsEn: [
      'Add stations per kitchen zone with distinct colors and thermal ticket widths.',
      'Configure overdue alert minutes so delayed plates highlight automatically.',
    ],
  },
  {
    id: 'guide-printer',
    targetTab: 'printer',
    categoryAr: 'الهوية والإعدادات',
    categoryEn: 'Menu & Branding',
    titleAr: 'الطباعة الحرارية 58mm و 80mm',
    titleEn: 'Thermal Printing Queue (58mm / 80mm)',
    summaryAr: 'أرسل بونات التحضير وفواتير الكاشير لطابعات USB أو Serial أو Bluetooth أو المتصفح.',
    summaryEn: 'Dispatch split station chits and customer receipts over USB, Serial, Bluetooth, or Browser.',
    stepsAr: [
      'اختر نوع الاتصال المتاح لديك من شاشة الطابعات وراقب سجل المهام.',
      'يمكن إعادة طباعة أي بون لم يطبع أو تحويله للمتصفح فوراً.',
    ],
    stepsEn: [
      'Select your preferred printer transport and monitor queued thermal print jobs.',
      'Retry failed chits or trigger browser thermal layout directly.',
    ],
  },
  {
    id: 'guide-whatsapp',
    targetTab: 'whatsapp',
    categoryAr: 'الهوية والإعدادات',
    categoryEn: 'Menu & Branding',
    titleAr: 'ربط واتساب ومشاركة الطلبات مجاناً',
    titleEn: 'Free WhatsApp Phone Sharing Hub',
    summaryAr: 'فعّل مشاركة الطلبات والفواتير ورابط المنيو مباشرة عبر رقم الواتساب بدون أي رسوم API.',
    summaryEn: 'Share orders, receipts, and menu links directly via WhatsApp links with zero API fees.',
    stepsAr: [
      'راجع رقم واتساب الاستقبال المربوط بالمنيو وحدد تضمين تفاصيل الأصناف أو الرابط.',
      'سجّل وشارك الرسائل الصادرة للعملاء والموظفين بضغطة واحدة.',
    ],
    stepsEn: [
      'Verify your receiving WhatsApp phone number and receipt message options.',
      'Open or copy outbound WhatsApp links for guest orders and staff invites.',
    ],
  },
  {
    id: 'guide-settings',
    targetTab: 'settings',
    categoryAr: 'الهوية والإعدادات',
    categoryEn: 'Menu & Branding',
    titleAr: 'إعدادات المنشأة والفروع والورديات وتصفير التجربة',
    titleEn: 'Establishment Settings, Branches, Shifts & Test Reset',
    summaryAr: 'عدّل الشعار والاسم والضريبة، أضف فروعاً جديدة بوردياتها، أو صفّر بيانات التجربة عند الانطلاق الرسمي.',
    summaryEn: 'Edit brand logo, tax & service rates, add branches with custom shifts, or reset demo test data.',
    stepsAr: [
      'حدّث لوجو المنشأة ونسبة الضريبة والخدمة ووقت تأخر الطاولة الافتراضي.',
      'أضف فرعاً جديداً برابط منيو خاص (/m/branch-slug) وحدد من ١ إلى ٣ ورديات يومية.',
      'استخدم زر تصفير بيانات التجربة قبل افتتاح التشغيل الفعلي لمسح الطلبات التجريبية بأمان.',
    ],
    stepsEn: [
      'Update your logo, tax/service percentages, currency, and overdue table threshold.',
      'Create additional branches with dedicated menu slugs and 1–3 shift windows.',
      'Use Test Data Reset before live launch to clear sample test orders cleanly.',
    ],
  },
  {
    id: 'guide-taklefy',
    targetTab: 'taklefy_cost',
    categoryAr: 'منظومة TYGOS المتقدمة',
    categoryEn: 'TYGOS Suite',
    titleAr: 'تكاليفي: المخازن والوصفات BOM ومحاكاة الأرباح',
    titleEn: 'Taklefy: Inventory, BOM Recipes & Cost Simulator',
    summaryAr: 'حوّل وحدات القياس، تابع الموردين وفروقات الأسعار، واحسب التكلفة الحقيقية لكل طبق مع الهدر.',
    summaryEn: 'Track raw stock across stores, vendor POs, weighted BOM recipe costs, waste, and profit simulation.',
    stepsAr: [
      'أضف الخامات والمخازن (مركزي / مطبخ / بار) وسجل أوامر الشراء الواردة.',
      'اربط مكونات كل طبق بالجرام أو الملّي لمراقبة نسبة الفود كوست الحقيقية والهدر الفعلي.',
      'استخدم محاكي التسعير 5 لاختبار أثر تغيير الأسعار على صافي الربح قبل الاعتماد.',
    ],
    stepsEn: [
      'Set up raw materials across warehouses and receive vendor purchase orders.',
      'Build standard BOM recipes with prep labor and waste factors for true unit cost.',
      'Simulate menu price adjustments before publishing to predict net margin impact.',
    ],
  },
  {
    id: 'guide-hesabaty',
    targetTab: 'hesabaty_finance',
    categoryAr: 'منظومة TYGOS المتقدمة',
    categoryEn: 'TYGOS Suite',
    titleAr: 'حساباتي: القيود الآلية والضرائب والقوائم المالية',
    titleEn: 'Hesabaty: Auto Journals, VAT & Trial Balance',
    summaryAr: 'كل شيك مبيعات أو فاتورة شراء أو مسير رواتب يولّد قيود يومية متزنة وموقف ضريبي فوري.',
    summaryEn: 'Every closed sale, PO receipt, and payroll run posts balanced double-entry journals and Net VAT automatically.',
    stepsAr: [
      'راجع شجرة الحسابات والخزائن والبنوك وحسابات الموردين في مكان واحد.',
      'تابع صافي ضريبة القيمة المضافة (ضريبة المخرجات − ضريبة المدخلات) لحظياً.',
    ],
    stepsEn: [
      'Inspect live Chart of Accounts, Cash Safes, Banks, and AP balances.',
      'Review Output vs Input VAT and Profit & Loss reports with zero manual entry.',
    ],
  },
  {
    id: 'guide-fareeqy',
    targetTab: 'fareeqy_hr',
    categoryAr: 'منظومة TYGOS المتقدمة',
    categoryEn: 'TYGOS Suite',
    titleAr: 'فريقي: الموظفين والسلف وتشغيل مسير الرواتب',
    titleEn: 'Fareeqy HR: Attendance, Advances & Payroll Runs',
    summaryAr: 'افصل تكلفة العمالة المباشرة عن الإدارية واعتمد السلف والرواتب بترحيل محاسبي مباشر.',
    summaryEn: 'Separate kitchen/floor direct labor from overhead staff and post monthly payroll cleanly to Hesabaty.',
    stepsAr: [
      'أضف ملفات الموظفين بالراتب الأساسي والقسم (مباشر أو إداري) وتابع السلف.',
      'اضغط تشغيل مسير الرواتب الشهري لترحيل القيد مباشرة إلى حساباتي.',
    ],
    stepsEn: [
      'Maintain staff profiles with Direct vs Indirect cost classification and advances.',
      'Run monthly payroll to calculate net pay and auto-post accounting entries.',
    ],
  },
  {
    id: 'guide-amelai',
    targetTab: 'amelai_crm',
    categoryAr: 'منظومة TYGOS المتقدمة',
    categoryEn: 'TYGOS Suite',
    titleAr: 'عملائي CRM: شرائح الضيوف والولاء والحملات',
    titleEn: 'Amelai CRM: Loyalty Tiers & WhatsApp Campaigns',
    summaryAr: 'صنّف العملاء VIP والجدد والمستحقين للتنشيط وأطلق حملات واتساب بالخصم بنقرة واحدة.',
    summaryEn: 'Segment VIP, active, and inactive guests and trigger WhatsApp retention vouchers instantly.',
    stepsAr: [
      'تابع رصيد نقاط الولاء ومرات الطلب الصالة والتيك أواي والدليفري لكل ضيف.',
      'أنشئ حملة ترويجية وشاركها عبر واتساب بدون أي رسوم خارجية.',
    ],
    stepsEn: [
      'Inspect guest loyalty stamps and dine-in, takeaway, and delivery order counts.',
      'Launch targeted WhatsApp retention offers with trackable promo codes.',
    ],
  },
  {
    id: 'guide-kayan',
    targetTab: 'kayan_erp',
    categoryAr: 'منظومة TYGOS المتقدمة',
    categoryEn: 'TYGOS Suite',
    titleAr: 'كيان ERP: توحيد الفروع وسلسلة الربط التلقائي',
    titleEn: 'Kayan Unified ERP: Multi-Branch Command',
    summaryAr: 'أدِر جميع الفروع والمخازن والحسابات في لوحة موحدة مع تتبع التدفق الآلي من الطلب للربح.',
    summaryEn: 'Oversee multi-branch performance and monitor the live order-to-stock-to-ledger pipeline.',
    stepsAr: [
      'استعرض مقارنة الفروع ومخزون كل موقع وتقاريره المالية المجمعة.',
      'فعّل أو عطّل أي وحدة إضافية في أي وقت دون المساس ببياناتك الحالية.',
    ],
    stepsEn: [
      'Compare cross-branch sales, inventory levels, and consolidated P&L.',
      'Enable or expand modular TYGOS packages anytime on top of existing records.',
    ],
  },
  {
    id: 'guide-alqayed',
    targetTab: 'alqayed_bi',
    categoryAr: 'منظومة TYGOS المتقدمة',
    categoryEn: 'TYGOS Suite',
    titleAr: 'القائد BI: الذكاء التنفيذي والأسئلة التشخيصية الـ ٩',
    titleEn: 'Al Qayed BI: 9 Diagnostic Questions & Savings',
    summaryAr: 'احصل على إجابات فورية عن سبب هبوط الربح أو نقص الخامات وتوصيات تيجو التوفيرية.',
    summaryEn: 'Diagnose margin drops, supplier price spikes, and bar/kitchen variances with Tigo recommendations.',
    stepsAr: [
      'استعرض بطاقات التشخيص التسع لمعرفة أكثر بند يستنزف الربح شهرياً.',
      'اضغط على توصيات تيجو للانتقال مباشرة إلى الشاشة المسؤولة وتنفيذ الإجراء.',
    ],
    stepsEn: [
      'Inspect the 9 executive diagnostic cards ranked by monthly financial impact.',
      'Follow Tigo deep-links directly to Taklefy or Amelai to resolve variances.',
    ],
  },
  {
    id: 'guide-team-chat',
    targetTab: 'team_chat',
    categoryAr: 'الإدارة والكادر',
    categoryEn: 'Management & Staff',
    titleAr: 'محادثات الفريق الداخلية بين المطبخ والصالة والإدارة',
    titleEn: 'Internal Team Chat (Floor, Kitchen & Admin)',
    summaryAr: 'تواصل فوري داخل نفس المنشأة بين الكاشير والكابتن والشيف والإدارة بدون مغادرة الشاشة.',
    summaryEn: 'Real-time establishment messaging connecting Cashier, Captains, KDS Chefs, and Management.',
    stepsAr: [
      'اختر القناة المناسبة (عام / الصالة / المطبخ / الإدارة) وأرسل التنبيه أو التعليمات فوراً.',
      'تُحفظ الرسائل ضمن نطاق مطعمك فقط ولا يطلع عليها أي طرف خارجي.',
    ],
    stepsEn: [
      'Pick a channel (General, Floor, Kitchen, Admin) to broadcast updates instantly.',
      'All chats stay strictly scoped inside your own establishment tenant.',
    ],
  },
];

const SUPERADMIN_GUIDE_ARTICLES: GuideArticle[] = [
  {
    id: 'sa-restaurants',
    targetTab: 'restaurants',
    categoryAr: 'إدارة المنصة',
    categoryEn: 'Platform Admin',
    titleAr: 'إدارة المطاعم والمشتركين وإنشاء منشأة',
    titleEn: 'Manage Tenants & Provision Establishments',
    summaryAr: 'استعرض جميع المطاعم، أنشئ منشأة جديدة، ادخل لأي مطعم عن بُعد، أو أوقف الحساب عند اللزوم.',
    summaryEn: 'Inspect registered restaurants, create new tenants, enter workspaces remotely, or suspend access.',
    stepsAr: [
      'اضغط "دخول لوحة المطعم" بجانب أي منشأة لإدارتها عن بُعد دون مغادرة حسابك.',
      'تابع تنبيهات أعياد ميلاد الملاك القادمة من الشريط العلوي.',
    ],
    stepsEn: [
      'Click Enter Dashboard next to any tenant for remote troubleshooting or setup.',
      'Monitor upcoming owner birthday alerts directly from the top list.',
    ],
  },
  {
    id: 'sa-themes',
    targetTab: 'theme_studio',
    categoryAr: 'إدارة المنصة',
    categoryEn: 'Platform Admin',
    titleAr: 'استوديو ضخ الثيمات والمعاينة التفاعلية الحية',
    titleEn: 'Theme Injection Studio & Live Interactive Preview',
    summaryAr: 'أنشئ ثيمات مخصصة بالكامل أو استورد CSS/الألوان مباشرة وعاين تفاعلها قبل تعميمها لكل المطاعم.',
    summaryEn: 'Create or import custom CSS/color themes and verify full dish interactivity before global publish.',
    stepsAr: [
      'ابدأ من قالب جاهز أو الصق كود CSS لاستخراج الألوان تلقائياً.',
      'اضغط ضخ الثيم لتعميمه فوراً على جميع المطاعم وإتاحة معاينته تفاعلياً.',
    ],
    stepsEn: [
      'Pick a starter blueprint or paste custom CSS to auto-extract colors cleanly.',
      'Inject to publish globally across all restaurant Theme Studios and test live.',
    ],
  },
  {
    id: 'sa-branding',
    targetTab: 'cms_branding',
    categoryAr: 'إدارة المنصة',
    categoryEn: 'Platform Admin',
    titleAr: 'الشعار ونصوص الواجهة الرئيسية (Hero CMS)',
    titleEn: 'System Logo & Landing Hero CMS',
    summaryAr: 'حدّث شعار سفرة QR وعناوين صفحة الهبوط وزر البداية الرئيسي لتنعكس فوراً للزوار.',
    summaryEn: 'Update platform branding logo, Hero headlines, and primary CTA across the public landing view.',
    stepsAr: [
      'ارفع الشعار المضغوط أو ضع رابطاً مباشراً ليتم تعميمه في الهيدر وصفحة الهبوط.',
      'عدّل النصوص العربية والإنجليزية للعنوان الرئيسي والوصفي.',
    ],
    stepsEn: [
      'Upload a compressed logo image or paste a URL to sync header and landing.',
      'Customize bilingual Hero headlines and primary CTA labels live.',
    ],
  },
  {
    id: 'sa-nav',
    targetTab: 'cms_navigation',
    categoryAr: 'إدارة المنصة',
    categoryEn: 'Platform Admin',
    titleAr: 'ترتيب الشاشات وإظهار/إخفاء الثيمات',
    titleEn: 'Reorder Tabs, Nav Items & Toggle Themes',
    summaryAr: 'اسحب ورتّب أزرار التنقل وتبويبات لوحة التحكم وترتيب ظهور الثيمات وإخفائها على مستوى المنصة.',
    summaryEn: 'Drag and reorder top navigation, dashboard sidebar tabs, and platform theme visibility.',
    stepsAr: [
      'استخدم الأسهم أو السحب والإفلات لإعادة ترتيب التبويبات لجميع المطاعم.',
      'عطّل أو فعّل أي ثيم ليظهر أو يختفي تلقائياً من استوديو أصحاب المطاعم.',
    ],
    stepsEn: [
      'Drag or move rows to adjust global ordering across all tenant dashboards.',
      'Toggle theme visibility to control which layouts restaurants can pick.',
    ],
  },
  {
    id: 'sa-tygos-cms',
    targetTab: 'tygos_cms',
    categoryAr: 'إدارة المنصة',
    categoryEn: 'Platform Admin',
    titleAr: 'إدارة واجهات TYGOS والوحدات الـ ٨ ومحتوى تيجو',
    titleEn: 'TYGOS Ecosystem CMS, 8 Unit Pages & Tigo Knowledge',
    summaryAr: 'تحكم في نصوص المنصة الأم، ترتيب وإتاحة الوحدات الثمانية، والأسعار، وقاعدة معرفة تيجو.',
    summaryEn: 'Customize the TYGOS hub hero, unit ordering/visibility, standalone /u/:unitId copy, and Tigo KB.',
    stepsAr: [
      'عدّل عناوين الصفحة الرئيسية وروابط المعاينة وأسعار الباقات في أي وقت.',
      'أخفِ أو أعد ترتيب أي وحدة من الوحدات الـ ٨ وغذّي تيجو بإجابات جديدة.',
    ],
    stepsEn: [
      'Edit TYGOS hub hero copy, bundle discounts, and module pricing live.',
      'Reorder or toggle visibility of the 8 units and manage Tigo knowledge entries.',
    ],
  },
  {
    id: 'sa-governance',
    targetTab: 'governance',
    categoryAr: 'إدارة المنصة',
    categoryEn: 'Platform Admin',
    titleAr: 'الرقابة والأكواد الترويجية وفك قفل الشيكات وتشخيص OAuth',
    titleEn: 'Governance, Promos, Check Unlock & OAuth Diagnostics',
    summaryAr: 'راقب الشيكات المغلقة، أدر أكواد الخصم العامة، وراجع روابط ربط Google OAuth المخصصة للسوبر أدمن.',
    summaryEn: 'Audit closed checks, manage global promos, and inspect SuperAdmin-only Google OAuth origins.',
    stepsAr: [
      'تحقق من سجل الفواتير المقفلة وافتح القفل عند وجود مراجعة إدارية موثقة.',
      'راجع رابط Origin و Callback URI الخاص بـ Google OAuth بأمان من هنا فقط.',
    ],
    stepsEn: [
      'Review closed check snapshots and authorize super-admin unlocks when needed.',
      'Copy verified Origin & Callback URLs safely without exposing them on public login.',
    ],
  },
  {
    id: 'sa-sanfor-brain',
    targetTab: 'sanfor_brain',
    categoryAr: 'إدارة المنصة',
    categoryEn: 'Platform Admin',
    titleAr: 'تغذية وتدريب سنفور الشطور (Knowledge Feed)',
    titleEn: 'Train Sanfor El-Shatoor (Knowledge Feed)',
    summaryAr: 'أضف إجابات ذكية مخصصة لأي أسئلة جديدة أو استثنائية وحدد نطاق ظهورها مع اختبار فوري.',
    summaryEn: 'Feed Sanfor new bilingual answers for unusual questions, assign scopes, and test live.',
    stepsAr: [
      'اكتب السؤال والكلمات المفتاحية ورد سنفور باللهجة المصرية والإنجليزية.',
      'اختر نطاق الظهور (الهبوط / المنيو / لوحة المطعم / الكل) واختبره فوراً في صندوق التجربة.',
    ],
    stepsEn: [
      'Enter trigger keywords and Sanfor’s Arabic & English answers.',
      'Select target screen scope and verify immediately using the live test simulator.',
    ],
  },
];

interface SmartUserGuideTabProps {
  mode: 'restaurant' | 'superadmin';
  allowedTabIds: string[];
  canAccessSettings?: boolean;
  onNavigateTab: (tabId: string) => void;
}

export function SmartUserGuideTab({
  mode,
  allowedTabIds,
  canAccessSettings = false,
  onNavigateTab,
}: SmartUserGuideTabProps) {
  const { lang, isRtl } = useApp();
  const isEn = lang === 'en';
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const roleFilteredArticles = useMemo(() => {
    if (mode === 'superadmin') {
      return SUPERADMIN_GUIDE_ARTICLES.filter((a) => allowedTabIds.includes(a.targetTab));
    }
    const allowedSet = new Set(allowedTabIds);
    if (canAccessSettings) allowedSet.add('settings');
    return RESTAURANT_GUIDE_ARTICLES.filter((a) => allowedSet.has(a.targetTab));
  }, [mode, allowedTabIds, canAccessSettings]);

  const categories = useMemo(() => {
    const map = new Map<string, { ar: string; en: string }>();
    for (const a of roleFilteredArticles) {
      map.set(a.categoryEn, { ar: a.categoryAr, en: a.categoryEn });
    }
    return Array.from(map.values());
  }, [roleFilteredArticles]);

  const visibleArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roleFilteredArticles.filter((a) => {
      if (selectedCategory !== 'all' && a.categoryEn !== selectedCategory) return false;
      if (!q) return true;
      const haystack = [
        a.titleAr,
        a.titleEn,
        a.summaryAr,
        a.summaryEn,
        ...a.stepsAr,
        ...a.stepsEn,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [roleFilteredArticles, searchQuery, selectedCategory]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-5 sm:p-6 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#E8833A] uppercase tracking-wider">
            <BookOpen className="w-4 h-4" />
            <span>{isEn ? 'Role-Aware Smart Guide' : 'دليل الاستخدام الذكي حسب صلاحياتك'}</span>
          </div>
          <h2 className="text-xl font-extrabold text-[#0E1B3D] dark:text-white">
            {isEn
              ? 'Find Any Screen, Task & Direct Jump Button Instantly'
              : 'ابحث عن أي مهمة أو شاشة وانتقل إليها مباشرة بنقرة واحدة'}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {isEn
              ? 'Only sections available to your role are displayed here to keep guidance focused.'
              : 'يعرض هذا الدليل الشاشات والمهام المصرّح لك باستخدامها فقط لسرعة الوصول.'}
          </p>
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isEn ? 'Search tasks, tabs, or steps...' : 'ابحث عن شاشة، ميزة، أو خطوة...'}
            className="w-full ps-9 pe-3 py-2.5 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-[#0E1B3D] dark:text-white focus:outline-none focus:border-[#14285A]"
          />
        </div>
      </div>

      {/* Quick Topic Chips */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedCategory('all')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
            selectedCategory === 'all'
              ? 'bg-[#14285A] text-[#FBF7EF] border-[#14285A] dark:bg-[#E8833A] dark:text-slate-950 dark:border-[#E8833A]'
              : 'bg-[#FBF7EF] dark:bg-slate-900 border-[#E6D9C3] dark:border-slate-700 text-[#0E1B3D] dark:text-slate-200'
          }`}
        >
          {isEn ? `All Topics (${roleFilteredArticles.length})` : `كل المواضيع (${roleFilteredArticles.length})`}
        </button>

        {categories.map((cat) => (
          <button
            key={cat.en}
            type="button"
            onClick={() => setSelectedCategory(cat.en)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
              selectedCategory === cat.en
                ? 'bg-[#14285A] text-[#FBF7EF] border-[#14285A] dark:bg-[#E8833A] dark:text-slate-950 dark:border-[#E8833A]'
                : 'bg-[#FBF7EF] dark:bg-slate-900 border-[#E6D9C3] dark:border-slate-700 text-[#0E1B3D] dark:text-slate-200'
            }`}
          >
            {isEn ? cat.en : cat.ar}
          </button>
        ))}
      </div>

      {/* Guide Cards Grid */}
      {visibleArticles.length === 0 ? (
        <div className="p-8 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 text-center space-y-2">
          <Sparkles className="w-6 h-6 text-[#E8833A] mx-auto" />
          <div className="text-sm font-bold text-[#0E1B3D] dark:text-white">
            {isEn ? 'No matching guide topics found' : 'لم يتم العثور على شرح مطابق لكلمة البحث'}
          </div>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('all');
            }}
            className="px-4 py-1.5 rounded-xl bg-[#14285A] text-[#FBF7EF] text-xs font-bold"
          >
            {isEn ? 'Show All Guides' : 'عرض جميع الأدلة'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleArticles.map((article) => (
            <div
              key={article.id}
              className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 flex flex-col justify-between gap-4 shadow-sm"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <span className="inline-block px-2 py-0.5 rounded-md bg-[#14285A]/10 dark:bg-[#E8833A]/15 text-[#14285A] dark:text-[#FDBA74] text-[10px] font-extrabold">
                      {isEn ? article.categoryEn : article.categoryAr}
                    </span>
                    <h3 className="text-base font-extrabold text-[#0E1B3D] dark:text-white">
                      {isEn ? article.titleEn : article.titleAr}
                    </h3>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {isEn ? article.summaryEn : article.summaryAr}
                </p>

                <ul className="space-y-1.5 pt-1 border-t border-[#E6D9C3]/80 dark:border-slate-800">
                  {(isEn ? article.stepsEn : article.stepsAr).map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#2F8F5B] shrink-0 mt-0.5" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => onNavigateTab(article.targetTab)}
                  className="px-4 py-2 rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
                >
                  <span>{isEn ? 'Go there' : 'اذهب إليها'}</span>
                  <ArrowIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
