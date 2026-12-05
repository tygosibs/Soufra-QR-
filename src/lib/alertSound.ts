// Loud synthesized Web Audio chime + device vibration + browser push notifications

let sharedAudioCtx: AudioContext | null = null;
let audioUnlocked = false;
let globalUnlockerInstalled = false;
const unlockListeners = new Set<(unlocked: boolean) => void>();

function notifyUnlockChange(unlocked: boolean) {
  audioUnlocked = unlocked;
  for (const cb of unlockListeners) {
    try {
      cb(unlocked);
    } catch {
      // ignore listener errors
    }
  }
}

export function onAudioUnlockChange(cb: (unlocked: boolean) => void): () => void {
  unlockListeners.add(cb);
  cb(isAlertAudioUnlocked());
  return () => {
    unlockListeners.delete(cb);
  };
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

export function installGlobalAlertAudioUnlocker(): void {
  if (typeof window === 'undefined' || globalUnlockerInstalled) return;
  globalUnlockerInstalled = true;

  const trySilentUnlock = async () => {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (ctx.state === 'running') {
        notifyUnlockChange(true);
        window.removeEventListener('pointerdown', handler, true);
        window.removeEventListener('keydown', handler, true);
        window.removeEventListener('touchstart', handler, true);
      }
    } catch {
      // keep listeners until browser permits audio resume on user gesture
    }
  };

  const handler = () => {
    void trySilentUnlock();
  };

  window.addEventListener('pointerdown', handler, { capture: true, passive: true });
  window.addEventListener('keydown', handler, { capture: true, passive: true });
  window.addEventListener('touchstart', handler, { capture: true, passive: true });
}

export async function unlockAlertAudioAndPermissions(): Promise<{
  audioOk: boolean;
  notificationPermission: NotificationPermission | 'unsupported';
}> {
  let audioOk = false;
  try {
    const ctx = getAudioContext();
    if (ctx) {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      // Subtle 1ms silent pulse to unlock iOS/Android Safari/Chrome WebAudio
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.02);
      notifyUnlockChange(true);
      audioOk = true;
    }
  } catch {
    audioOk = false;
  }

  let notificationPermission: NotificationPermission | 'unsupported' = 'unsupported';
  if (typeof window !== 'undefined' && 'Notification' in window) {
    notificationPermission = Notification.permission;
    if (Notification.permission === 'default') {
      try {
        notificationPermission = await Notification.requestPermission();
      } catch {
        notificationPermission = Notification.permission;
      }
    }
  }

  return { audioOk, notificationPermission };
}

export function isAlertAudioUnlocked(): boolean {
  return audioUnlocked || sharedAudioCtx?.state === 'running';
}

export async function playLoudOperationalAlert(
  severity: 'info' | 'warning' | 'urgent' = 'urgent',
): Promise<void> {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      if (severity === 'urgent') {
        navigator.vibrate([300, 100, 300, 100, 420]);
      } else if (severity === 'warning') {
        navigator.vibrate([220, 80, 220]);
      } else {
        navigator.vibrate([150]);
      }
    } catch {
      // ignore vibration errors on unsupported desktops
    }
  }

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }
    if (ctx.state === 'running' && !audioUnlocked) {
      notifyUnlockChange(true);
    }

    const now = ctx.currentTime;
    const notes =
      severity === 'urgent'
        ? [880, 1174.66, 880, 1318.51, 1567.98]
        : severity === 'warning'
          ? [783.99, 987.77, 1174.66]
          : [659.25, 880];

    const stepDuration = severity === 'urgent' ? 0.14 : 0.16;

    notes.forEach((freq, idx) => {
      const startAt = now + idx * stepDuration;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = severity === 'urgent' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, startAt);

      gain.gain.setValueAtTime(0.001, startAt);
      gain.gain.exponentialRampToValueAtTime(severity === 'urgent' ? 0.65 : 0.45, startAt + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + stepDuration + 0.12);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + stepDuration + 0.14);
    });
  } catch {
    // ignore Web Audio failure if blocked prior to gesture
  }
}

export function triggerSystemPushNotification(title: string, body: string, tag?: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    const notif = new Notification(title, {
      body,
      tag: tag || `soufra-${Date.now()}`,
      requireInteraction: false,
      silent: false,
    });
    window.setTimeout(() => notif.close(), 8000);
  } catch {
    // ignore Notification constructor error in restricted iframes
  }
}
