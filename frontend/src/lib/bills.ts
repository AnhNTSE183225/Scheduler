import type { VietQrApp, VietQrBank } from '@/api/vietqr';
import type { CreateBillPayload, SplitBill } from '@/models/schedule';

export interface DraftItem {
  id: string;
  name: string;
  amountStr: string;
  scope: 'all' | 'selected';
  memberIds: string[];
}

export interface MemberItemShare {
  id: string;
  name: string;
  fullAmount: number;
  splitCount: number;
  shareAmount: number;
}

export function createEmptyDraftItem(suffix = ''): DraftItem {
  return {
    id: `draft-${Date.now()}${suffix}`,
    name: '',
    amountStr: '',
    scope: 'all',
    memberIds: [],
  };
}

export function parseSignedVnd(raw: string): number {
  const trimmed = raw.trim();
  const isNeg = trimmed.startsWith('-');
  const digits = trimmed.replace(/[^\d]/g, '').slice(0, 12);
  const num = Math.round(Number(digits) || 0);
  return isNeg && num > 0 ? -num : num;
}

export function sanitizeSignedVndInput(raw: string): string {
  const isNeg = raw.trim().startsWith('-');
  const digits = raw.replace(/[^\d]/g, '').slice(0, 12);
  return isNeg ? `-${digits}` : digits;
}

export function toggleSignedVndPrefix(amountStr: string): string {
  const isNeg = amountStr.startsWith('-');
  const digits = amountStr.replace(/[^\d]/g, '');
  return isNeg ? digits : `-${digits}`;
}

export function computeBillPreviewTotals(
  items: DraftItem[],
  participantIds: string[],
): { total: number; byUser: Map<string, number> } {
  const map = new Map<string, number>();
  for (const id of participantIds) map.set(id, 0);
  let total = 0;

  for (const it of items) {
    const amt = parseSignedVnd(it.amountStr);
    if (amt === 0) continue;
    const targets = it.scope === 'all' ? participantIds : it.memberIds;
    if (targets.length === 0) continue;
    const base = Math.trunc(amt / targets.length);
    const rem = amt % targets.length;
    const step = rem >= 0 ? 1 : -1;
    const absRem = Math.abs(rem);
    targets.forEach((uid, idx) => {
      map.set(uid, (map.get(uid) ?? 0) + base + (idx < absRem ? step : 0));
    });
    total += amt;
  }
  return { total, byUser: map };
}

export function computeMemberBillItems(bill: SplitBill, userId: string): MemberItemShare[] {
  if (!userId) return [];
  return bill.items
    .map((it) => {
      const targets = it.scope === 'all' ? bill.participantIds : it.memberIds;
      const idx = targets.indexOf(userId);
      if (idx === -1 || targets.length === 0) return null;
      const base = Math.trunc(it.amountVnd / targets.length);
      const rem = it.amountVnd % targets.length;
      const step = rem >= 0 ? 1 : -1;
      const shareAmount = base + (idx < Math.abs(rem) ? step : 0);
      return {
        id: it.id,
        name: it.name,
        fullAmount: it.amountVnd,
        splitCount: targets.length,
        shareAmount,
      };
    })
    .filter((x): x is MemberItemShare => x !== null);
}

export function validateAndBuildBillPayload(params: {
  calendarId: string;
  title: string;
  participantIds: string[];
  items: DraftItem[];
  emptyParticipantsMsg?: string;
}): { error?: string; payload?: CreateBillPayload } {
  if (!params.title.trim()) {
    return { error: 'Give this split bill a title.' };
  }
  if (params.participantIds.length === 0) {
    return { error: params.emptyParticipantsMsg || 'Select at least one member.' };
  }

  const parsedItems = params.items
    .map((it) => ({
      name: it.name.trim(),
      amountVnd: parseSignedVnd(it.amountStr),
      scope: it.scope,
      memberIds: it.scope === 'selected' ? it.memberIds : [],
    }))
    .filter((it) => it.name || it.amountVnd !== 0);

  if (parsedItems.length === 0) {
    return { error: 'Add at least one expense item.' };
  }
  for (const it of parsedItems) {
    if (!it.name) return { error: 'Every expense item needs a name.' };
    if (it.amountVnd === 0) {
      return { error: `Enter a non-zero VND amount for "${it.name}".` };
    }
    if (it.scope === 'selected' && it.memberIds.length === 0) {
      return { error: `Select at least one person for "${it.name}".` };
    }
  }

  return {
    payload: {
      calendarId: params.calendarId,
      title: params.title.trim(),
      participantIds: params.participantIds,
      items: parsedItems,
    },
  };
}

export function resolveBankName(banks: VietQrBank[], bin: string): string {
  const b = banks.find((x) => x.bin === bin);
  return b ? `${b.shortName} (${b.code})` : `BIN ${bin}`;
}

export function resolveBankCode(banks: VietQrBank[], bin: string): string {
  const b = banks.find((x) => x.bin === bin);
  return b?.code || bin;
}

export function resolveDefaultBankAppId(
  apps: VietQrApp[],
  banks: VietQrBank[],
  userBankBin?: string | null,
): string {
  if (apps.length === 0) return '';
  const userCode = banks.find((b) => b.bin === userBankBin)?.code?.toLowerCase();
  const matched = userCode ? apps.find((a) => a.appId.toLowerCase() === userCode) : undefined;
  return matched?.appId || apps[0].appId;
}
