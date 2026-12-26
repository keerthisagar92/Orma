// Browser helpers for Orma's morning briefing Web Push subscription.
import { call } from './live.mjs';

const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => Boolean(window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone);

export function pushSupport() {
  if (typeof window === 'undefined') return 'unsupported';
  if (isIos() && !isStandalone()) return 'ios-install';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  return 'ready';
}

function keyBytes(base64Url) {
  const padded = (base64Url + '='.repeat((4 - (base64Url.length % 4)) % 4)).replaceAll('-', '+').replaceAll('_', '/');
  return Uint8Array.from(atob(padded), char => char.charCodeAt(0));
}

export async function currentPush() {
  if (pushSupport() !== 'ready') return null;
  const registration = await navigator.serviceWorker.getRegistration('/sw.js');
  return registration ? registration.pushManager.getSubscription() : null;
}

export async function enablePush() {
  const support = pushSupport();
  if (support !== 'ready') throw new Error(support === 'ios-install' ? 'On iPhone, add Orma to your Home Screen first.' : 'Notifications are not supported in this browser.');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('Notifications are blocked. You can turn them on in your browser settings.');
  const { key } = await call('/api/push/key');
  if (!key) throw new Error('Morning notifications are not set up right now.');
  const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  await navigator.serviceWorker.ready;
  const existing = await registration.pushManager.getSubscription();
  const subscription = existing ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
  await call('/api/push/subscribe', subscription.toJSON());
  return subscription;
}

export async function disablePush() {
  const subscription = await currentPush();
  if (!subscription) return;
  const { endpoint } = subscription;
  await call('/api/push/unsubscribe', { endpoint }).catch(() => {});
  await subscription.unsubscribe().catch(() => {});
}
