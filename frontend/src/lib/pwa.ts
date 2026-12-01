export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type PlatformInstallMode =
  | 'standalone'
  | 'ios-in-app'
  | 'ios-safari'
  | 'android-or-desktop'
  | 'unsupported';

export function detectInstallMode(): PlatformInstallMode {
  if (typeof window === 'undefined') return 'unsupported';

  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  if (isStandalone) return 'standalone';

  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIos) {
    const isInApp = /FBAN|FBAV|Instagram|Line|Zalo|MicroMessenger/i.test(ua);
    if (isInApp) return 'ios-in-app';
    return 'ios-safari';
  }

  return 'android-or-desktop';
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function withTimeout<T>(promise: Promise<T>, ms: number, timeoutMessage: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(timeoutMessage)), ms);
    promise.then(
      (val) => {
        window.clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export function isMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return (
    /Android|iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function extractJoinCode(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let val = raw.trim();
  try {
    val = decodeURIComponent(val).trim();
  } catch {
    // keep raw trimmed value
  }
  if (val.toLowerCase().startsWith('web+pulseplan://')) {
    val = val.slice('web+pulseplan://'.length).replace(/^\/+/, '');
    if (val.toLowerCase().startsWith('join/')) {
      val = val.slice('join/'.length);
    } else if (val.toLowerCase().startsWith('join?code=')) {
      val = val.slice('join?code='.length);
    } else if (val.toLowerCase() === 'open') {
      return null;
    }
    val = val.replace(/^\/+|\/+$/g, '');
  }
  return /^[A-Za-z0-9_-]{3,80}$/.test(val) ? val : null;
}

export function buildAppLaunchUrl(joinCode?: string | null): string {
  return joinCode
    ? `web+pulseplan://join/${encodeURIComponent(joinCode)}`
    : 'web+pulseplan://open';
}

export function syncManifestLink(joinCode: string | null, force = false): void {
  if (typeof document === 'undefined') return;
  const link = document.querySelector('link[rel="manifest"]') as HTMLLinkElement | null;
  if (!link) return;
  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIos && joinCode) {
    const o = window.location.origin;
    const manifest = {
      id: '/',
      name: 'PulsePlan Scheduler',
      short_name: 'PulsePlan',
      description: 'Frictionless shared event scheduling with instant Web Push reminders',
      start_url: `${o}/?join=${encodeURIComponent(joinCode)}`,
      scope: `${o}/`,
      display: 'standalone',
      background_color: '#131317',
      theme_color: '#131317',
      icons: [
        { src: `${o}/icon-192.png`, type: 'image/png', sizes: '192x192', purpose: 'any' },
        { src: `${o}/icon-512.png`, type: 'image/png', sizes: '512x512', purpose: 'any' },
        { src: `${o}/icon-512.png`, type: 'image/png', sizes: '512x512', purpose: 'maskable' },
      ],
    };
    const nextHref = `data:application/manifest+json;charset=utf-8,${encodeURIComponent(JSON.stringify(manifest))}`;
    if (link.getAttribute('href') !== nextHref) {
      link.setAttribute('href', nextHref);
    }
    return;
  }
  const nextHref = joinCode
    ? `/manifest.json?join=${encodeURIComponent(joinCode)}${force ? '&sw=1' : ''}`
    : '/manifest.json';
  if (force || link.getAttribute('href') !== nextHref) {
    link.setAttribute('href', nextHref);
  }
}

export async function checkInstalledRelatedApps(): Promise<boolean> {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & {
    getInstalledRelatedApps?: () => Promise<Array<{ platform?: string; url?: string }>>;
  };
  if (typeof nav.getInstalledRelatedApps !== 'function') return false;
  try {
    const apps = await withTimeout(nav.getInstalledRelatedApps(), 1500, 'Timed out checking installed apps');
    return Array.isArray(apps) && apps.length > 0;
  } catch {
    return false;
  }
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration('/');
    if (existing?.active?.state === 'activated') {
      // Trigger update check non-blocking without delaying cold-start push detection.
      void existing.update().catch(() => {});
      return existing;
    }
    await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    return await withTimeout(
      navigator.serviceWorker.ready,
      8000,
      'Service Worker did not activate in time. Reload the page and try again.',
    );
  } catch (err) {
    console.warn('[PWA] ServiceWorker registration failed:', err);
    return null;
  }
}
