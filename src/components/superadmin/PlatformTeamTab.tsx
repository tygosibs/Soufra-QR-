import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  Lock,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  DEFAULT_ADMIN_PERMISSIONS,
  DEFAULT_SUPERVISOR_PERMISSIONS,
  DELEGATED_SUPER_ADMIN_EMAILS,
  FULL_PLATFORM_ADMIN_PERMISSIONS,
  PLATFORM_ADMIN_PERMISSION_META,
  PLATFORM_ADMIN_ROLE_RANK,
  PRIMARY_SUPER_ADMIN_EMAILS,
  supabase,
  type PlatformAdminPermissionKey,
  type PlatformAdminPermissions,
  type PlatformAdminRecord,
  type PlatformAdminRole,
} from '../../lib/supabaseClient';

const ROLE_META: Record<
  PlatformAdminRole,
  { ar: string; en: string; descAr: string; descEn: string; accent: string }
> = {
  primary_super_admin: {
    ar: 'سوبر أدمن أساسي',
    en: 'Primary Super Admin',
    descAr: 'المؤسس الأعلى — محمي نهائياً من الحذف أو التخفيض أو الإيقاف.',
    descEn: 'Founding owner — permanently protected from removal or demotion.',
    accent: 'bg-[#0F2354] text-[#FDBA74] border-[#EA6A10]/60',
  },
  super_admin: {
    ar: 'سوبر أدمن مُفوَّض',
    en: 'Delegated Super Admin',
    descAr: 'تحت السوبر أدمن الأساسي ولكن يملك كافة صلاحيات المنصة.',
    descEn: 'Positioned under primary super admin with full platform permissions.',
    accent: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/40',
  },
  supervisor: {
    ar: 'مشرف منصة',
    en: 'Platform Supervisor',
    descAr: 'صلاحيات مخصصة للإشراف والمتابعة حسب الوظائف المحددة له.',
    descEn: 'Custom oversight permissions scoped to assigned functions.',
    accent: 'bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-500/40',
  },
  admin: {
    ar: 'أدمن عادي',
    en: 'Platform Admin',
    descAr: 'دخول مقتصر فقط على الأقسام والعمليات المصرّح بها.',
    descEn: 'Scoped access limited strictly to assigned sections and actions.',
    accent: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-400/40',
  },
};

function buildInitialSeedMembers(): PlatformAdminRecord[] {
  return [
    ...PRIMARY_SUPER_ADMIN_EMAILS.map((email) => ({
      id: `seed_primary_${email}`,
      email,
      fullName: 'Primary Super Admin',
      role: 'primary_super_admin' as PlatformAdminRole,
      isProtected: true,
      isActive: true,
      permissions: { ...FULL_PLATFORM_ADMIN_PERMISSIONS },
      notes: 'الحساب الأساسي المؤسس للمنظومة — محمي من الحذف أو التعديل.',
      appointedByEmail: 'system',
    })),
    ...DELEGATED_SUPER_ADMIN_EMAILS.map((email) => ({
      id: `seed_delegated_${email}`,
      email,
      fullName: 'Delegated Super Admin',
      role: 'super_admin' as PlatformAdminRole,
      isProtected: false,
      isActive: true,
      permissions: { ...FULL_PLATFORM_ADMIN_PERMISSIONS },
      notes: 'سوبر أدمن تحت الأساسي مع كافة صلاحيات المنصة.',
      appointedByEmail: PRIMARY_SUPER_ADMIN_EMAILS[0],
    })),
  ];
}

