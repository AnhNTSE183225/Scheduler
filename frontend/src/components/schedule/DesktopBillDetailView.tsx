import { For, Show, createEffect, createSignal, type Accessor } from 'solid-js';
import { Check, Copy, Download, ExternalLink, Trash2 } from 'lucide-solid';
import type { VietQrApp } from '@/api/vietqr';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { computeMemberBillItems } from '@/lib/bills';
import { buildVietQrDeeplink, formatVnd, saveQrImage } from '@/lib/vietqr';
import type { SplitBill } from '@/models/schedule';
import { authStore } from '@/stores/authStore';
import { billStore } from '@/stores/billStore';

export interface DesktopBillDetailViewProps {
  bill: Accessor<SplitBill | undefined>;
  bankApps: Accessor<VietQrApp[]>;
  selectedAppId: Accessor<string>;
  onSelectApp: (appId: string) => void;
  qrUrl: Accessor<string>;
  qrError: Accessor<string>;
  busyId: Accessor<string | null>;
  cooldownId: Accessor<string | null>;
  actionError: Accessor<string>;
  onTogglePaid: (billId: string, uid: string, nextPaid: boolean) => Promise<void>;
  calNameForId: (cid: string) => string;
  bankNameForBin: (bin: string) => string;
  bankCodeForBin: (bin: string) => string;
  onDeleted: () => void;
}

