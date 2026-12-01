import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import { ArrowLeft, Landmark, Loader2, Plus, Receipt, X } from 'lucide-solid';
import { useBillViewModel } from '@/components/bills/billViewModel';
import { DesktopBillCreateForm } from '@/components/schedule/DesktopBillCreateForm';
import { DesktopBillDetailView } from '@/components/schedule/DesktopBillDetailView';
import { Dialog } from '@/components/ui/Dialog';
import { SlidingSegmentedControl } from '@/components/ui/SlidingSegmentedControl';
import { formatVnd } from '@/lib/vietqr';
import type { SplitBill } from '@/models/schedule';
import { authStore } from '@/stores/authStore';
import { billStore } from '@/stores/billStore';

export function SplitBillModal(props: {
  open: boolean;
  initialBillId?: string | null;
  onClose: () => void;
  onOpenProfile: () => void;
}) {
  const user = () => authStore.user();
  const hasBankInfo = () =>
    Boolean(user()?.bankBin?.trim() && user()?.bankAccountNumber?.trim());

  const [mode, setMode] = createSignal<'list' | 'create' | 'detail'>('list');
  const [listTab, setListTab] = createSignal<'active' | 'history'>('active');
  const [selectedBillId, setSelectedBillId] = createSignal<string | null>(null);

  const activeBill = createMemo<SplitBill | undefined>(() =>
    billStore.bills().find((b) => b.id === selectedBillId()),
  );
  const vm = useBillViewModel(activeBill, () => mode() === 'detail');

  createEffect(() => {
    if (!props.open) return;
    void billStore.load();
    vm.setActionError('');
    if (props.initialBillId) {
      setSelectedBillId(props.initialBillId);
      setMode('detail');
    } else {
      setMode('list');
      setSelectedBillId(null);
    }
  });

  const activeBills = createMemo(() => billStore.bills().filter((b) => !b.completed));
  const historyBills = createMemo(() => billStore.bills().filter((b) => b.completed));
  const displayedBills = createMemo(() =>
    listTab() === 'active' ? activeBills() : historyBills(),
  );

  return (
    <Dialog open={props.open} onClose={props.onClose} maxWidthClass="max-w-2xl">
      <div class="px-6 py-4 border-b border-border shrink-0 bg-card/90 flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          <Show when={mode() !== 'list'}>
            <button
              type="button"
              onClick={() => {
                vm.setActionError('');
                setMode('list');
              }}
              class="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent"
              aria-label="Back"
            >
              <ArrowLeft size={16} />
            </button>
          </Show>
          <Receipt size={18} class="text-primary shrink-0" />
          <h3 class="text-lg font-bold truncate">
            {mode() === 'create'
              ? 'New Split Bill'
              : mode() === 'detail'
              ? activeBill()?.title || 'Split Bill'
              : 'Split Bills'}
          </h3>
        </div>
        <button
          type="button"
          onClick={props.onClose}
          class="p-1.5 rounded-lg text-muted-foreground hover:text-foreground"
        >
          <X size={16} />
        </button>
      </div>

      <div class="flex-1 overflow-y-auto overflow-x-hidden px-6 py-5 space-y-5">
        <Show when={mode() === 'list'}>
          <div class="flex items-center justify-between gap-3 flex-wrap">
            <p class="text-xs text-muted-foreground">
              Split group expenses evenly or per-person and pay via VietQR.
            </p>
            <Show
              when={hasBankInfo()}
              fallback={
                <button
                  type="button"
                  onClick={() => {
                    props.onClose();
                    props.onOpenProfile();
                  }}
                  class="h-9 px-3.5 rounded-lg border border-primary/40 bg-primary/10 text-primary text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-primary/20"
                >
                  <Landmark size={14} /> Set up Bank in Profile to Create
                </button>
              }
            >
              <button
                type="button"
                onClick={() => setMode('create')}
                class="h-9 px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
              >
                <Plus size={14} /> New Split Bill
              </button>
            </Show>
          </div>

          <SlidingSegmentedControl
            value={listTab()}
            onChange={setListTab}
            ariaLabel="Split bill status filter"
            className="w-full"
            buttonClassName="flex-1 py-1.5 text-xs font-medium"
            options={[
              { value: 'active', label: `Active (${activeBills().length})` },
              { value: 'history', label: `History (${historyBills().length})` },
            ]}
          />

          <Show when={billStore.status() === 'loading'}>
            <div class="py-10 flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <Loader2 size={16} class="animate-spin text-primary" /> Loading bills...
            </div>
          </Show>

          <Show when={billStore.status() !== 'loading' && displayedBills().length === 0}>
            <div class="py-12 text-center space-y-2 border border-dashed border-border rounded-xl">
              <Receipt size={28} class="mx-auto text-muted-foreground/60" />
              <div class="text-sm font-semibold">
                {listTab() === 'active' ? 'No active split bills' : 'No completed bills yet'}
              </div>
              <p class="text-xs text-muted-foreground">
                {listTab() === 'active'
                  ? 'Create a split bill to divide group expenses and share a VietQR code.'
                  : 'Bills marked as completed by their owner will appear here.'}
              </p>
            </div>
          </Show>

          <div class="space-y-2.5">
            <For each={displayedBills()}>
              {(b) => {
                const isCreator = () => b.creatorId === user()?.id;
                const myShare = () => b.shares.find((s) => s.userId === user()?.id);
                const nonCreatorShares = () => b.shares.filter((s) => s.userId !== b.creatorId);
                const paidCount = () => nonCreatorShares().filter((s) => s.paid).length;

                return (
                  <button
                    type="button"
                    onClick={() => {
                      vm.setActionError('');
                      setSelectedBillId(b.id);
                      setMode('detail');
                    }}
                    class="w-full p-4 rounded-xl border border-border bg-card/60 hover:bg-accent/50 transition-colors text-left flex items-center justify-between gap-3"
                  >
                    <div class="min-w-0 space-y-1">
                      <div class="flex items-center gap-2 flex-wrap">
                        <span class="text-sm font-bold truncate">{b.title}</span>
                        <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/25">
                          {vm.calNameForId(b.calendarId)}
                        </span>
                        <Show when={b.completed}>
                          <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                            Completed
                          </span>
                        </Show>
                        <Show when={!b.completed && !isCreator() && myShare()?.paid}>
                          <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/30">
                            Paid
                          </span>
                        </Show>
                      </div>
                      <div class="text-xs text-muted-foreground">
                        By {isCreator() ? 'you' : b.creatorName} · {b.items.length} item(s) · Total {formatVnd(b.totalVnd)}
                      </div>
                    </div>

                    <div class="text-right shrink-0">
                      <Show
                        when={isCreator()}
                        fallback={
                          <div>
                            <div class="text-xs text-muted-foreground">
                              {myShare()?.paid ? 'Paid' : 'You owe'}
                            </div>
                            <div class="text-sm font-bold text-primary font-mono">
                              {formatVnd(myShare()?.amountVnd ?? 0)}
                            </div>
                          </div>
                        }
                      >
                        <div class="text-xs font-semibold text-primary">
                          {paidCount()}/{nonCreatorShares().length} paid
                        </div>
                        <div class="text-[11px] text-muted-foreground">Creator</div>
                      </Show>
                    </div>
                  </button>
                );
              }}
            </For>
          </div>
        </Show>

        <Show when={mode() === 'create'}>
          <DesktopBillCreateForm
            onCancel={() => setMode('list')}
            onCreated={(billId) => {
              setSelectedBillId(billId);
              setMode('detail');
            }}
          />
        </Show>

        <Show when={mode() === 'detail'}>
          <DesktopBillDetailView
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
            onDeleted={() => setMode('list')}
          />
        </Show>
      </div>
    </Dialog>
  );
}
