import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellRing, Check, MessageSquare, RefreshCw, Volume2, Wifi, WifiOff, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  installGlobalAlertAudioUnlocker,
  isAlertAudioUnlocked,
  onAudioUnlockChange,
  playLoudOperationalAlert,
  playTestAlertSound,
  triggerSystemPushNotification,
  unlockAlertAudioAndPermissions,
} from '../lib/alertSound';
import { OperationalNotification, StaffRole } from '../types/soufra';
import { TelegramPairingQuickButton } from './dashboard/TelegramPairingQuickButton';

const TeamChatWorkspace = lazy(() =>
  import('./tygos/TeamChatWorkspace').then((m) => ({ default: m.TeamChatWorkspace })),
);

interface NotificationCenterBarProps {
  actorRole: StaffRole | 'superadmin';
  actorKey: string;
  allowedStations?: string[];
  assignedHallIds?: string[];
  assignedTableNumbers?: string[];
}

export function NotificationCenterBar({
  actorRole,
  actorKey,
  allowedStations = [],
  assignedHallIds,
  assignedTableNumbers,
}: NotificationCenterBarProps) {
  const {
    lang,
    activeRestaurant,
    notifications,
    dismissNotification,
    clearAllNotificationsForActor,
    isOnline,
    pendingSyncCount,
    forceSyncNow,
  } = useApp();
  const isEn = lang === 'en';
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(() => isAlertAudioUnlocked());
  const [syncingNow, setSyncingNow] = useState(false);
  const [chatDrawerOpen, setChatDrawerOpen] = useState(false);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);

  useEffect(() => {
    seenIdsRef.current.clear();
    initializedRef.current = false;
  }, [activeRestaurant.id]);

  const scopedNotifications = useMemo<OperationalNotification[]>(() => {
    const stationSet = new Set(allowedStations.map((s) => s.toLowerCase()));
    const hallSet =
      assignedHallIds && assignedHallIds.length > 0
        ? new Set(assignedHallIds.map((h) => h.toLowerCase()))
        : null;
    const tableSet =
      assignedTableNumbers && assignedTableNumbers.length > 0
        ? new Set(assignedTableNumbers.map((t) => t.trim().toLowerCase()))
        : null;

    return notifications.filter((n) => {
      if (n.dismissedByIds?.includes(actorKey)) return false;

      // Kitchen / Prep stations only receive notifications targeting their stations
      if (
        actorRole === 'kitchen' ||
        actorRole === 'bar' ||
        actorRole === 'pastry' ||
        actorRole === 'station_staff'
      ) {
        if (!n.targetRoles.includes(actorRole) && !n.targetRoles.includes('station_staff')) {
          return false;
        }
        if (n.targetStations && n.targetStations.length > 0 && stationSet.size > 0) {
          return n.targetStations.some((st) => stationSet.has(st.toLowerCase()));
        }
        return true;
      }

      // Check role targeting (Owner / GM / SuperAdmin see operational overrides cleanly)
      const isExecutive =
        actorRole === 'superadmin' || actorRole === 'owner' || actorRole === 'general_manager';
      if (!isExecutive && !n.targetRoles.includes(actorRole)) {
        return false;
      }

      // Captain scope: filter by assigned hall or assigned tables when present
      if (actorRole === 'captain') {
        if (
          n.targetHallIds &&
          n.targetHallIds.length > 0 &&
          hallSet &&
          !hallSet.has('all') &&
          !n.targetHallIds.some((hid) => hallSet.has(hid.toLowerCase()))
        ) {
          return false;
        }
        if (
          n.targetTableNumbers &&
          n.targetTableNumbers.length > 0 &&
          tableSet &&
          !n.targetTableNumbers.some((t) => tableSet.has(t.trim().toLowerCase()))
        ) {
          return false;
        }
      }

      return true;
    });
  }, [notifications, actorKey, actorRole, allowedStations, assignedHallIds, assignedTableNumbers]);

  useEffect(() => {
    installGlobalAlertAudioUnlocker();
    return onAudioUnlockChange(setAudioUnlocked);
  }, []);

  // Play loud chime + system push notification whenever a NEW unseen notification arrives
  useEffect(() => {
    if (!initializedRef.current) {
      const nowMs = Date.now();
      let recentUrgent: OperationalNotification | null = null;
      for (const n of scopedNotifications) {
        seenIdsRef.current.add(n.id);
        const ageMs = nowMs - Date.parse(n.createdAt || '');
        if (
          !recentUrgent &&
          Number.isFinite(ageMs) &&
          ageMs >= -5000 &&
          ageMs < 45000 &&
          (n.severity === 'urgent' || n.severity === 'warning')
        ) {
          recentUrgent = n;
        }
      }
      initializedRef.current = true;
      if (recentUrgent) {
        void playLoudOperationalAlert(recentUrgent.severity);
        triggerSystemPushNotification(
          isEn ? recentUrgent.titleEn : recentUrgent.titleAr,
          isEn ? recentUrgent.bodyEn : recentUrgent.bodyAr,
          recentUrgent.id,
        );
      }
      return;
    }

    const unseen = scopedNotifications.filter((n) => !seenIdsRef.current.has(n.id));
    if (unseen.length > 0) {
      for (const n of unseen) {
        seenIdsRef.current.add(n.id);
      }
      const latest = unseen[0];
      void playLoudOperationalAlert(latest.severity);
      triggerSystemPushNotification(
        isEn ? latest.titleEn : latest.titleAr,
        isEn ? latest.bodyEn : latest.bodyAr,
        latest.id,
      );
    }
  }, [scopedNotifications, isEn]);

  const handleEnableSound = async () => {
    const res = await unlockAlertAudioAndPermissions();
    setAudioUnlocked(res.audioOk);
    if (res.audioOk) {
      void playLoudOperationalAlert('info');
    }
  };

  const handleManualSync = async () => {
    setSyncingNow(true);
    try {
      await forceSyncNow();
    } finally {
      setSyncingNow(false);
    }
  };

  const severityStyles = (severity: OperationalNotification['severity']) => {
    if (severity === 'urgent') {
      return 'border-rose-500/50 bg-rose-500/10 text-rose-800 dark:text-rose-200';
    }
    if (severity === 'warning') {
      return 'border-amber-500/50 bg-amber-500/10 text-amber-900 dark:text-amber-200';
    }
    return 'border-sky-500/40 bg-sky-500/10 text-sky-900 dark:text-sky-200';
  };

  return (
    <div className="space-y-2.5">
      {/* Compact Status + Sound Unlock + Team Chat + Shift Telegram Strip */}
      <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 font-bold ${
              isOnline
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            <span>
              {isOnline
                ? isEn
                  ? 'Live Cloud Sync'
                  : 'متصل سحابياً لحظياً'
                : isEn
                  ? 'Offline Queue Active'
                  : 'وضع أوفلاين (يتم الحفظ محلياً)'}
            </span>
          </span>

          {pendingSyncCount > 0 && (
            <button
              type="button"
              disabled={!isOnline || syncingNow}
              onClick={handleManualSync}
              className="px-2.5 py-1 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${syncingNow ? 'animate-spin' : ''}`} />
              <span className="tabular-nums">
                {isEn
                  ? `Sync Pending (${pendingSyncCount})`
                  : `مزامنة معلقة (${pendingSyncCount})`}
              </span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setChatDrawerOpen(true)}
            className="px-2.5 py-1.5 rounded-lg border border-[#0E2356]/25 dark:border-amber-500/40 bg-[#0E2356]/5 dark:bg-amber-500/10 text-[#0E2356] dark:text-amber-300 font-bold hover:opacity-90 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{isEn ? 'Team Chat' : 'شات الفريق'}</span>
          </button>

          <TelegramPairingQuickButton />

          {!audioUnlocked ? (
            <button
              type="button"
              onClick={handleEnableSound}
              className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold hover:opacity-90 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{isEn ? 'Enable Loud Alert Sound' : 'تفعيل صوت التنبيهات العالي'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void playTestAlertSound()}
              title={isEn ? 'Test Alert Chime' : 'اضغط لاختبار صوت التنبيه'}
              className="px-2.5 py-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-emerald-500/20 whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{isEn ? 'Sound Active (Test)' : 'الصوت مفعّل (اختبار)'}</span>
            </button>
          )}

          {scopedNotifications.length > 0 && (
            <button
              type="button"
              onClick={() => clearAllNotificationsForActor(actorKey)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold whitespace-nowrap"
            >
              {isEn ? 'Clear All' : 'مسح الكل'}
            </button>
          )}
        </div>
      </div>

      {/* Staff Portal Slide-Over Branch Team Chat Drawer */}
      {chatDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
          onClick={() => setChatDrawerOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl relative"
          >
            <button
              type="button"
              onClick={() => setChatDrawerOpen(false)}
              aria-label={isEn ? 'Close Team Chat' : 'إغلاق شات الفريق'}
              className="absolute top-2.5 end-2.5 z-20 p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 shadow-sm"
            >
              <X className="w-4 h-4" />
            </button>
            <Suspense
              fallback={
                <div className="p-10 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-xs font-bold">
                  {isEn ? 'Opening branch team chat...' : 'جاري فتح شات فريق الفرع...'}
                </div>
              }
            >
              <TeamChatWorkspace compact />
            </Suspense>
          </div>
        </div>
      )}

      {/* Live Role-Scoped Operational Alerts */}
      {scopedNotifications.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {scopedNotifications.slice(0, 6).map((n) => (
            <div
              key={n.id}
              className={`p-3 rounded-xl border flex items-start justify-between gap-3 text-xs ${severityStyles(
                n.severity,
              )}`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                {n.severity === 'urgent' ? (
                  <BellRing className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <Bell className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0 space-y-0.5">
                  <div className="font-extrabold truncate">
                    {isEn ? n.titleEn : n.titleAr}
                  </div>
                  <div className="text-[11px] opacity-90 leading-snug">
                    {isEn ? n.bodyEn : n.bodyAr}
                  </div>
                  <div className="text-[10px] opacity-70 font-mono tabular-nums" dir="ltr">
                    {new Date(n.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => dismissNotification(n.id, actorKey)}
                title={isEn ? 'Dismiss' : 'إخفاء التنبيه'}
                aria-label={isEn ? 'Dismiss' : 'إخفاء'}
                className="p-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
