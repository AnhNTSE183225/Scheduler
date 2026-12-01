import { createSignal, untrack } from 'solid-js';
import { createBill, deleteBill, fetchBills, setBillCompleted, setBillPaid } from '@/api/bills';
import { resolveEntityStatus, type CreateBillPayload, type EntityStatus, type SplitBill } from '@/models/schedule';

const [status, setStatus] = createSignal<EntityStatus>('idle');
const [bills, setBills] = createSignal<SplitBill[]>([]);
const [errorMsg, setErrorMsg] = createSignal<string | null>(null);

function transitionTo(next: EntityStatus, reason: string) {
  const prev = untrack(status);
  if (prev !== next) {
    console.info(`[FSM] Entity bills: ${prev} -> ${next} (Reason: ${reason})`);
    setStatus(next);
  }
}

export const billStore = {
  status,
  bills,
  errorMsg,

  async load() {
    transitionTo('loading', 'Fetching split bills');
    setErrorMsg(null);
    try {
      const res = await fetchBills();
      setBills(res.data.bills);
      const next = resolveEntityStatus(res);
      transitionTo(next === 'idle' ? 'active' : next, `Loaded ${res.data.bills.length} split bill(s)`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load split bills');
      transitionTo('error', 'Split bill load failed');
    }
  },

  async create(payload: CreateBillPayload): Promise<SplitBill> {
    const res = await createBill(payload);
    const created = res.data.bill;
    setBills((prev) => [created, ...prev]);
    return created;
  },

  async togglePaid(billId: string, userId: string, paid: boolean): Promise<SplitBill> {
    const res = await setBillPaid(billId, userId, paid);
    const updated = res.data.bill;
    setBills((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    return updated;
  },

  async toggleCompleted(billId: string, completed: boolean): Promise<SplitBill> {
    const res = await setBillCompleted(billId, completed);
    const updated = res.data.bill;
    setBills((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    return updated;
  },

  async remove(billId: string): Promise<void> {
    await deleteBill(billId);
    setBills((prev) => prev.filter((b) => b.id !== billId));
  },

  removeByCalendar(calendarId: string) {
    setBills((prev) => prev.filter((b) => b.calendarId !== calendarId));
  },
};

if (typeof window !== 'undefined') {
  window.addEventListener('pulseplan:calendar-deleted', (e: Event) => {
    const calId = (e as CustomEvent<string>).detail;
    if (calId) billStore.removeByCalendar(calId);
  });
  window.addEventListener('pulseplan:bills-updated', () => {
    void billStore.load();
  });
}
