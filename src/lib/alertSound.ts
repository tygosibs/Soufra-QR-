// Dual-engine loud Web Audio + PCM WAV Audio fallback + queued unlock + vibration + browser push notifications

type AlertSeverity = 'info' | 'warning' | 'urgent';

let sharedAudioCtx: AudioContext | null = null;
let audioUnlocked = false;
let globalUnlockerInstalled = false;
let pendingAlertSeverity: AlertSeverity | null = null;
const unlockListeners = new Set<(unlocked: boolean) => void>();
const wavCache: Partial<Record<AlertSeverity, string>> = {};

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

function buildChimeWavDataUrl(severity: AlertSeverity): string {
  const existing = wavCache[severity];
  if (existing) return existing;

  const sampleRate = 16000;
  const freqs =
    severity === 'urgent'
      ? [880, 1174.66, 880, 1318.51, 1567.98]
      : severity === 'warning'
        ? [783.99, 987.77, 1174.66]
        : [659.25, 880];
  const noteSec = severity === 'urgent' ? 0.13 : 0.14;
  const samplesPerNote = Math.floor(sampleRate * noteSec);
  const totalSamples = samplesPerNote * freqs.length;
  const buffer = new ArrayBuffer(44 + totalSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + totalSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, totalSamples * 2, true);

  let offset = 44;
  for (let n = 0; n < freqs.length; n++) {
    const freq = freqs[n];
    for (let i = 0; i < samplesPerNote; i++) {
      const t = i / sampleRate;
      const env = Math.min(1, i / (sampleRate * 0.012)) * Math.exp(-3.6 * (i / samplesPerNote));
      const wave =
        severity === 'urgent'
          ? 0.72 * Math.sin(2 * Math.PI * freq * t) + 0.25 * Math.sin(4 * Math.PI * freq * t)
          : Math.sin(2 * Math.PI * freq * t);
      const sample = Math.max(-1, Math.min(1, wave * env * 0.85));
      view.setInt16(offset, Math.round(sample * 32767), true);
      offset += 2;
    }
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const url = `data:audio/wav;base64,${btoa(binary)}`;
  wavCache[severity] = url;
  return url;
}

async function playWavFallback(severity: AlertSeverity): Promise<boolean> {
  if (typeof Audio === 'undefined') return false;
  try {
    const audio = new Audio(buildChimeWavDataUrl(severity));
    audio.volume = severity === 'urgent' ? 1 : 0.85;
    await audio.play();
    notifyUnlockChange(true);
    return true;
  } catch {
    return false;
  }
}

export function installGlobalAlertAudioUnlocker(): void {
  if (typeof window === 'undefined' || globalUnlockerInstalled) return;
  globalUnlockerInstalled = true;

  const trySilentUnlock = async () => {
    try {
      const ctx = getAudioContext();
      if (ctx) {
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }
        if (ctx.state === 'running') {
          notifyUnlockChange(true);
          window.removeEventListener('pointerdown', handler, true);
          window.removeEventListener('keydown', handler, true);
          window.removeEventListener('touchstart', handler, true);
          if (pendingAlertSeverity) {
            const queued = pendingAlertSeverity;
            pendingAlertSeverity = null;
            void playLoudOperationalAlert(queued);
          }
        }
      } else {
        notifyUnlockChange(true);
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

  if (!audioOk) {
    audioOk = await playWavFallback('info');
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
  severity: AlertSeverity = 'urgent',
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

  let webAudioPlayed = false;
  try {
    const ctx = getAudioContext();
    if (ctx) {
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      if (ctx.state === 'running') {
        if (!audioUnlocked) notifyUnlockChange(true);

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
          gain.gain.exponentialRampToValueAtTime(severity === 'urgent' ? 0.72 : 0.5, startAt + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, startAt + stepDuration + 0.12);

          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(startAt);
          osc.stop(startAt + stepDuration + 0.14);
        });
        webAudioPlayed = true;
      }
    }
  } catch {
    webAudioPlayed = false;
  }

  if (!webAudioPlayed) {
    const wavOk = await playWavFallback(severity);
    if (!wavOk) {
      pendingAlertSeverity = severity;
    }
  }
}

export async function playTestAlertSound(): Promise<void> {
  await unlockAlertAudioAndPermissions();
  await playLoudOperationalAlert('urgent');
}

let lastTactileClickMs = 0;

/**
 * Plays a lightweight, crisp micro-click tone via shared WebAudio without blocking UI
 * or overlapping operational alert sirens.
 */
export function playTactileClickSound(variant: 'tap' | 'pos_add' | 'confirm' = 'tap'): void {
  if (typeof window === 'undefined') return;
  const nowMs = Date.now();
  const minGap = variant === 'pos_add' ? 35 : 55;
  if (nowMs - lastTactileClickMs < minGap) return;
  lastTactileClickMs = nowMs;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
      if (ctx.state === 'suspended') return;
    }

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (variant === 'pos_add') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(660, t);
      osc.frequency.exponentialRampToValueAtTime(990, t + 0.038);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.085, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.052);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.056);
    } else if (variant === 'confirm') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(780, t + 0.045);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.075, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.064);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(540, t);
      osc.frequency.exponentialRampToValueAtTime(340, t + 0.022);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.045, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.028);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.032);
    }
  } catch {
    // Ignore locked audio context gracefully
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

