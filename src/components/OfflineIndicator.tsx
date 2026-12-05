import { useEffect, useState } from 'react';
import { Wifi, WifiOff } from 'lucide-react';

interface OfflineIndicatorProps {
  isEn?: boolean;
}

export function OfflineIndicator({ isEn = false }: OfflineIndicatorProps) {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [showReconnected, setShowReconnected] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setShowReconnected(true);
      window.setTimeout(() => setShowReconnected(false), 3200);
    };
    const handleOffline = () => {
      setIsOnline(false);
      setShowReconnected(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline && !showReconnected) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-4 start-4 z-50 px-3.5 py-2 rounded-xl shadow-lg border text-xs font-extrabold inline-flex items-center gap-2 transition-all no-print ${
        isOnline
          ? 'bg-emerald-600 text-white border-emerald-500'
          : 'bg-amber-500 text-slate-950 border-amber-400'
      }`}
    >
      {isOnline ? <Wifi className="w-4 h-4 shrink-0" /> : <WifiOff className="w-4 h-4 shrink-0" />}
      <span>
        {isOnline
          ? isEn
            ? 'Back Online — Syncing Live Orders'
            : 'عاد الاتصال — جاري مزامنة الطلبات'
          : isEn
            ? 'Offline Mode — Orders Queued Safely'
            : 'وضع أوفلاين — يتم حفظ العمليات محلياً لحين عودة الإنترنت'}
      </span>
    </div>
  );
}
