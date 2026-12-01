import { For, Index, Show, createEffect, createMemo, createSignal } from 'solid-js';
import { Plus, Trash2, Users } from 'lucide-solid';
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

export interface DesktopBillCreateFormProps {
  onCancel: () => void;
  onCreated: (billId: string) => void;
}

export function DesktopBillCreateForm(props: DesktopBillCreateFormProps) {
  const user = () => authStore.user();
  const calendars = () => authStore.calendars();

  const [calId, setCalId] = createSignal('');
  const [title, setTitle] = createSignal('');
  const [participantIds, setParticipantIds] = createSignal<string[]>([]);
  const [items, setItems] = createSignal<DraftItem[]>([createEmptyDraftItem()]);
  const [saving, setSaving] = createSignal(false);
  const [formError, setFormError] = createSignal('');

  createEffect(() => {
    const cals = calendars();
    if (calId()) return;
    const firstGroup = cals.find((c) => !c.isPersonal) || cals[0];
    const cid = firstGroup?.id || '';
    setCalId(cid);
    const members = scheduleStore.membersByCalendar()[cid] || [];
    setParticipantIds(members.map((m) => m.id));
  });

  const calMembers = createMemo(() => scheduleStore.membersByCalendar()[calId()] || []);
  const previewTotals = createMemo(() => computeBillPreviewTotals(items(), participantIds()));

  const handleCreate = async (e: Event) => {
    e.preventDefault();
    const check = validateAndBuildBillPayload({
      calendarId: calId(),
      title: title(),
      participantIds: participantIds(),
      items: items(),
      emptyParticipantsMsg: 'Select at least one member to include in the split.',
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
    <form onSubmit={(e) => void handleCreate(e)} class="space-y-5">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="flex flex-col gap-1.5">
          <span class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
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
              badge: c.isPersonal ? 'Personal' : 'Group',
            }))}
            ariaLabel="Select calendar"
          />
        </div>

        <div class="flex flex-col gap-1.5">
          <span class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
            Bill Title
          </span>
          <input
            type="text"
            maxLength={120}
            value={title()}
            onInput={(e) => setTitle(e.currentTarget.value)}
            placeholder="e.g. Weekend BBQ"
            class="w-full h-9 px-3 rounded-lg border border-border bg-card/70 text-sm text-foreground outline-none focus:border-primary"
          />
        </div>
      </div>

      {/* Included members for ALL */}
      <div class="flex flex-col gap-2">
        <span class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
          <Users size={12} class="text-primary" />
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
                  class={`px-2.5 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 border transition-colors ${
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

      {/* Expense items */}
      <div class="space-y-3">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
            Expenses (VND)
          </span>
          <button
            type="button"
            onClick={() =>
              setItems((prev) => [...prev, createEmptyDraftItem(`-${prev.length}`)])
            }
            class="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
          >
            <Plus size={12} /> Add Expense
          </button>
        </div>

        <div class="space-y-2.5">
          <Index each={items()}>
            {(it, idx) => (
              <div class="p-3 rounded-xl border border-border bg-card/50 space-y-2.5">
                <div class="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                  <input
                    type="text"
                    maxLength={120}
                    value={it().name}
                    onInput={(e) => {
                      const val = e.currentTarget.value;
                      setItems((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, name: val } : x)),
                      );
                    }}
                    placeholder="Expense name (e.g. Food)"
                    class="flex-1 min-w-[140px] h-9 px-3 rounded-lg border border-border bg-card/80 text-xs text-foreground outline-none focus:border-primary"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setItems((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, amountStr: toggleSignedVndPrefix(x.amountStr) } : x,
                        ),
                      )
                    }
                    title="Toggle positive / negative (credit)"
                    class={`h-9 w-9 rounded-lg border text-xs font-bold shrink-0 grid place-items-center ${
                      it().amountStr.startsWith('-')
                        ? 'border-rose-500/40 bg-rose-500/15 text-rose-400'
                        : 'border-border bg-card/80 text-muted-foreground hover:text-foreground'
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
                      setItems((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, amountStr: val } : x)),
                      );
                    }}
                    placeholder="Amount (VND)"
                    class={`w-32 h-9 px-3 rounded-lg border bg-card/80 text-xs font-mono text-right outline-none focus:border-primary ${
                      it().amountStr.startsWith('-')
                        ? 'border-rose-500/40 text-rose-400'
                        : 'border-border text-foreground'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setItems((prev) =>
                        prev.map((x, i) =>
                          i === idx
                            ? { ...x, scope: x.scope === 'all' ? 'selected' : 'all' }
                            : x,
                        ),
                      )
                    }
                    class={`h-9 px-2.5 rounded-lg border text-xs font-semibold shrink-0 ${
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
                      class="h-9 w-9 rounded-lg border border-border hover:bg-destructive/15 hover:text-destructive grid place-items-center shrink-0"
                      aria-label="Remove item"
                    >
                      <Trash2 size={13} />
                    </button>
                  </Show>
                </div>

                <Show when={it().scope === 'selected'}>
                  <div class="flex flex-wrap gap-1.5 pt-1">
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
                            class={`px-2 py-1 rounded-full text-[11px] font-medium border ${
                              picked()
                                ? 'border-amber-500/50 bg-amber-500/20 text-foreground'
                                : 'border-border bg-card/40 text-muted-foreground'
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
      </div>

      {/* Live summary */}
      <div class="p-4 rounded-xl border border-border bg-card/70 space-y-2">
        <div class="flex items-center justify-between text-xs font-semibold">
          <span class="text-muted-foreground">Total Bill</span>
          <span class="text-base font-bold font-mono text-foreground">
            {formatVnd(previewTotals().total)}
          </span>
        </div>
        <div class="pt-2 border-t border-border/70 space-y-1">
          <For each={calMembers().filter((m) => previewTotals().byUser.has(m.id))}>
            {(m) => (
              <div class="flex items-center justify-between text-xs">
                <span class="text-muted-foreground">
                  {m.name}{m.id === user()?.id ? ' (you)' : ''}
                </span>
                <span class="font-mono font-semibold">
                  {formatVnd(previewTotals().byUser.get(m.id) ?? 0)}
                </span>
              </div>
            )}
          </For>
        </div>
      </div>

      <Show when={formError()}>
        <p class="text-xs text-destructive bg-destructive/10 px-3 py-2 rounded-lg">{formError()}</p>
      </Show>

      <div class="flex justify-end gap-2">
        <button
          type="button"
          onClick={props.onCancel}
          class="h-9 px-4 rounded-lg border border-border text-xs font-medium hover:bg-accent"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving()}
          class="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 disabled:opacity-50"
        >
          {saving() ? 'Sending...' : 'Send Split Bill'}
        </button>
      </div>
    </form>
  );
}
