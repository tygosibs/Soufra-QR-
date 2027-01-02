import { useEffect, useState } from 'react';
import {
  UserPlus,
  Shield,
  Monitor,
  QrCode,
  Copy,
  Check,
  KeyRound,
  ExternalLink,
  MapPin,
  Lock,
  Cake,
  Save,
  Link as LinkIcon,
} from 'lucide-react';
import { canActorManageStaff, useApp } from '../../contexts/AppContext';
import { validateNewPassword } from '../../lib/passwordRules';
import {
  ACCOUNTANT_PERMISSIONS,
  BRANCH_MANAGER_PERMISSIONS,
  CAPTAIN_PERMISSIONS,
  CASHIER_PERMISSIONS,
  FULL_PERMISSIONS,
  GENERAL_MANAGER_PERMISSIONS,
  HALL_MANAGER_PERMISSIONS,
  HOST_PERMISSIONS,
  STATION_STAFF_PERMISSIONS,
} from '../../data/seedStore';
import { buildStaffInviteWhatsAppText, buildWhatsAppShareUrl } from '../../lib/thermalPrinter';
import {
  EffectivePermissions,
  StaffMember,
  StaffPermissionKey,
  StaffRole,
} from '../../types/soufra';
import { QrCodeStyledPreview } from '../QrCodeStyledPreview';

const PERMISSION_GROUPS: Array<{
  titleAr: string;
  titleEn: string;
  items: Array<{ key: StaffPermissionKey; labelAr: string; labelEn: string }>;
}> = [
  {
    titleAr: 'الطلبات والفواتير',
    titleEn: 'Orders & Billing',
    items: [
      { key: 'canViewOrders', labelAr: 'عرض الطلبات', labelEn: 'View Orders' },
      { key: 'canAddEditTableOrders', labelAr: 'إضافة وتعديل طلبات الطاولات', labelEn: 'Add/Edit Table Orders' },
      { key: 'canEditOpenOrders', labelAr: 'تعديل الطلبات المفتوحة', labelEn: 'Edit Open Orders' },
      { key: 'canApplyInstantDiscount', labelAr: 'منح خصم فوري', labelEn: 'Instant Discount' },
      { key: 'canCancelOpenOrders', labelAr: 'إلغاء الطلبات المفتوحة', labelEn: 'Cancel Open Orders' },
      { key: 'canSettleChecks', labelAr: 'إغلاق وتحصيل الشيكات', labelEn: 'Settle Checks' },
      { key: 'canEditClosedChecks', labelAr: 'تعديل الشيكات المغلقة', labelEn: 'Edit Closed Checks' },
    ],
  },
  {
    titleAr: 'المطبخ وخدمة الصالة',
    titleEn: 'Kitchen & Floor Service',
    items: [
      { key: 'canUpdatePrepProgress', labelAr: 'تحديث حالة التحضير بالمطبخ', labelEn: 'Update KDS Prep State' },
      { key: 'canManageServiceCalls', labelAr: 'تلبية نداءات الطاولات', labelEn: 'Manage Service Calls' },
      { key: 'canManageHalls', labelAr: 'إدارة الصالات والطاولات', labelEn: 'Manage Halls & Tables' },
      { key: 'canManageHallAssignments', labelAr: 'توزيع الكباتن على الصالات', labelEn: 'Assign Hall Captains' },
    ],
  },
  {
    titleAr: 'المنيو والشاشات',
    titleEn: 'Menu & Screens',
    items: [
      { key: 'canPauseItems', labelAr: 'إيقاف/تشغيل الأصناف', labelEn: 'Pause/Resume Items' },
      { key: 'canEditMenu', labelAr: 'تعديل المنيو والأقسام', labelEn: 'Edit Menu & Categories' },
      { key: 'canManageStations', labelAr: 'إضافة وإدارة شاشات التحضير', labelEn: 'Manage Screens & Stations' },
    ],
  },
  {
    titleAr: 'الورديات وصندوق النقدية',
    titleEn: 'Shifts & Cash Drawer',
    items: [
      { key: 'canManageShifts', labelAr: 'فتح وإغلاق الورديات', labelEn: 'Open/Close Shifts' },
      { key: 'canAddDrawerExpenses', labelAr: 'تسجيل مصروفات الدرج', labelEn: 'Add Drawer Expenses' },
      { key: 'canEditDrawerFloat', labelAr: 'تعديل رصيد بداية الدرج', labelEn: 'Edit Opening Float' },
      { key: 'canViewShiftReports', labelAr: 'عرض تقارير الورديات والمبيعات', labelEn: 'View Shift Reports' },
    ],
  },
  {
    titleAr: 'الإدارة والعملاء والتشغيل',
    titleEn: 'Customers, Staff & Operations',
    items: [
      { key: 'canManageCustomers', labelAr: 'إدارة العملاء والعروض', labelEn: 'Manage Customers & Offers' },
      { key: 'canManageStaff', labelAr: 'إدارة الموظفين والصلاحيات', labelEn: 'Manage Staff & RBAC' },
      { key: 'canConfigureOperations', labelAr: 'إعدادات التشغيل والواتساب', labelEn: 'Operations & WhatsApp' },
    ],
  },
];

