import { useCallback, useEffect, useRef, useState } from 'react';
import { APP_DISTRIBUTION } from '../lib/appDistribution';

export interface PWAUpdateState {
  updateAvailable: boolean;
  checking: boolean;
  updating: boolean;
  remoteVersion: string | null;
  lastCheckedAt: number | null;
  checkForUpdate: () => Promise<boolean>;
  applyUpdate: () => Promise<void>;
}

const CHECK_INTERVAL_MS = 30 * 60 * 1000;

export function usePWAUpdate(): PWAUpdateState {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [checking, setChecking] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [remoteVersion, setRemoteVersion] = useState<string | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<number | null>(null);
  const updateSwRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    // Register service worker in production builds only (avoids caching issues inside dev preview)
    if (!import.meta.env.PROD) return;

    let cancelled = false;
    let intervalId: number | undefined;

    void (async () => {
      try {
        const mod = await import('virtual:pwa-register');
        if (cancelled) return;
        const updateSW = mod.registerSW({
          immediate: true,
          onNeedRefresh() {
            if (!cancelled) setUpdateAvailable(true);
          },
          onRegisteredSW(_swUrl, registration) {
            if (!registration || cancelled) return;
            registrationRef.current = registration;
            intervalId = window.setInterval(() => {
              if (navigator.onLine) {
                void registration.update().catch(() => {});
              }
            }, CHECK_INTERVAL_MS);
          },
          onRegisterError() {
            // Keep app running normally if SW registration fails in restricted WebViews
          },
        });
        updateSwRef.current = updateSW;
      } catch {
        // Fallback when virtual:pwa-register is unavailable
      }
    })();

    return () => {
      cancelled = true;
      if (intervalId) window.clearInterval(intervalId);
    };
  }, []);

  const checkForUpdate = useCallback(async (): Promise<boolean> => {
    if (typeof window === 'undefined' || checking) return updateAvailable;
    setChecking(true);
    let found = updateAvailable;
    try {
      // 1) Ask Service Worker to check for an updated bundle
      if (registrationRef.current) {
        await registrationRef.current.update().catch(() => {});
        if (registrationRef.current.waiting) {
          found = true;
          setUpdateAvailable(true);
        }
      }

      // 2) Cross-check lightweight static /version.json (works in desktop/mobile shells too)
      const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { version?: string };
        if (data?.version && data.version !== APP_DISTRIBUTION.version) {
          setRemoteVersion(data.version);
          found = true;
          setUpdateAvailable(true);
        } else if (data?.version) {
          setRemoteVersion(data.version);
        }
      }
      setLastCheckedAt(Date.now());
    } catch {
      // Offline or transient network error — keep current session intact
    } finally {
      setChecking(false);
    }
    return found;
  }, [checking, updateAvailable]);

  // Also check silently when the user returns to the app window/tab
  useEffect(() => {
    if (typeof window === 'undefined' || !import.meta.env.PROD) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void checkForUpdate();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [checkForUpdate]);

  const applyUpdate = useCallback(async () => {
    setUpdating(true);
    try {
      if (updateSwRef.current) {
        await updateSwRef.current(true);
        return;
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      window.location.reload();
    } catch {
      window.location.reload();
    }
  }, []);

  return {
    updateAvailable,
    checking,
    updating,
    remoteVersion,
    lastCheckedAt,
    checkForUpdate,
    applyUpdate,
  };
}
