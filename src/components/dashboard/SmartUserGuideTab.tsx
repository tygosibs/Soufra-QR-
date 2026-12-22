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
  {
    id: 'guide-adaptive-setup',
    targetTab: 'adaptive_setup',
    categoryAr: 'منظومة TYGOS المتقدمة',
    categoryEn: 'TYGOS Suite',
    titleAr: 'معالج التكيّف على مقاس المنشأة (Adaptive Setup)',
    titleEn: 'Adaptive Scale & Setup Wizard',
    summaryAr: 'كيّف النظام من عربية قهوة لمطعم متعدد الفروع أو فندق 7 نجوم في ضغطة واحدة بدون إعادة بناء.',
    summaryEn: 'Configure kitchen hierarchy, warehouse tiers, recipe mode, treasury tiers & expansion modules in one click.',
    stepsAr: [
      'اختر القالب الجاهز (ميني كشك / مطعم فرع واحد / سلسلة فروع / فندق وقرية سياحية).',
      'حدّد طريقة خصم الوصفات (تفكيك تلقائي أو أوامر إنتاج) وطريقة الخزائن (كاشير فقط أو 3 طبقات).',
      'حدّد حدود الاعتماد المالي للمالك التشغيلي مقابل الشركاء غير التشغيليين.',
    ],
    stepsEn: [
      'Pick a ready preset (Micro Kiosk, Single Restaurant, Multi-Branch, or Hotel Resort).',
      'Choose Backflushing vs Production Orders and Cashier-Only vs 3-Tier Treasury.',
      'Configure variance approval limits and operational owner governance.',
    ],
  },
  {
    id: 'guide-requisitions',
    targetTab: 'requisitions',
    categoryAr: 'منظومة TYGOS المتقدمة',
    categoryEn: 'TYGOS Suite',
    titleAr: 'طلبيات الإدارات الداخلية وأمين المخزن وتقرير النواقص',
    titleEn: 'Department Requisitions & Shortage Escalation',
    summaryAr: 'الشيف والبار والحلويات ومدير الصالة (مناديل ومستلزمات حمام) يبعتوا بون الصرف وأمين المخزن يرد بمتاح أو غير متوفر.',
    summaryEn: 'Auto-suggested department requests routed to Storekeeper with Not Available escalation to Owner & Tigo.',
    stepsAr: [
      'اختر القسم واضغط "إنشاء طلبية مقترحة آلياً" ثم عدّل الكميات وأرسل البون.',
      'أمين المخزن يفتح تبويب "أمين المخزن" ويقبل الصنف أو يعلّمه "غير متوفر" أو صرف جزئي.',
      'القسم يؤكد الاستلام الفعلي، وأي نواقص تظهر مباشرة في تقرير النواقص لصاحب المطعم وتيجو.',
    ],
    stepsEn: [
      'Pick a department, auto-generate Par-level requests, adjust quantities, and submit.',
      'Storekeeper accepts, marks Partial, or flags Not Available inside the Storekeeper tab.',
      'Departments confirm received counts; shortages escalate directly to Owner Report & Tigo.',
    ],
  },
  {
    id: 'guide-hospitality-suite',
    targetTab: 'hospitality_suite',
    categoryAr: 'منظومة TYGOS المتقدمة',
    categoryEn: 'TYGOS Suite',
    titleAr: 'جناح الفنادق والضيافة والتوسع (PMS / HACCP / USALI)',
    titleEn: 'Hospitality Expansion Suite (PMS, HACCP, Aggregators, USALI)',
    summaryAr: 'إدارة الغرف والترحيل عليها، الحفلات Per Pax، عمولات تطبيقات التوصيل، فحوصات الأمان الغذائي، الصيانة، وUSALI.',
    summaryEn: 'Room Charge Folio, Banquets Per Pax, Delivery Aggregator net profit, HACCP logs, Assets & USALI P&L.',
    stepsAr: [
      'من تبويب الغرف نفّذ تسكين/مغادرة ورحّل طلبات الروم سيرفس مباشرة على Folio الغرفة.',
      'احسب صافي ربح كل تطبيق توصيل بعد العمولة والتغليف والرفع السعري من تبويب التوصيل.',
      'راقب Food % وBeverage % وPrime Cost ورسوم الخدمة 12% في تبويب USALI.',
    ],
    stepsEn: [
      'Check guests in/out and post F&B charges directly onto guest room folios.',
      'Model true net profit per delivery app after commissions, markups, and packaging.',
      'Track Food %, Beverage %, Prime Cost, and 12% service charge pool in USALI.',
    ],
  },
];

