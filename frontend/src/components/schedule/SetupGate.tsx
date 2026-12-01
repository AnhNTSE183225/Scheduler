import { Show } from 'solid-js';
import {
  Bell,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  Lock,
  Share,
  Smartphone,
  UserPlus,
  Users,
} from 'lucide-solid';
import { InviteBannerCard } from '@/components/schedule/InviteBannerCard';
import { buildAppLaunchUrl, isMobileBrowser } from '@/lib/pwa';
import { authStore } from '@/stores/authStore';
import { inviteStore } from '@/stores/inviteStore';
import { notificationStore } from '@/stores/notificationStore';

export function SetupGate() {
  const mode = () => notificationStore.installMode();
  const pushStatus = () => notificationStore.status();
  const isInstalled = () => mode() === 'standalone';
  const isInstalledOnDevice = () =>
    notificationStore.appInstalledInTab() || notificationStore.installedOnDevice();
  const isAuthenticated = () => Boolean(authStore.user());
  const isPushActive = () => pushStatus() === 'active';
  const hasInvite = () => Boolean(inviteStore.pendingJoinCode() || inviteStore.justJoinedGroup());
  const inviteName = () =>
    inviteStore.justJoinedGroup()?.name || inviteStore.invitePreview()?.name || 'Group';
  const isJoined = () =>
    Boolean(inviteStore.justJoinedGroup()) || inviteStore.joinStatus() === 'active';
  const isSecure = typeof window === 'undefined' ? true : window.isSecureContext;
  const mobile = isMobileBrowser();

  return (
    <main class="flex-1 flex items-center justify-center p-4 sm:p-6">
      <div class="w-full max-w-md glass-surface p-6 space-y-4">
        <div class="flex items-start gap-3">
          <span class="h-10 w-10 rounded-xl bg-primary/15 border border-primary/30 text-primary grid place-items-center shrink-0">
            <Lock size={19} />
          </span>
          <div>
            <h1 class="text-lg font-bold font-display">App Setup Required</h1>
            <p class="text-xs text-muted-foreground mt-0.5 leading-relaxed">
              {hasInvite()
                ? 'Install the PulsePlan app first, then create your account to join the group and get reminders.'
                : 'PulsePlan requires installing the app and enabling push notifications so you never miss event reminders or updates.'}
            </p>
          </div>
        </div>

        <InviteBannerCard stepLabel="Invited Group" />

        <Show when={!isSecure}>
          <div class="text-xs text-destructive bg-destructive/10 border border-destructive/25 px-3 py-2.5 rounded-xl">
            Open PulsePlan over <strong>HTTPS</strong> to install the app and enable push notifications.
          </div>
        </Show>

        {/* Step 1: Install App & Open Installed App */}
        <div
          class={`p-4 rounded-xl border transition-colors space-y-3 ${
            isInstalled()
              ? 'border-primary/35 bg-primary/5'
              : 'border-border bg-card/60'
          }`}
        >
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 text-sm font-semibold">
              <Show
                when={isInstalled()}
                fallback={
                  <span class="h-6 w-6 rounded-full bg-primary/15 text-primary text-xs font-bold grid place-items-center">
                    1
                  </span>
                }
              >
                <CheckCircle2 size={20} class="text-primary shrink-0" />
              </Show>
              <span>Install &amp; Open PulsePlan App</span>
            </div>
            <span
              class={`text-[11px] font-semibold ${
                isInstalled() || isInstalledOnDevice() ? 'text-primary' : 'text-muted-foreground'
              }`}
            >
              {isInstalled() ? 'In App' : isInstalledOnDevice() ? 'Open App' : 'Required'}
            </span>
          </div>

          <Show when={!isInstalled()}>
            <Show
              when={isInstalledOnDevice()}
              fallback={
                <>
                  <p class="text-xs text-muted-foreground leading-relaxed">
                    <Show when={mode() === 'ios-in-app'}>
                      In-app browser detected: tap <strong>••• → Open in Safari</strong>, then tap{' '}
                      <Share size={12} class="inline mx-0.5 text-primary" />{' '}
                      <strong>Share → Add to Home Screen</strong> and open the PulsePlan app icon.
                    </Show>
                    <Show when={mode() === 'ios-safari'}>
                      Tap <Share size={12} class="inline mx-0.5 text-primary" />{' '}
                      <strong>Share → Add to Home Screen</strong>, then open the installed PulsePlan icon from your Home Screen.
                    </Show>
                    <Show when={mode() === 'android-or-desktop' || mode() === 'unsupported'}>
                      {notificationStore.canInstallPrompt()
                        ? 'Install PulsePlan to your device first, then open the installed app to register and continue.'
                        : 'Open your browser menu (⋮) → Install app / Add to Home screen (in a regular non-Incognito window), then open the installed PulsePlan app.'}
                    </Show>
                  </p>

                  <Show when={notificationStore.canInstallPrompt()}>
                    <button
                      type="button"
                      onClick={() => void notificationStore.promptInstall()}
                      class="w-full h-10 rounded-xl bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90"
                    >
                      <Download size={15} />
                      Install PulsePlan App
                    </button>
                  </Show>

                  <Show when={!notificationStore.canInstallPrompt() && (mode() === 'android-or-desktop' || mode() === 'unsupported')}>
                    <div class="space-y-2">
                      <Show when={!mobile}>
                        <a
                          href={buildAppLaunchUrl(inviteStore.pendingJoinCode())}
                          class="w-full h-10 rounded-xl border border-primary/40 bg-primary/10 text-primary text-xs font-semibold inline-flex items-center justify-center gap-2 hover:bg-primary/15 transition-colors"
                        >
                          <ExternalLink size={14} />
                          {inviteStore.pendingJoinCode()
                            ? `Already Installed? Open App & Join ${inviteName()}`
                            : 'Already Installed? Open PulsePlan App'}
                        </a>
                      </Show>
                      <div class="flex items-center gap-2 text-[11px] text-muted-foreground bg-muted/40 px-3 py-2 rounded-lg">
                        <Smartphone size={14} class="text-primary shrink-0" />
                        <span>
                          {mobile
                            ? 'Already installed? Open the PulsePlan icon from your Home Screen or App Drawer.'
                            : 'Note: Incognito/Private windows hide browser app installation — open this link in a regular window to install.'}
                        </span>
                      </div>
                    </div>
                  </Show>
                </>
              }
            >
              {/* Installed in browser tab / detected on device -> explicit Open App step */}
              <p class="text-xs text-muted-foreground leading-relaxed">
                {mobile
                  ? `PulsePlan is installed! Close this browser tab and tap the PulsePlan icon on your Home Screen — your invite${hasInvite() ? ` to ${inviteName()}` : ''} carries over automatically.`
                  : `PulsePlan is installed! Open the installed app window (not this web tab) to continue${hasInvite() ? ` and join ${inviteName()}` : ''}.`}
              </p>

              <Show when={!mobile}>
                <a
                  href={buildAppLaunchUrl(inviteStore.pendingJoinCode())}
                  class="w-full h-10 rounded-xl bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
                >
                  <ExternalLink size={15} />
                  {inviteStore.pendingJoinCode()
                    ? `Open PulsePlan App · Join ${inviteName()}`
                    : 'Open PulsePlan App'}
                </a>
                <p class="text-[11px] text-muted-foreground text-center">
                  If your browser doesn&apos;t switch windows automatically, open <strong>PulsePlan</strong> from your Start Menu, Dock, or Applications.
                </p>
              </Show>

              <Show when={mobile}>
                <div class="flex items-center gap-2 text-[11px] text-primary bg-primary/10 border border-primary/25 px-3 py-2 rounded-lg">
                  <Smartphone size={14} class="shrink-0" />
                  <span>
                    {hasInvite()
                      ? `No code needed — opening the PulsePlan icon on your Home Screen automatically takes you into registration and ${inviteName()}.`
                      : 'Open the PulsePlan icon on your Home Screen or App Drawer to continue.'}
                  </span>
                </div>
              </Show>
            </Show>
          </Show>
        </div>

        {/* Step 2: Create Account or Sign In */}
        <div
          class={`p-4 rounded-xl border transition-colors space-y-2 ${
            isAuthenticated()
              ? 'border-primary/35 bg-primary/5'
              : 'border-border/60 bg-card/30 opacity-65'
          }`}
        >
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 text-sm font-semibold">
              <Show
                when={isAuthenticated()}
                fallback={
                  <span class="h-6 w-6 rounded-full bg-muted text-muted-foreground text-xs font-bold grid place-items-center">
                    2
                  </span>
                }
              >
                <CheckCircle2 size={20} class="text-primary shrink-0" />
              </Show>
              <span>Create Account or Sign In</span>
            </div>
            <span class={`text-[11px] font-semibold ${isAuthenticated() ? 'text-primary' : 'text-muted-foreground'}`}>
              {isAuthenticated() ? `@${authStore.user()!.username}` : 'After Open'}
            </span>
          </div>
          <Show when={!isAuthenticated()}>
            <p class="text-xs text-muted-foreground leading-relaxed flex items-center gap-1.5">
              <UserPlus size={13} class="shrink-0 text-primary" />
              <span>Once inside the installed PulsePlan app, register a new account or sign in.</span>
            </p>
          </Show>
        </div>

        {/* Step 3: Allow Notifications */}
        <div
          class={`p-4 rounded-xl border transition-colors space-y-3 ${
            isPushActive()
              ? 'border-primary/35 bg-primary/5'
              : !isInstalled() || !isAuthenticated()
              ? 'border-border/60 bg-card/30 opacity-60'
              : 'border-border bg-card/60'
          }`}
        >
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 text-sm font-semibold">
              <Show
                when={isPushActive()}
                fallback={
                  <span class="h-6 w-6 rounded-full bg-muted text-muted-foreground text-xs font-bold grid place-items-center">
                    3
                  </span>
                }
              >
                <CheckCircle2 size={20} class="text-primary shrink-0" />
              </Show>
              <span>Allow Push Notifications</span>
            </div>
            <span class={`text-[11px] font-semibold ${isPushActive() ? 'text-primary' : 'text-muted-foreground'}`}>
              {isPushActive() ? 'Enabled' : isInstalled() && isAuthenticated() ? 'Required' : 'Locked'}
            </span>
          </div>

          <Show when={!isPushActive()}>
            <p class="text-xs text-muted-foreground leading-relaxed">
              {isInstalled() && isAuthenticated()
                ? 'Allow notifications so you receive event invites, reschedules, cancellations, and 15-minute reminders.'
                : 'Complete Steps 1 and 2 inside the installed app before enabling push notifications.'}
            </p>

            <Show when={notificationStore.errorMsg()}>
              <p class="text-xs text-destructive bg-destructive/10 px-3 py-2 rounded-lg">
                {notificationStore.errorMsg()}
              </p>
            </Show>

            <button
              type="button"
              disabled={!isInstalled() || !isAuthenticated() || pushStatus() === 'loading'}
              onClick={() => void notificationStore.enablePush()}
              class="w-full h-10 rounded-xl bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50"
            >
              <Bell size={15} />
              {pushStatus() === 'loading' ? 'Enabling Notifications...' : 'Allow Push Notifications'}
            </button>
          </Show>
        </div>

        {/* Step 4 (Extra Step when arriving via Group Invite Link) */}
        <Show when={hasInvite()}>
          <div
            class={`p-4 rounded-xl border transition-colors space-y-2 ${
              isJoined()
                ? 'border-primary/35 bg-primary/5'
                : 'border-border/60 bg-card/30'
            }`}
          >
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2 text-sm font-semibold">
                <Show
                  when={isJoined()}
                  fallback={
                    <span class="h-6 w-6 rounded-full bg-muted text-muted-foreground text-xs font-bold grid place-items-center">
                      4
                    </span>
                  }
                >
                  <CheckCircle2 size={20} class="text-primary shrink-0" />
                </Show>
                <span class="truncate">Join {inviteName()}</span>
              </div>
              <span class={`text-[11px] font-semibold shrink-0 ${isJoined() ? 'text-primary' : 'text-muted-foreground'}`}>
                {isJoined()
                  ? 'Joined'
                  : inviteStore.joinStatus() === 'loading'
                  ? 'Joining...'
                  : inviteStore.joinStatus() === 'error'
                  ? 'Failed'
                  : 'Automatic'}
              </span>
            </div>

            <Show when={!isJoined()}>
              <Show
                when={inviteStore.joinStatus() === 'error'}
                fallback={
                  <p class="text-xs text-muted-foreground leading-relaxed flex items-center gap-1.5">
                    <Show
                      when={inviteStore.joinStatus() === 'loading'}
                      fallback={<Users size={13} class="shrink-0 text-primary" />}
                    >
                      <Loader2 size={13} class="shrink-0 text-primary animate-spin" />
                    </Show>
                    <span>
                      {isAuthenticated()
                        ? `Joining ${inviteName()}...`
                        : `You will automatically join ${inviteName()} right after creating your account.`}
                    </span>
                  </p>
                }
              >
                <div class="space-y-2">
                  <p class="text-xs text-destructive">{inviteStore.joinError()}</p>
                  <div class="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void inviteStore.completePendingJoin()}
                      class="h-8 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-semibold"
                    >
                      Retry Join
                    </button>
                    <button
                      type="button"
                      onClick={() => inviteStore.clearPendingInvite()}
                      class="h-8 px-3 rounded-lg border border-border text-xs text-muted-foreground"
                    >
                      Skip
                    </button>
                  </div>
                </div>
              </Show>
            </Show>
          </div>
        </Show>
      </div>
    </main>
  );
}
