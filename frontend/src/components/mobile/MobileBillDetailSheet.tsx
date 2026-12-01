import { For, Show, createEffect, createSignal, type Accessor } from 'solid-js';
import { Check, Clock, Copy, Download, ExternalLink, Trash2, X } from 'lucide-solid';
import type { VietQrApp } from '@/api/vietqr';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { computeMemberBillItems } from '@/lib/bills';
import { buildVietQrDeeplink, formatVnd, saveQrImage } from '@/lib/vietqr';
import type { SplitBill } from '@/models/schedule';
import { authStore } from '@/stores/authStore';
import { billStore } from '@/stores/billStore';

export interface MobileBillDetailSheetProps {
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
  onClose: () => void;
}

export function MobileBillDetailSheet(props: MobileBillDetailSheetProps) {
  const user = () => authStore.user();
  const [copiedAcc, setCopiedAcc] = createSignal(false);
  const [completing, setCompleting] = createSignal(false);
  const [confirmDelete, setConfirmDelete] = createSignal(false);

  createEffect(() => {
    void props.bill()?.id;
    setConfirmDelete(false);
  });

  return (
    <Show when={props.bill()}>
      {(bill) => {
        const isCreator = () => bill().creatorId === user()?.id;
        const my = () => bill().shares.find((s) => s.userId === user()?.id);
        const shareName = (uid: string) =>
          bill().shares.find((s) => s.userId === uid)?.displayName || 'Member';
        const myItems = () => computeMemberBillItems(bill(), user()?.id || '');

        return (
          <div
            class="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end mobile-backdrop-in"
            onClick={(e) => {
              if (e.target === e.currentTarget) props.onClose();
            }}
          >
            <div class="w-full max-h-[90dvh] rounded-t-[23.5px] bg-popover border-t border-border flex flex-col overflow-hidden mobile-sheet-up">
              <div class="pt-2.5 flex justify-center shrink-0">
                <div class="w-10 h-1 rounded-full bg-border" />
              </div>
              <div class="px-6 pt-3 pb-3 flex items-start justify-between gap-3 shrink-0">
                <div class="min-w-0">
                  <h2 class="text-2xl font-bold truncate">{bill().title}</h2>
                  <div class="text-xs text-muted-foreground mt-0.5">
                    {props.calNameForId(bill().calendarId)} ·{' '}
                    {isCreator() ? 'Created by you' : `By ${bill().creatorName}`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={props.onClose}
                  aria-label="Close"
                  class="w-10 h-10 rounded-full border border-border grid place-items-center shrink-0"
                >
                  <X size={16} />
                </button>
              </div>

              <div class="flex-1 min-h-0 overflow-y-auto overscroll-contain px-[18px] pb-[max(24px,env(safe-area-inset-bottom))] space-y-4">
                <Show when={bill().completed}>
                  <div class="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 flex items-center justify-between gap-2 text-xs font-medium text-emerald-300">
                    <span class="inline-flex items-center gap-1.5">
                      <Check size={14} /> Completed
                      <Show when={bill().completedAt}>
                        <span class="text-emerald-300/80">
                          · {new Date(bill().completedAt! * 1000).toLocaleDateString()}
                        </span>
                      </Show>
                    </span>
                    <span class="inline-flex items-center gap-1 text-[11px] text-emerald-300/80">
                      <Clock size={12} /> Archived
                    </span>
                  </div>
                </Show>

                {/* Recipient View */}
                <Show when={!isCreator() && my()}>
                  {(m) => (
                    <>
                      <div class="rounded-[23.5px] border border-border bg-card/60 px-5 py-4 flex items-center justify-between gap-3">
                        <div class="min-w-0">
                          <div class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Your Payment Status
                          </div>
                          <div class="text-xs text-muted-foreground mt-0.5">
                            {bill().completed
                              ? 'This bill has been completed by the owner.'
                              : m().paid
                              ? `${bill().creatorName} is notified that you paid.`
                              : `Tap when you've paid to notify ${bill().creatorName}.`}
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
                          class={`h-10 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border shrink-0 disabled:opacity-60 ${
                            m().paid
                              ? 'border-primary/40 bg-primary/15 text-primary'
                              : 'border-primary bg-primary text-primary-foreground'
                          }`}
                        >
                          <Check size={13} />
                          {m().paid ? 'Paid' : 'Mark as Paid'}
                        </button>
                      </div>

                      <Show when={m().amountVnd > 0}>
                        <div class="rounded-[23.5px] border border-primary/35 bg-primary/5 p-5 space-y-4">
                          <div class="flex items-center justify-between gap-2">
                            <div>
                              <div class="text-xs text-muted-foreground">You owe</div>
                              <div class="text-3xl font-bold font-mono text-primary">
                                {formatVnd(m().amountVnd)}
                              </div>
                            </div>
                            <div class="text-right text-xs">
                              <div class="font-semibold">{props.bankNameForBin(bill().bankBin)}</div>
                              <button
                                type="button"
                                onClick={async () => {
                                  await navigator.clipboard.writeText(bill().bankAccountNumber);
                                  setCopiedAcc(true);
                                  setTimeout(() => setCopiedAcc(false), 2000);
                                }}
                                class="inline-flex items-center gap-1 font-mono text-primary mt-0.5"
                              >
                                {bill().bankAccountNumber}
                                <Show when={copiedAcc()} fallback={<Copy size={11} />}>
                                  <Check size={11} />
                                </Show>
                              </button>
                            </div>
                          </div>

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
                              className="w-full"
                            />
                          </Show>

                          <div class="flex gap-2">
                            <Show when={props.selectedAppId()}>
                              <a
                                href={buildVietQrDeeplink({
                                  appId: props.selectedAppId(),
                                  accountNumber: bill().bankAccountNumber,
                                  bankCode: props.bankCodeForBin(bill().bankBin),
                                  amountVnd: m().amountVnd,
                                  memo: `${bill().title} - ${user()?.displayName || ''}`,
                                  accountName: bill().creatorName,
                                })}
                                target="_blank"
                                rel="noopener noreferrer"
                                class="flex-1 h-12 rounded-full bg-primary text-primary-foreground text-sm font-semibold inline-flex items-center justify-center gap-2"
                              >
                                <ExternalLink size={15} /> Open Banking App
                              </a>
                            </Show>
                            <Show when={props.qrUrl()}>
                              <button
                                type="button"
                                onClick={() => void saveQrImage(props.qrUrl(), `vietqr-${bill().id}.png`)}
                                class="h-12 px-4 rounded-full border border-border bg-card/80 text-xs font-semibold inline-flex items-center gap-1.5"
                              >
                                <Download size={14} /> Save QR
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
                                {app().appName} only opens the app via link. Use <strong>Save QR</strong> and import from Photos/Gallery.
                              </p>
                            )}
                          </Show>

                          <Show when={props.qrUrl()}>
                            <div class="bg-white p-3 rounded-2xl w-fit mx-auto">
                              <img src={props.qrUrl()} alt="VietQR" class="w-44 h-44 object-contain" />
                            </div>
                          </Show>
                          <Show when={props.qrError()}>
                            <p class="text-xs text-destructive">{props.qrError()}</p>
                          </Show>
                        </div>
                      </Show>

                      <div class="rounded-[23.5px] border border-border bg-card/60 p-5 space-y-3">
                        <div class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Your Breakdown
                        </div>
                        <For each={myItems()}>
                          {(it) => (
                            <div class="flex items-start justify-between gap-3 text-sm">
                              <div class="min-w-0">
                                <span class={it.shareAmount < 0 ? 'text-rose-400 font-medium' : 'font-medium'}>
                                  {it.name}
                                </span>
                                <Show when={it.splitCount > 1}>
                                  <span class="ml-2 text-[11px] text-muted-foreground">
                                    (1/{it.splitCount})
                                  </span>
                                </Show>
                              </div>
                              <span class={`font-mono font-semibold shrink-0 ${it.shareAmount < 0 ? 'text-rose-400' : ''}`}>
                                {formatVnd(it.shareAmount)}
                              </span>
                            </div>
                          )}
                        </For>
                        <div class="pt-3 border-t border-border flex items-center justify-between">
                          <span class="text-xs font-bold uppercase text-muted-foreground">Your Total</span>
                          <span class={`text-lg font-bold font-mono ${m().amountVnd < 0 ? 'text-rose-400' : 'text-primary'}`}>
                            {formatVnd(m().amountVnd)}
                          </span>
                        </div>
                      </div>
                    </>
                  )}
                </Show>

                {/* Creator View */}
                <Show when={isCreator()}>
                  <div class="rounded-[23.5px] border border-border bg-card/60 p-5 space-y-3">
                    <div class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Bill Breakdown
                    </div>
                    <For each={bill().items}>
                      {(it) => (
                        <div class="flex items-start justify-between gap-3 text-sm">
                          <div class="min-w-0">
                            <span class={it.amountVnd < 0 ? 'text-rose-400 font-medium' : 'font-medium'}>
                              {it.name}
                            </span>
                            <span class="ml-2 text-[11px] text-muted-foreground">
                              {it.scope === 'all'
                                ? 'ALL'
                                : it.memberIds.map((id) => `@${shareName(id)}`).join(', ')}
                            </span>
                          </div>
                          <span class={`font-mono font-semibold shrink-0 ${it.amountVnd < 0 ? 'text-rose-400' : ''}`}>
                            {formatVnd(it.amountVnd)}
                          </span>
                        </div>
                      )}
                    </For>
                    <div class="pt-3 border-t border-border flex items-center justify-between">
                      <span class="text-xs font-bold uppercase text-muted-foreground">Total</span>
                      <span class="text-lg font-bold font-mono">{formatVnd(bill().totalVnd)}</span>
                    </div>
                  </div>

                  <div class="rounded-[23.5px] border border-border bg-card/60 p-5 space-y-3">
                    <div class="flex items-center justify-between gap-2">
                      <div class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Payment Status (Only visible to you)
                      </div>
                      <Show when={bill().completed}>
                        <span class="text-[11px] text-muted-foreground">Locked (reopen to edit)</span>
                      </Show>
                    </div>
                    <For each={bill().shares.filter((s) => s.userId !== bill().creatorId)}>
                      {(s) => (
                        <div class="flex items-center justify-between gap-3 py-1.5 border-b border-border/50 last:border-0">
                          <div class="min-w-0">
                            <div class="text-sm font-semibold truncate">{s.displayName}</div>
                            <div class="text-xs font-mono text-muted-foreground">{formatVnd(s.amountVnd)}</div>
                          </div>
                          <button
                            type="button"
                            disabled={
                              props.busyId() === s.userId ||
                              props.cooldownId() === s.userId ||
                              bill().completed
                            }
                            onClick={() => void props.onTogglePaid(bill().id, s.userId, !s.paid)}
                            class={`h-9 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border disabled:opacity-60 ${
                              s.paid
                                ? 'border-primary/40 bg-primary/15 text-primary'
                                : 'border-border bg-card/80 text-muted-foreground'
                            }`}
                          >
                            <Check size={12} /> {s.paid ? 'Paid' : 'Mark Paid'}
                          </button>
                        </div>
                      )}
                    </For>
                  </div>

                  <Show when={props.actionError()}>
                    <p class="text-xs text-destructive bg-destructive/10 border border-destructive/25 px-3 py-2 rounded-xl">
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
                      class={`h-10 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 ${
                        bill().completed
                          ? 'border border-border bg-card/80 text-foreground'
                          : 'bg-primary text-primary-foreground'
                      }`}
                    >
                      <Check size={13} />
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
                          class="h-10 px-4 rounded-full border border-destructive/30 text-destructive text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Trash2 size={13} /> Delete Bill
                        </button>
                      }
                    >
                      <div class="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          class="h-10 px-4 rounded-full border border-border text-xs"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await billStore.remove(bill().id);
                            props.onClose();
                          }}
                          class="h-10 px-4 rounded-full bg-destructive text-destructive-foreground text-xs font-semibold"
                        >
                          Confirm Delete
                        </button>
                      </div>
                    </Show>
                  </div>
                </Show>
              </div>
            </div>
          </div>
        );
      }}
    </Show>
  );
}
