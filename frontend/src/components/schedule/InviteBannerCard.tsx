import { Show } from 'solid-js';
import { CheckCircle2, Loader2, Users, X } from 'lucide-solid';
import { inviteStore } from '@/stores/inviteStore';

export function InviteBannerCard(props: { stepLabel?: string; compact?: boolean }) {
  const code = () => inviteStore.pendingJoinCode();
  const preview = () => inviteStore.invitePreview();
  const joined = () => inviteStore.justJoinedGroup();
  const visible = () => Boolean(code() || joined());

  const groupName = () => joined()?.name || preview()?.name || 'Shared Calendar Group';

  return (
    <Show when={visible()}>
      <div class="w-full rounded-2xl border border-primary/35 bg-primary/10 px-4 py-3.5 space-y-1.5">
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="h-8 w-8 rounded-xl bg-primary/20 border border-primary/35 text-primary grid place-items-center shrink-0">
              <Show when={!joined()} fallback={<CheckCircle2 size={16} />}>
                <Users size={16} />
              </Show>
            </span>
            <div class="min-w-0">
              <div class="text-[11px] font-semibold uppercase tracking-wider text-primary flex items-center gap-1.5">
                <span>{joined() ? 'Group Joined' : props.stepLabel || 'Group Invite Active'}</span>
                <Show when={inviteStore.previewStatus() === 'loading'}>
                  <Loader2 size={11} class="animate-spin" />
                </Show>
              </div>
              <p class="text-sm font-bold text-foreground truncate">{groupName()}</p>
            </div>
          </div>

          <Show when={code() && !joined()}>
            <button
              type="button"
              onClick={() => inviteStore.clearPendingInvite()}
              title="Dismiss group invite"
              aria-label="Dismiss group invite"
              class="h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground hover:bg-card/60 grid place-items-center shrink-0"
            >
              <X size={14} />
            </button>
          </Show>
        </div>

        <Show when={!props.compact}>
          <Show
            when={joined()}
            fallback={
              <Show
                when={inviteStore.previewStatus() !== 'error'}
                fallback={
                  <p class="text-xs text-destructive">
                    {inviteStore.previewError() || 'This invite link appears invalid or expired.'}
                  </p>
                }
              >
                <p class="text-xs text-muted-foreground leading-relaxed">
                  <Show when={preview()}>
                    {(p) => (
                      <>
                        {p().memberCount} {p().memberCount === 1 ? 'member' : 'members'}
                        {p().description ? ` · ${p().description}` : ''}
                        {' — '}
                      </>
                    )}
                  </Show>
                  Your invite stays attached through app install and account registration.
                </p>
              </Show>
            }
          >
            {(cal) => (
              <p class="text-xs text-primary/90">
                You are now a member of <strong>{cal().name}</strong>.
              </p>
            )}
          </Show>
        </Show>
      </div>
    </Show>
  );
}
