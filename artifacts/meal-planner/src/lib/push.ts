// Notifications on the phone. On iPhone they work only once the app is added to the Home Screen (iOS 16.4+).
import { pushSubscribe, pushUnsubscribe, pushTest } from "@workspace/api-client-react";

const PUBLIC_KEY = "BHhif6cY9Q-uuUgKUXUZtpxT_I2--lNcg-0DBSPagKJvbvN2Wv8JabcafDHQX6BgYq7bH7hzFAOggcSqHgKnT58";

export const pushSupported = () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
export const isStandalone = () => typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true);
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
/** Why notifications can't be turned on here, in words, or null when they can. */
export function pushBlocker(): string | null {
  if (isIos() && !isStandalone()) return "Pe iPhone, notificările merg din aplicația pusă pe ecranul principal: în Safari, Partajează → Adaugă pe ecranul principal, apoi deschide-o de acolo.";
  if (!pushSupported()) return "Browserul acesta nu primește notificări.";
  if (Notification.permission === "denied") return "Notificările sunt oprite pentru Mâncare în Configurări → Notificări.";
  return null;
}

function keyBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
async function registration() { return navigator.serviceWorker.ready; }

export async function currentSubscription() {
  if (!pushSupported()) return null;
  try { return await (await registration()).pushManager.getSubscription(); } catch { return null; }
}

export async function enablePush(hour: number, memberName?: string) {
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("denied");
  const reg = await registration();
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(PUBLIC_KEY) }));
  const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  await pushSubscribe({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, hour, memberName });
  return sub;
}

export async function disablePush() {
  const sub = await currentSubscription();
  if (!sub) return;
  await pushUnsubscribe({ endpoint: sub.endpoint }).catch(() => {});
  await sub.unsubscribe();
}

export async function testPush() {
  const sub = await currentSubscription();
  if (!sub) return false;
  return (await pushTest({ endpoint: sub.endpoint })).sent ?? false;
}
