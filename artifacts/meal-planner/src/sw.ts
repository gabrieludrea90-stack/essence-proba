/// <reference lib="webworker" />
// Service worker: keeps the app itself on the phone (opens without signal) and shows the morning notifications.
import { precacheAndRoute, cleanupOutdatedCaches, createHandlerBoundToURL } from "workbox-precaching";
import { NavigationRoute, registerRoute } from "workbox-routing";

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Array<{ url: string; revision: string | null }> };

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);
registerRoute(new NavigationRoute(createHandlerBoundToURL(new URL("index.html", self.registration.scope).pathname)));

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data: { title?: string; body?: string; url?: string } = {};
  try { data = event.data?.json() ?? {}; } catch { data = { body: event.data?.text() }; }
  event.waitUntil(self.registration.showNotification(data.title ?? "Mâncare", {
    body: data.body ?? "", icon: new URL("icon-192.png", self.registration.scope).href, badge: new URL("icon-192.png", self.registration.scope).href,
    data: { url: new URL((data.url ?? "/").replace(/^\//, ""), self.registration.scope).href }, tag: "mancare-daily",
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url: string = event.notification.data?.url ?? self.registration.scope;
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const open = all.find((c) => c.url.startsWith(self.registration.scope));
    if (open) { await open.focus(); (open as WindowClient).navigate(url).catch(() => {}); }
    else await self.clients.openWindow(url);
  })());
});
