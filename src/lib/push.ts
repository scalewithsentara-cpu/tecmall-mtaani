import { useEffect, useState } from 'react';
import { auth } from './firebase';

/** Client side of /api/push: phone and browser alerts for enquiries. */

export type AlertState = 'unsupported' | 'ios-install' | 'denied' | 'off' | 'on' | 'loading';

function supported(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

function isIosBrowserTab(): boolean {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches;
  return ios && !standalone;
}

async function api(body: Record<string, unknown>, signedIn = true) {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (signedIn) {
    const user = auth?.currentUser;
    if (!user) throw new Error('Please sign in again.');
    headers.authorization = `Bearer ${await user.getIdToken()}`;
  }
  const res = await fetch('/api/push', { method: 'POST', headers, body: JSON.stringify(body) });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; publicKey?: string };
  if (!res.ok || !data.ok) throw new Error('Alerts could not be set up. Please try again.');
  return data;
}

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function registration() {
  return navigator.serviceWorker.register('/sw.js');
}

async function currentState(): Promise<AlertState> {
  if (!supported()) return isIosBrowserTab() ? 'ios-install' : 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission !== 'granted') return 'off';
  const reg = await navigator.serviceWorker.getRegistration('/sw.js');
  const sub = await reg?.pushManager.getSubscription();
  return sub ? 'on' : 'off';
}

/** Turns alerts on for this phone or computer. Re-sends the subscription so the server has it. */
export async function enableAlerts(): Promise<AlertState> {
  if (!supported()) return isIosBrowserTab() ? 'ios-install' : 'unsupported';
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'off';
  const reg = await registration();
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const { publicKey } = await api({ action: 'key' }, false);
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey!) });
  }
  await api({ action: 'subscribe', subscription: sub.toJSON() });
  return 'on';
}

export async function disableAlerts(): Promise<AlertState> {
  const reg = await navigator.serviceWorker.getRegistration('/sw.js');
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await api({ action: 'unsubscribe', endpoint: sub.endpoint }).catch(() => undefined);
    await sub.unsubscribe();
  }
  return 'off';
}

/** Tells the other side of an enquiry about a new enquiry or message. Never throws. */
export function notifyEnquiry(enquiryId: string): void {
  api({ action: 'notify', enquiryId }).catch((err) => console.warn('alert not sent', err));
}

export function useAlertState(): [AlertState, (s: AlertState) => void] {
  const [state, setState] = useState<AlertState>('loading');
  useEffect(() => {
    let live = true;
    currentState()
      .then((s) => live && setState(s))
      .catch(() => live && setState('unsupported'));
    return () => {
      live = false;
    };
  }, []);
  return [state, setState];
}
