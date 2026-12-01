import { createEffect, createSignal, onMount, type Accessor } from 'solid-js';
import {
  fetchVietQrBankApps,
  fetchVietQrBanks,
  type VietQrApp,
  type VietQrBank,
} from '@/api/vietqr';
import { resolveBankCode, resolveBankName, resolveDefaultBankAppId } from '@/lib/bills';
import { generateVietQrDataUrl } from '@/lib/vietqr';
import type { SplitBill } from '@/models/schedule';
import { authStore } from '@/stores/authStore';
import { billStore } from '@/stores/billStore';

const PREFERRED_APP_KEY = 'pulseplan_preferred_bank_app';

export function useBillViewModel(
  activeBill: Accessor<SplitBill | undefined>,
  qrEnabled: Accessor<boolean> = () => true,
) {
  const user = () => authStore.user();
  const calendars = () => authStore.calendars();

  const [banks, setBanks] = createSignal<VietQrBank[]>([]);
  const [bankApps, setBankApps] = createSignal<VietQrApp[]>([]);
  const [selectedAppId, setSelectedAppId] = createSignal(
    typeof localStorage !== 'undefined' ? localStorage.getItem(PREFERRED_APP_KEY) || '' : '',
  );
  const [qrUrl, setQrUrl] = createSignal('');
  const [qrError, setQrError] = createSignal('');
  const [busyId, setBusyId] = createSignal<string | null>(null);
  const [cooldownId, setCooldownId] = createSignal<string | null>(null);
  const [actionError, setActionError] = createSignal('');

  onMount(() => {
    void fetchVietQrBanks().then(setBanks);
    void fetchVietQrBankApps().then((apps) => {
      setBankApps(apps);
      if (!selectedAppId()) {
        const fallbackId = resolveDefaultBankAppId(apps, banks(), user()?.bankBin);
        if (fallbackId) setSelectedAppId(fallbackId);
      }
    });
  });

  createEffect(() => {
    const bill = activeBill();
    const u = user();
    if (!qrEnabled() || !bill || !u) {
      setQrUrl('');
      setQrError('');
      return;
    }

    const myShare = bill.shares.find((s) => s.userId === u.id);
    const amount = myShare && bill.creatorId !== u.id ? myShare.amountVnd : 0;
    if (amount <= 0) {
      setQrUrl('');
      setQrError('');
      return;
    }

    setQrUrl('');
    setQrError('');
    void generateVietQrDataUrl({
      bankBin: bill.bankBin,
      accountNumber: bill.bankAccountNumber,
      accountName: bill.creatorName,
      amountVnd: amount,
      memo: `${bill.title} - ${u.displayName}`,
    })
      .then(setQrUrl)
      .catch((err: unknown) => {
        setQrError(err instanceof Error ? err.message : 'Failed to generate VietQR');
      });
  });

  const selectApp = (appId: string) => {
    setSelectedAppId(appId);
    try {
      localStorage.setItem(PREFERRED_APP_KEY, appId);
    } catch {}
  };

  const handleTogglePaid = async (billId: string, uid: string, nextPaid: boolean) => {
    if (busyId() === uid || cooldownId() === uid) return;
    setActionError('');
    setBusyId(uid);
    try {
      await billStore.togglePaid(billId, uid, nextPaid);
      setCooldownId(uid);
      window.setTimeout(() => {
        if (cooldownId() === uid) setCooldownId(null);
      }, 2500);
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Failed to update payment status');
    } finally {
      setBusyId(null);
    }
  };

  const calNameForId = (cid: string) => {
    const c = calendars().find((x) => x.id === cid);
    return c ? (c.isPersonal ? 'Personal' : c.name) : 'Group';
  };

  return {
    bankApps,
    selectedAppId,
    selectApp,
    qrUrl,
    qrError,
    busyId,
    cooldownId,
    actionError,
    setActionError,
    handleTogglePaid,
    calNameForId,
    bankNameForBin: (bin: string) => resolveBankName(banks(), bin),
    bankCodeForBin: (bin: string) => resolveBankCode(banks(), bin),
  };
}
