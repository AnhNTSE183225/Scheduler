import { Show, createEffect, createMemo, createSignal, on, onMount } from 'solid-js';
import { CalendarDays, CheckCircle2, Loader2, LogOut, X } from 'lucide-solid';
import { getStoredToken } from '@/api/client';
import { AvatarBadge } from '@/components/schedule/AvatarBadge';
import { MobileAppShell } from '@/components/mobile/MobileAppShell';
import { ProfileModal } from '@/components/schedule/ProfileModal';
import { SetupGate } from '@/components/schedule/SetupGate';
import { useIsMobile } from '@/lib/useIsMobile';
import { LoginPage } from '@/pages/LoginPage';
import { PublicEventPage } from '@/pages/PublicEventPage';
import { SchedulePage } from '@/pages/SchedulePage';
import { authStore } from '@/stores/authStore';
import { inviteStore } from '@/stores/inviteStore';
import { notificationStore } from '@/stores/notificationStore';
import { scheduleStore } from '@/stores/scheduleStore';

export function App() {
  const [pathname, setPathname] = createSignal(
    typeof window !== 'undefined' ? window.location.pathname : '/',
  );
  const [profileOpen, setProfileOpen] = createSignal(false);
  const isMobile = useIsMobile();

  onMount(() => {
    inviteStore.init();
    void authStore.bootstrap();
    void notificationStore.init().then(() => inviteStore.refreshManifestLink(true));
    const onPop = () => {
      setPathname(window.location.pathname);
      inviteStore.init();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  });

  // Automatically complete any pending group invite & sync push subscription once authenticated inside the installed app
  createEffect(
    on(
      () => [authStore.user()?.id, notificationStore.installMode(), inviteStore.pendingJoinCode()] as const,
      ([uid, mode, code]) => {
        if (uid && mode === 'standalone') {
          if (code) void inviteStore.completePendingJoin();
          void notificationStore.syncWithBackend();
        }
      },
    ),
  );

  const publicShareToken = createMemo(() => {
    const match = pathname().match(/^\/e\/([A-Za-z0-9_-]+)\/?$/);
    return match ? match[1] : null;
  });

  const goHome = () => {
    window.history.pushState(null, '', '/');
    setPathname('/');
  };

  const isPushGateSatisfied = () =>
    notificationStore.status() === 'active' || notificationStore.bypassed();

  const isReadyApp = () =>
    Boolean(authStore.user()) &&
    notificationStore.initialized() &&
    notificationStore.installMode() === 'standalone' &&
    isPushGateSatisfied();

  const showMobileApp = () => isMobile() && isReadyApp() && !publicShareToken();
  const showDesktopHeader = () => isReadyApp() && !showMobileApp();

  return (
    <div class="app-shell">
      <div class="ambient-glow" />

      <Show when={showDesktopHeader()}>
        <header class="app-header">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            goHome();
          }}
          class="brand-mark"
        >
          <span class="w-8 h-8 rounded-lg bg-primary/15 border border-primary/30 text-primary grid place-items-center">
            <CalendarDays size={18} />
          </span>
          <span class="logo-text">
            <span class="text-white">Pulse</span>
            <span class="text-primary">Plan</span>
          </span>
        </a>

        <Show when={authStore.user()}>
          {(u) => (
            <div class="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                title="Profile & account settings"
                class="flex items-center gap-2 px-2.5 py-1 rounded-full border border-border bg-card/60 hover:bg-accent transition-colors"
              >
                <AvatarBadge name={u().displayName} avatar={u().avatar} size={22} />
                <span class="text-xs font-medium max-w-[140px] truncate">{u().displayName}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  scheduleStore.disconnect();
                  void authStore.logout();
                }}
                title="Sign out"
                aria-label="Sign out"
                class="h-8 w-8 rounded-lg border border-border bg-card/60 hover:bg-accent grid place-items-center text-muted-foreground hover:text-foreground"
              >
                <LogOut size={14} />
              </button>
            </div>
          )}
        </Show>
      </header>
      </Show>

      <Show
        when={
          notificationStore.initialized() &&
          (authStore.status() !== 'loading' || Boolean(authStore.user()) || !getStoredToken())
        }
        fallback={
          <div class="flex-1 flex items-center justify-center p-8 text-sm text-muted-foreground gap-2">
            <Loader2 size={18} class="animate-spin text-primary" /> Loading PulsePlan...
          </div>
        }
      >
        <Show
          when={notificationStore.installMode() === 'standalone'}
          fallback={<SetupGate />}
        >
          <Show when={authStore.user()} fallback={<LoginPage />}>
            <Show
              when={isPushGateSatisfied()}
              fallback={<SetupGate />}
            >
              <Show
                when={!publicShareToken()}
                fallback={<PublicEventPage shareToken={publicShareToken()!} onBackHome={goHome} />}
              >
                <Show
                  when={!isMobile()}
                  fallback={<MobileAppShell />}
                >
                  <SchedulePage onOpenProfile={() => setProfileOpen(true)} />
                </Show>
              </Show>
            </Show>
          </Show>
        </Show>
      </Show>

      <Show
        when={
          isReadyApp() &&
          inviteStore.justJoinedGroup()
        }
      >
        {(cal) => (
          <div class="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,380px)] rounded-2xl border border-primary/40 bg-popover/95 backdrop-blur-xl shadow-2xl px-4 py-3 flex items-center justify-between gap-3">
            <div class="flex items-center gap-2.5 min-w-0">
              <CheckCircle2 size={18} class="text-primary shrink-0" />
              <div class="min-w-0">
                <div class="text-xs font-bold text-foreground truncate">Joined {cal().name}</div>
                <div class="text-[11px] text-muted-foreground">Group calendar is now active.</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => inviteStore.dismissJoinedBanner()}
              aria-label="Dismiss"
              class="h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground grid place-items-center shrink-0"
            >
              <X size={14} />
            </button>
          </div>
        )}
      </Show>

      <ProfileModal open={profileOpen()} onClose={() => setProfileOpen(false)} />
    </div>
  );
}