export function PlatformTeamTab() {
  const {
    lang,
    authEmail,
    isPrimarySuperAdmin,
    isSuperAdmin,
    hasPlatformPermission,
    refreshPlatformAdminProfile,
  } = useApp();
  const isEn = lang === 'en';
  const canManageTeam = isPrimarySuperAdmin || (isSuperAdmin && hasPlatformPermission('platform_team'));

  const [members, setMembers] = useState<PlatformAdminRecord[]>(() => buildInitialSeedMembers());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [migrationMissing, setMigrationMissing] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmRemoveEmail, setConfirmRemoveEmail] = useState<string | null>(null);

  // Form state
  const [editingEmail, setEditingEmail] = useState<string | null>(null);
  const [emailInput, setEmailInput] = useState('');
  const [fullNameInput, setFullNameInput] = useState('');
  const [roleInput, setRoleInput] = useState<Exclude<PlatformAdminRole, 'primary_super_admin'>>('supervisor');
  const [isActiveInput, setIsActiveInput] = useState(true);
  const [notesInput, setNotesInput] = useState('');
  const [permsInput, setPermsInput] = useState<PlatformAdminPermissions>({
    ...DEFAULT_SUPERVISOR_PERMISSIONS,
  });

  const loadMembers = useCallback(async () => {
    if (!supabase) {
      setMigrationMissing(false);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('list_platform_admins');
      if (error) {
        if (error.code === 'PGRST202' || (error.message || '').includes('does not exist')) {
          setMigrationMissing(true);
          setMembers(buildInitialSeedMembers());
        } else {
          setNotice({
            type: 'err',
            text: error.message || (isEn ? 'Failed to load platform team.' : 'تعذر تحميل قائمة فريق المنصة.'),
          });
        }
        return;
      }
      setMigrationMissing(false);
      if (Array.isArray(data)) {
        const mapped: PlatformAdminRecord[] = data.map((raw: Record<string, any>) => ({
          id: String(raw.id || raw.email),
          email: String(raw.email || '').toLowerCase(),
          fullName: String(raw.fullName || ''),
          role: raw.role as PlatformAdminRole,
          isProtected: Boolean(raw.isProtected),
          isActive: Boolean(raw.isActive ?? true),
          permissions:
            raw.permissions && typeof raw.permissions === 'object'
              ? (raw.permissions as PlatformAdminPermissions)
              : {},
          notes: raw.notes ? String(raw.notes) : '',
          appointedByEmail: raw.appointedByEmail ? String(raw.appointedByEmail) : '',
          createdAt: raw.createdAt ? String(raw.createdAt) : undefined,
          updatedAt: raw.updatedAt ? String(raw.updatedAt) : undefined,
        }));
        setMembers(mapped);
      }
    } finally {
      setLoading(false);
    }
  }, [isEn]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  const sortedMembers = useMemo(
    () =>
      [...members].sort(
        (a, b) =>
          (PLATFORM_ADMIN_ROLE_RANK[b.role] || 0) - (PLATFORM_ADMIN_ROLE_RANK[a.role] || 0) ||
          a.email.localeCompare(b.email),
      ),
    [members],
  );

  const counts = useMemo(
    () => ({
      primary: members.filter((m) => m.role === 'primary_super_admin').length,
      super: members.filter((m) => m.role === 'super_admin').length,
      supervisor: members.filter((m) => m.role === 'supervisor').length,
      admin: members.filter((m) => m.role === 'admin').length,
    }),
    [members],
  );

  const sectionPerms = useMemo(
    () => PLATFORM_ADMIN_PERMISSION_META.filter((p) => p.group === 'sections'),
    [],
  );
  const actionPerms = useMemo(
    () => PLATFORM_ADMIN_PERMISSION_META.filter((p) => p.group === 'actions'),
    [],
  );

  const resetForm = () => {
    setEditingEmail(null);
    setEmailInput('');
    setFullNameInput('');
    setRoleInput('supervisor');
    setIsActiveInput(true);
    setNotesInput('');
    setPermsInput({ ...DEFAULT_SUPERVISOR_PERMISSIONS });
  };

  const handleRoleChange = (nextRole: Exclude<PlatformAdminRole, 'primary_super_admin'>) => {
    setRoleInput(nextRole);
    if (nextRole === 'super_admin') {
      setPermsInput({ ...FULL_PLATFORM_ADMIN_PERMISSIONS });
    } else if (nextRole === 'supervisor') {
      setPermsInput({ ...DEFAULT_SUPERVISOR_PERMISSIONS });
    } else {
      setPermsInput({ ...DEFAULT_ADMIN_PERMISSIONS });
    }
  };

  const handleStartEdit = (rec: PlatformAdminRecord) => {
    if (rec.isProtected || rec.role === 'primary_super_admin') return;
    if (rec.role === 'super_admin' && !isPrimarySuperAdmin) return;
    setEditingEmail(rec.email);
    setEmailInput(rec.email);
    setFullNameInput(rec.fullName || '');
    setRoleInput(rec.role === 'super_admin' ? 'super_admin' : rec.role === 'supervisor' ? 'supervisor' : 'admin');
    setIsActiveInput(rec.isActive);
    setNotesInput(rec.notes || '');
    setPermsInput(
      rec.role === 'super_admin'
        ? { ...FULL_PLATFORM_ADMIN_PERMISSIONS }
        : { ...rec.permissions },
    );
    setNotice(null);
  };

  const togglePerm = (key: PlatformAdminPermissionKey) => {
    if (roleInput === 'super_admin') return;
    setPermsInput((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const canModifyMember = (rec: PlatformAdminRecord): boolean => {
    if (!canManageTeam) return false;
    if (rec.isProtected || rec.role === 'primary_super_admin') return false;
    if (rec.role === 'super_admin') return isPrimarySuperAdmin;
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = emailInput.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setNotice({
        type: 'err',
        text: isEn ? 'Please enter a valid email address.' : 'يرجى إدخال بريد إلكتروني صحيح.',
      });
      return;
    }
    if (!canManageTeam) {
      setNotice({
        type: 'err',
        text: isEn ? 'You do not have permission to manage platform admins.' : 'لا تملك صلاحية إدارة فريق المنصة.',
      });
      return;
    }
    if (roleInput === 'super_admin' && !isPrimarySuperAdmin) {
      setNotice({
        type: 'err',
        text: isEn
          ? 'Only the primary super admin can appoint or promote a super admin.'
          : 'السوبر أدمن الأساسي فقط هو من يملك تعيين أو ترقية سوبر أدمن.',
      });
      return;
    }

    const effectivePerms =
      roleInput === 'super_admin' ? { ...FULL_PLATFORM_ADMIN_PERMISSIONS } : { ...permsInput };

    setSaving(true);
    setNotice(null);
    try {
      if (supabase && !migrationMissing) {
        const { error } = await supabase.rpc('upsert_platform_admin', {
          p_email: cleanEmail,
          p_full_name: fullNameInput.trim(),
          p_role: roleInput,
          p_permissions: effectivePerms,
          p_is_active: isActiveInput,
          p_notes: notesInput.trim(),
        });
        if (error) {
          setNotice({
            type: 'err',
            text: error.message || (isEn ? 'Failed to save admin record.' : 'تعذر حفظ بيانات العضو.'),
          });
          return;
        }
        await loadMembers();
        await refreshPlatformAdminProfile();
        setNotice({
          type: 'ok',
          text: isEn
            ? `Saved ${cleanEmail} as ${ROLE_META[roleInput].en}.`
            : `تم حفظ ${cleanEmail} برتبة "${ROLE_META[roleInput].ar}" بنجاح.`,
        });
      } else {
        // Local preview state update until SQL migration 20260105 is applied on live Supabase
        setMembers((prev) => {
          const exists = prev.find((m) => m.email === cleanEmail);
          if (exists && (exists.isProtected || exists.role === 'primary_super_admin')) return prev;
          const nextRec: PlatformAdminRecord = {
            id: exists?.id || `local_${Date.now()}`,
            email: cleanEmail,
            fullName: fullNameInput.trim() || exists?.fullName || cleanEmail.split('@')[0],
            role: roleInput,
            isProtected: false,
            isActive: isActiveInput,
            permissions: effectivePerms,
            notes: notesInput.trim(),
            appointedByEmail: authEmail || PRIMARY_SUPER_ADMIN_EMAILS[0],
          };
          return exists
            ? prev.map((m) => (m.email === cleanEmail ? nextRec : m))
            : [...prev, nextRec];
        });
        setNotice({
          type: 'ok',
          text: isEn
            ? `Updated preview for ${cleanEmail}. Run migration 20260105 to persist on Supabase.`
            : `تم التحديث محلياً في المعاينة لحساب ${cleanEmail}. نفّذ ملف الترحيل 20260105 لحفظه في قاعدة البيانات الحية.`,
        });
      }
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmRemove = async (targetEmail: string) => {
    const rec = members.find((m) => m.email === targetEmail);
    if (!rec || !canModifyMember(rec)) return;
    setSaving(true);
    setNotice(null);
    try {
      if (supabase && !migrationMissing) {
        const { error } = await supabase.rpc('remove_platform_admin', {
          p_email: targetEmail,
        });
        if (error) {
          setNotice({
            type: 'err',
            text: error.message || (isEn ? 'Failed to remove admin.' : 'تعذر إزالة العضو.'),
          });
          return;
        }
        await loadMembers();
        await refreshPlatformAdminProfile();
      } else {
        setMembers((prev) => prev.filter((m) => m.email !== targetEmail));
      }
      if (editingEmail === targetEmail) resetForm();
      setConfirmRemoveEmail(null);
      setNotice({
        type: 'ok',
        text: isEn
          ? `Removed ${targetEmail} from platform team.`
          : `تمت إزالة ${targetEmail} من فريق إدارة المنصة.`,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (rec: PlatformAdminRecord) => {
    if (!canModifyMember(rec)) return;
    setSaving(true);
    setNotice(null);
    try {
      if (supabase && !migrationMissing) {
        const { error } = await supabase.rpc('upsert_platform_admin', {
          p_email: rec.email,
          p_full_name: rec.fullName,
          p_role: rec.role,
          p_permissions: rec.permissions,
          p_is_active: !rec.isActive,
          p_notes: rec.notes || '',
        });
        if (error) {
          setNotice({ type: 'err', text: error.message });
          return;
        }
        await loadMembers();
        await refreshPlatformAdminProfile();
      } else {
        setMembers((prev) =>
          prev.map((m) => (m.email === rec.email ? { ...m, isActive: !m.isActive } : m)),
        );
      }
      setNotice({
        type: 'ok',
        text: isEn
          ? `${rec.email} is now ${!rec.isActive ? 'active' : 'suspended'}.`
          : `تم ${!rec.isActive ? 'تفعيل' : 'إيقاف'} حساب ${rec.email}.`,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Hierarchy Overview Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl border border-[#EA6A10]/40 bg-[#0F2354] text-[#F5EDE0]">
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#FDBA74]">
            <span>{isEn ? 'Primary Super Admins' : 'السوبر أدمن الأساسي'}</span>
            <Lock className="w-3.5 h-3.5 shrink-0" />
          </div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums">{counts.primary}</div>
          <div className="mt-1 text-[10px] text-[#F3EBDD]/75">
            {isEn ? 'Immutable — cannot be removed' : 'محمي — لا يمكن حذفه'}
          </div>
        </div>
        <div className="p-4 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354]">
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-amber-700 dark:text-amber-300">
            <span>{isEn ? 'Delegated Super Admins' : 'سوبر أدمن مُفوَّض'}</span>
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          </div>
          <div className="mt-1 text-2xl font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0] tabular-nums">
            {counts.super}
          </div>
          <div className="mt-1 text-[10px] text-slate-600 dark:text-[#B9AC96]">
            {isEn ? 'Full platform permissions' : 'كامل الصلاحيات تحت الأساسي'}
          </div>
        </div>
        <div className="p-4 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354]">
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-sky-700 dark:text-sky-300">
            <span>{isEn ? 'Supervisors' : 'المشرفون'}</span>
            <UserCog className="w-3.5 h-3.5 shrink-0" />
          </div>
          <div className="mt-1 text-2xl font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0] tabular-nums">
            {counts.supervisor}
          </div>
          <div className="mt-1 text-[10px] text-slate-600 dark:text-[#B9AC96]">
            {isEn ? 'Custom assigned modules' : 'وظائف وصلاحيات مخصصة'}
          </div>
        </div>
        <div className="p-4 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354]">
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-600 dark:text-[#B9AC96]">
            <span>{isEn ? 'Admins' : 'الأدمن العادي'}</span>
            <Users className="w-3.5 h-3.5 shrink-0" />
          </div>
          <div className="mt-1 text-2xl font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0] tabular-nums">
            {counts.admin}
          </div>
          <div className="mt-1 text-[10px] text-slate-600 dark:text-[#B9AC96]">
            {isEn ? 'Scoped section access' : 'دخول للأقسام المحددة فقط'}
          </div>
        </div>
      </div>

      {migrationMissing && (
        <div className="p-4 rounded-2xl border border-amber-500/50 bg-amber-500/10 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-3">
          <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-extrabold">
              {isEn
                ? 'Database migration required to enforce team roles on Supabase'
                : 'مطلوب تشغيل ملف الترحيل على Supabase لتفعيل الحفظ والصلاحيات الحقيقية'}
            </div>
            <p className="text-[11px] opacity-90">
              {isEn
                ? 'Run supabase/migrations/20260105_platform_admin_hierarchy.sql in Supabase SQL Editor. Showing initial preview state (tygosibs@gmail.com as primary, cruch.ropes@gmail.com as delegated super admin).'
                : 'شغّل ملف supabase/migrations/20260105_platform_admin_hierarchy.sql في Supabase SQL Editor. القائمة الحالية تعرض التهيئة الأساسية (tygosibs@gmail.com أساسي و cruch.ropes@gmail.com سوبر أدمن مُفوَّض).'}
            </p>
          </div>
        </div>
      )}

      {notice && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-3 ${
            notice.type === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} className="p-1 opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {confirmRemoveEmail && (
        <div className="p-4 rounded-xl border border-rose-500/50 bg-rose-500/10 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="font-bold text-rose-800 dark:text-rose-200">
            {isEn
              ? `Remove "${confirmRemoveEmail}" from the platform admin team? They will lose admin console access immediately.`
              : `هل تريد إزالة "${confirmRemoveEmail}" من فريق إدارة المنصة؟ سيفقد صلاحية الدخول للوحة فوراً.`}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleConfirmRemove(confirmRemoveEmail)}
              className="px-3.5 py-1.5 rounded-lg bg-rose-600 text-white font-bold hover:bg-rose-700 disabled:opacity-50"
            >
              {isEn ? 'Confirm Remove' : 'تأكيد الإزالة'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmRemoveEmail(null)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] font-semibold"
            >
              {isEn ? 'Cancel' : 'إلغاء'}
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Form: Appoint / Promote / Edit */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="xl:col-span-5 p-5 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-white dark:bg-[#0F2354] space-y-4"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-[#254185]">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#EA6A10]" />
              <h2 className="text-sm font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                {editingEmail
                  ? isEn
                    ? `Edit Role & Permissions`
                    : 'تعديل الرتبة والصلاحيات'
                  : isEn
                    ? 'Appoint / Promote Admin'
                    : 'تعيين أو ترقية عضو في المنصة'}
              </h2>
            </div>
            {editingEmail && (
              <button
                type="button"
                onClick={resetForm}
                className="text-[11px] font-bold text-slate-500 hover:text-[#EA6A10]"
              >
                {isEn ? 'Cancel Edit' : 'إلغاء التعديل'}
              </button>
            )}
          </div>

          {!isPrimarySuperAdmin && (
            <div className="p-3 rounded-xl border border-sky-500/30 bg-sky-500/10 text-[11px] text-sky-900 dark:text-sky-200 font-medium">
              {isEn
                ? 'As a delegated super admin, you have full platform permissions and can manage supervisors & admins below you. Only the primary super admin can appoint or remove super admins.'
                : 'بصفتك سوبر أدمن مُفوَّض، تملك كافة صلاحيات المنصة ويمكنك إدارة المشرفين والأدمن الأقل منك رتبة. تعيين أو إزالة السوبر أدمن متاح للسوبر أدمن الأساسي فقط.'}
            </div>
          )}

          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B9AC96] mb-1">
                {isEn ? 'Email Address' : 'البريد الإلكتروني'}
              </label>
              <input
                type="email"
                required
                dir="ltr"
                disabled={Boolean(editingEmail) || !canManageTeam}
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="name@domain.com"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] font-mono text-slate-900 dark:text-[#F5EDE0] disabled:opacity-60"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B9AC96] mb-1">
                  {isEn ? 'Display Name' : 'الاسم الظاهر'}
                </label>
                <input
                  type="text"
                  disabled={!canManageTeam}
                  value={fullNameInput}
                  onChange={(e) => setFullNameInput(e.target.value)}
                  placeholder={isEn ? 'e.g. Operations Lead' : 'مثال: مدير العمليات'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B9AC96] mb-1">
                  {isEn ? 'Hierarchy Role' : 'الرتبة في التسلسل الهرمي'}
                </label>
                <select
                  disabled={!canManageTeam}
                  value={roleInput}
                  onChange={(e) =>
                    handleRoleChange(e.target.value as Exclude<PlatformAdminRole, 'primary_super_admin'>)
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0] font-bold"
                >
                  {isPrimarySuperAdmin && (
                    <option value="super_admin">
                      {isEn ? 'Delegated Super Admin (Full)' : 'سوبر أدمن مُفوَّض (كامل الصلاحيات)'}
                    </option>
                  )}
                  <option value="supervisor">{isEn ? 'Supervisor' : 'مشرف منصة'}</option>
                  <option value="admin">{isEn ? 'Admin' : 'أدمن عادي'}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B9AC96] mb-1">
                {isEn ? 'Notes / Responsibilities' : 'ملاحظات أو وصف الوظيفة'}
              </label>
              <input
                type="text"
                disabled={!canManageTeam}
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                placeholder={isEn ? 'e.g. Onboarding & venue support' : 'مثال: مسؤول تأسيس ومتابعة المنشآت'}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0]"
              />
            </div>

            <label className="flex items-center gap-2 cursor-pointer select-none pt-1">
              <input
                type="checkbox"
                disabled={!canManageTeam}
                checked={isActiveInput}
                onChange={(e) => setIsActiveInput(e.target.checked)}
                className="w-4 h-4 rounded accent-[#EA6A10]"
              />
              <span className="font-bold text-slate-800 dark:text-[#EDE3D2]">
                {isEn ? 'Account active (can sign in to admin console)' : 'الحساب نشط (مسموح له بالدخول للوحة الإدارة)'}
              </span>
            </label>
          </div>

          {/* Permissions Matrix */}
          <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-[#254185]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                {isEn ? 'Assigned Functions & Permissions' : 'الوظائف والصلاحيات المحددة'}
              </span>
              {roleInput !== 'super_admin' && (
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => setPermsInput({ ...FULL_PLATFORM_ADMIN_PERMISSIONS })}
                    className="px-2 py-1 rounded-lg bg-[#0F2354]/10 dark:bg-white/10 hover:opacity-80"
                  >
                    {isEn ? 'All' : 'الكل'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPermsInput({ ...DEFAULT_SUPERVISOR_PERMISSIONS })}
                    className="px-2 py-1 rounded-lg bg-sky-500/15 text-sky-800 dark:text-sky-300 hover:opacity-80"
                  >
                    {isEn ? 'Supervisor' : 'مشرف'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPermsInput({ ...DEFAULT_ADMIN_PERMISSIONS })}
                    className="px-2 py-1 rounded-lg bg-slate-500/15 text-slate-700 dark:text-slate-300 hover:opacity-80"
                  >
                    {isEn ? 'Admin' : 'أدمن'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPermsInput({ home: true })}
                    className="px-2 py-1 rounded-lg border border-slate-300 dark:border-[#2B4A96] hover:opacity-80"
                  >
                    {isEn ? 'Clear' : 'مسح'}
                  </button>
                </div>
              )}
            </div>

            {roleInput === 'super_admin' ? (
              <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-[11px] font-bold text-amber-800 dark:text-amber-300 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>
                  {isEn
                    ? 'Delegated Super Admin receives ALL permissions automatically while remaining under the Primary Super Admin.'
                    : 'رتبة سوبر أدمن مُفوَّض تحصل تلقائياً على جميع صلاحيات المنصة، وتظل تحت السوبر أدمن الأساسي.'}
                </span>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-[#B9AC96]">
                    {isEn ? 'Console Sections' : 'أقسام لوحة الإدارة'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {sectionPerms.map((p) => {
                      const checked = Boolean(permsInput[p.key]);
                      return (
                        <button
                          key={p.key}
                          type="button"
                          onClick={() => togglePerm(p.key)}
                          className={`px-2.5 py-2 rounded-xl border text-[11px] font-semibold flex items-center justify-between gap-2 text-start transition-colors ${
                            checked
                              ? 'border-[#EA6A10]/60 bg-[#F97316]/10 text-[#0B1E4B] dark:text-[#F5EDE0]'
                              : 'border-slate-200 dark:border-[#254185] bg-slate-50 dark:bg-[#081536]/60 text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          <span className="truncate">{isEn ? p.en : p.ar}</span>
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center shrink-0 ${
                              checked
                                ? 'bg-[#EA6A10] text-white'
                                : 'border border-slate-300 dark:border-[#2B4A96]'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-[#B9AC96]">
                    {isEn ? 'Sensitive Operational Powers' : 'صلاحيات تشغيلية حساسة'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {actionPerms.map((p) => {
                      const checked = Boolean(permsInput[p.key]);
                      return (
                        <button
                          key={p.key}
                          type="button"
                          onClick={() => togglePerm(p.key)}
                          className={`px-2.5 py-2 rounded-xl border text-[11px] font-semibold flex items-center justify-between gap-2 text-start transition-colors ${
                            checked
                              ? 'border-sky-500/50 bg-sky-500/10 text-sky-900 dark:text-sky-200'
                              : 'border-slate-200 dark:border-[#254185] bg-slate-50 dark:bg-[#081536]/60 text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          <span className="truncate">{isEn ? p.en : p.ar}</span>
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center shrink-0 ${
                              checked
                                ? 'bg-sky-600 text-white'
                                : 'border border-slate-300 dark:border-[#2B4A96]'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={saving || !canManageTeam}
            className="w-full py-2.5 px-4 rounded-xl bg-[#0F2354] dark:bg-[#F97316] text-[#F5EDE0] dark:text-[#081536] text-xs font-extrabold hover:opacity-90 disabled:opacity-50 inline-flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>
              {saving
                ? isEn
                  ? 'Saving...'
                  : 'جاري الحفظ...'
                : editingEmail
                  ? isEn
                    ? 'Save Role Changes'
                    : 'حفظ التعديلات'
                  : isEn
                    ? 'Add / Promote to Team'
                    : 'إضافة / ترقية في الفريق'}
            </span>
          </button>
        </form>

        {/* Hierarchy Member Directory */}
        <div className="xl:col-span-7 space-y-3">
          <div className="p-4 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Shield className="w-4 h-4 text-[#EA6A10] shrink-0" />
              <div className="min-w-0">
                <h2 className="text-sm font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                  {isEn ? 'Platform Hierarchy Directory' : 'التسلسل الهرمي لإدارة المنصة'}
                </h2>
                <p className="text-[11px] text-slate-600 dark:text-[#B9AC96]">
                  {isEn
                    ? 'Sorted from highest authority to scoped admins.'
                    : 'مرتّب من أعلى صلاحية (الأساسي) حتى الأدمن المخصص.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadMembers()}
              className="px-3 py-1.5 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#152E6B] text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-85 shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{isEn ? 'Refresh' : 'تحديث'}</span>
            </button>
          </div>

          <div className="space-y-3">
            {sortedMembers.map((rec) => {
              const meta = ROLE_META[rec.role];
              const editable = canModifyMember(rec);
              const enabledCount =
                rec.role === 'primary_super_admin' || rec.role === 'super_admin'
                  ? PLATFORM_ADMIN_PERMISSION_META.length
                  : PLATFORM_ADMIN_PERMISSION_META.filter((p) => Boolean(rec.permissions?.[p.key])).length;

              return (
                <div
                  key={rec.email}
                  className={`p-4 rounded-2xl border bg-white dark:bg-[#0F2354] space-y-3 ${
                    rec.isProtected || rec.role === 'primary_super_admin'
                      ? 'border-[#EA6A10]/60 shadow-sm'
                      : rec.isActive
                        ? 'border-[#DDD0B8] dark:border-[#254185]'
                        : 'border-rose-400/40 opacity-75'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                          {rec.fullName || rec.email.split('@')[0]}
                        </span>
                        <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-extrabold ${meta.accent}`}>
                          {isEn ? meta.en : meta.ar}
                        </span>
                        {rec.isProtected && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#EA6A10]">
                            <Lock className="w-3 h-3" />
                            <span>{isEn ? 'Protected' : 'محمي'}</span>
                          </span>
                        )}
                        {!rec.isActive && (
                          <span className="px-2 py-0.5 rounded-lg bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[10px] font-extrabold">
                            {isEn ? 'Suspended' : 'موقوف'}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-mono text-slate-600 dark:text-[#FDBA74]" dir="ltr">
                        {rec.email}
                      </div>
                      {rec.notes && (
                        <p className="text-[11px] text-slate-500 dark:text-[#B9AC96]">{rec.notes}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {editable ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleStartEdit(rec)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#152E6B] text-[11px] font-bold hover:border-[#EA6A10] inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>{isEn ? 'Edit' : 'تعديل'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleToggleActive(rec)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] text-[11px] font-bold hover:opacity-80"
                          >
                            {rec.isActive ? (isEn ? 'Suspend' : 'إيقاف') : isEn ? 'Activate' : 'تفعيل'}
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => setConfirmRemoveEmail(rec.email)}
                            className="px-2.5 py-1.5 rounded-lg border border-rose-400/50 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-[11px] font-bold hover:bg-rose-500/20 inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>{isEn ? 'Remove' : 'إزالة'}</span>
                          </button>
                        </>
                      ) : (
                        <span className="text-[11px] font-bold text-slate-400 dark:text-[#B9AC96] inline-flex items-center gap-1 px-2 py-1">
                          <Lock className="w-3 h-3" />
                          <span>
                            {rec.isProtected
                              ? isEn
                                ? 'Cannot be removed'
                                : 'غير قابل للإزالة'
                              : isEn
                                ? 'Primary admin only'
                                : 'يديره الأساسي فقط'}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-[#254185] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold text-slate-600 dark:text-[#B9AC96]">
                      {isEn
                        ? `Permissions: ${enabledCount} / ${PLATFORM_ADMIN_PERMISSION_META.length}`
                        : `الصلاحيات المفعّلة: ${enabledCount} من ${PLATFORM_ADMIN_PERMISSION_META.length}`}
                    </span>
                    {rec.appointedByEmail && (
                      <span className="text-[10px] font-mono text-slate-500 dark:text-[#B9AC96]" dir="ltr">
                        by: {rec.appointedByEmail}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
