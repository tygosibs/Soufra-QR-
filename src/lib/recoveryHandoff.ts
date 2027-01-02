export const RECOVERY_URL_STORAGE_KEY = 'tygos_recovery_url';

function safePathname(rawHref: string): string {
  try {
    const parsed = new URL(rawHref);
    return parsed.pathname.replace(/\/+$/, '').toLowerCase() || '/';
  } catch {
    return '';
  }
}

export function isResetPasswordPath(pathname?: string): boolean {
  const path = (
    pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '')
  )
    .replace(/\/+$/, '')
    .toLowerCase();
  return path === '/reset-password';
}

export function hasRecoveryTokensInHref(href: string): boolean {
  return /(?:[?#&])(?:access_token|code|error)=/i.test(href);
}

function isOAuthFlowInProgress(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(window.localStorage.getItem('soufra_oauth_intent'));
  } catch {
    return false;
  }
}

export function isRecoveryHref(href: string): boolean {
  if (!href || !hasRecoveryTokensInHref(href)) return false;
  if (isResetPasswordPath(safePathname(href))) return true;
  if (/(?:[?#&])type=recovery(?:&|$)/i.test(href)) return true;
  if (/(?:[?#&])error_code=otp_expired(?:&|$)/i.test(href)) return true;
  return !isOAuthFlowInProgress();
}

export function captureRecoveryUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const href = window.location.href;
  try {
    if (isRecoveryHref(href)) {
      window.sessionStorage.setItem(RECOVERY_URL_STORAGE_KEY, href);
      return href;
    }
    return window.sessionStorage.getItem(RECOVERY_URL_STORAGE_KEY);
  } catch {
    return isRecoveryHref(href) ? href : null;
  }
}

export function getStoredRecoveryUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(RECOVERY_URL_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function clearStoredRecoveryUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(RECOVERY_URL_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function hasPendingRecoveryUrl(): boolean {
  if (typeof window === 'undefined') return false;
  if (isRecoveryHref(window.location.href)) return true;
  return Boolean(getStoredRecoveryUrl());
}

export function isRecoveryHandoffActive(): boolean {
  if (typeof window === 'undefined') return false;
  return isResetPasswordPath() || hasPendingRecoveryUrl();
}

// Run immediately at module import time — before App, Router, or Supabase client init
captureRecoveryUrl();
