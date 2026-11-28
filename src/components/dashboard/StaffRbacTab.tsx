import { useState } from 'react';
import { UserPlus, Shield, Monitor, QrCode, Copy, Check, KeyRound, ExternalLink, MapPin } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  CAPTAIN_PERMISSIONS,
  CASHIER_PERMISSIONS,
  FULL_PERMISSIONS,
  STATION_STAFF_PERMISSIONS,
} from '../../data/seedStore';
import { buildStaffInviteWhatsAppText, buildWhatsAppShareUrl } from '../../lib/thermalPrinter';
import { StaffMember, StaffPermissionKey, StaffRole } from '../../types/soufra';
import { QrCodeStyledPreview } from '../QrCodeStyledPreview';

const KEY_PERMISSIONS: Array<{ key: StaffPermissionKey; labelAr: string; labelEn: string }> = [
  { key: 'canViewOrders', labelAr: 'عرض الطلبات', labelEn: 'View Orders' },
  { key: 'canAddEditTableOrders', labelAr: 'إضافة وتعديل طلبات الطاولات', labelEn: 'Edit Table Orders' },
  { key: 'canUpdatePrepProgress', labelAr: 'تحديث حالة التحضير', labelEn: 'Update KDS Prep' },
  { key: 'canSettleChecks', labelAr: 'إغلاق وتحصيل الشيكات', labelEn: 'Settle Checks' },
  { key: 'canApplyInstantDiscount', labelAr: 'منح خصم فوري', labelEn: 'Instant Discount' },
  { key: 'canPauseItems', labelAr: 'إيقاف الأصناف', labelEn: 'Pause Items' },
  { key: 'canEditMenu', labelAr: 'تعديل المنيو', labelEn: 'Edit Menu' },
  { key: 'canManageStations', labelAr: 'إضافة وإدارة الشاشات', labelEn: 'Manage Screens' },
  { key: 'canViewShiftReports', labelAr: 'تقارير الورديات', labelEn: 'Shift Reports' },
  { key: 'canManageStaff', labelAr: 'إدارة الموظفين', labelEn: 'Manage Staff' },
];

