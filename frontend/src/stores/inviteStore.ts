import { createSignal, untrack } from 'solid-js';
import { fetchInvitePreview } from '@/api/schedule';
import { extractJoinCode, syncManifestLink } from '@/lib/pwa';
import type { CalendarSpace, EntityStatus } from '@/models/schedule';
import { authStore } from './authStore';
import { scheduleStore } from './scheduleStore';

const PENDING_JOIN_KEY = 'pulseplan_pending_join';

export interface InvitePreview {
  name: string;
  description: string;
  memberCount: number;
}

function readJoinCodeFromLocationOrStorage(): string | null {
  if (typeof window === 'undefined') return null;
  const fromUrl = extractJoinCode(new URLSearchParams(window.location.search).get('join'));
  if (fromUrl) {
    try {
      localStorage.setItem(PENDING_JOIN_KEY, fromUrl);
    } catch {}
    return fromUrl;
  }
  try {
    return extractJoinCode(localStorage.getItem(PENDING_JOIN_KEY));
  } catch {
    return null;
  }
}

function stripJoinQueryParam(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (!url.searchParams.has('join')) return;
  url.searchParams.delete('join');
  const next = url.pathname + (url.search ? url.search : '') + url.hash;
  window.history.replaceState(null, '', next);
}

const initialCode = readJoinCodeFromLocationOrStorage();
if (initialCode) {
  syncManifestLink(initialCode);
}

const [pendingJoinCode, setPendingJoinCode] = createSignal<string | null>(initialCode);
const [invitePreview, setInvitePreview] = createSignal<InvitePreview | null>(null);
const [previewStatus, setPreviewStatus] = createSignal<EntityStatus>('idle');
const [previewError, setPreviewError] = createSignal<string | null>(null);
const [joinStatus, setJoinStatus] = createSignal<EntityStatus>('idle');
const [joinError, setJoinError] = createSignal<string | null>(null);
const [justJoinedGroup, setJustJoinedGroup] = createSignal<CalendarSpace | null>(null);

async function loadPreview(code: string) {
  setPreviewStatus('loading');
  setPreviewError(null);
  try {
    const res = await fetchInvitePreview(code);
    setInvitePreview(res.data.invite);
    setPreviewStatus('active');
  } catch (err: unknown) {
    setInvitePreview(null);
    setPreviewError(err instanceof Error ? err.message : 'Group invite not found');
    setPreviewStatus('error');
  }
}

export const inviteStore = {
  pendingJoinCode,
  invitePreview,
  previewStatus,
  previewError,
  joinStatus,
  joinError,
  justJoinedGroup,

  init() {
    const code = readJoinCodeFromLocationOrStorage();
    setPendingJoinCode(code);
    syncManifestLink(code);
    if (code) {
      void loadPreview(code);
    }
  },

  refreshManifestLink(force = false) {
    syncManifestLink(untrack(pendingJoinCode), force);
  },

  clearPendingInvite() {
    setPendingJoinCode(null);
    setInvitePreview(null);
    setPreviewStatus('idle');
    setPreviewError(null);
    setJoinStatus('idle');
    setJoinError(null);
    try {
      localStorage.removeItem(PENDING_JOIN_KEY);
    } catch {}
    stripJoinQueryParam();
    syncManifestLink(null);
  },

  dismissJoinedBanner() {
    setJustJoinedGroup(null);
  },

  async completePendingJoin(): Promise<CalendarSpace | null> {
    const code = untrack(pendingJoinCode);
    if (!code || untrack(joinStatus) === 'loading') return null;
    if (!authStore.user()) return null;

    setJoinStatus('loading');
    setJoinError(null);
    try {
      const cal = await authStore.joinGroup(code);
      setJustJoinedGroup(cal);
      setJoinStatus('active');
      setPendingJoinCode(null);
      try {
        localStorage.removeItem(PENDING_JOIN_KEY);
      } catch {}
      stripJoinQueryParam();
      syncManifestLink(null);
      await scheduleStore.loadAll(authStore.calendars());
      return cal;
    } catch (err: unknown) {
      setJoinError(err instanceof Error ? err.message : 'Could not join group');
      setJoinStatus('error');
      return null;
    }
  },
};