export function DesktopBillDetailView(props: DesktopBillDetailViewProps) {
  const user = () => authStore.user();
  const [copiedAcc, setCopiedAcc] = createSignal(false);
  const [completing, setCompleting] = createSignal(false);
  const [confirmDelete, setConfirmDelete] = createSignal(false);

  createEffect(() => {
    void props.bill()?.id;
    setConfirmDelete(false);
  });

  const copyAccount = async (acc: string) => {
    await navigator.clipboard.writeText(acc);
    setCopiedAcc(true);
    setTimeout(() => setCopiedAcc(false), 2000);
  };

  return (
    <Show when={props.bill()}>
      {(bill) => {
        const isCreator = () => bill().creatorId === user()?.id;
        const myShare = () => bill().shares.find((s) => s.userId === user()?.id);
        const shareName = (uid: string) =>
          bill().shares.find((s) => s.userId === uid)?.displayName || 'Member';
        const myItems = () => computeMemberBillItems(bill(), user()?.id || '');

        return (
          <div class="space-y-5">
            <div class="flex items-center justify-between gap-2 text-xs text-muted-foreground flex-wrap">
              <span class="flex items-center gap-2 flex-wrap">
                <span>
                  {props.calNameForId(bill().calendarId)} · Requested by{' '}
                  <strong class="text-foreground">
                    {isCreator() ? 'you' : bill().creatorName}
                  </strong>
                </span>
                <Show when={bill().completed}>
                  <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    Completed
                    <Show when={bill().completedAt}>
                      {' '}· {new Date(bill().completedAt! * 1000).toLocaleDateString()}
                    </Show>
                  </span>
                </Show>
              </span>
              <span>{new Date(bill().createdAt * 1000).toLocaleDateString()}</span>
            </div>

            {/* Receipt / Bill Breakdown */}
            <Show
              when={isCreator()}
              fallback={
                <div class="p-4 rounded-xl border border-border bg-card/70 space-y-3">
                  <div class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Your Bill Breakdown
                  </div>

                  <div class="space-y-2">
                    <For each={myItems()}>
                      {(it) => {
                        const isNeg = it.shareAmount < 0;
                        return (
                          <div class="flex items-start justify-between gap-3 text-xs">
                            <div class="min-w-0">
                              <span class={`font-medium ${isNeg ? 'text-rose-400' : 'text-foreground'}`}>
                                {it.name}
                              </span>
                              <Show when={it.splitCount > 1}>
                                <span class="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                                  1/{it.splitCount} of {formatVnd(it.fullAmount)}
                                </span>
                              </Show>
                            </div>
                            <span
                              class={`font-mono font-semibold shrink-0 text-right ${
                                isNeg ? 'text-rose-400' : 'text-foreground'
                              }`}
                            >
                              {formatVnd(it.shareAmount)}
                            </span>
                          </div>
                        );
                      }}
                    </For>
                  </div>

                  <div class="pt-3 border-t border-border flex items-center justify-between">
                    <span class="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Your Total
                    </span>
                    <span
                      class={`text-base font-bold font-mono ${
                        (myShare()?.amountVnd ?? 0) < 0 ? 'text-rose-400' : 'text-primary'
                      }`}
                    >
                      {formatVnd(myShare()?.amountVnd ?? 0)}
                    </span>
                  </div>
                </div>
              }
            >
              <div class="p-4 rounded-xl border border-border bg-card/70 space-y-3">
                <div class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Bill Breakdown
                </div>

                <div class="space-y-2">
                  <For each={bill().items}>
                    {(it) => {
                      const isNeg = it.amountVnd < 0;
                      return (
                        <div class="flex items-start justify-between gap-3 text-xs">
                          <div class="min-w-0">
                            <span class={`font-medium ${isNeg ? 'text-rose-400' : 'text-foreground'}`}>
                              {it.name}
                            </span>
                            <span class="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                              {it.scope === 'all'
                                ? 'ALL'
                                : it.memberIds.map((id) => `@${shareName(id)}`).join(', ')}
                            </span>
                          </div>
                          <span
                            class={`font-mono font-semibold shrink-0 text-right ${
                              isNeg ? 'text-rose-400' : 'text-foreground'
                            }`}
                          >
                            {formatVnd(it.amountVnd)}
                          </span>
                        </div>
                      );
                    }}
                  </For>
                </div>

                <div class="pt-3 border-t border-border flex items-center justify-between">
                  <span class="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Total
                  </span>
                  <span class="text-base font-bold font-mono">{formatVnd(bill().totalVnd)}</span>
                </div>
              </div>
            </Show>

            {/* Participant's own payment status toggle */}
            <Show when={!isCreator() && myShare()}>
              {(m) => (
                <div class="p-4 rounded-xl border border-border bg-card/60 flex items-center justify-between gap-3">
                  <div class="min-w-0">
                    <div class="text-xs font-semibold text-foreground">Your Payment Status</div>
                    <div class="text-[11px] text-muted-foreground">
                      {bill().completed
                        ? 'This bill has been completed by the owner.'
                        : m().paid
                        ? `${bill().creatorName} has been notified that you paid.`
                        : `Mark as paid after transferring to notify ${bill().creatorName}.`}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={
                      props.busyId() === user()?.id ||
                      props.cooldownId() === user()?.id ||
                      bill().completed
                    }
                    onClick={() => {
                      const uid = user()?.id;
                      if (uid) void props.onTogglePaid(bill().id, uid, !m().paid);
                    }}
                    class={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border shrink-0 disabled:opacity-60 transition-colors ${
                      m().paid
                        ? 'border-primary/40 bg-primary/15 text-primary'
                        : 'border-primary bg-primary text-primary-foreground hover:opacity-90'
                    }`}
                  >
                    <Check size={12} />
                    {m().paid ? 'Paid' : 'Mark as Paid'}
                  </button>
                </div>
              )}
            </Show>

            {/* Participant's own share + VietQR */}
            <Show when={!isCreator() && myShare() && myShare()!.amountVnd > 0}>
              <div class="p-4 rounded-xl border border-primary/35 bg-primary/5 space-y-4">
                <div class="flex items-center justify-between gap-3">
                  <div>
                    <div class="text-xs text-muted-foreground">Your Share</div>
                    <div class="text-xl font-bold font-mono text-primary">
                      {formatVnd(myShare()!.amountVnd)}
                    </div>
                  </div>
                  <div class="text-right text-xs">
                    <div class="font-semibold">{props.bankNameForBin(bill().bankBin)}</div>
                    <button
                      type="button"
                      onClick={() => void copyAccount(bill().bankAccountNumber)}
                      class="inline-flex items-center gap-1 font-mono text-primary hover:underline mt-0.5"
                    >
                      {bill().bankAccountNumber}
                      <Show when={copiedAcc()} fallback={<Copy size={11} />}>
                        <Check size={11} />
                      </Show>
                    </button>
                  </div>
                </div>

                <Show when={props.qrUrl()}>
                  <div class="flex flex-col items-center gap-2 bg-white p-3 rounded-xl w-fit mx-auto">
                    <img
                      src={props.qrUrl()}
                      alt="VietQR Payment Code"
                      class="w-52 h-52 object-contain"
                    />
                  </div>
                </Show>
                <Show when={props.qrError()}>
                  <p class="text-xs text-destructive">{props.qrError()}</p>
                </Show>

                <div class="pt-2 border-t border-primary/20 space-y-2.5">
                  <div class="text-[11px] font-semibold text-muted-foreground">
                    Pay on this device (Android / iOS)
                  </div>
                  <div class="flex flex-col sm:flex-row gap-2">
                    <Show when={props.bankApps().length > 0}>
                      <CustomSelect
                        value={props.selectedAppId()}
                        onChange={props.onSelectApp}
                        options={props.bankApps().map((a) => ({
                          value: a.appId,
                          label: a.appName,
                          badge: a.autofill ? 'Auto-fill' : 'App only',
                        }))}
                        placeholder="Choose your banking app..."
                        searchable
                        searchPlaceholder="Search banking app..."
                        ariaLabel="Choose your banking app"
                        className="flex-1 min-w-0"
                      />
                    </Show>
                    <Show when={props.selectedAppId()}>
                      <a
                        href={buildVietQrDeeplink({
                          appId: props.selectedAppId(),
                          accountNumber: bill().bankAccountNumber,
                          bankCode: props.bankCodeForBin(bill().bankBin),
                          amountVnd: myShare()!.amountVnd,
                          memo: `${bill().title} - ${user()?.displayName || ''}`,
                          accountName: bill().creatorName,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        class="h-9 px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 shrink-0"
                      >
                        <ExternalLink size={13} />
                        Open Banking App
                      </a>
                    </Show>
                    <Show when={props.qrUrl()}>
                      <button
                        type="button"
                        onClick={() =>
                          void saveQrImage(
                            props.qrUrl(),
                            `vietqr-${bill().title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`,
                          )
                        }
                        class="h-9 px-3 rounded-lg border border-border bg-card/80 hover:bg-accent text-xs font-medium inline-flex items-center justify-center gap-1.5 shrink-0"
                      >
                        <Download size={13} />
                        Save QR
                      </button>
                    </Show>
                  </div>
                  <Show
                    when={(() => {
                      const app = props.bankApps().find((a) => a.appId === props.selectedAppId());
                      return app && !app.autofill ? app : null;
                    })()}
                  >
                    {(app) => (
                      <p class="text-[11px] text-amber-400/90 leading-relaxed">
                        Note: {app().appName} only opens the app via link (does not auto-fill amount/account). Use <strong>Save QR</strong> and import from Gallery/Photos, or copy the account number above.
                      </p>
                    )}
                  </Show>
                </div>
              </div>
            </Show>

            {/* Creator-Only Payment Tracker */}
            <Show when={isCreator()}>
              <div class="p-4 rounded-xl border border-border bg-card/60 space-y-3">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Payment Status (Only visible to you)
                  </span>
                  <Show when={bill().completed}>
                    <span class="text-[11px] text-muted-foreground">Locked (reopen to edit)</span>
                  </Show>
                </div>

                <div class="space-y-2">
                  <For each={bill().shares.filter((s) => s.userId !== bill().creatorId)}>
                    {(s) => (
                      <div class="flex items-center justify-between gap-3 py-1.5 border-b border-border/50 last:border-0">
                        <div class="min-w-0">
                          <div class="text-xs font-semibold truncate">{s.displayName}</div>
                          <div class="text-[11px] font-mono text-muted-foreground">
                            {formatVnd(s.amountVnd)}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={
                            props.busyId() === s.userId ||
                            props.cooldownId() === s.userId ||
                            bill().completed
                          }
                          onClick={() => void props.onTogglePaid(bill().id, s.userId, !s.paid)}
                          class={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors disabled:opacity-60 ${
                            s.paid
                              ? 'border-primary/40 bg-primary/15 text-primary'
                              : 'border-border bg-card/80 text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          <Check size={12} />
                          {s.paid ? 'Paid' : 'Mark Paid'}
                        </button>
                      </div>
                    )}
                  </For>
                </div>
              </div>

              <Show when={props.actionError()}>
                <p class="text-xs text-destructive bg-destructive/10 border border-destructive/25 px-3 py-2 rounded-lg">
                  {props.actionError()}
                </p>
              </Show>

              <div class="flex items-center justify-between gap-2 flex-wrap">
                <button
                  type="button"
                  disabled={completing()}
                  onClick={async () => {
                    setCompleting(true);
                    try {
                      await billStore.toggleCompleted(bill().id, !bill().completed);
                    } finally {
                      setCompleting(false);
                    }
                  }}
                  class={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 ${
                    bill().completed
                      ? 'border border-border bg-card/80 text-foreground hover:bg-accent'
                      : 'bg-primary text-primary-foreground hover:opacity-90'
                  }`}
                >
                  <Check size={12} />
                  {completing()
                    ? 'Saving...'
                    : bill().completed
                    ? 'Reopen Bill'
                    : 'Mark Completed'}
                </button>

                <Show
                  when={confirmDelete()}
                  fallback={
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      class="h-8 px-3 rounded-lg border border-destructive/30 text-destructive text-xs font-medium hover:bg-destructive/10 inline-flex items-center gap-1.5"
                    >
                      <Trash2 size={12} /> Delete Bill
                    </button>
                  }
                >
                  <div class="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      class="h-8 px-3 rounded-lg border border-border text-xs"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await billStore.remove(bill().id);
                        props.onDeleted();
                      }}
                      class="h-8 px-3 rounded-lg bg-destructive text-destructive-foreground text-xs font-semibold"
                    >
                      Confirm Delete
                    </button>
                  </div>
                </Show>
              </div>
            </Show>
          </div>
        );
      }}
    </Show>
  );
}
