import { Show, createEffect, createSignal, on } from 'solid-js';
import { Loader2, Users, X } from 'lucide-solid';
import { SlidingSegmentedControl } from '@/components/ui/SlidingSegmentedControl';
import { authStore } from '@/stores/authStore';
import { inviteStore } from '@/stores/inviteStore';

type AuthMode = 'login' | 'register';

export function LoginPage() {
  const [mode, setMode] = createSignal<AuthMode>(
    inviteStore.pendingJoinCode() ? 'register' : 'login',
  );
  const [displayName, setDisplayName] = createSignal('');
  const [username, setUsername] = createSignal('');
  const [password, setPassword] = createSignal('');
  const [confirmPassword, setConfirmPassword] = createSignal('');
  const [localError, setLocalError] = createSignal('');

  createEffect(
    on(
      () => inviteStore.pendingJoinCode(),
      (code) => {
        if (code) setMode('register');
      },
      { defer: true },
    ),
  );

  const busy = () => authStore.status() === 'loading';
  const hasInvite = () => Boolean(inviteStore.pendingJoinCode());
  const inviteName = () => inviteStore.invitePreview()?.name || 'this group';

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setConfirmPassword('');
    setLocalError('');
    authStore.clearError();
  };

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    setLocalError('');
    authStore.clearError();

    const u = username().trim();
    const p = password();

    if (mode() === 'register') {
      const dn = displayName().trim().replace(/\s+/g, ' ');
      setDisplayName(dn);
      setUsername(u);
      if (!dn || dn.length > 80) {
        setLocalError('Display name must be 1–80 characters.');
        return;
      }
      if (u.length < 3 || u.length > 32 || !/^[a-zA-Z0-9._-]+$/.test(u)) {
        setLocalError('Username must be 3–32 characters (letters, numbers, ., _, -).');
        return;
      }
      if (p.length < 8 || p.length > 128) {
        setLocalError('Password must be 8–128 characters.');
        return;
      }
      if (p !== confirmPassword()) {
        setLocalError('Passwords do not match.');
        return;
      }
      await authStore.register(dn, u, p);
    } else {
      setUsername(u);
      if (!u || !p) {
        setLocalError('Please enter your username and password.');
        return;
      }
      if (u.length < 3 || u.length > 32 || !/^[a-zA-Z0-9._-]+$/.test(u)) {
        setLocalError('Username must be 3–32 characters (letters, numbers, ., _, -).');
        return;
      }
      await authStore.login(u, p);
    }
  };

  return (
    /* SCREEN 2: Account Setup Inside Installed App (forced-step2-account) */
    <div class="min-h-dvh flex flex-col w-full max-w-[430px] mx-auto">
      <form onSubmit={(e) => void handleSubmit(e)} class="flex-1 flex flex-col">
        <div class="px-[18px] pt-6 pb-8 flex-1 flex flex-col">
          {/* Step Tracker */}
          <div class="px-3 flex items-center gap-3">
            <div class="flex gap-1.5">
              <span class="w-3 h-3 rounded-full bg-primary" />
              <span class="w-3 h-3 rounded-full border border-border" />
            </div>
            <span class="text-[13.5px] font-medium text-muted-foreground">Step 1 of 2 • Account</span>
          </div>

          {/* Group Invite Pill */}
          <Show when={hasInvite()}>
            <div class="mt-5 px-3">
              <div class="inline-flex items-center gap-2 h-[36px] pl-3.5 pr-2 rounded-full border border-primary/35 bg-primary/10 text-[13.5px] font-medium text-primary max-w-full">
                <Users size={13} class="shrink-0" />
                <span class="truncate">Joining {inviteName()}</span>
                <button
                  type="button"
                  onClick={() => inviteStore.clearPendingInvite()}
                  aria-label="Dismiss group invite"
                  class="w-5 h-5 rounded-full hover:bg-primary/20 grid place-items-center shrink-0"
                >
                  <X size={11} />
                </button>
              </div>
            </div>
          </Show>

          {/* Headline & Subtitle */}
          <div class="mt-5 px-3">
            <h1 class="text-[30px] leading-[36px] font-bold font-display tracking-tight">
              {mode() === 'register' ? 'Create your profile' : 'Welcome back'}
            </h1>
            <p class="mt-3 text-sm text-muted-foreground leading-relaxed">
              {hasInvite()
                ? mode() === 'register'
                  ? `Set up your PulsePlan account to join ${inviteName()} automatically.`
                  : `Sign in to your account to join ${inviteName()}.`
                : mode() === 'register'
                ? 'Set up your name, username, and password to start scheduling with friends.'
                : 'Sign in with your PulsePlan username and password.'}
            </p>
          </div>

          {/* Mode Toggle */}
          <div class="mt-5">
            <SlidingSegmentedControl<AuthMode>
              value={mode()}
              onChange={switchMode}
              options={[
                { value: 'register', label: 'Register' },
                { value: 'login', label: 'Sign In' },
              ]}
              className="w-full !rounded-full !p-1"
              indicatorClassName="!top-1 !bottom-1 !rounded-full !bg-primary"
              buttonClassName="flex-1 h-9 !rounded-full text-xs font-semibold"
              ariaLabel="Authentication mode"
            />
          </div>

          {/* Card-Wrapped Pill Inputs */}
          <div class="mt-5 flex flex-col gap-3.5">
            <Show when={mode() === 'register'}>
              <div class="border border-border bg-card/60 rounded-[23.5px] px-[21.5px] pt-3.5 pb-4">
                <label class="text-[13.5px] text-muted-foreground block">Display name</label>
                <input
                  type="text"
                  autocomplete="name"
                  value={displayName()}
                  onInput={(e) => setDisplayName(e.currentTarget.value)}
                  placeholder="Alex Nguyen"
                  class="mt-2.5 w-full h-[50px] rounded-full border border-border bg-background/60 px-5 text-sm text-foreground outline-none focus:border-primary"
                />
              </div>
            </Show>

            <div class="border border-border bg-card/60 rounded-[23.5px] px-[21.5px] pt-3.5 pb-4">
              <label class="text-[13.5px] text-muted-foreground block">Username</label>
              <div class="mt-2.5 h-[50px] rounded-full border border-border bg-background/60 px-5 flex items-center gap-1.5 focus-within:border-primary">
                <span class="text-sm text-muted-foreground select-none">@</span>
                <input
                  type="text"
                  autocomplete="username"
                  value={username()}
                  onInput={(e) => setUsername(e.currentTarget.value)}
                  placeholder="alex_ng"
                  class="flex-1 min-w-0 bg-transparent text-sm text-foreground outline-none"
                />
              </div>
            </div>

            <div class="border border-border bg-card/60 rounded-[23.5px] px-[21.5px] pt-3.5 pb-4">
              <label class="text-[13.5px] text-muted-foreground block">Password</label>
              <input
                type="password"
                autocomplete={mode() === 'register' ? 'new-password' : 'current-password'}
                value={password()}
                onInput={(e) => setPassword(e.currentTarget.value)}
                placeholder={mode() === 'register' ? 'At least 8 characters' : 'Enter your password'}
                class="mt-2.5 w-full h-[50px] rounded-full border border-border bg-background/60 px-5 text-sm text-foreground outline-none focus:border-primary"
              />
              <Show when={mode() === 'register'}>
                <label class="mt-3.5 text-[13.5px] text-muted-foreground block">Confirm password</label>
                <input
                  type="password"
                  autocomplete="new-password"
                  value={confirmPassword()}
                  onInput={(e) => setConfirmPassword(e.currentTarget.value)}
                  placeholder="Re-type your password"
                  class={`mt-2.5 w-full h-[50px] rounded-full border bg-background/60 px-5 text-sm text-foreground outline-none ${
                    confirmPassword().length > 0 && confirmPassword() !== password()
                      ? 'border-destructive focus:border-destructive'
                      : 'border-border focus:border-primary'
                  }`}
                />
                <Show when={confirmPassword().length > 0 && confirmPassword() !== password()}>
                  <p class="mt-1.5 text-[11px] text-destructive px-2">Passwords do not match.</p>
                </Show>
              </Show>
            </div>
          </div>

          <Show when={localError() || authStore.errorMsg()}>
            <p class="mt-4 text-xs text-destructive font-medium px-2">
              {localError() || authStore.errorMsg()}
            </p>
          </Show>
        </div>

        {/* Docked Bottom CTA */}
        <div class="mt-auto sticky bottom-0 px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] bg-gradient-to-t from-background via-background/95 to-transparent">
          <button
            type="submit"
            disabled={busy()}
            class="w-full h-[56px] rounded-full bg-primary text-primary-foreground text-[15px] font-semibold flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.99] disabled:opacity-60 transition-all shadow-lg"
          >
            <Show when={busy()}>
              <Loader2 size={16} class="animate-spin" />
            </Show>
            <span>
              {busy()
                ? mode() === 'register'
                  ? 'Creating account...'
                  : 'Signing in...'
                : mode() === 'register'
                ? 'Continue to Alerts →'
                : 'Sign In & Continue →'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
