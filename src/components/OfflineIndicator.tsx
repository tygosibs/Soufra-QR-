import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

interface OfflineIndicatorProps {
  isEn?: boolean;
}

export function OfflineIndicator({ isEn = false }: OfflineIndicatorProps) {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 start-4 z-50 px-3.5 py-2 rounded-xl border border-[#EA6A10]/40 bg-[#0F2354] text-[#F5EDE0] shadow-xl flex items-center gap-2 text-xs font-bold no-print">
      <WifiOff className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
      <span>
        {isEn
          ? 'Offline mode — showing saved data until connection returns.'
          : 'أنت غير متصل بالإنترنت — يتم عرض البيانات المحفوظة لحين عودة الشبكة.'}
      </span>
    </div>
  );
}
