import { createSignal, untrack } from 'solid-js';
import { getStoredToken } from '@/api/client';
import {
  fetchVapidPublicKey,
  postPublicPushSubscribe,
  postPushSubscribe,
  postPushUnsubscribe,
  postTestPush,
} from '@/api/notifications';
import {
  checkInstalledRelatedApps,
  detectInstallMode,
  registerServiceWorker,
  urlBase64ToUint8Array,
  withTimeout,
  type BeforeInstallPromptEvent,
  type PlatformInstallMode,
} from '@/lib/pwa';
import type { EntityStatus } from '@/models/schedule';

const PUSH_OPTED_IN_KEY = 'pulseplan_push_opted_in';
const PUSH_DEFERRED_KEY = 'pulseplan_push_deferred';

function readFlag(key: string): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeFlag(key: string, on: boolean): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (on) localStorage.setItem(key, '1');
    else localStorage.removeItem(key);
  } catch {}
}

const [status, setStatus] = createSignal<EntityStatus>('idle');
const [permission, setPermission] = createSignal<NotificationPermission>(
  typeof Notification !== 'undefined' ? Notification.permission : 'default',
);
const [installMode, setInstallMode] = createSignal<PlatformInstallMode>(detectInstallMode());
const [deferredPrompt, setDeferredPrompt] = createSignal<BeforeInstallPromptEvent | null>(null);
const [appInstalledInTab, setAppInstalledInTab] = createSignal(false);
const [installedOnDevice, setInstalledOnDevice] = createSignal(false);
const [bypassed, setBypassed] = createSignal(readFlag(PUSH_DEFERRED_KEY));
const [errorMsg, setErrorMsg] = createSignal<string | null>(null);
const [feedbackMsg, setFeedbackMsg] = createSignal<string | null>(null);
const [initialized, setInitialized] = createSignal(false);

let syncedThisSession = false;
let syncInFlight: Promise<void> | null = null;

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    setDeferredPrompt(e as BeforeInstallPromptEvent);
  });
  window.addEventListener('appinstalled', () => {
    setDeferredPrompt(null);
    setAppInstalledInTab(true);
    setInstalledOnDevice(true);
    setInstallMode(detectInstallMode());
  });
}

function keysMatch(a: ArrayBuffer | null | undefined, b: Uint8Array): boolean {
  if (!a) return true; // Older browsers omit sub.options.applicationServerKey; keep existing sub.
  if (a.byteLength !== b.byteLength) return false;
  const viewA = new Uint8Array(a);
  for (let i = 0; i < b.byteLength; i++) {
    if (viewA[i] !== b[i]) return false;
  }
  return true;
}

