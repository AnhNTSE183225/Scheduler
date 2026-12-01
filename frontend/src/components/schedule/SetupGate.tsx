import { Show } from 'solid-js';
import {
  Activity,
  Bell,
  CalendarDays,
  Check,
  Download,
  ExternalLink,
  Loader2,
  LogOut,
  Share,
  Smartphone,
  Users,
  X,
} from 'lucide-solid';
import { buildAppLaunchUrl, isMobileBrowser } from '@/lib/pwa';
import { authStore } from '@/stores/authStore';
import { inviteStore } from '@/stores/inviteStore';
import { notificationStore } from '@/stores/notificationStore';
import { scheduleStore } from '@/stores/scheduleStore';

export function SetupGate() {
  const mode = () => notificationStore.installMode();
  const pushStatus = () => notificationStore.status();
  const isInstalled = () => mode() === 'standalone';
  const isInstalledOnDevice = () =>
    notificationStore.appInstalledInTab() || notificationStore.installedOnDevice();
  const isAuthenticated = () => Boolean(authStore.user());
  const code = () => inviteStore.pendingJoinCode();
  const preview = () => inviteStore.invitePreview();
  const joined = () => inviteStore.justJoinedGroup();
  const hasInvite = () => Boolean(code() || joined());
  const inviteName = () => joined()?.name || preview()?.name || 'Shared Group';
  const isJoined = () => Boolean(joined()) || inviteStore.joinStatus() === 'active';
  const isSecure = typeof window === 'undefined' ? true : window.isSecureContext;
  const mobile = isMobileBrowser();

  return (
    <Show
      when={isInstalled()}
      fallback={
        /* SCREEN 1: Browser Pre-Install Gate (forced-step1-install) */
        <div class="min-h-dvh flex flex-col w-full max-w-[430px] mx-auto">
          <div class="px-[18px] pt-6 pb-8 flex-1 flex flex-col gap-[18px]">
            {/* Brand pill */}
            <div class="px-3 flex items-center justify-between gap-2">
              <div class="flex items-center gap-2.5">
                <div class="w-8 h-8 rounded-full border border-border bg-card/70 text-primary grid place-items-center">
                  <Activity size={15} />
                </div>
                <span class="text-[16px] font-semibold font-display tracking-tight">PulsePlan</span>
              </div>
              <Show when={authStore.user()}>
                <button
                  type="button"
                  onClick={() => {
                    scheduleStore.disconnect();
                    void authStore.logout();
                  }}
                  class="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
                >
                  <LogOut size={12} />
                  Sign out
                </button>
              </Show>
            </div>

            {/* Invite Pill */}
            <Show when={hasInvite()}>
              <div class="px-3">
                <div class="inline-flex items-center gap-2 h-[34px] pl-3.5 pr-2 rounded-full border border-primary/35 bg-primary/10 text-xs font-medium text-primary max-w-full">
                  <Users size={13} class="shrink-0" />
                  <span class="truncate">
                    Invited to <strong>{inviteName()}</strong>
                    <Show when={preview()}>
                      {(p) => ` · ${p().memberCount} ${p().memberCount === 1 ? 'member' : 'members'}`}
                    </Show>
                  </span>
                  <Show when={inviteStore.previewStatus() === 'loading'}>
                    <Loader2 size={12} class="animate-spin shrink-0" />
                  </Show>
                  <Show when={code() && !joined()}>
                    <button
                      type="button"
                      onClick={() => inviteStore.clearPendingInvite()}
                      aria-label="Dismiss group invite"
                      class="w-5 h-5 rounded-full hover:bg-primary/20 grid place-items-center shrink-0"
                    >
                      <X size={11} />
                    </button>
                  </Show>
                </div>
                <Show when={inviteStore.previewStatus() === 'error'}>
                  <p class="text-xs text-destructive mt-2 px-1">
                    {inviteStore.previewError() || 'This invite link appears invalid or expired.'}
                  </p>
                </Show>
              </div>
            </Show>

            {/* Title & Subtitle */}
            <div class="px-3 pt-1">
              <h1 class="text-[30px] leading-[36px] font-bold font-display tracking-tight">
                {hasInvite() ? 'Install App to Join' : 'Install PulsePlan'}
              </h1>
              <p class="mt-3 text-sm text-muted-foreground leading-relaxed">
                {hasInvite()
                  ? `Install the PulsePlan app first so your invite to ${inviteName()} carries straight into signup and instant reminders.`
                  : 'Install PulsePlan on your device first so you get instant lock-screen event reminders and live group updates.'}
              </p>
            </div>

            <Show when={!isSecure}>
              <div class="text-xs text-destructive bg-destructive/10 border border-destructive/25 px-4 py-3 rounded-[18px]">
                Open PulsePlan over <strong>HTTPS</strong> to install the app and enable push notifications.
              </div>
            </Show>

            {/* Three Steps Card */}
            <div class="rounded-[23.5px] border border-border bg-card/60 pt-4 px-[21.5px] pb-5">
              <div class="text-[13.5px] font-medium text-muted-foreground">Three steps</div>

              <div class="mt-5 flex flex-col gap-4">
                <div class="flex items-center gap-3">
                  <span
                    class={`w-6 h-6 rounded-full text-[11px] font-bold grid place-items-center shrink-0 ${
                      isInstalledOnDevice()
                        ? 'bg-primary text-primary-foreground'
                        : 'border border-primary text-primary'
                    }`}
                  >
                    <Show when={isInstalledOnDevice()} fallback="1">
                      <Check size={13} strokeWidth={3} />
                    </Show>
                  </span>
                  <span class="text-sm font-medium text-foreground">
                    {isInstalledOnDevice() ? 'PulsePlan installed — open the app' : 'Install & open the PulsePlan app'}
                  </span>
                </div>

                <div class="flex items-center gap-3">
                  <span class="w-6 h-6 rounded-full border border-border text-[11px] font-bold text-muted-foreground grid place-items-center shrink-0">
                    2
                  </span>
                  <span class="text-sm text-muted-foreground">
                    Create your profile or sign in
                  </span>
                </div>

                <div class="flex items-center gap-3">
                  <span class="w-6 h-6 rounded-full border border-border text-[11px] font-bold text-muted-foreground grid place-items-center shrink-0">
                    3
                  </span>
                  <span class="text-sm text-muted-foreground">
                    {hasInvite() ? `Enable alerts & join ${inviteName()}` : 'Enable event reminders'}
                  </span>
                </div>
              </div>

              {/* Instruction Panel */}
              <div class="mt-5 rounded-[16.8px] bg-secondary/45 border border-border/70 p-4 text-xs text-muted-foreground leading-relaxed space-y-2">
                <Show
                  when={!isInstalledOnDevice()}
                  fallback={
                    <div class="flex items-start gap-2.5 text-foreground">
                      <Smartphone size={16} class="text-primary shrink-0 mt-0.5" />
                      <span>
                        {mobile
                          ? `Close this browser tab and tap the PulsePlan icon on your Home Screen. Your invite${hasInvite() ? ` to ${inviteName()}` : ''} carries over automatically.`
                          : `PulsePlan is installed! Open the installed app window below (not this browser tab)${hasInvite() ? ` to join ${inviteName()}` : ''}.`}
                      </span>
                    </div>
                  }
                >
                  <Show when={mode() === 'ios-in-app'}>
                    <p>
                      In-app browser detected: tap <strong>••• → Open in Safari</strong>, then tap{' '}
                      <Share size={12} class="inline mx-0.5 text-primary" />{' '}
                      <strong>Share → Add to Home Screen</strong> and open the PulsePlan icon.
                    </p>
                  </Show>
                  <Show when={mode() === 'ios-safari'}>
                    <p>
                      Tap <Share size={12} class="inline mx-0.5 text-primary" />{' '}
                      <strong>Share → Add to Home Screen</strong>, then open the installed PulsePlan icon from your Home Screen.
                    </p>
                  </Show>
                  <Show when={mode() === 'android-or-desktop' || mode() === 'unsupported'}>
                    <p>
                      {notificationStore.canInstallPrompt()
                        ? 'Tap the button below to install PulsePlan, then launch the installed app.'
                        : 'Open your browser menu (⋮) → Install app / Add to Home screen, then open the PulsePlan app icon.'}
                    </p>
                  </Show>
                </Show>
              </div>
            </div>
          </div>

          {/* Docked Bottom CTA */}
          <div class="mt-auto sticky bottom-0 px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] bg-gradient-to-t from-background via-background/95 to-transparent flex flex-col items-center gap-2.5">
            <Show
              when={!notificationStore.canInstallPrompt() && !isInstalledOnDevice() && !mobile}
            >
              <p class="text-[11px] text-muted-foreground text-center px-2">
                Incognito/Private windows hide browser app installation — open this link in a regular window to install.
              </p>
            </Show>

            <Show
              when={notificationStore.canInstallPrompt() && !isInstalledOnDevice()}
              fallback={
                <Show
                  when={!mobile}
                  fallback={
                    <div class="w-full h-[56px] rounded-full bg-card border border-border text-foreground text-sm font-semibold flex items-center justify-center gap-2 px-5">
                      <Smartphone size={17} class="text-primary shrink-0" />
                      <span>
                        {isInstalledOnDevice()
                          ? 'Open PulsePlan from Home Screen'
                          : mode() === 'ios-safari' || mode() === 'ios-in-app'
                          ? 'Add to Home Screen to Continue'
                          : 'Install from Browser Menu (⋮)'}
                      </span>
                    </div>
                  }
                >
                  <a
                    href={buildAppLaunchUrl(code())}
                    class="w-full h-[56px] rounded-full bg-primary text-primary-foreground text-[15px] font-semibold flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.99] transition-all shadow-lg"
                  >
                    <ExternalLink size={16} />
                    <span>
                      {isInstalledOnDevice()
                        ? hasInvite()
                          ? `Open PulsePlan App · Join ${inviteName()}`
                          : 'Open PulsePlan App'
                        : 'Already Installed? Open App'}
                    </span>
                  </a>
                </Show>
              }
            >
              <button
                type="button"
                onClick={() => void notificationStore.promptInstall()}
                class="w-full h-[56px] rounded-full bg-primary text-primary-foreground text-[15px] font-semibold flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.99] transition-all shadow-lg"
              >
                <Download size={17} />
                <span>Install PulsePlan App</span>
              </button>
            </Show>
          </div>
        </div>
      }
    >
      {/* SCREEN 3: Notifications Inside Installed App (forced-step3-notify) */}
      <div class="min-h-dvh flex flex-col w-full max-w-[430px] mx-auto">
        <div class="px-[18px] pt-6 pb-8 flex-1 flex flex-col">
          {/* Step Tracker */}
          <div class="px-3 flex items-center justify-between gap-3">
            <div class="flex items-center gap-3">
              <div class="flex gap-1.5">
                <span class="w-3 h-3 rounded-full bg-primary" />
                <span class="w-3 h-3 rounded-full bg-primary" />
              </div>
              <span class="text-[13.5px] font-medium text-muted-foreground">Step 2 of 2 • Alerts</span>
            </div>
            <Show when={isAuthenticated()}>
              <button
                type="button"
                onClick={() => {
                  scheduleStore.disconnect();
                  void authStore.logout();
                }}
                class="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
              >
                <LogOut size={12} />
                <span>@{authStore.user()!.username}</span>
              </button>
            </Show>
          </div>

          {/* Bell Circle */}
          <div class="mt-8 flex flex-col items-center">
            <div class="w-[84px] h-[84px] rounded-full border border-primary/35 bg-primary/10 text-primary grid place-items-center shadow-lg">
              <Bell size={32} />
            </div>
          </div>

          {/* Notification Preview Card */}
          <div class="mt-6 rounded-[23.5px] border border-border bg-card/60 px-[21.5px] pt-4 pb-5 flex gap-3.5 items-center">
            <div class="w-11 h-11 rounded-[12px] bg-primary/15 border border-primary/30 text-primary grid place-items-center shrink-0">
              <CalendarDays size={20} />
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[15px] font-semibold text-foreground truncate">
                {hasInvite() ? `${inviteName()} · Event starts tomorrow` : 'Weekend hangout starts in 15 min'}
              </div>
              <div class="text-xs text-muted-foreground mt-1">PulsePlan • Now</div>
            </div>
          </div>

          {/* Headline & Subtitle */}
          <div class="mt-7 px-3">
            <h1 class="text-[30px] leading-[36px] font-bold font-display tracking-tight">
              Enable Event Reminders
            </h1>
            <p class="mt-3 text-sm text-muted-foreground leading-relaxed">
              Allow push notifications so you get 15-minute reminders, schedule changes, and split bill updates on your lock screen.
            </p>
          </div>

          {/* Checklist Card */}
          <div class="mt-5 rounded-[23.5px] border border-border bg-card/60 px-[21.5px] pt-4 pb-5 flex flex-col gap-3.5">
            <div class="flex items-center gap-3">
              <span class="w-5 h-5 rounded-full bg-primary text-primary-foreground grid place-items-center shrink-0">
                <Check size={12} strokeWidth={3} />
              </span>
              <span class="text-sm text-foreground">15-minute &amp; start-time lock-screen alerts</span>
            </div>

            <div class="flex items-center gap-3">
              <span class="w-5 h-5 rounded-full bg-primary text-primary-foreground grid place-items-center shrink-0">
                <Check size={12} strokeWidth={3} />
              </span>
              <span class="text-sm text-foreground">Instant invites, RSVP &amp; split bill updates</span>
            </div>

            <Show when={hasInvite()}>
              <div class="flex items-start gap-3">
                <Show
                  when={isJoined()}
                  fallback={
                    <span class="w-5 h-5 rounded-full border border-primary text-primary grid place-items-center shrink-0 mt-0.5">
                      <Show
                        when={inviteStore.joinStatus() === 'loading'}
                        fallback={<Users size={11} />}
                      >
                        <Loader2 size={11} class="animate-spin" />
                      </Show>
                    </span>
                  }
                >
                  <span class="w-5 h-5 rounded-full bg-primary text-primary-foreground grid place-items-center shrink-0 mt-0.5">
                    <Check size={12} strokeWidth={3} />
                  </span>
                </Show>

                <div class="min-w-0 flex-1">
                  <Show
                    when={inviteStore.joinStatus() === 'error'}
                    fallback={
                      <span class="text-sm text-foreground">
                        {isJoined()
                          ? `Joined ${inviteName()}`
                          : `Joining ${inviteName()}...`}
                      </span>
                    }
                  >
                    <p class="text-xs text-destructive">{inviteStore.joinError()}</p>
                    <div class="flex gap-2 mt-2">
                      <button
                        type="button"
                        onClick={() => void inviteStore.completePendingJoin()}
                        class="h-7 px-3 rounded-full bg-primary text-primary-foreground text-xs font-semibold"
                      >
                        Retry Join
                      </button>
                      <button
                        type="button"
                        onClick={() => inviteStore.clearPendingInvite()}
                        class="h-7 px-3 rounded-full border border-border text-xs text-muted-foreground"
                      >
                        Skip
                      </button>
                    </div>
                  </Show>
                </div>
              </div>
            </Show>
          </div>
        </div>

        {/* Docked Bottom CTA */}
        <div class="mt-auto sticky bottom-0 px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] bg-gradient-to-t from-background via-background/95 to-transparent space-y-2.5">
          <Show when={notificationStore.errorMsg()}>
            <p class="text-xs text-destructive bg-destructive/10 border border-destructive/25 px-4 py-2.5 rounded-2xl">
              {notificationStore.errorMsg()}
            </p>
          </Show>

          <button
            type="button"
            disabled={!isAuthenticated() || pushStatus() === 'loading'}
            onClick={() => void notificationStore.enablePush()}
            class="w-full h-[56px] rounded-full bg-primary text-primary-foreground text-[15px] font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.99] transition-all disabled:opacity-50 shadow-lg"
          >
            <Show when={pushStatus() === 'loading'} fallback={<Bell size={17} />}>
              <Loader2 size={17} class="animate-spin" />
            </Show>
            <span>
              {pushStatus() === 'loading'
                ? 'Enabling Notifications...'
                : hasInvite()
                ? 'Enable Push Notifications & Join'
                : 'Enable Push Notifications'}
            </span>
          </button>

          <Show
            when={
              notificationStore.permission() === 'granted' ||
              pushStatus() === 'error' ||
              pushStatus() === 'paused'
            }
          >
            <button
              type="button"
              onClick={() => notificationStore.continueWithoutPush()}
              class="w-full py-2 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              Continue into PulsePlan without push for now
            </button>
          </Show>
        </div>
      </div>
    </Show>
  );
}
