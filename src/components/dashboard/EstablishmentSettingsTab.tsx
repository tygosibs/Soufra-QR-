import { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Copy,
  Check,
  MapPin,
  Plus,
  Save,
  Power,
  Image as ImageIcon,
  Clock,
  RotateCcw,
  Trash2,
  AlertTriangle,
  Link2,
  Pencil,
  Upload,
} from 'lucide-react';
import { createDefaultWorkShifts, normalizeMenuSlug, useApp } from '../../contexts/AppContext';
import { uploadImageToSupabaseStorage } from '../../lib/supabaseStorage';
import { WorkShiftConfig } from '../../types/soufra';
import { TelegramBotSettingsCard } from './TelegramBotSettingsCard';

export function EstablishmentSettingsTab() {
  const {
    lang,
    activeRestaurant,
    updateRestaurant,
    addRestaurantBranch,
    toggleRestaurantBranch,
    setActiveBranchId,
    updateBranchShifts,
    updateBranchMenuSlug,
    resetRestaurantTestData,
  } = useApp();
  const isEn = lang === 'en';

  const [ownerName, setOwnerName] = useState(activeRestaurant.ownerName || '');
  const [ownerPhone, setOwnerPhone] = useState(activeRestaurant.ownerPhone || activeRestaurant.whatsappNumber || '');
  const [nameAr, setNameAr] = useState(activeRestaurant.nameAr);
  const [nameEn, setNameEn] = useState(activeRestaurant.nameEn);
  const [taglineAr, setTaglineAr] = useState(activeRestaurant.taglineAr);
  const [taglineEn, setTaglineEn] = useState(activeRestaurant.taglineEn);
  const [whatsappNumber, setWhatsappNumber] = useState(activeRestaurant.whatsappNumber);
  const [logoUrl, setLogoUrl] = useState(activeRestaurant.logoUrl);
  const [currency, setCurrency] = useState(activeRestaurant.currency);
  const [taxRate, setTaxRate] = useState(String(activeRestaurant.taxRate));
  const [serviceCharge, setServiceCharge] = useState(String(activeRestaurant.serviceCharge));
  const [tableOverdueMinutes, setTableOverdueMinutes] = useState(
    String(activeRestaurant.tableOverdueMinutes ?? 120),
  );
  const [isOpen, setIsOpen] = useState(activeRestaurant.isOpen);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [logoUploadInfo, setLogoUploadInfo] = useState('');

  // Branch & Shifts state
  const branches = activeRestaurant.branches || [];
  const activeBranch =
    branches.find((b) => b.id === activeRestaurant.activeBranchId) || branches[0];

  const [selectedShiftBranchId, setSelectedShiftBranchId] = useState<string>(activeBranch?.id || '');
  const [editingShifts, setEditingShifts] = useState<WorkShiftConfig[]>(
    activeBranch?.shifts && activeBranch.shifts.length > 0
      ? activeBranch.shifts
      : createDefaultWorkShifts(3),
  );
  const [shiftsSavedNotice, setShiftsSavedNotice] = useState(false);

  // New branch state
  const [branchNameAr, setBranchNameAr] = useState('');
  const [branchNameEn, setBranchNameEn] = useState('');
  const [branchAddress, setBranchAddress] = useState('');
  const [branchPhone, setBranchPhone] = useState('');
  const [branchShiftCount, setBranchShiftCount] = useState<1 | 2 | 3>(3);
  const [addingBranch, setAddingBranch] = useState(false);
  const [branchNotice, setBranchNotice] = useState('');
  const [editingBranchSlugId, setEditingBranchSlugId] = useState<string>('');
  const [editingBranchSlugVal, setEditingBranchSlugVal] = useState<string>('');
  const [branchSlugBusy, setBranchSlugBusy] = useState(false);
  const [branchSlugFeedback, setBranchSlugFeedback] = useState<{ branchId: string; ok: boolean; text: string } | null>(null);
  const [copiedBranchSlugId, setCopiedBranchSlugId] = useState<string>('');

  // Reset Test Data confirmation state
  const [resetConfirmMode, setResetConfirmMode] = useState<'none' | 'sales_only' | 'full_wipe'>('none');
  const [resetBusy, setResetBusy] = useState(false);
  const [resetNotice, setResetNotice] = useState('');

  useEffect(() => {
    setOwnerName(activeRestaurant.ownerName || '');
    setOwnerPhone(activeRestaurant.ownerPhone || activeRestaurant.whatsappNumber || '');
    setNameAr(activeRestaurant.nameAr);
    setNameEn(activeRestaurant.nameEn);
    setTaglineAr(activeRestaurant.taglineAr);
    setTaglineEn(activeRestaurant.taglineEn);
    setWhatsappNumber(activeRestaurant.whatsappNumber);
    setLogoUrl(activeRestaurant.logoUrl);
    setCurrency(activeRestaurant.currency);
    setTaxRate(String(activeRestaurant.taxRate));
    setServiceCharge(String(activeRestaurant.serviceCharge));
    setTableOverdueMinutes(String(activeRestaurant.tableOverdueMinutes ?? 120));
    setIsOpen(activeRestaurant.isOpen);
  }, [activeRestaurant]);

  useEffect(() => {
    const branchList = activeRestaurant.branches || [];
    const target =
      branchList.find((b) => b.id === selectedShiftBranchId) ||
      branchList.find((b) => b.id === activeRestaurant.activeBranchId) ||
      branchList[0];
    if (target) {
      if (target.id !== selectedShiftBranchId) {
        setSelectedShiftBranchId(target.id);
      }
      setEditingShifts(
        target.shifts && target.shifts.length > 0 ? target.shifts : createDefaultWorkShifts(3),
      );
    }
  }, [activeRestaurant.activeBranchId, activeRestaurant.branches, selectedShiftBranchId]);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameAr.trim()) return;
    const cleanOwnerPhone = ownerPhone.trim();
    const cleanFacilityWhatsapp = whatsappNumber.trim() || cleanOwnerPhone;
    updateRestaurant(activeRestaurant.id, {
      ownerName: ownerName.trim(),
      ownerPhone: cleanOwnerPhone,
      nameAr: nameAr.trim(),
      nameEn: nameEn.trim() || nameAr.trim(),
      taglineAr: taglineAr.trim(),
      taglineEn: taglineEn.trim() || taglineAr.trim(),
      whatsappNumber: cleanFacilityWhatsapp,
      logoUrl: logoUrl.trim() || '/assets/aistudio/soufra_QR_logo_218efa08.png',
      currency: currency.trim() || 'EGP',
      taxRate: Math.max(0, Number(taxRate) || 0),
      serviceCharge: Math.max(0, Number(serviceCharge) || 0),
      tableOverdueMinutes: Math.max(10, Number(tableOverdueMinutes) || 120),
      isOpen,
      whatsappConfig: {
        ...activeRestaurant.whatsappConfig,
        sharePhone: cleanFacilityWhatsapp,
      },
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleAddBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchNameAr.trim()) return;
    setAddingBranch(true);
    try {
      const created = await addRestaurantBranch({
        nameAr: branchNameAr.trim(),
        nameEn: branchNameEn.trim() || branchNameAr.trim(),
        address: branchAddress.trim(),
        phone: branchPhone.trim(),
        shifts: createDefaultWorkShifts(branchShiftCount),
      });
      if (created) {
        setSelectedShiftBranchId(created.id);
      }
      setBranchNameAr('');
      setBranchNameEn('');
      setBranchAddress('');
      setBranchPhone('');
      setBranchNotice(isEn ? 'New branch added successfully.' : 'تمت إضافة الفرع الجديد بنجاح.');
      setTimeout(() => setBranchNotice(''), 3000);
    } finally {
      setAddingBranch(false);
    }
  };

  const handleShiftCountChange = (count: 1 | 2 | 3) => {
    const defaults = createDefaultWorkShifts(count);
    setEditingShifts((prev) =>
      defaults.map((def, idx) => (prev[idx] ? { ...prev[idx] } : def)),
    );
  };

  const handleSaveBranchShifts = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedShiftBranchId) return;
    updateBranchShifts(selectedShiftBranchId, editingShifts);
    setShiftsSavedNotice(true);
    setTimeout(() => setShiftsSavedNotice(false), 3000);
  };

  const handleConfirmReset = async () => {
    if (resetConfirmMode === 'none') return;
    setResetBusy(true);
    try {
      const res = await resetRestaurantTestData(activeRestaurant.id, {
        clearMenuAndLayout: resetConfirmMode === 'full_wipe',
      });
      if (res.ok) {
        setResetNotice(
          resetConfirmMode === 'full_wipe'
            ? isEn
              ? 'All sales, shifts, orders, and menu items reset cleanly.'
              : 'تم تصفير المبيعات والطلبات والورديات والمنيو بنجاح — حسابك جاهز الآن للبدء من الصفر.'
            : isEn
              ? 'Test orders, sales, shifts, and customers cleared cleanly.'
              : 'تم تصفير المبيعات والطلبات والورديات وبيانات التجربة بنجاح مع الاحتفاظ بالمنيو والطاولات والموظفين.',
        );
        setResetConfirmMode('none');
        setTimeout(() => setResetNotice(''), 5000);
      }
    } finally {
      setResetBusy(false);
    }
  };

  const handleCopyFacilityCode = async () => {
    const code = activeRestaurant.facilityCode || activeRestaurant.slug;
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // ignore clipboard fallback
    }
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <img
            src={logoUrl || '/assets/aistudio/soufra_QR_logo_218efa08.png'}
            alt={activeRestaurant.nameEn}
            referrerPolicy="no-referrer"
            className="w-14 h-14 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
          />
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white truncate">
              {isEn ? 'Establishment Settings, Branches & Shifts' : 'إعدادات المنشأة والفروع والورديات'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isEn
                ? 'Manage brand identity, branches, custom 1-3 daily shifts, and test data reset'
                : 'تعديل الاسم واللوجو، إدارة الفروع، تحديد الورديات وساعات العمل، وتصفير بيانات التجربة'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopyFacilityCode}
          className="px-3.5 py-2 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs font-mono font-bold inline-flex items-center gap-2 shrink-0 self-start sm:self-auto"
          dir="ltr"
        >
          <span>{activeRestaurant.facilityCode || activeRestaurant.slug}</span>
          {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Establishment Identity Form */}
      <form
        onSubmit={handleSaveSettings}
        className="p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Building2 className="w-4 h-4 text-amber-500" />
            <span>{isEn ? 'Brand Identity & Operations' : 'هوية المنشأة والتشغيل'}</span>
          </div>

          <button
            type="button"
            onClick={() => setIsOpen((v) => !v)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors ${
              isOpen
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            <span>
              {isOpen
                ? isEn
                  ? 'Accepting Orders (Open)'
                  : 'المنشأة مفتوحة وتستقبل الطلبات'
                : isEn
                  ? 'Temporarily Closed'
                  : 'المنشأة مغلقة مؤقتاً'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {isEn ? 'Owner / Manager Full Name *' : 'اسم المالك / المسئول بالكامل *'}
            </label>
            <input
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder={isEn ? 'Owner full name' : 'اكتب اسم المالك بالكامل'}
              required
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {isEn ? 'Owner Personal Phone *' : 'رقم الهاتف الشخصي للمالك *'}
            </label>
            <input
              type="tel"
              value={ownerPhone}
              onChange={(e) => setOwnerPhone(e.target.value)}
              placeholder="201000000000"
              dir="ltr"
              required
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {isEn ? 'Establishment Name (Arabic) *' : 'اسم المنشأة بالعربي *'}
            </label>
            <input
              type="text"
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {isEn ? 'Establishment Name (English)' : 'اسم المنشأة بالإنجليزي'}
            </label>
            <input
              type="text"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              dir="ltr"
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {isEn ? 'Tagline (Arabic)' : 'الوصف المختصر للمنيو (عربي)'}
            </label>
            <input
              type="text"
              value={taglineAr}
              onChange={(e) => setTaglineAr(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {isEn ? 'Tagline (English)' : 'الوصف المختصر للمنيو (إنجليزي)'}
            </label>
            <input
              type="text"
              value={taglineEn}
              onChange={(e) => setTaglineEn(e.target.value)}
              dir="ltr"
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {isEn ? 'WhatsApp Phone Number' : 'رقم واتساب لاستقبال ومشاركة الطلبات'}
            </label>
            <input
              type="text"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="201000000000"
              dir="ltr"
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {isEn ? 'Logo Image (Upload Compressed or URL)' : 'شعار (لوجو) المنشأة (رفع مضغوط أو رابط)'}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <ImageIcon className="w-4 h-4 text-slate-400 absolute top-2.5 start-3" />
                <input
                  type="text"
                  value={logoUrl}
                  onChange={(e) => {
                    setLogoUrl(e.target.value);
                    setLogoUploadInfo('');
                  }}
                  dir="ltr"
                  className="w-full ps-9 pe-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
                />
              </div>
              <label className="px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap">
                <Upload className="w-3.5 h-3.5" />
                <span>{isEn ? 'Upload Logo' : 'رفع من الجهاز'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    try {
                      const uploaded = await uploadImageToSupabaseStorage(file, {
                        folder: 'logos',
                        restaurantId: activeRestaurant.id,
                        maxDimension: 512,
                        quality: 0.82,
                      });
                      setLogoUrl(uploaded.url);
                      setLogoUploadInfo(
                        uploaded.usedCloudStorage
                          ? isEn
                            ? 'Uploaded to Supabase Storage.'
                            : 'تم رفع الشعار على Supabase Storage.'
                          : isEn
                            ? 'Logo updated.'
                            : 'تم تحديث الشعار بنجاح.',
                      );
                    } catch {
                      setLogoUploadInfo(
                        isEn ? 'Could not process image file.' : 'تعذر قراءة ملف الصورة.',
                      );
                    }
                  }}
                />
              </label>
            </div>
            {logoUploadInfo && (
              <div className="mt-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                {logoUploadInfo}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {isEn ? 'Currency' : 'العملة'}
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            >
              <option value="EGP">EGP — جنيه مصري</option>
              <option value="SAR">SAR — ريال سعودي</option>
              <option value="AED">AED — درهم إماراتي</option>
              <option value="KWD">KWD — دينار كويتي</option>
              <option value="USD">USD — دولار أمريكي</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {isEn ? 'Tax Rate (%)' : 'نسبة الضريبة (%)'}
            </label>
            <input
              type="number"
              step="0.5"
              min="0"
              value={taxRate}
              onChange={(e) => setTaxRate(e.target.value)}
              dir="ltr"
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {isEn ? 'Service Charge (%)' : 'رسوم الخدمة (%)'}
            </label>
            <input
              type="number"
              step="0.5"
              min="0"
              value={serviceCharge}
              onChange={(e) => setServiceCharge(e.target.value)}
              dir="ltr"
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {isEn ? 'Table Overdue Alert (min)' : 'مدة تأخر الطاولة (بالدقائق)'}
            </label>
            <input
              type="number"
              min="10"
              max="600"
              step="5"
              value={tableOverdueMinutes}
              onChange={(e) => setTableOverdueMinutes(e.target.value)}
              dir="ltr"
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          {savedNotice ? (
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              <span>{isEn ? 'Establishment settings saved!' : 'تم حفظ إعدادات المنشأة بنجاح ✓'}</span>
            </div>
          ) : (
            <div className="text-xs text-slate-500">
              {isEn
                ? 'Changes sync immediately across your live QR menu and receipts.'
                : 'تُطبق التعديلات فوراً على المنيو الإلكتروني وفواتير الطلبات.'}
            </div>
          )}

          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold hover:opacity-90 inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Save className="w-4 h-4" />
            <span>{isEn ? 'Save Establishment Settings' : 'حفظ إعدادات المنشأة'}</span>
          </button>
        </div>
      </form>

      {/* Branches Management Section */}
      <div className="p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <MapPin className="w-4 h-4 text-amber-500" />
            <span>
              {isEn
                ? `Establishment Branches (${branches.length})`
                : `فروع المنشأة (${branches.length})`}
            </span>
          </div>
          <span className="text-xs text-slate-500">
            {isEn ? '1 account · unlimited branches' : 'حساب واحد · فروع متعددة'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {branches.map((branch) => {
            const isSelected = activeRestaurant.activeBranchId === branch.id;
            const bShifts = branch.shifts || [];
            const effectiveBranchSlug = branch.menuSlug || activeRestaurant.slug;
            const isEditingSlug = editingBranchSlugId === branch.id;

            return (
              <div
                key={branch.id}
                className={`p-4 rounded-xl border transition-colors flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'border-amber-500 bg-amber-500/5'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {isEn ? branch.nameEn : branch.nameAr}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500">
                      {branch.isMain
                        ? isEn
                          ? 'Main Branch'
                          : 'الفرع الرئيسي'
                        : branch.isActive
                          ? isEn
                            ? 'Active'
                            : 'يعمل'
                          : isEn
                            ? 'Paused'
                            : 'متوقف'}
                    </span>
                  </div>
                  {branch.address && (
                    <div className="text-xs text-slate-600 dark:text-slate-400">{branch.address}</div>
                  )}
                  {branch.phone && (
                    <div className="text-xs font-mono text-slate-500" dir="ltr">
                      {branch.phone}
                    </div>
                  )}
                  <div className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1">
                    <Clock className="w-3 h-3 shrink-0" />
                    <span>
                      {bShifts.length || 3}{' '}
                      {isEn ? 'work shifts configured' : 'ورديات عمل محددة'}
                    </span>
                  </div>

                  {/* Branch Short Menu Link + Inline Editor */}
                  <div className="pt-2 mt-1 border-t border-slate-200/70 dark:border-slate-800 space-y-1.5">
                    {isEditingSlug ? (
                      <div className="flex items-center gap-1.5" dir="ltr">
                        <span className="text-[11px] font-mono text-slate-500 shrink-0">/m/</span>
                        <input
                          type="text"
                          value={editingBranchSlugVal}
                          onChange={(e) =>
                            setEditingBranchSlugVal(normalizeMenuSlug(e.target.value))
                          }
                          className="flex-1 min-w-0 px-2 py-1 text-[11px] font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        />
                        <button
                          type="button"
                          disabled={branchSlugBusy || !editingBranchSlugVal}
                          onClick={async () => {
                            setBranchSlugBusy(true);
                            try {
                              const res = await updateBranchMenuSlug(branch.id, editingBranchSlugVal);
                              if (res.ok && res.slug) {
                                setEditingBranchSlugId('');
                                setBranchSlugFeedback({
                                  branchId: branch.id,
                                  ok: true,
                                  text: isEn ? `Saved /m/${res.slug}` : `تم حفظ /m/${res.slug} ✓`,
                                });
                              } else {
                                setBranchSlugFeedback({
                                  branchId: branch.id,
                                  ok: false,
                                  text: res.error || (isEn ? 'Error' : 'تعذر الحفظ'),
                                });
                              }
                            } finally {
                              setBranchSlugBusy(false);
                            }
                          }}
                          className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-bold"
                        >
                          {isEn ? 'Save' : 'حفظ'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingBranchSlugId('')}
                          className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px]"
                        >
                          {isEn ? 'Cancel' : 'إلغاء'}
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-1.5 min-w-0 font-mono text-slate-600 dark:text-slate-300 truncate" dir="ltr">
                          <Link2 className="w-3 h-3 text-amber-500 shrink-0" />
                          <span className="truncate">/m/{effectiveBranchSlug}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(
                                  `${window.location.origin}/m/${encodeURIComponent(effectiveBranchSlug)}`,
                                );
                                setCopiedBranchSlugId(branch.id);
                                setTimeout(() => setCopiedBranchSlugId(''), 2000);
                              } catch {
                                // ignore
                              }
                            }}
                            className="p-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title={isEn ? 'Copy branch menu URL' : 'نسخ رابط منيو الفرع'}
                          >
                            {copiedBranchSlugId === branch.id ? (
                              <Check className="w-3 h-3 text-emerald-500" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBranchSlugId(branch.id);
                              setEditingBranchSlugVal(effectiveBranchSlug);
                              setBranchSlugFeedback(null);
                            }}
                            className="p-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title={isEn ? 'Edit branch link slug' : 'تعديل رابط منيو الفرع'}
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    )}
                    {branchSlugFeedback && branchSlugFeedback.branchId === branch.id && (
                      <div
                        className={`text-[11px] font-semibold ${
                          branchSlugFeedback.ok
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-500'
                        }`}
                      >
                        {branchSlugFeedback.text}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveBranchId(branch.id);
                      setSelectedShiftBranchId(branch.id);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950'
                        : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isSelected
                      ? isEn
                        ? 'Active Workspace Branch'
                        : 'الفرع النشط حالياً'
                      : isEn
                        ? 'Switch to Branch'
                        : 'التبديل لهذا الفرع'}
                  </button>

                  {!branch.isMain && (
                    <button
                      type="button"
                      onClick={() => toggleRestaurantBranch(branch.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      {branch.isActive
                        ? isEn
                          ? 'Pause Branch'
                          : 'إيقاف مؤقت'
                        : isEn
                          ? 'Activate Branch'
                          : 'تفعيل الفرع'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Add New Branch Form */}
        <form
          onSubmit={handleAddBranch}
          className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-amber-500" />
              <span>{isEn ? 'Add New Branch' : 'إضافة فرع جديد للمنشأة'}</span>
            </span>
            {branchNotice && (
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                {branchNotice}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <input
              type="text"
              value={branchNameAr}
              onChange={(e) => setBranchNameAr(e.target.value)}
              placeholder={isEn ? 'Branch Name (AR) *' : 'اسم الفرع بالعربي *'}
              required
              className="px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={branchNameEn}
              onChange={(e) => setBranchNameEn(e.target.value)}
              placeholder={isEn ? 'Branch Name (EN)' : 'اسم الفرع بالإنجليزي'}
              dir="ltr"
              className="px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={branchAddress}
              onChange={(e) => setBranchAddress(e.target.value)}
              placeholder={isEn ? 'Branch Address' : 'عنوان الفرع'}
              className="px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={branchPhone}
              onChange={(e) => setBranchPhone(e.target.value)}
              placeholder={isEn ? 'Branch Phone' : 'رقم تليفون الفرع'}
              dir="ltr"
              className="px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
            />
            <select
              value={branchShiftCount}
              onChange={(e) => setBranchShiftCount(Number(e.target.value) as 1 | 2 | 3)}
              className="px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            >
              <option value={1}>{isEn ? '1 Daily Shift' : 'وردية واحدة'}</option>
              <option value={2}>{isEn ? '2 Daily Shifts' : 'ورديتين'}</option>
              <option value={3}>{isEn ? '3 Daily Shifts' : '3 ورديات (افتراضي)'}</option>
            </select>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={addingBranch || !branchNameAr.trim()}
              className="px-4 py-2 rounded-xl bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 text-xs font-bold hover:opacity-90 disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {addingBranch
                  ? isEn
                    ? 'Saving...'
                    : 'جاري الحفظ...'
                  : isEn
                    ? 'Save New Branch'
                    : 'إضافة وحفظ الفرع'}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* Per-Branch Work Shifts & Hours Configurator (1, 2, or 3 Shifts) */}
      <form
        onSubmit={handleSaveBranchShifts}
        className="p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Clock className="w-4 h-4 text-amber-500" />
            <span>
              {isEn ? 'Branch Work Shifts & Operating Hours' : 'إعداد الورديات وساعات العمل لكل فرع'}
            </span>
          </div>

          {branches.length > 0 && (
            <select
              value={selectedShiftBranchId}
              onChange={(e) => setSelectedShiftBranchId(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {isEn ? b.nameEn : b.nameAr}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Select 1, 2, or 3 Shifts */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            {isEn
              ? 'Number of Daily Shifts for This Branch (1, 2, or 3)'
              : 'اختر عدد الورديات اليومية لهذا الفرع (وردية، ورديتين، أو 3 ورديات)'}
          </label>
          <div className="grid grid-cols-3 gap-2.5 max-w-md">
            {([1, 2, 3] as const).map((cnt) => {
              const selected = editingShifts.length === cnt;
              return (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => handleShiftCountChange(cnt)}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition-colors ${
                    selected
                      ? 'border-amber-500 bg-amber-500 text-slate-950'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {cnt === 1
                    ? isEn
                      ? '1 Shift'
                      : 'وردية واحدة'
                    : cnt === 2
                      ? isEn
                        ? '2 Shifts'
                        : 'ورديتين'
                      : isEn
                        ? '3 Shifts'
                        : '3 ورديات'}
                </button>
              );
            })}
          </div>
        </div>

        {/* Shift Schedule Rows */}
        <div className="space-y-3">
          {editingShifts.map((shift, idx) => (
            <div
              key={shift.id}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  {isEn ? `Shift #${idx + 1} Name (AR)` : `اسم الوردية ${idx + 1} (عربي)`}
                </label>
                <input
                  type="text"
                  value={shift.nameAr}
                  onChange={(e) =>
                    setEditingShifts((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, nameAr: e.target.value } : s)),
                    )
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  {isEn ? `Shift #${idx + 1} Name (EN)` : `اسم الوردية ${idx + 1} (إنجليزي)`}
                </label>
                <input
                  type="text"
                  value={shift.nameEn}
                  onChange={(e) =>
                    setEditingShifts((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, nameEn: e.target.value } : s)),
                    )
                  }
                  dir="ltr"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  {isEn ? 'From Hour' : 'من الساعة'}
                </label>
                <input
                  type="time"
                  value={shift.startTime}
                  onChange={(e) =>
                    setEditingShifts((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, startTime: e.target.value } : s)),
                    )
                  }
                  dir="ltr"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  {isEn ? 'To Hour' : 'إلى الساعة'}
                </label>
                <input
                  type="time"
                  value={shift.endTime}
                  onChange={(e) =>
                    setEditingShifts((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, endTime: e.target.value } : s)),
                    )
                  }
                  dir="ltr"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {shiftsSavedNotice ? (
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              <span>{isEn ? 'Branch shifts saved!' : 'تم حفظ مواعيد وورديات الفرع بنجاح ✓'}</span>
            </div>
          ) : (
            <div className="text-xs text-slate-500">
              {isEn
                ? 'Customize shift hours independently for each branch.'
                : 'يمكنك تحديد مواعيد ورديات مختلفة لكل فرع من فروعك.'}
            </div>
          )}

          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 text-xs font-bold hover:opacity-90 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isEn ? 'Save Branch Shifts' : 'حفظ الورديات لهذا الفرع'}</span>
          </button>
        </div>
      </form>

      {/* Private Per-Restaurant Shift-Scoped Telegram Bot */}
      <TelegramBotSettingsCard />

      {/* Reset Test Data Section (Go Live Cleanly After Testing) */}
      <div className="p-5 sm:p-6 rounded-2xl border border-rose-500/30 bg-rose-500/5 space-y-4">
        <div className="flex items-start gap-3">
          <RotateCcw className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {isEn
                ? 'Reset Trial / Test Data & Start Live Operations'
                : 'تصفير بيانات التجربة وبدء التشغيل الفعلي من الصفر'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {isEn
                ? 'Finished testing orders, kitchen screens, and receipts with friends? Reset test sales, shifts, and trial orders back to 0 while keeping your menu, tables, and staff ready for live service.'
                : 'بعد تجربة الطلبات وشاشات المطبخ والفواتير مع أصدقائك، يمكنك تصفير كل المبيعات والطلبات والورديات التجريبية للبدء من الصفر على نظافة قبل الافتتاح الفعلي.'}
            </p>
          </div>
        </div>

        {resetNotice && (
          <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{resetNotice}</span>
          </div>
        )}

        {resetConfirmMode === 'none' ? (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setResetConfirmMode('sales_only')}
              className="px-4 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 inline-flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>
                {isEn
                  ? 'Reset Sales, Orders & Shifts (Keep Menu & Staff)'
                  : 'تصفير المبيعات والطلبات والورديات فقط (مع بقاء المنيو والموظفين)'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setResetConfirmMode('full_wipe')}
              className="px-4 py-2.5 rounded-xl border border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-bold inline-flex items-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              <span>
                {isEn
                  ? 'Full Reset (Including Menu Items)'
                  : 'تصفير شامل (يشمل مسح المنيو والأقسام أيضاً)'}
              </span>
            </button>
          </div>
        ) : (
          <div className="p-4 rounded-xl border border-rose-500/50 bg-white dark:bg-slate-900 space-y-3">
            <div className="flex items-start gap-2 text-xs text-rose-600 dark:text-rose-400 font-bold">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {resetConfirmMode === 'full_wipe'
                  ? isEn
                    ? 'Confirm: Delete ALL test orders, shifts, sales, customers, AND menu categories/items for this establishment?'
                    : 'تأكيد نهائي: سيتم مسح جميع الطلبات والورديات والمبيعات والعملاء بالإضافة إلى المنيو والأصناف لهذه المنشأة. هل تريد المتابعة؟'
                  : isEn
                    ? 'Confirm: Clear ALL test orders, sales, shifts, service calls, and customers for this establishment (your menu, halls, tables & staff will stay intact)?'
                    : 'تأكيد نهائي: سيتم تصفير كل المبيعات والطلبات والورديات التجريبية وإعادة الطاولات لحالة فارغة (سيظل المنيو والصالات والموظفين كما هم). هل تريد المتابعة؟'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={resetBusy}
                onClick={handleConfirmReset}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 disabled:opacity-60"
              >
                {resetBusy
                  ? isEn
                    ? 'Resetting...'
                    : 'جاري التصفير...'
                  : isEn
                    ? 'Yes, Reset Now'
                    : 'نعم، صفّر البيانات الآن'}
              </button>
              <button
                type="button"
                disabled={resetBusy}
                onClick={() => setResetConfirmMode('none')}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                {isEn ? 'Cancel' : 'إلغاء'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