interface RolePlaybook {
  id: string;
  labelAr: string;
  labelEn: string;
  targetTab: string;
  introAr: string;
  introEn: string;
  stepsAr: string[];
  stepsEn: string[];
}

const ROLE_PLAYBOOKS: RolePlaybook[] = [
  {
    id: 'beginner',
    labelAr: 'أبدأ منين؟ (مبتدئ)',
    labelEn: 'Start Here (Beginner)',
    targetTab: 'adaptive_setup',
    introAr: 'لو دي أول مرة تمسك النظام — امشي بالترتيب الـ 5 خطوات دي وهتكون جاهز تشتغل في 10 دقايق:',
    introEn: 'Brand new to TYGOS? Follow these 5 plain steps to go live in 10 minutes:',
    stepsAr: [
      'افتح "معالج التكيّف" واختار مقاس مكانك (كشك / مطعم / سلسلة / فندق).',
      'روح "المنيو" وأضف أقسامك وأصنافك بالأسعار والصور.',
      'افتح "الطاولات وQR" واطبع كروت الطاولات للضيوف.',
      'افتح "الكاشير" وابدأ أول وردية برصيد العهدة في الدرج.',
      'اسأل "تيجو" في أي وقت "الفرع عامل إيه؟" عشان يلخّص لك كل حاجة.',
    ],
    stepsEn: [
      'Open Adaptive Setup and pick your venue size preset.',
      'Go to Menu Builder and add categories, dishes, prices, and photos.',
      'Open Halls & QR and print your branded table tent cards.',
      'Open Cashier POS and start your first shift with opening drawer cash.',
      'Ask Tigo anytime "How is my branch doing?" for a live executive summary.',
    ],
  },
  {
    id: 'owner',
    labelAr: 'صاحب المطعم',
    labelEn: 'Owner',
    targetTab: 'analytics',
    introAr: 'ركز على الـ 4 مؤشرات اللي بتحميك من النزيف السري يومياً:',
    introEn: 'Focus on the 4 daily numbers that protect net margin:',
    stepsAr: [
      'راجع التحليلات ونسبة Food Cost% وPrime Cost% كل صباح.',
      'افتح "طلبيات الإدارات → تقرير النواقص" عشان تعرف الخامات اللي أمين المخزن علّمها غير متوفرة.',
      'راجع سجل التوالف والهدر واعتمد فروقات الجرد الكبيرة بس.',
      'راجع رصيد 3 طبقات للخزائن (درج ← خزينة فرع ← خزينة رئيسية) من حساباتي.',
    ],
    stepsEn: [
      'Check Analytics, Food Cost %, and Prime Cost % every morning.',
      'Review Requisitions → Owner Shortage Report for flagged Not Available items.',
      'Review Waste Logs and approve only high-value stocktake variances.',
      'Audit 3-tier cash movement (Drawer → Sub-Safe → HQ Main Safe) inside Hesabaty.',
    ],
  },
  {
    id: 'cost_controller',
    labelAr: 'محاسب التكاليف',
    labelEn: 'Cost Controller',
    targetTab: 'taklefy_cost',
    introAr: 'سير شغلنا داخل تكاليفي مربوط بالكامل من المورد لحد الطبق:',
    introEn: 'End-to-end TYGOS workflow from supplier receipt to plated dish variance:',
    stepsAr: [
      'سجّل كل خامة بوحدة قياسها الأساسية وتابع متوسط التكلفة المرجح (WAC).',
      'اعمل Sub-Recipes للصوصات والتتبيلات في تبويب "التحضيرات والإنتاج" وحدد Backflushing أو أوامر إنتاج.',
      'اربط كل صنف منيو بوصفة BOM مع نسبة التصافي والهدر الفعلي.',
      'راقب تنبيهات Auto 86 (حجز المخزون لحظة إرسال الأوردر للمطبخ وليس إغلاق الشيك).',
      'اعمل جرد فعلي دوري وقارن النظري بالفعلي وحلّل سبب الانحراف بـ Reason Code موحد.',
    ],
    stepsEn: [
      'Maintain every raw SKU with base unit and live Weighted Average Cost (WAC).',
      'Build Prep Sub-Recipes (sauces, marinades) with Backflushing or Production Orders.',
      'Link every menu dish to a yield-adjusted BOM recipe.',
      'Monitor Auto 86 (reserves stock on order dispatch, not check settlement).',
      'Run physical stocktakes and resolve variances using governed Reason Codes.',
    ],
  },
  {
    id: 'accountant',
    labelAr: 'المحاسب المالي',
    labelEn: 'Accountant',
    targetTab: 'hesabaty_finance',
    introAr: 'القيود بتترحّل تلقائياً — دورك التدقيق والمطابقة وضبط الخزائن:',
    introEn: 'Journals auto-post from ops — focus on reconciliation, VAT & treasury control:',
    stepsAr: [
      'راجع ميزان المراجعة وصافي ضريبة القيمة المضافة (2210 − 1150) في حساباتي.',
      'طابق تقفيل ورديات الكاشير (الجرد الأعمى) مع توريد الخزينة الفرعية ثم الرئيسية.',
      'تابع تبويب "الحوكمة والأسباب وسجل التدقيق" لمراجعة أي خصم أو إلغاء أو تعديل.',
      'راجع تقارير USALI و12% رسوم الخدمة وتوزيع الإكراميات لو المنشأة فندقية.',
    ],
    stepsEn: [
      'Audit Trial Balance and Net VAT (2210 − 1150) inside Hesabaty.',
      'Reconcile blind Cashier shift closings into Branch Sub-Safe and HQ Main Safe.',
      'Review Governance, Reason Codes & Immutable Audit Trail for voids/discounts.',
      'Verify USALI P&L, 12% service charge, and Tips Pool for hospitality venues.',
    ],
  },
  {
    id: 'storekeeper',
    labelAr: 'أمين المخزن',
    labelEn: 'Storekeeper',
    targetTab: 'requisitions',
    introAr: 'كل حركة دخول أو صرف موثقة ببون إلكتروني ومن غير أوراق ضائعة:',
    introEn: 'Every receipt and issue is tracked via digital vouchers with zero paper loss:',
    stepsAr: [
      'استلم أوامر الشراء داخل تكاليفي بالكمية الفعلية المستلمة بس.',
      'افتح شاشة "طلبيات الإدارات → أمين المخزن" لاستعراض طلبات الأقسام.',
      'لكل صنف اضغط متاح / صرف جزئي / غير متوفر — أي غير متوفر بيروح فوراً لتقرير المالك.',
      'انتظر تأكيد الاستلام الفعلي من القسم عشان تتحدث أرصدة التشغيل وتُسجل الحركة.',
    ],
    stepsEn: [
      'Receive vendor POs strictly by physically verified quantity.',
      'Open Department Requisitions → Storekeeper to review incoming vouchers.',
      'Mark each line Approved, Partial, or Not Available (escalates straight to Owner).',
      'Wait for department receipt confirmation to transfer operational stock cleanly.',
    ],
  },
  {
    id: 'kitchen_bar',
    labelAr: 'الشيف / البار / الحلويات',
    labelEn: 'Chef / Bar / Pastry',
    targetTab: 'requisitions',
    introAr: 'شغلك اليومي في 3 خطوات بسيطة تحمي التشغيل من أي صنف يخلص فجأة:',
    introEn: 'Keep stations stocked and handle Auto 86 alerts smoothly:',
    stepsAr: [
      'اول الوردية افتح "طلبيات الإدارات" واضغط توليد طلبية مقترحة لقسمك وابعتها للمخزن.',
      'عند وصول البضاعة اضغط تأكيد الاستلام الفعلي بعد مراجعة الكمية.',
      'لو ظهرلك تنبيه Auto 86 لصنف نفد، تقدر توافق على "تشغيل X أوردر إضافي" لو عندك كمية فعلية.',
    ],
    stepsEn: [
      'At shift start, generate an auto-suggested requisition for your station and send.',
      'Confirm actual received quantity upon delivery from the main store.',
      'If Auto 86 triggers on a dish, grant a controlled "+X extra orders" override when stock remains.',
    ],
  },
  {
    id: 'hall_manager',
    labelAr: 'مدير الصالة',
    labelEn: 'Hall Manager',
    targetTab: 'requisitions',
    introAr: 'تابع المناديل ومستلزمات الحمام والنظافة زي المطبخ بالظبط:',
    introEn: 'Request disposables, napkins, and restroom supplies via structured vouchers:',
    stepsAr: [
      'افتح "طلبيات الإدارات" واختر قسم "مدير الصالة (مناديل وحمامات)".',
      'عدّل الكميات اللي محتاجها وابعت البون لأمين المخزن وأكد الاستلام لما توصل.',
      'تابع توزيع الطاولات والكباتن ونداءات الضيوف من شاشة الكابتن والهوست.',
    ],
    stepsEn: [
      'Open Requisitions and pick Hall Manager (Napkins & Restroom Supplies).',
      'Adjust requested quantities, submit to storekeeper, and confirm delivery.',
      'Monitor floor pacing, captain assignments, and guest calls live.',
    ],
  },
  {
    id: 'cashier',
    labelAr: 'الكاشير',
    labelEn: 'Cashier',
    targetTab: 'cashier_pos',
    introAr: 'دورك في استلام الطلبات وإقفال الشيكات وتقفيل الدرج بأمان:',
    introEn: 'Fast check settlement and blind shift closing:',
    stepsAr: [
      'ابدأ بفتح الوردية وتحديد العهدة الافتتاحية في الدرج.',
      'الأوردر أول ما يتبعت للمطبخ بيحجز خاماته تلقائياً — الخزينة بتزيد بس عند إقفال الشيك.',
      'استخدم كاش / فيزا / دفع مقسم أو ترحيل على غرفة الفندق (Room Charge) لو فندقي.',
      'آخر الوردية اعمل الجرد الأعمى وسلّم الصافي للخزينة الفرعية.',
    ],
    stepsEn: [
      'Open your shift with the verified starting cash float.',
      'Orders reserve kitchen stock on send — cash ledger increases only on settlement.',
      'Settle via Cash, Card, Split, or Room Charge Folio (if Hotel PMS is enabled).',
      'Close shifts via blind count and transfer net cash to the Branch Sub-Safe.',
    ],
  },
  {
    id: 'guide-shisha-station',
    targetTab: 'stations',
    labelAr: 'شاشة الشيشة',
    labelEn: 'Shisha Station',
    introAr: 'أضف شاشة الشيشة أو المطبخ أو البار أو الجريل بضغطة واحدة بدون أسعار مع توجيه تلقائي للتذاكر الحرارية.',
    introEn: 'Add Shisha, Kitchen, Grill, or Bar screens in one click with prices hidden and automatic thermal ticket routing.',
    stepsAr: [
      'افتح شاشة "شاشات التحضير والكابتن والكاشير" واضغط زر "+ شاشة الشيشة".',
      'اربط أصناف الشيشة والمعسل بمحطة "shisha" لتصل تذاكرها مباشرة لمسؤول الشيشة.',
      'تظهر الشاشة تلقائياً داخل تبويبات KDS مع تنبيه تأخير مخصص (12 دقيقة).',
    ],
    stepsEn: [
      'Open Screens & Stations and click "+ Shisha Station" from the quick-add presets.',
      'Assign shisha/hookah menu items to the "shisha" station for direct routing.',
      'The Shisha tab appears live inside Kitchen KDS with a 12-minute overdue alert.',
    ],
  },
  {
    id: 'guide-captain-scoping',
    targetTab: 'tables_qr',
    labelAr: 'توزيع الكباتن',
    labelEn: 'Captain Scoping',
    introAr: 'قسّم الصالة الواحدة بين عدة كباتن بنطاق طاولات واضح (من – إلى) مع منع رؤية أي طاولة غير موزّعة.',
    introEn: 'Assign multiple captains inside one hall with explicit table ranges (From–To) and strict visibility enforcement.',
    stepsAr: [
      'من شاشة الصالات والطاولات، اختر التاريخ والوردية ثم أضف كل كابتن مع نطاق طاولاته (مثلاً 1 إلى 6 و7 إلى 12).',
      'يمكنك حذف أو تعديل توزيع أي كابتن منفرداً دون المساس ببقية كباتن نفس الصالة.',
      'الكابتن غير الموزّع في الوردية يظهر له إشعار واضح بدون كشف طاولات زملائه.',
    ],
    stepsEn: [
      'Inside Halls & Tables, select date & shift, then add multiple captains with distinct From–To ranges.',
      'Remove or update individual captain shift rows without disturbing others in the same hall.',
      'Unassigned captains see an explicit empty notice rather than falling back to all floor tables.',
    ],
  },
  {
    id: 'guide-guest-service',
    targetTab: 'tables_qr',
    labelAr: 'جرس الطاولة',
    labelEn: 'Guest Table Bell',
    introAr: 'زر عائم دائم لخدمة الطاولة: طلب أوردر واستدعاء كابتن، منيو ورقي، مياه وأدوات، تنظيف، أو طلب الشيك كاش/فيزا.',
    introEn: 'Always-accessible floating bell: Call Captain to order, Printed Menu, Water & Cutlery, Clean Table, Napkins, or Check (Cash/Card).',
    stepsAr: [
      'يظهر للضيف زر "خدمة الطاولة" عائم في أسفل الشاشة حتى أثناء تصفح المنيو الطويل.',
      'يتصل كل نداء فوراً بشاشة الكابتن المسؤول عن نطاق هذه الطاولة فقط.',
      'تُميّز طلبات المنيو الورقي والمياه والأدوات بوضوح لسرعة استجابة الكابتن.',
    ],
    stepsEn: [
      'Guests can tap the floating Table Service bell at any scroll depth on mobile or desktop.',
      'Every call routes strictly to the captain assigned to that guest’s table range.',
      'Printed menu requests and water/cutlery calls display distinct labels on the captain terminal.',
    ],
  },
  {
    id: 'guide-theme-palette',
    targetTab: 'settings',
    labelAr: 'الألوان والوضع الليلي',
    labelEn: 'Theme Palette',
    introAr: 'ألوان مريحة للعين وعالية التباين في الوضعين النهاري والليلي: أزرق ملكي غامق، بيج رملي دافئ، ولمسات برتقالية هادئة.',
    introEn: 'High-contrast WCAG-tuned Day and Night modes built strictly around Deep Royal Blue, Sandy Beige, and subtle Orange accents.',
    stepsAr: [
      'بدّل بين الوضع النهاري (البيج الرملي الدافئ) والوضع الليلي (الأزرق الملكي الغامق) من أيقونة الترس.',
      'اللمسات البرتقالية تُستخدم بحدود 10% فقط لإبراز أهم أزرار الإجراء والتنبيهات.',
    ],
    stepsEn: [
      'Switch between Light (Sandy Off-White Beige) and Dark (Deep Royal Blue) from the account settings gear.',
      'Orange accents remain sparingly applied (~10%) for primary actions and active highlights.',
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
    id: 'sa-turnkey-onboarding',
    targetTab: 'turnkey_onboarding',
    categoryAr: 'إدارة المنصة',
    categoryEn: 'Platform Admin',
    titleAr: 'تأسيس مطعم بالكامل من PDF المنيو فقط (Turnkey)',
    titleEn: 'Turnkey PDF Menu Onboarding & Global Recipes',
    summaryAr: 'أدخل إيميل المالك وعدد الطاولات والشاشات (بما فيها الشيشة) وارفع PDF المنيو ليجهز النظام المطعم والوصفات العالمية وبطاقة التسليم فوراً.',
    summaryEn: 'Enter owner email, table counts, and stations (incl. Shisha), upload a PDF/image menu, extract standard sub-recipes & BOMs, and copy handover credentials.',
    stepsAr: [
      'أدخل بريد المالك وكلمة السر المولدة، وحدد عدد الطاولات الداخلية والخارجية وVIP.',
      'فعّل شاشات المحطات المطلوبة (المطبخ، الجريل، البار، الحلواني، الشيشة، الكابتن، الكاشير).',
      'ارفع ملف PDF أو صورة المنيو لاستخراج الأصناف وتحضيرات Sub-Recipes العالمية وربطها آلياً بالوصفات.',
      'اضغط "إنشاء وتجهيز المنشأة بالكامل" ثم انسخ أو شارك بطاقة التسليم مع المالك عبر واتساب.',
    ],
    stepsEn: [
      'Enter owner email, generated password, facility name, and Indoor/Outdoor/VIP table counts.',
      'Toggle required stations including Shisha, Grill, Bar, Pastry, Captain, and Cashier.',
      'Upload the menu PDF/image (or paste text) to extract categories, items, sub-recipes, and BOM recipes via Gemini.',
      'Click Create & Provision Full Restaurant, then copy or WhatsApp the handover credentials card to the owner.',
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
  const [activeRoleId, setActiveRoleId] = useState<string>('beginner');

  const roleFilteredArticles = useMemo(() => {
    if (mode === 'superadmin') {
      return SUPERADMIN_GUIDE_ARTICLES.filter((a) => allowedTabIds.includes(a.targetTab));
    }
    const allowedSet = new Set(allowedTabIds);
    allowedSet.add('adaptive_setup');
    allowedSet.add('requisitions');
    allowedSet.add('hospitality_suite');
    if (canAccessSettings) allowedSet.add('settings');
    return RESTAURANT_GUIDE_ARTICLES.filter((a) => allowedSet.has(a.targetTab));
  }, [mode, allowedTabIds, canAccessSettings]);

  const activePlaybook = useMemo(
    () => ROLE_PLAYBOOKS.find((r) => r.id === activeRoleId) || ROLE_PLAYBOOKS[0],
    [activeRoleId],
  );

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

      {/* Role-Based Step-by-Step Onboarding Playbooks */}
      {mode === 'restaurant' && (
        <div className="p-5 rounded-2xl border-2 border-[#E8833A]/40 bg-white dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-[#E8833A]">
                {isEn ? 'Interactive Role Playbooks' : 'مسارات التعلّم السريع حسب دورك (من الصفر للمحترف)'}
              </div>
              <h3 className="text-sm sm:text-base font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn
                  ? 'Pick your role to learn our exact workflow step by step'
                  : 'اختار دورك عشان تتعلم طريقتنا في الشغل خطوة بخطوة حتى لو أول مرة تفتح سيستم'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab(activePlaybook.targetTab)}
              className="px-3.5 py-2 rounded-xl bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 hover:opacity-90 shrink-0"
            >
              <span>{isEn ? 'Open Starting Screen' : 'افتح الشاشة مباشرة'}</span>
              <ArrowIcon className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {ROLE_PLAYBOOKS.map((pb) => {
              const active = pb.id === activeRoleId;
              return (
                <button
                  key={pb.id}
                  type="button"
                  onClick={() => setActiveRoleId(pb.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-colors ${
                    active
                      ? 'bg-[#E8833A] text-slate-950 border-[#E8833A]'
                      : 'bg-[#FBF7EF] dark:bg-slate-800 border-[#E6D9C3] dark:border-slate-700 text-[#0E1B3D] dark:text-slate-200 hover:border-[#E8833A]'
                  }`}
                >
                  {isEn ? pb.labelEn : pb.labelAr}
                </button>
              );
            })}
          </div>

          <div className="rounded-xl bg-[#FAF6EE] dark:bg-slate-800/70 border border-[#E6D9C3] dark:border-slate-700 p-4 space-y-2.5">
            <div className="text-xs font-extrabold text-[#0E1B3D] dark:text-white">
              {isEn ? activePlaybook.introEn : activePlaybook.introAr}
            </div>
            <ol className="space-y-1.5">
              {(isEn ? activePlaybook.stepsEn : activePlaybook.stepsAr).map((step, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200">
                  <span className="w-5 h-5 rounded-md bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950 text-[10px] font-extrabold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}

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
