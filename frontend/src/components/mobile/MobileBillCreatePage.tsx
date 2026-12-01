import { For, Index, Show, createEffect, createMemo, createSignal } from 'solid-js';
import { ArrowLeft, Plus, Trash2 } from 'lucide-solid';
import { AvatarBadge } from '@/components/schedule/AvatarBadge';
import { CustomSelect } from '@/components/ui/CustomSelect';
import {
  computeBillPreviewTotals,
  createEmptyDraftItem,
  sanitizeSignedVndInput,
  toggleSignedVndPrefix,
  validateAndBuildBillPayload,
  type DraftItem,
} from '@/lib/bills';
import { formatVnd } from '@/lib/vietqr';
import { authStore } from '@/stores/authStore';
import { billStore } from '@/stores/billStore';
import { scheduleStore } from '@/stores/scheduleStore';

export interface MobileBillCreatePageProps {
  open: boolean;
  preferredCalendarId?: string;
  onBack: () => void;
  onCreated: (billId: string) => void;
}

export function MobileBillCreatePage(props: MobileBillCreatePageProps) {
  const user = () => authStore.user();
  const calendars = () => authStore.calendars();

  const [calId, setCalId] = createSignal('');
  const [title, setTitle] = createSignal('');
  const [participantIds, setParticipantIds] = createSignal<string[]>([]);
  const [items, setItems] = createSignal<DraftItem[]>([createEmptyDraftItem()]);
  const [saving, setSaving] = createSignal(false);
  const [formError, setFormError] = createSignal('');

  createEffect(() => {
    if (!props.open) return;
    const cals = calendars();
    const preferred =
      props.preferredCalendarId && props.preferredCalendarId !== 'all'
        ? cals.find((c) => c.id === props.preferredCalendarId)
        : undefined;
    const firstGroup = preferred || cals.find((c) => !c.isPersonal) || cals[0];
    const cid = firstGroup?.id || '';
    setCalId(cid);
    const members = scheduleStore.membersByCalendar()[cid] || [];
    setParticipantIds(members.map((m) => m.id));
    setTitle('');
    setItems([createEmptyDraftItem()]);
    setFormError('');
  });

  const calMembers = createMemo(() => scheduleStore.membersByCalendar()[calId()] || []);
  const previewTotals = createMemo(() => computeBillPreviewTotals(items(), participantIds()));

  const handleCreate = async (e?: Event) => {
    e?.preventDefault();
    const check = validateAndBuildBillPayload({
      calendarId: calId(),
      title: title(),
      participantIds: participantIds(),
      items: items(),
    });
    if (check.error || !check.payload) {
      setFormError(check.error || 'Invalid bill form');
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      const created = await billStore.create(check.payload);
      props.onCreated(created.id);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Failed to create split bill');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Show when={props.open}>
      <div class="fixed inset-0 z-50 bg-background flex flex-col mobile-page-in">
        <div class="px-4 py-3 border-b border-border flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={props.onBack}
            class="h-10 w-10 rounded-full border border-border grid place-items-center"
            aria-label="Back"
          >
            <ArrowLeft size={18} />
          </button>
          <h2 class="text-base font-bold">New Split Bill</h2>
          <span class="w-10" />
        </div>

        <form
          id="mobile-create-bill-form"
          onSubmit={(e) => void handleCreate(e)}
          class="flex-1 overflow-y-auto px-[18px] py-5 space-y-5"
        >
          <div class="space-y-1.5">
            <span class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Calendar / Group
            </span>
            <CustomSelect
              value={calId()}
              onChange={(cid) => {
                setCalId(cid);
                const members = scheduleStore.membersByCalendar()[cid] || [];
                setParticipantIds(members.map((m) => m.id));
              }}
              options={calendars().map((c) => ({
                value: c.id,
                label: c.isPersonal ? 'Personal' : c.name,
              }))}
              className="w-full"
            />
          </div>

          <div class="space-y-1.5">
            <span class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Bill Title
            </span>
            <input
              type="text"
              maxLength={120}
              value={title()}
              onInput={(e) => setTitle(e.currentTarget.value)}
              placeholder="e.g. Weekend BBQ"
              class="w-full h-11 px-4 rounded-2xl border border-border bg-card/70 text-sm outline-none focus:border-primary"
            />
          </div>

          <div class="space-y-2">
            <span class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Included in ALL ({participantIds().length}/{calMembers().length})
            </span>
            <div class="flex flex-wrap gap-2">
              <For each={calMembers()}>
                {(m) => {
                  const active = () => participantIds().includes(m.id);
                  return (
                    <button
                      type="button"
                      onClick={() =>
                        setParticipantIds((prev) =>
                          prev.includes(m.id) ? prev.filter((x) => x !== m.id) : [...prev, m.id],
                        )
                      }
                      class={`px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 border ${
                        active()
                          ? 'border-primary/50 bg-primary/15 text-foreground'
                          : 'border-border bg-card/50 text-muted-foreground'
                      }`}
                    >
                      <AvatarBadge name={m.name} avatar={m.avatar} size={16} />
                      <span>{m.name}{m.id === user()?.id ? ' (you)' : ''}</span>
                    </button>
                  );
                }}
              </For>
            </div>
          </div>

          <div class="space-y-3">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Expenses (VND)
              </span>
              <button
                type="button"
                onClick={() =>
                  setItems((prev) => [...prev, createEmptyDraftItem(`-${prev.length}`)])
                }
                class="text-xs font-semibold text-primary inline-flex items-center gap-1"
              >
                <Plus size={13} /> Add Expense
              </button>
            </div>

            <Index each={items()}>
              {(it, idx) => (
                <div class="p-3.5 rounded-[20px] border border-border bg-card/60 space-y-2.5">
                  <input
                    type="text"
                    maxLength={120}
                    value={it().name}
                    onInput={(e) => {
                      const val = e.currentTarget.value;
                      setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, name: val } : x)));
                    }}
                    placeholder="Expense name (e.g. Food)"
                    class="w-full h-10 px-3 rounded-xl border border-border bg-card/80 text-sm outline-none focus:border-primary"
                  />
                  <div class="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setItems((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, amountStr: toggleSignedVndPrefix(x.amountStr) } : x,
                          ),
                        )
                      }
                      class={`h-10 w-10 rounded-xl border text-sm font-bold shrink-0 grid place-items-center ${
                        it().amountStr.startsWith('-')
                          ? 'border-rose-500/40 bg-rose-500/15 text-rose-400'
                          : 'border-border bg-card/80 text-muted-foreground'
                      }`}
                    >
                      {it().amountStr.startsWith('-') ? '−' : '+'}
                    </button>
                    <input
                      type="text"
                      inputMode="text"
                      maxLength={13}
                      value={it().amountStr}
                      onInput={(e) => {
                        const val = sanitizeSignedVndInput(e.currentTarget.value);
                        setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, amountStr: val } : x)));
                      }}
                      placeholder="Amount (VND)"
                      class={`flex-1 h-10 px-3 rounded-xl border bg-card/80 text-sm font-mono text-right outline-none focus:border-primary ${
                        it().amountStr.startsWith('-') ? 'border-rose-500/40 text-rose-400' : 'border-border'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setItems((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, scope: x.scope === 'all' ? 'selected' : 'all' } : x,
                          ),
                        )
                      }
                      class={`h-10 px-3 rounded-xl border text-xs font-semibold shrink-0 ${
                        it().scope === 'all'
                          ? 'border-primary/40 bg-primary/15 text-primary'
                          : 'border-amber-500/40 bg-amber-500/15 text-amber-400'
                      }`}
                    >
                      {it().scope === 'all' ? 'ALL' : 'Specific'}
                    </button>
                    <Show when={items().length > 1}>
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        class="h-10 w-10 rounded-xl border border-border text-destructive grid place-items-center shrink-0"
                        aria-label="Remove item"
                      >
                        <Trash2 size={14} />
                      </button>
                    </Show>
                  </div>

                  <Show when={it().scope === 'selected'}>
                    <div class="flex flex-wrap gap-1.5">
                      <For each={calMembers()}>
                        {(m) => {
                          const picked = () => it().memberIds.includes(m.id);
                          return (
                            <button
                              type="button"
                              onClick={() =>
                                setItems((prev) =>
                                  prev.map((x, i) =>
                                    i === idx
                                      ? {
                                          ...x,
                                          memberIds: picked()
                                            ? x.memberIds.filter((id) => id !== m.id)
                                            : [...x.memberIds, m.id],
                                        }
                                      : x,
                                  ),
                                )
                              }
                              class={`px-2.5 py-1 rounded-full text-xs border ${
                                picked()
                                  ? 'border-amber-500/50 bg-amber-500/20 text-foreground'
                                  : 'border-border text-muted-foreground'
                              }`}
                            >
                              @{m.name}
                            </button>
                          );
                        }}
                      </For>
                    </div>
                  </Show>
                </div>
              )}
            </Index>
          </div>

          <div class="p-4 rounded-[20px] border border-border bg-card/70 space-y-2">
            <div class="flex justify-between text-sm font-bold">
              <span class="text-muted-foreground">Total Bill</span>
              <span class="font-mono">{formatVnd(previewTotals().total)}</span>
            </div>
            <div class="pt-2 border-t border-border/60 space-y-1">
              <For each={calMembers().filter((m) => previewTotals().byUser.has(m.id))}>
                {(m) => (
                  <div class="flex justify-between text-xs">
                    <span class="text-muted-foreground">{m.name}</span>
                    <span class="font-mono font-semibold">
                      {formatVnd(previewTotals().byUser.get(m.id) ?? 0)}
                    </span>
                  </div>
                )}
              </For>
            </div>
          </div>

          <Show when={formError()}>
            <p class="text-xs text-destructive bg-destructive/10 px-3 py-2 rounded-xl">{formError()}</p>
          </Show>
        </form>

        <div class="px-[18px] pt-3 pb-[max(16px,env(safe-area-inset-bottom))] border-t border-border bg-background shrink-0">
          <button
            type="submit"
            form="mobile-create-bill-form"
            disabled={saving()}
            class="w-full h-[54px] rounded-full bg-primary text-primary-foreground text-[15px] font-semibold disabled:opacity-50"
          >
            {saving() ? 'Sending...' : 'Send Split Bill'}
          </button>
        </div>
      </div>
    </Show>
  );
}