function arrayBufferToBase64Url(buf: ArrayBuffer | null): string | undefined {
  if (!buf) return undefined;
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function formatPushError(step: string, err: unknown): string {
  if (err && typeof err === 'object') {
    const name = 'name' in err && typeof err.name === 'string' ? err.name : '';
    const msg = 'message' in err && typeof err.message === 'string' ? err.message : '';
    if (name && msg) return `${step}: ${name} — ${msg}`;
    if (msg) return `${step}: ${msg}`;
  }
  return `${step}: Could not enable push`;
}

function transitionTo(next: EntityStatus, reason: string) {
  const prev = untrack(status);
  if (prev !== next) {
    console.info(`[FSM] Entity push: ${prev} -> ${next} (Reason: ${reason})`);
    setStatus(next);
  }
}

async function ensurePushSubscription(publicShareToken?: string): Promise<void> {
  const reg = await registerServiceWorker();
  if (!reg) {
    throw new Error('Service Worker failed to activate. Reload the page and try again.');
  }

  let publicKey: string;
  try {
    ({ publicKey } = await fetchVapidPublicKey());
  } catch (err) {
    throw new Error(formatPushError('Server key check failed', err));
  }
  const appServerKey = urlBase64ToUint8Array(publicKey);
  const keyBuffer = appServerKey.buffer.slice(
    appServerKey.byteOffset,
    appServerKey.byteOffset + appServerKey.byteLength,
  ) as ArrayBuffer;

  let sub = await withTimeout(
    reg.pushManager.getSubscription(),
    8000,
    'Timed out reading browser push subscription.',
  );
  if (sub && !keysMatch(sub.options?.applicationServerKey, appServerKey)) {
    await sub.unsubscribe().catch(() => false);
    sub = null;
  }
  if (!sub) {
    const trySubscribe = async () => {
      const readyReg = await withTimeout(
        navigator.serviceWorker.ready,
        5000,
        'Service Worker not ready for push subscription.',
      );
      return withTimeout(
        readyReg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyBuffer,
        }),
        15000,
        'Push service timed out while registering this device.',
      );
    };

    try {
      sub = await trySubscribe();
    } catch (firstErr) {
      const errName =
        firstErr && typeof firstErr === 'object' && 'name' in firstErr
          ? String(firstErr.name)
          : '';
      if (errName === 'InvalidStateError' || errName === 'AbortError') {
        await new Promise((r) => window.setTimeout(r, 400));
        try {
          sub = await trySubscribe();
        } catch (retryErr) {
          throw new Error(formatPushError('Browser push registration failed', retryErr));
        }
      } else {
        throw new Error(formatPushError('Browser push registration failed', firstErr));
      }
    }
  }

  const rawJson = sub.toJSON();
  const p256dh = rawJson.keys?.p256dh || arrayBufferToBase64Url(sub.getKey('p256dh'));
  const auth = rawJson.keys?.auth || arrayBufferToBase64Url(sub.getKey('auth'));
  const json: PushSubscriptionJSON = {
    ...rawJson,
    endpoint: rawJson.endpoint || sub.endpoint,
    ...(p256dh && auth ? { keys: { p256dh, auth } } : {}),
  };

  try {
    if (publicShareToken) {
      await postPublicPushSubscribe(publicShareToken, json);
    } else {
      await postPushSubscribe(json);
      syncedThisSession = true;
    }
  } catch (err) {
    throw new Error(formatPushError('Saving device subscription failed', err));
  }

  writeFlag(PUSH_OPTED_IN_KEY, true);
  writeFlag(PUSH_DEFERRED_KEY, false);
  setBypassed(false);
}

