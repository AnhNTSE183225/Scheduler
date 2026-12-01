import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import { Check, ChevronDown, ChevronRight, Landmark, Loader2, Plus } from 'lucide-solid';
import { useBillViewModel } from '@/components/bills/billViewModel';
import { MobileBillCreatePage } from '@/components/mobile/MobileBillCreatePage';
import { MobileBillDetailSheet } from '@/components/mobile/MobileBillDetailSheet';
import { SlidingSegmentedControl } from '@/components/ui/SlidingSegmentedControl';
import { formatVnd } from '@/lib/vietqr';
import type { SplitBill } from '@/models/schedule';
import { authStore } from '@/stores/authStore';
import { billStore } from '@/stores/billStore';

export function MobileSplitBillsTab(props: {
  initialBillId?: string | null;
  onClearInitialBill?: () => void;
  onGoProfile: () => void;
}) {
  const user = () => authStore.user();
  const calendars = () => authStore.calendars();
  const hasBankInfo = () =>
    Boolean(user()?.bankBin?.trim() && user()?.bankAccountNumber?.trim());

  const [filterCalId, setFilterCalId] = createSignal<string>('all');
  const [billTab, setBillTab] = createSignal<'active' | 'history'>('active');
  const [groupSheetOpen, setGroupSheetOpen] = createSignal(false);
  const [selectedBillId, setSelectedBillId] = createSignal<string | null>(props.initialBillId ?? null);
  const [creating, setCreating] = createSignal(false);

  const activeBill = createMemo(() =>
    billStore.bills().find((b) => b.id === selectedBillId()),
  );

  const vm = useBillViewModel(activeBill, () => true);

  createEffect(() => {
    void billStore.load();
  });

  createEffect(() => {
    if (props.initialBillId) {
      setSelectedBillId(props.initialBillId);
      props.onClearInitialBill?.();
    }
  });

  const filteredBills = createMemo(() => {
    const f = filterCalId();
    return f === 'all' ? billStore.bills() : billStore.bills().filter((b) => b.calendarId === f);
  });

  const activeBills = createMemo(() => filteredBills().filter((b) => !b.completed));
  const historyBills = createMemo(() => filteredBills().filter((b) => b.completed));
  const displayedBills = createMemo(() =>
    billTab() === 'active' ? activeBills() : historyBills(),
  );

  const totalOwedSummary = createMemo(() => {
    const uid = user()?.id;
    if (!uid) return { total: 0, firstUnpaidBill: undefined as SplitBill | undefined };
    let total = 0;
    let firstUnpaidBill: SplitBill | undefined;
    for (const b of activeBills()) {
      if (b.creatorId === uid) continue;
      const my = b.shares.find((s) => s.userId === uid);
      if (my && !my.paid && my.amountVnd > 0) {
        total += my.amountVnd;
        if (!firstUnpaidBill) firstUnpaidBill = b;
      }
    }
    return { total, firstUnpaidBill };
  });

  return (
    <div class="flex flex-col flex-1 min-h-0 overflow-hidden">
      {/* Header: Title + Group Pill */}
      <div class="px-6 pt-5 pb-2 flex items-center justify-between gap-3 shrink-0">
        <h1 class="text-[21.5px] leading-[26.5px] font-bold">Split Bills</h1>
        <button
          type="button"
          onClick={() => setGroupSheetOpen(true)}
          class="h-9 px-4 rounded-full border border-border bg-card/60 flex items-center gap-1.5 text-sm font-medium"
        >
          <span class="truncate max-w-[140px]">
            {filterCalId() === 'all' ? 'All Groups' : vm.calNameForId(filterCalId())}
          </span>
          <ChevronDown size={13} class="text-muted-foreground" />
        </button>
      </div>

      {/* Content */}
      <div class="flex-1 min-h-0 overflow-y-auto overscroll-contain px-[18px] pt-3 pb-44 flex flex-col gap-[18px]">
        {/* Hero Balance Card */}
        <div class="rounded-[23.5px] border border-border bg-card/60 pt-4 px-[21.5px] pb-5">
          <div class="text-[14.5px] text-muted-foreground">You owe</div>
          <div class="mt-4 text-[30.5px] leading-[36px] font-bold font-mono">
            {formatVnd(totalOwedSummary().total)}
          </div>
          <div class="mt-2 text-xs text-muted-foreground">
            {totalOwedSummary().total > 0
              ? 'Tap below to open your bill and pay via VietQR.'
              : 'All caught up on group bills.'}
          </div>
          <Show when={totalOwedSummary().firstUnpaidBill}>
            {(b) => (
              <button
                type="button"
                onClick={() => setSelectedBillId(b().id)}
                class="mt-5 w-full h-[54px] rounded-full bg-primary text-primary-foreground text-[15px] font-semibold grid place-items-center"
              >
                Pay with VietQR
              </button>
            )}
          </Show>
        </div>

        {/* Active | History Tabs */}
        <SlidingSegmentedControl
          value={billTab()}
          onChange={setBillTab}
          ariaLabel="Split bill status filter"
          className="mobile-view-pill w-full !flex !p-1 !rounded-full !border-border !bg-card/40 !gap-0"
          indicatorClassName="!top-1 !bottom-1 !rounded-full !bg-primary !shadow-sm"
          buttonClassName="flex-1 h-9 !rounded-full !text-xs !font-medium"
          options={[
            { value: 'active', label: `Active (${activeBills().length})` },
            { value: 'history', label: `History (${historyBills().length})` },
          ]}
        />

        <Show when={billStore.status() === 'loading'}>
          <div class="py-8 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Loader2 size={16} class="animate-spin text-primary" /> Loading bills...
          </div>
        </Show>

        <Show when={billStore.status() !== 'loading' && displayedBills().length === 0}>
          <div class="rounded-[23.5px] border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
            <Show
              when={billTab() === 'active'}
              fallback={<>No completed split bills in history yet.</>}
            >
              No active split bills. Tap <strong>+ New Split Bill</strong> below.
            </Show>
          </div>
        </Show>

        <For each={displayedBills()}>
          {(b) => {
            const isCreator = () => b.creatorId === user()?.id;
            const my = () => b.shares.find((s) => s.userId === user()?.id);
            const nonCreators = () => b.shares.filter((s) => s.userId !== b.creatorId);
            const paidCount = () => nonCreators().filter((s) => s.paid).length;
            return (
              <button
                type="button"
                onClick={() => {
                  vm.setActionError('');
                  setSelectedBillId(b.id);
                }}
                class="w-full text-left rounded-[23.5px] border border-border bg-card/60 pt-4 px-[21.5px] pb-5 flex items-center gap-4"
              >
                <div class="flex-1 min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-[20px] leading-[25px] font-bold truncate">{b.title}</span>
                    <Show when={b.completed}>
                      <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        Completed
                      </span>
                    </Show>
                    <Show when={!b.completed && !isCreator() && my()?.paid}>
                      <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary/15 text-primary border border-primary/30">
                        Paid
                      </span>
                    </Show>
                  </div>
                  <div class="mt-1.5 text-xs text-muted-foreground truncate">
                    {vm.calNameForId(b.calendarId)} · {isCreator() ? 'Created by you' : `By ${b.creatorName}`}
                  </div>
                  <div class="mt-0.5 text-xs text-muted-foreground">
                    {isCreator()
                      ? `${paidCount()}/${nonCreators().length} paid`
                      : `${b.items.length} item(s)`}
                  </div>
                </div>
                <div class="text-[15px] font-bold font-mono text-primary shrink-0">
                  {formatVnd(isCreator() ? b.totalVnd : my()?.amountVnd ?? 0)}
                </div>
                <ChevronRight size={18} class="text-muted-foreground shrink-0" />
              </button>
            );
          }}
        </For>
      </div>

      {/* Docked "+ New Split Bill" pill above floating capsule bar */}
      <div class="fixed inset-x-0 bottom-[calc(max(18px,env(safe-area-inset-bottom))+68px)] z-20 px-4">
        <Show
          when={hasBankInfo()}
          fallback={
            <button
              type="button"
              onClick={props.onGoProfile}
              class="w-full h-[54px] rounded-full border border-primary/40 bg-popover/95 backdrop-blur-xl text-primary text-[15px] font-semibold inline-flex items-center justify-center gap-2 shadow-xl"
            >
              <Landmark size={16} /> Set up Bank in Profile to Create
            </button>
          }
        >
          <button
            type="button"
            onClick={() => setCreating(true)}
            class="w-full h-[54px] rounded-full bg-primary text-primary-foreground text-[15px] font-semibold inline-flex items-center justify-center gap-2 shadow-xl"
          >
            <Plus size={18} /> New Split Bill
          </button>
        </Show>
      </div>

      {/* Group Filter Bottom Sheet */}
      <Show when={groupSheetOpen()}>
        <div
          class="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end mobile-backdrop-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setGroupSheetOpen(false);
          }}
        >
          <div class="w-full rounded-t-[23.5px] bg-popover border-t border-border p-5 pb-[max(20px,env(safe-area-inset-bottom))] space-y-3 mobile-sheet-up">
            <div class="w-10 h-1 rounded-full bg-border mx-auto" />
            <div class="text-base font-bold">Filter by Group</div>
            <div class="space-y-1 max-h-64 overflow-y-auto">
              <button
                type="button"
                onClick={() => {
                  setFilterCalId('all');
                  setGroupSheetOpen(false);
                }}
                class="w-full px-3 py-3 rounded-2xl flex items-center justify-between text-sm font-medium hover:bg-accent/60"
              >
                <span>All Groups</span>
                <Show when={filterCalId() === 'all'}>
                  <Check size={16} class="text-primary" />
                </Show>
              </button>
              <For each={calendars()}>
                {(c) => (
                  <button
                    type="button"
                    onClick={() => {
                      setFilterCalId(c.id);
                      setGroupSheetOpen(false);
                    }}
                    class="w-full px-3 py-3 rounded-2xl flex items-center justify-between text-sm font-medium hover:bg-accent/60"
                  >
                    <span>{c.isPersonal ? 'Personal' : c.name}</span>
                    <Show when={filterCalId() === c.id}>
                      <Check size={16} class="text-primary" />
                    </Show>
                  </button>
                )}
              </For>
            </div>
          </div>
        </div>
      </Show>

      <MobileBillDetailSheet
        bill={activeBill}
        bankApps={vm.bankApps}
        selectedAppId={vm.selectedAppId}
        onSelectApp={vm.selectApp}
        qrUrl={vm.qrUrl}
        qrError={vm.qrError}
        busyId={vm.busyId}
        cooldownId={vm.cooldownId}
        actionError={vm.actionError}
        onTogglePaid={vm.handleTogglePaid}
        calNameForId={vm.calNameForId}
        bankNameForBin={vm.bankNameForBin}
        bankCodeForBin={vm.bankCodeForBin}
        onClose={() => setSelectedBillId(null)}
      />

      <MobileBillCreatePage
        open={creating()}
        preferredCalendarId={filterCalId()}
        onBack={() => setCreating(false)}
        onCreated={(billId) => {
          setCreating(false);
          setSelectedBillId(billId);
        }}
      />
    </div>
  );
}