export function StaffRbacTab() {
  const {
    lang,
    activeRestaurant,
    staff,
    stations,
    addStaffMember,
    toggleStaffPermission,
    toggleStaffScreen,
    updateStaffBranch,
    toggleStaffSuspension,
  } = useApp();
  const isEn = lang === 'en';
  const branches = activeRestaurant.branches || [];

  const [selectedStaffId, setSelectedStaffId] = useState(staff[0]?.id || '');
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('2010');
  const [username, setUsername] = useState('');
  const [tempPassword, setTempPassword] = useState('123456');
  const [role, setRole] = useState<StaffRole>('cashier');
  const [stationKey, setStationKey] = useState(stations[0]?.stationKey || 'kitchen');
  const [addBranchId, setAddBranchId] = useState('');
  const [copiedId, setCopiedId] = useState<string>('');
  const [qrMember, setQrMember] = useState<StaffMember | null>(null);

  const selectedMember = staff.find((s) => s.id === selectedStaffId) || staff[0];
  // IMPORTANT: Owner can enable or revoke ANY permission even on General Manager! Only Owner itself stays locked.
  const isOwnerLocked = selectedMember?.role === 'owner';

  const portalIdentifier = activeRestaurant.facilityCode || activeRestaurant.slug;

  const buildStaffPortalUrl = (member: StaffMember) =>
    `${window.location.origin}/?portal=${encodeURIComponent(portalIdentifier)}&user=${encodeURIComponent(member.username)}`;

  const buildStaffWaUrl = (member: StaffMember) =>
    buildWhatsAppShareUrl(
      member.phone,
      buildStaffInviteWhatsAppText(
        activeRestaurant,
        member.name,
        member.username,
        member.tempPassword || '123456',
        buildStaffPortalUrl(member),
        lang,
      ),
    );

  const handleCopyInvite = async (member: StaffMember) => {
    const url = buildStaffPortalUrl(member);
    const pfx = activeRestaurant.facilityPrefix || 'RE';
    const ser = activeRestaurant.facilitySerial || 1001;
    await navigator.clipboard.writeText(
      `${isEn ? 'Staff Portal' : 'دخول الموظفين'} (${isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr})\n${isEn ? 'Facility Code' : 'كود المنشأة'}: ${pfx}-${ser} (${isEn ? 'Type' : 'النوع'}: ${pfx} | ${isEn ? 'Serial' : 'التسلسلي'}: ${ser})\nURL: ${url}\n${isEn ? 'Username' : 'اسم المستخدم'}: ${member.username}\n${isEn ? 'Temporary Password' : 'كلمة المرور المؤقتة'}: ${member.tempPassword || '123456'}`,
    );
    setCopiedId(member.id);
    setTimeout(() => setCopiedId(''), 2000);
  };

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !username.trim()) return;
    const basePerms =
      role === 'owner' || role === 'manager'
        ? FULL_PERMISSIONS
        : role === 'cashier'
          ? CASHIER_PERMISSIONS
          : role === 'captain'
            ? CAPTAIN_PERMISSIONS
            : STATION_STAFF_PERMISSIONS;

    const cleanUsername = username.trim().toLowerCase().replace(/\s+/g, '.');
    const assignedBranch = addBranchId
      ? branches.find((b) => b.id === addBranchId)
      : undefined;
    const created = addStaffMember({
      name: name.trim(),
      username: cleanUsername,
      email: `${cleanUsername}@${activeRestaurant.slug}.soufra`,
      phone: phone.trim(),
      role,
      jobTitleAr:
        role === 'manager'
          ? 'مدير عام'
          : role === 'cashier'
            ? 'كاشير'
            : role === 'captain'
              ? 'كابتن صالة'
              : 'شيف قسم',
      jobTitleEn:
        role === 'manager'
          ? 'General Manager'
          : role === 'cashier'
            ? 'Cashier'
            : role === 'captain'
              ? 'Hall Captain'
              : 'Station Chef',
      allowedStations:
        role === 'manager' || role === 'owner'
          ? stations.map((s) => s.stationKey)
          : [stationKey],
      allowedScreens:
        role === 'manager' || role === 'owner'
          ? ['cashier', 'captain', ...stations.map((s) => `station:${s.stationKey}`)]
          : role === 'cashier'
            ? ['cashier']
            : role === 'captain'
              ? ['captain']
              : [`station:${stationKey}`],
      permissions: { ...basePerms },
      branchId: assignedBranch?.id,
      branchName: assignedBranch
        ? isEn
          ? assignedBranch.nameEn
          : assignedBranch.nameAr
        : undefined,
      tempPassword: tempPassword.trim() || '123456',
      mustChangePassword: true,
      isActive: true,
      suspendedType: '',
    });

    setSelectedStaffId(created.id);
    setQrMember(created);
    setName('');
    setPhone('2010');
    setUsername('');
    setTempPassword('123456');
    setAddBranchId('');
    setShowAdd(false);
  };

  const screenOptions = [
    { key: 'cashier', labelAr: 'شاشة الكاشير POS', labelEn: 'Cashier POS Screen' },
    { key: 'captain', labelAr: 'شاشة الكابتن والصالة', labelEn: 'Hall Captain Screen' },
    ...stations.map((st) => ({
      key: `station:${st.stationKey}`,
      labelAr: `شاشة: ${st.nameAr}`,
      labelEn: `Screen: ${st.nameEn}`,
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
              onChange={(e) => setTempPassword(e.target.value)}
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
                <option value="manager">{isEn ? 'General Manager' : 'مدير عام'}</option>
                <option value="cashier">{isEn ? 'Cashier' : 'كاشير'}</option>
                <option value="captain">{isEn ? 'Hall Captain' : 'كابتن'}</option>
                <option value="station_staff">{isEn ? 'Kitchen Screen' : 'شيف قسم'}</option>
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
                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => handleCopyInvite(m)}
                          className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                        >
                          {copiedId === m.id ? (
                            <Check className="w-3 h-3 text-emerald-500" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{isEn ? 'Copy Link' : 'نسخ الرابط'}</span>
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
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleStaffSuspension(m.id);
                        }}
                        className={`px-2.5 py-1 rounded-md border font-semibold ${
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

            <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-amber-500" />
                <span>{isEn ? 'Assigned Branch' : 'الفرع المعين للموظف'}</span>
              </div>
              <select
                disabled={isOwnerLocked}
                value={selectedMember.branchId || ''}
                onChange={(e) => {
                  const nextId = e.target.value;
                  const br = branches.find((b) => b.id === nextId);
                  updateStaffBranch(
                    selectedMember.id,
                    nextId,
                    br ? (isEn ? br.nameEn : br.nameAr) : '',
                  );
                }}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                <option value="">{isEn ? 'All Branches' : 'كل الفروع'}</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {isEn ? b.nameEn : b.nameAr}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {isEn ? 'Operational Permissions (Owner Control)' : 'الصلاحيات التشغيلية (تحكم المالك)'}
              </div>
              {KEY_PERMISSIONS.map((perm) => (
                <label
                  key={perm.key}
                  className="flex items-center justify-between text-xs cursor-pointer py-1"
                >
                  <span className="text-slate-700 dark:text-slate-300">
                    {isEn ? perm.labelEn : perm.labelAr}
                  </span>
                  <input
                    type="checkbox"
                    disabled={isOwnerLocked}
                    checked={isOwnerLocked || Boolean(selectedMember.permissions[perm.key])}
                    onChange={() => toggleStaffPermission(selectedMember.id, perm.key)}
                    className="h-4 w-4 rounded border-slate-300 text-amber-500 focus:ring-amber-500"
                  />
                </label>
              ))}
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Monitor className="w-3.5 h-3.5 text-amber-500" />
                <span>{isEn ? 'Assigned Screens (Strict Isolation)' : 'الشاشات المصرح بظهورها له فقط'}</span>
              </div>
              {screenOptions.map((sc) => (
                <label
                  key={sc.key}
                  className="flex items-center justify-between text-xs cursor-pointer py-1"
                >
                  <span className="text-slate-700 dark:text-slate-300">
                    {isEn ? sc.labelEn : sc.labelAr}
                  </span>
                  <input
                    type="checkbox"
                    disabled={isOwnerLocked}
                    checked={isOwnerLocked || selectedMember.allowedScreens.includes(sc.key)}
                    onChange={() => toggleStaffScreen(selectedMember.id, sc.key)}
                    className="h-4 w-4 rounded border-slate-300 text-amber-500 focus:ring-amber-500"
                  />
                </label>
              ))}
            </div>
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
                <strong>{qrMember.tempPassword || '123456'}</strong>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