export const notificationStore = {
  status,
  permission,
  installMode,
  initialized,
  appInstalledInTab,
  installedOnDevice,
  bypassed,
  canInstallPrompt: () => deferredPrompt() !== null,
  errorMsg,
  feedbackMsg,

  async init() {
    const detected = detectInstallMode();
    setInstallMode(detected);
    if (detected !== 'standalone') {
      void checkInstalledRelatedApps().then((found) => {
        if (found) setInstalledOnDevice(true);
      });
    }

    if (typeof Notification === 'undefined' || !('PushManager' in window)) {
      if (readFlag(PUSH_DEFERRED_KEY)) {
        setBypassed(true);
      }
      transitionTo('paused', 'Push API unavailable in current browser context');
      setInitialized(true);
      return;
    }

    const perm = Notification.permission;
    setPermission(perm);

    if (perm !== 'granted') {
      writeFlag(PUSH_OPTED_IN_KEY, false);
      if (perm === 'denied' && readFlag(PUSH_DEFERRED_KEY)) {
        setBypassed(true);
      }
      transitionTo(perm === 'denied' ? 'paused' : 'idle', `Notification permission is ${perm}`);
      setInitialized(true);
      return;
    }

    // User already granted OS notification permission and completed/deferred setup:
    // never block cold app open behind the notification prompt again.
    if (readFlag(PUSH_OPTED_IN_KEY)) {
      transitionTo('active', 'Previously granted push opt-in restored');
      setInitialized(true);
      if (getStoredToken()) {
        void notificationStore.syncWithBackend();
      }
      return;
    }
    if (readFlag(PUSH_DEFERRED_KEY)) {
      setBypassed(true);
      transitionTo('paused', 'Push setup previously deferred');
      setInitialized(true);
      return;
    }

    try {
      const reg = await registerServiceWorker();
      if (!reg) {
        transitionTo('idle', 'Service Worker not yet active; ready for opt-in');
        return;
      }

      const existing = await withTimeout(
        reg.pushManager.getSubscription(),
        8000,
        'Timed out checking existing push subscription',
      );
      if (existing) {
        writeFlag(PUSH_OPTED_IN_KEY, true);
        transitionTo('active', 'Existing Web Push subscription detected');
        if (getStoredToken()) {
          void notificationStore.syncWithBackend();
        }
        return;
      }

      // Permission is already granted but subscription is missing (e.g. cold cache/reinstall):
      // silently restore subscription without forcing the user back through SetupGate.
      if (getStoredToken()) {
        await ensurePushSubscription();
        transitionTo('active', 'Silently restored Web Push subscription');
      } else {
        transitionTo('idle', 'Permission granted; awaiting account session to register push');
      }
    } catch {
      transitionTo('idle', 'Ready for user opt-in');
    } finally {
      setInitialized(true);
    }
  },

  async syncWithBackend() {
    if (syncedThisSession || syncInFlight) return syncInFlight ?? undefined;
    if (typeof Notification === 'undefined' || !('PushManager' in window)) return;
    if (Notification.permission !== 'granted' || !getStoredToken()) return;

    syncInFlight = (async () => {
      try {
        await ensurePushSubscription();
        transitionTo('active', 'Web Push subscription synced with server');
      } catch (err) {
        console.warn('[Push] Background sync failed:', err);
      } finally {
        syncInFlight = null;
      }
    })();

    return syncInFlight;
  },

  continueWithoutPush() {
    writeFlag(PUSH_DEFERRED_KEY, true);
    setBypassed(true);
    setErrorMsg(null);
  },

  async promptInstall() {
    const prompt = deferredPrompt();
    if (!prompt) return;
    await prompt.prompt();
    const res = await prompt.userChoice;
    if (res.outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  },

  async enablePush(publicShareToken?: string) {
    if (status() === 'loading') return;

    transitionTo('loading', 'Requesting Notification permission and VAPID subscription');
    setErrorMsg(null);
    setFeedbackMsg(null);

    try {
      if (typeof window !== 'undefined' && !window.isSecureContext) {
        throw new Error('Push notifications require HTTPS or localhost.');
      }
      if (typeof Notification === 'undefined' || !('PushManager' in window)) {
        throw new Error('This browser context does not support Web Push. On iOS, add to Home Screen first.');
      }

      if (Notification.permission === 'denied') {
        setPermission('denied');
        transitionTo('paused', 'Permission previously denied');
        setErrorMsg('Notifications are blocked for this site. Re-enable them in your browser site settings.');
        return;
      }

      let perm: NotificationPermission = Notification.permission;
      if (perm !== 'granted') {
        perm = await Notification.requestPermission();
        setPermission(perm);
        if (perm !== 'granted') {
          transitionTo('paused', `Permission ${perm}`);
          setErrorMsg(
            perm === 'denied'
              ? 'Notification permission was blocked.'
              : 'Notification permission prompt was dismissed.',
          );
          return;
        }
      }

      await ensurePushSubscription(publicShareToken);

      transitionTo('active', 'Web Push subscription saved');
      setFeedbackMsg('Push reminders enabled on this device!');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not enable push');
      transitionTo('error', 'Push subscription failed');
    }
  },

  async disablePush() {
    transitionTo('loading', 'Unsubscribing Web Push');
    try {
      const reg = await navigator.serviceWorker.getRegistration('/');
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await postPushUnsubscribe(sub.endpoint);
        await sub.unsubscribe();
      }
      writeFlag(PUSH_OPTED_IN_KEY, false);
      writeFlag(PUSH_DEFERRED_KEY, false);
      syncedThisSession = false;
      setBypassed(false);
      setFeedbackMsg('Push reminders disabled on this device.');
      transitionTo('idle', 'Unsubscribed');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to unsubscribe');
      transitionTo('error', 'Unsubscribe failed');
    }
  },

  async sendTest() {
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await postTestPush();
      setFeedbackMsg(
        res.data.delivered > 0
          ? `Test notification sent (${res.data.delivered} device)!`
          : 'Subscribed locally, but push endpoint did not accept delivery.',
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Test push failed');
    }
  },
};
