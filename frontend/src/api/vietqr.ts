export interface VietQrBank {
  id: number;
  name: string;
  code: string;
  bin: string;
  shortName: string;
  logo: string;
}

export interface VietQrApp {
  appId: string;
  appName: string;
  bankName: string;
  deeplink: string;
  autofill?: number;
}

let cachedBanks: VietQrBank[] | null = null;
let inflightBanks: Promise<VietQrBank[]> | null = null;
const cachedApps: Partial<Record<'ios' | 'android', VietQrApp[]>> = {};

export function detectMobileOs(): 'ios' | 'android' | 'other' {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent || '';
  if (/iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    return 'ios';
  }
  if (/Android/i.test(ua)) return 'android';
  return 'other';
}

export async function fetchVietQrBankApps(platform?: 'ios' | 'android'): Promise<VietQrApp[]> {
  const os = platform ?? (detectMobileOs() === 'ios' ? 'ios' : 'android');
  if (cachedApps[os]) return cachedApps[os]!;
  const url =
    os === 'ios'
      ? 'https://api.vietqr.io/v2/ios-app-deeplinks'
      : 'https://api.vietqr.io/v2/android-app-deeplinks';
  try {
    const res = await fetch(url);
    const json = (await res.json()) as { apps?: VietQrApp[] };
    const list = Array.isArray(json?.apps) ? json.apps : [];
    cachedApps[os] = list;
    return list;
  } catch {
    return [];
  }
}

export async function fetchVietQrBanks(): Promise<VietQrBank[]> {
  if (cachedBanks) return cachedBanks;
  if (inflightBanks) return inflightBanks;

  inflightBanks = fetch('https://api.vietqr.io/v2/banks')
    .then((r) => r.json())
    .then((json: { data?: VietQrBank[] }) => {
      cachedBanks = Array.isArray(json?.data) ? json.data : [];
      return cachedBanks;
    })
    .catch(() => {
      inflightBanks = null;
      return [];
    });

  return inflightBanks;
}