const ALL_PERMISSION_KEYS: StaffPermissionKey[] = PERMISSION_GROUPS.flatMap((g) =>
  g.items.map((i) => i.key),
);

function generateTempPassword(length = 10): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const alphabet = letters + digits;
  const targetLen = Math.max(8, length);
  const bytes = new Uint8Array(targetLen);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < targetLen; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]);
  if (!/[A-Za-z]/.test(chars.join(''))) chars[0] = letters[bytes[0] % letters.length];
  if (!/\d/.test(chars.join(''))) chars[targetLen - 1] = digits[bytes[targetLen - 1] % digits.length];
  return chars.join('');
}

export function StaffRbacTab() {
  const {
    lang,
    isSuperAdmin,
    activeStaffUser,
    activeRestaurant,
    staff,
    stations,
    addStaffMember,
    saveStaffAccessConfig,
    toggleStaffSuspension,
  } = useApp();
  const isEn = lang === 'en';
  const branches = activeRestaurant.branches || [];

  const actorRole: StaffRole | 'superadmin' = isSuperAdmin
    ? 'superadmin'
    : activeStaffUser
      ? activeStaffUser.role
      : 'owner';

  const actorHasPerm = (key: StaffPermissionKey) => {
    if (isSuperAdmin || !activeStaffUser || activeStaffUser.role === 'owner') return true;
    return Boolean(activeStaffUser.permissions[key]);
  };

  const [selectedStaffId, setSelectedStaffId] = useState(staff[0]?.id || '');
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('2010');
  const [birthDate, setBirthDate] = useState('');
  const [username, setUsername] = useState('');
  const [tempPassword, setTempPassword] = useState(() => generateTempPassword(10));
  const [tempPasswordConfirm, setTempPasswordConfirm] = useState(() => tempPassword);
  const [addFormError, setAddFormError] = useState('');
  const [role, setRole] = useState<StaffRole>('cashier');
  const [stationKey, setStationKey] = useState(stations[0]?.stationKey || 'kitchen');
  const [addBranchId, setAddBranchId] = useState('');
  const [copiedId, setCopiedId] = useState<string>('');
  const [copiedUrlId, setCopiedUrlId] = useState<string>('');
  const [qrMember, setQrMember] = useState<StaffMember | null>(null);

  const selectedMember = staff.find((s) => s.id === selectedStaffId) || staff[0];
  const isOwnerLocked = selectedMember?.role === 'owner';
  const canManageSelected = selectedMember
    ? canActorManageStaff(actorRole, selectedMember.role)
    : false;

  // Staged local draft for explicit Save & Publish workflow
  const [draftPerms, setDraftPerms] = useState<EffectivePermissions | null>(null);
  const [draftScreens, setDraftScreens] = useState<string[]>([]);
  const [draftBranchId, setDraftBranchId] = useState<string>('');
  const [draftBirthDate, setDraftBirthDate] = useState<string>('');
  const [isDirty, setIsDirty] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!selectedMember) return;
    setDraftPerms({ ...selectedMember.permissions });
    setDraftScreens([...selectedMember.allowedScreens]);
    setDraftBranchId(selectedMember.branchId || '');
    setDraftBirthDate(selectedMember.birthDate || '');
    setIsDirty(false);
  }, [selectedMember?.id, selectedMember?.lastLoginAt]);

  const handleCopyUrlOnly = async (member: StaffMember) => {
    const url = buildStaffPortalUrl(member);
    await navigator.clipboard.writeText(url);
    setCopiedUrlId(member.id);
    setTimeout(() => setCopiedUrlId(''), 2000);
  };

  const handlePublishStaffConfig = () => {
    if (!selectedMember || !draftPerms || !canManageSelected || isOwnerLocked) return;
    const br = branches.find((b) => b.id === draftBranchId);
    saveStaffAccessConfig(selectedMember.id, {
      permissions: draftPerms,
      allowedScreens: draftScreens,
      branchId: draftBranchId,
      branchName: br ? (isEn ? br.nameEn : br.nameAr) : '',
      birthDate: draftBirthDate,
    });
    setIsDirty(false);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const portalIdentifier = activeRestaurant.facilityCode || activeRestaurant.slug;

  const buildStaffPortalUrl = (member: StaffMember) =>
    `${window.location.origin}/portal/${encodeURIComponent(portalIdentifier)}/${encodeURIComponent(member.username)}`;

  const buildStaffWaUrl = (member: StaffMember) =>
    buildWhatsAppShareUrl(
      member.phone,
      buildStaffInviteWhatsAppText(
        activeRestaurant,
        member.name,
        member.username,
        member.tempPassword || (isEn ? '(Set securely)' : '(مشفّرة — أعد التعيين عند الحاجة)'),
        buildStaffPortalUrl(member),
        lang,
      ),
    );

  const handleCopyInvite = async (member: StaffMember) => {
    const url = buildStaffPortalUrl(member);
    const pfx = activeRestaurant.facilityPrefix || 'RE';
    const ser = activeRestaurant.facilitySerial || 1001;
    await navigator.clipboard.writeText(
      `${isEn ? 'Staff Portal' : 'دخول الموظفين'} (${isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr})\n${isEn ? 'Facility Code' : 'كود المنشأة'}: ${pfx}-${ser} (${isEn ? 'Type' : 'النوع'}: ${pfx} | ${isEn ? 'Serial' : 'التسلسلي'}: ${ser})\nURL: ${url}\n${isEn ? 'Username' : 'اسم المستخدم'}: ${member.username}\n${isEn ? 'Temporary Password' : 'كلمة المرور المؤقتة'}: ${member.tempPassword || (isEn ? '(Set securely)' : '(مشفّرة — أعد التعيين عند الحاجة)')}`,
    );
    setCopiedId(member.id);
    setTimeout(() => setCopiedId(''), 2000);
  };

  const rolePresets: Array<{ role: StaffRole; ar: string; en: string }> = [
    { role: 'general_manager', ar: 'مدير عام', en: 'General Manager' },
    { role: 'manager', ar: 'مدير تشغيل', en: 'Operations Manager' },
    { role: 'branch_manager', ar: 'مدير فرع', en: 'Branch Manager' },
    { role: 'accountant', ar: 'محاسب', en: 'Accountant' },
    { role: 'hall_manager', ar: 'مدير صالة', en: 'Hall Manager' },
    { role: 'cashier', ar: 'كاشير', en: 'Cashier' },
    { role: 'captain', ar: 'كابتن صالة', en: 'Hall Captain' },
    { role: 'host', ar: 'هوست / استقبال', en: 'Host / Reception' },
    { role: 'station_staff', ar: 'شيف قسم', en: 'Station Chef' },
  ];

  const assignableRoles = rolePresets.filter((rp) => canActorManageStaff(actorRole, rp.role));

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    setAddFormError('');
    if (!name.trim() || !username.trim()) return;
    if (!canActorManageStaff(actorRole, role)) return;

    const pwErr = validateNewPassword(tempPassword.trim(), tempPasswordConfirm.trim());
    if (pwErr) {
      setAddFormError(pwErr);
      return;
    }

    const rawBasePerms =
      role === 'owner'
        ? FULL_PERMISSIONS
        : role === 'general_manager' || role === 'manager'
          ? GENERAL_MANAGER_PERMISSIONS
          : role === 'branch_manager'
            ? BRANCH_MANAGER_PERMISSIONS
            : role === 'accountant'
              ? ACCOUNTANT_PERMISSIONS
              : role === 'hall_manager'
                ? HALL_MANAGER_PERMISSIONS
                : role === 'cashier'
                  ? CASHIER_PERMISSIONS
                  : role === 'captain'
                    ? CAPTAIN_PERMISSIONS
                    : role === 'host'
                      ? HOST_PERMISSIONS
                      : STATION_STAFF_PERMISSIONS;

    // Hierarchy safeguard: non-owner manager can only delegate permissions they themselves hold
    const basePerms = { ...rawBasePerms };
    if (!isSuperAdmin && activeStaffUser && activeStaffUser.role !== 'owner') {
      for (const permKey of ALL_PERMISSION_KEYS) {
        if (!activeStaffUser.permissions[permKey]) {
          basePerms[permKey] = false;
        }
      }
    }

    const roleMeta = rolePresets.find((r) => r.role === role);
    const cleanUsername = username.trim().toLowerCase().replace(/\s+/g, '.');
    const assignedBranch = addBranchId
      ? branches.find((b) => b.id === addBranchId)
      : undefined;
    const isManagerTier =
      role === 'owner' || role === 'general_manager' || role === 'manager' || role === 'branch_manager';

    const created = addStaffMember({
      name: name.trim(),
      username: cleanUsername,
      email: `${cleanUsername}@${activeRestaurant.slug}.soufra`,
      phone: phone.trim(),
      birthDate: birthDate || undefined,
      role,
      jobTitleAr: roleMeta?.ar || 'موظف',
      jobTitleEn: roleMeta?.en || 'Staff',
      allowedStations: isManagerTier ? stations.map((s) => s.stationKey) : [stationKey],
      allowedScreens: isManagerTier
        ? ['cashier', 'captain', 'host', 'accountant', ...stations.map((s) => `station:${s.stationKey}`)]
        : role === 'accountant'
          ? ['accountant', 'shift_reports']
          : role === 'hall_manager'
            ? ['captain', 'host', 'hall_manager']
            : role === 'captain'
              ? ['captain']
              : role === 'host'
                ? ['host']
                : role === 'cashier'
                  ? ['cashier']
                  : [`station:${stationKey}`],
      permissions: basePerms,
      branchId: assignedBranch?.id,
      branchName: assignedBranch
        ? isEn
          ? assignedBranch.nameEn
          : assignedBranch.nameAr
        : undefined,
      tempPassword: tempPassword.trim(),
      mustChangePassword: true,
      isActive: true,
      suspendedType: '',
    });

    if (created) {
      const nextPass = generateTempPassword(10);
      setSelectedStaffId(created.id);
      setQrMember(created);
      setName('');
      setPhone('2010');
      setBirthDate('');
      setUsername('');
      setTempPassword(nextPass);
      setTempPasswordConfirm(nextPass);
      setAddFormError('');
      setAddBranchId('');
      setShowAdd(false);
    }
  };

  const screenOptions = [
    { key: 'cashier', labelAr: 'شاشة الكاشير ودرج النقدية', labelEn: 'Cashier & Drawer Screen' },
    { key: 'captain', labelAr: 'شاشة الكابتن (بدون أسعار)', labelEn: 'Captain Floor Screen' },
    { key: 'host', labelAr: 'شاشة الهوست والاستقبال', labelEn: 'Host & Reception Screen' },
    { key: 'accountant', labelAr: 'شاشة المحاسب والمراجعة', labelEn: 'Accountant Audit Screen' },
    { key: 'hall_manager', labelAr: 'إدارة الصالات والتوزيع', labelEn: 'Hall & Table Assignments' },
    { key: 'menu_editor', labelAr: 'إدارة المنيو والأقسام', labelEn: 'Menu Builder' },
    { key: 'shift_reports', labelAr: 'التحليلات وتقارير الورديات', labelEn: 'Analytics & Reports' },
    { key: 'staff_management', labelAr: 'إدارة الموظفين', labelEn: 'Staff Management' },
    ...stations.map((st) => ({
      key: `station:${st.stationKey}`,
      labelAr: `شاشة تحضير: ${st.nameAr}`,
      labelEn: `Prep Screen: ${st.nameEn}`,
    })),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {isEn
              ? 'Staff Accounts, Portal Links/QR & Owner RBAC'
              : 'توظيف الطاقم، روابط/QR الدخول، والصلاحيات'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isEn
              ? 'Create staff accounts with username, phone, and temp password. Send each employee their restaurant-scoped QR/link—and control every permission even for the General Manager.'
              : 'سجّل اسم الموظف ورقم تليفونه واسم المستخدم وأرسل له رابط أو QR خاص بمطعمك. يمكنك تفعيل أو إلغاء أي صلاحية حتى للمدير العام.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd((p) => !p)}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 flex items-center gap-2 whitespace-nowrap"
        >
          <UserPlus className="w-4 h-4" />
          <span>{isEn ? 'Add Employee & Generate QR' : 'إضافة موظف وإصدار QR'}</span>
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAddStaff}
          className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
        >
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              {isEn ? 'Employee Name' : 'اسم الموظف'}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isEn ? 'e.g. Karim Tarek' : 'مثال: كريم طارق'}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              {isEn ? 'Phone Number' : 'رقم التليفون'}
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              dir="ltr"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              {isEn ? 'Username' : 'اسم المستخدم (Username)'}
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="karim.horus"
              dir="ltr"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              {isEn ? 'Temp Password' : 'كلمة المرور المؤقتة'}
            </label>
            <input
              type="text"
              value={tempPassword}
              onChange={(e) => {
                setTempPassword(e.target.value);
                if (addFormError) setAddFormError('');
              }}
              minLength={8}
              dir="ltr"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              {isEn ? 'Confirm Temp Password' : 'تأكيد كلمة المرور المؤقتة'}
            </label>
            <input
              type="text"
              value={tempPasswordConfirm}
              onChange={(e) => {
                setTempPasswordConfirm(e.target.value);
                if (addFormError) setAddFormError('');
              }}
              dir="ltr"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              {isEn ? 'Role & Screen' : 'الدور والشاشة'}
            </label>
            <div className="flex gap-1.5">
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as StaffRole)}
                className="flex-1 px-2 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                {assignableRoles.map((rp) => (
                  <option key={rp.role} value={rp.role}>
                    {isEn ? rp.en : rp.ar}
                  </option>
                ))}
              </select>
              <select
                value={stationKey}
                onChange={(e) => setStationKey(e.target.value)}
                className="flex-1 px-2 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                {stations.map((s) => (
                  <option key={s.id} value={s.stationKey}>
                    {isEn ? s.nameEn : s.nameAr}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1 flex items-center gap-1">
              <Cake className="w-3 h-3 text-amber-500" />
              <span>{isEn ? 'Birth Date (optional)' : 'تاريخ الميلاد (اختياري)'}</span>
            </label>
            <input
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              dir="ltr"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          {branches.length > 0 && (
            <div className="sm:col-span-2 lg:col-span-5">
              <label className="block text-xs text-slate-500 mb-1">
                {isEn ? 'Assigned Branch (Optional)' : 'الفرع المصرح بالدخول عليه'}
              </label>
              <select
                value={addBranchId}
                onChange={(e) => setAddBranchId(e.target.value)}
                className="w-full sm:w-72 px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                <option value="">
                  {isEn ? 'All Branches (Unrestricted)' : 'كل الفروع (بدون تقييد بفرع محدد)'}
                </option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {isEn ? b.nameEn : b.nameAr}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="sm:col-span-2 lg:col-span-5 space-y-1.5">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              كلمة المرور المؤقتة يجب أن تكون 8 أحرف على الأقل وتحتوي على حرف واحد ورقم واحد على الأقل.
            </p>
            {tempPasswordConfirm.length > 0 && tempPassword.trim() !== tempPasswordConfirm.trim() && (
              <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                كلمتا السر غير متطابقتين.
              </p>
            )}
            {addFormError && (
              <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                {addFormError}
              </p>
            )}
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
          >
            {isEn ? 'Create & Issue QR' : 'إنشاء وإصدار الرابط'}
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">{isEn ? 'Staff / Phone' : 'الموظف / التليفون'}</th>
                  <th className="px-4 py-3 text-start font-medium">{isEn ? 'Username / Role' : 'اليوزر / الوظيفة'}</th>
                  <th className="px-4 py-3 text-start font-medium">{isEn ? 'Portal Invite' : 'رابط وQR الدخول'}</th>
                  <th className="px-4 py-3 text-end font-medium">{isEn ? 'Status' : 'الحالة'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {staff.map((m) => (
                  <tr
                    key={m.id}
                    onClick={() => setSelectedStaffId(m.id)}
                    className={`cursor-pointer transition-colors ${
                      selectedMember?.id === m.id
                        ? 'bg-amber-500/10'
                        : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-white">{m.name}</div>
                      <div className="text-slate-500 font-mono">{m.phone}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                      <div className="font-mono font-semibold text-amber-600 dark:text-amber-400">
                        @{m.username}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {isEn ? m.jobTitleEn : m.jobTitleAr} · {m.allowedScreens.length}{' '}
                        {isEn ? 'screens' : 'شاشات'}
                        {m.branchName
                          ? ` · ${m.branchName}`
                          : branches.length > 1
                            ? isEn
                              ? ' · All Branches'
                              : ' · كل الفروع'
                            : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => handleCopyUrlOnly(m)}
                          className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                        >
                          {copiedUrlId === m.id ? (
                            <Check className="w-3 h-3 text-emerald-500" />
                          ) : (
                            <LinkIcon className="w-3 h-3" />
                          )}
                          <span>{isEn ? 'Link Only' : 'الرابط فقط'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyInvite(m)}
                          className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                        >
                          {copiedId === m.id ? (
                            <Check className="w-3 h-3 text-emerald-500" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{isEn ? 'Credentials' : 'نسخ البيانات'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setQrMember(m)}
                          className="px-2 py-1 rounded border border-amber-500/40 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 inline-flex items-center gap-1"
                        >
                          <QrCode className="w-3 h-3" />
                          <span>QR</span>
                        </button>
                        <a
                          href={buildStaffWaUrl(m)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-1 rounded border border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>{isEn ? 'WhatsApp' : 'واتساب'}</span>
                        </a>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-end">
                      <button
                        type="button"
                        disabled={!canActorManageStaff(actorRole, m.role)}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleStaffSuspension(m.id);
                        }}
                        className={`px-2.5 py-1 rounded-md border font-semibold disabled:opacity-45 ${
                          m.isActive
                            ? 'border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
                            : 'border-rose-500/40 text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {m.isActive ? (isEn ? 'Active' : 'نشط') : isEn ? 'Suspended' : 'موقوف'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Permissions & Screens Panel (Owner controls EVERYONE including General Manager!) */}
        {selectedMember && (
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-amber-500" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {selectedMember.name}
                  </h3>
                  <p className="text-xs text-slate-500 font-mono">
                    @{selectedMember.username} · {isEn ? selectedMember.jobTitleEn : selectedMember.jobTitleAr}
                  </p>
                </div>
              </div>
              {selectedMember.mustChangePassword && (
                <span className="text-[10px] text-amber-600 dark:text-amber-400 flex items-center gap-1">
                  <KeyRound className="w-3 h-3" />
                  <span>{isEn ? 'Temp Pass Active' : 'باسورد مؤقت'}</span>
                </span>
              )}
            </div>

            {savedNotice && (
              <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>
                  {isEn
                    ? 'Permissions & assigned screens saved and published ✓'
                    : 'تم حفظ ونشر الصلاحيات والشاشات للموظف بنجاح ✓'}
                </span>
              </div>
            )}

            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              {!canManageSelected && (
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isEn
                      ? 'Read-only: You cannot modify staff with equal or higher role rank.'
                      : 'للعرض فقط: لا يمكنك تعديل صلاحيات من يساويك أو يعلوك في الرتبة.'}
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2 text-xs">
                <Cake className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="text-slate-600 dark:text-slate-300 shrink-0">
                  {isEn ? 'Birth Date:' : 'تاريخ الميلاد:'}
                </span>
                <input
                  type="date"
                  disabled={!canManageSelected || isOwnerLocked}
                  value={draftBirthDate}
                  onChange={(e) => {
                    setDraftBirthDate(e.target.value);
                    setIsDirty(true);
                  }}
                  dir="ltr"
                  className="flex-1 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 disabled:opacity-50"
                />
              </div>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-amber-500" />
                <span>{isEn ? 'Assigned Branch' : 'الفرع المعين للموظف'}</span>
              </div>
              <select
                disabled={!canManageSelected || isOwnerLocked}
                value={draftBranchId}
                onChange={(e) => {
                  setDraftBranchId(e.target.value);
                  setIsDirty(true);
                }}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-50"
              >
                <option value="">{isEn ? 'All Branches' : 'كل الفروع'}</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {isEn ? b.nameEn : b.nameAr}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800 max-h-[420px] overflow-y-auto pe-1">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {isEn
                  ? 'All 21 Operational Permissions (Hierarchy Control)'
                  : 'جميع الصلاحيات التشغيلية الـ 21 (حسب التسلسل الهرمي)'}
              </div>

              {PERMISSION_GROUPS.map((group) => (
                <div
                  key={group.titleEn}
                  className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-100 dark:border-slate-800 space-y-1.5"
                >
                  <div className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                    {isEn ? group.titleEn : group.titleAr}
                  </div>
                  {group.items.map((perm) => {
                    const canDelegate = actorHasPerm(perm.key);
                    const disabled = !canManageSelected || isOwnerLocked || !canDelegate;
                    const checked =
                      isOwnerLocked ||
                      Boolean((draftPerms || selectedMember.permissions)[perm.key]);
                    return (
                      <label
                        key={perm.key}
                        className={`flex items-center justify-between text-xs py-1 ${
                          disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                        }`}
                      >
                        <span className="text-slate-700 dark:text-slate-300 flex items-center gap-1">
                          {!canDelegate && <Lock className="w-3 h-3 text-slate-400" />}
                          <span>{isEn ? perm.labelEn : perm.labelAr}</span>
                        </span>
                        <input
                          type="checkbox"
                          disabled={disabled}
                          checked={checked}
                          onChange={() => {
                            if (disabled || !draftPerms) return;
                            setDraftPerms({
                              ...draftPerms,
                              [perm.key]: !draftPerms[perm.key],
                            });
                            setIsDirty(true);
                          }}
                          className="h-4 w-4 rounded border-slate-300 text-amber-500 focus:ring-amber-500"
                        />
                      </label>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Monitor className="w-3.5 h-3.5 text-amber-500" />
                <span>{isEn ? 'Assigned Screens (Strict Isolation)' : 'الشاشات المصرح بظهورها له فقط'}</span>
              </div>
              {screenOptions.map((sc) => {
                const disabled = !canManageSelected || isOwnerLocked;
                const checked = isOwnerLocked || draftScreens.includes(sc.key);
                return (
                  <label
                    key={sc.key}
                    className={`flex items-center justify-between text-xs py-1 ${
                      disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                    }`}
                  >
                    <span className="text-slate-700 dark:text-slate-300">
                      {isEn ? sc.labelEn : sc.labelAr}
                    </span>
                    <input
                      type="checkbox"
                      disabled={disabled}
                      checked={checked}
                      onChange={() => {
                        if (disabled) return;
                        setDraftScreens((prev) =>
                          prev.includes(sc.key)
                            ? prev.filter((k) => k !== sc.key)
                            : [...prev, sc.key],
                        );
                        setIsDirty(true);
                      }}
                      className="h-4 w-4 rounded border-slate-300 text-amber-500 focus:ring-amber-500"
                    />
                  </label>
                );
              })}
            </div>

            {canManageSelected && !isOwnerLocked && (
              <button
                type="button"
                disabled={!isDirty}
                onClick={handlePublishStaffConfig}
                className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                  isDirty
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                <Save className="w-4 h-4" />
                <span>
                  {isDirty
                    ? isEn
                      ? 'Save & Publish Permissions & Screens'
                      : 'حفظ ونشر الصلاحيات والشاشات'
                    : isEn
                      ? 'All Changes Published'
                      : 'كافة الصلاحيات والشاشات منشورة'}
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Staff QR & Restaurant-Scoped Portal Link Modal */}
      {qrMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {isEn ? `Staff Portal QR — ${qrMember.name}` : `كود دخول الموظف — ${qrMember.name}`}
                </h3>
                <p className="text-xs text-slate-500">
                  {isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr} (@{qrMember.username})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQrMember(null)}
                className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                {isEn ? 'Close' : 'إغلاق'}
              </button>
            </div>

            <div className="flex justify-center">
              <QrCodeStyledPreview
                url={buildStaffPortalUrl(qrMember)}
                styleConfig={{
                  dotStyle: 'rounded',
                  cornerStyle: 'extra-rounded',
                  fgColor: '#14285A',
                  bgColor: '#FFFFFF',
                  includeLogo: true,
                }}
                downloadName={`${activeRestaurant.slug}-${qrMember.username}`}
                isEn={isEn}
              />
            </div>

            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] font-mono space-y-1" dir="ltr">
              <div className="truncate text-slate-500">{buildStaffPortalUrl(qrMember)}</div>
              <div className="text-amber-600 dark:text-amber-400 font-bold">
                Facility Code: {activeRestaurant.facilityPrefix || 'RE'} - {activeRestaurant.facilitySerial || 1001}
              </div>
              <div className="text-slate-900 dark:text-white">
                Username: <strong>{qrMember.username}</strong> · Temp Pass:{' '}
                <strong>{qrMember.tempPassword || (isEn ? '(Encrypted)' : '(مشفّرة)')}</strong>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleCopyUrlOnly(qrMember)}
                className="w-full py-2.5 px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1.5"
              >
                {copiedUrlId === qrMember.id ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <LinkIcon className="w-3.5 h-3.5" />
                )}
                <span>
                  {copiedUrlId === qrMember.id
                    ? isEn
                      ? 'Copied!'
                      : 'تم النسخ!'
                    : isEn
                      ? 'Copy Link Only'
                      : 'نسخ الرابط فقط'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleCopyInvite(qrMember)}
                className="w-full py-2.5 px-3 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold hover:opacity-90"
              >
                {copiedId === qrMember.id
                  ? isEn
                    ? 'Copied Details!'
                    : 'تم نسخ البيانات!'
                  : isEn
                    ? 'Copy Link & Credentials'
                    : 'نسخ الرابط والبيانات'}
              </button>
              <a
                href={buildStaffWaUrl(qrMember)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 inline-flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{isEn ? 'Send on WhatsApp' : 'إرسال عبر واتساب'}</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
