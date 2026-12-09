// Notifications on the phone (Home Screen web app): a morning note about what expires and what is planned today.
import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import webpush from "web-push";
import { db, mealPlanEntriesTable, pushSubscriptionsTable, appSecretsTable } from "@workspace/db";
import { PushSubscribeBody, PushUnsubscribeBody, PushTestBody } from "@workspace/api-zod";
import { getMondayOfCurrentWeek, todayIsoDate } from "../lib/pantryHelpers";
import { stockSnapshot } from "./kitchen";

const env = (k: string): string | undefined => (globalThis as any).Deno?.env?.get?.(k) ?? (globalThis as any).process?.env?.[k];
const router: IRouter = Router();

let secrets: Record<string, string> | null = null;
export async function secret(name: string): Promise<string | undefined> {
  if (env(name)) return env(name);
  if (!secrets) secrets = Object.fromEntries((await db.select().from(appSecretsTable)).map((r) => [r.name, r.value]));
  return secrets[name];
}

async function ready() {
  const pub = await secret("VAPID_PUBLIC_KEY"), priv = await secret("VAPID_PRIVATE_KEY");
  if (!pub || !priv) return false;
  webpush.setVapidDetails("mailto:gabrieludrea90@gmail.com", pub, priv);
  return true;
}

type Sub = typeof pushSubscriptionsTable.$inferSelect;
async function send(sub: Sub, payload: { title: string; body: string; url: string }) {
  try {
    await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(payload), { TTL: 6 * 3600 });
    return true;
  } catch (err: any) {
    if (err?.statusCode === 404 || err?.statusCode === 410) await db.delete(pushSubscriptionsTable).where(eq(pushSubscriptionsTable.id, sub.id));
    return false;
  }
}

const DAY_KEYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
/** The morning note: what expires today or tomorrow, and the meals planned today. Null when there is nothing to say. */
export async function morningNote(): Promise<{ title: string; body: string; url: string } | null> {
  const stock = await stockSnapshot();
  const soon = stock.filter((p) => p.stockState !== "r" && p.nearestDaysUntilExpiry !== null && p.nearestDaysUntilExpiry <= 1)
    .sort((a, b) => (a.nearestDaysUntilExpiry ?? 0) - (b.nearestDaysUntilExpiry ?? 0));
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Bucharest" }));
  const meals = await db.select().from(mealPlanEntriesTable).where(eq(mealPlanEntriesTable.weekStart, getMondayOfCurrentWeek()));
  const today = meals.filter((m) => m.dayOfWeek === DAY_KEYS[now.getDay()] && !m.isCooked);
  if (!soon.length && !today.length) return null;
  const names = soon.slice(0, 3).map((p) => p.name.toLowerCase());
  const more = soon.length > 3 ? ` și încă ${soon.length - 3}` : "";
  const title = soon.length ? `Expiră curând: ${names.join(", ")}${more}` : "Planul de azi";
  const order = ["breakfast", "lunch", "dinner"];
  const plan = today.sort((a, b) => order.indexOf(a.mealType) - order.indexOf(b.mealType)).map((m) => m.title).join(" · ");
  return { title, body: plan ? `Azi: ${plan}` : "Deschide Azi pentru idei cu ce aveți.", url: "/" };
}

/** Called every hour by the database scheduler; sends to the devices whose chosen hour it is, once a day. */
export async function sendDaily() {
  if (!(await ready())) return { sent: 0 };
  const hour = Number(new Date().toLocaleString("en-US", { timeZone: "Europe/Bucharest", hour: "numeric", hourCycle: "h23" }));
  const today = todayIsoDate();
  const subs = (await db.select().from(pushSubscriptionsTable)).filter((s) => s.hour === hour && s.lastSentOn !== today);
  if (!subs.length) return { sent: 0 };
  const note = await morningNote();
  let sent = 0;
  for (const s of subs) {
    await db.update(pushSubscriptionsTable).set({ lastSentOn: today }).where(eq(pushSubscriptionsTable.id, s.id));
    if (note && (await send(s, note))) sent++;
  }
  return { sent };
}

router.post("/push/subscribe", async (req, res, next) => {
  try {
    const p = PushSubscribeBody.safeParse(req.body);
    if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
    const values = { endpoint: p.data.endpoint, p256dh: p.data.p256dh, auth: p.data.auth, hour: p.data.hour ?? 9, memberName: p.data.memberName ?? null };
    const [found] = await db.select().from(pushSubscriptionsTable).where(eq(pushSubscriptionsTable.endpoint, values.endpoint));
    if (found) await db.update(pushSubscriptionsTable).set(values).where(eq(pushSubscriptionsTable.id, found.id));
    else await db.insert(pushSubscriptionsTable).values(values);
    res.json({ enabled: true });
  } catch (err) { next(err); }
});

router.post("/push/unsubscribe", async (req, res, next) => {
  try {
    const p = PushUnsubscribeBody.safeParse(req.body);
    if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
    await db.delete(pushSubscriptionsTable).where(eq(pushSubscriptionsTable.endpoint, p.data.endpoint));
    res.json({ enabled: false });
  } catch (err) { next(err); }
});

router.post("/push/test", async (req, res, next) => {
  try {
    const p = PushTestBody.safeParse(req.body);
    if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
    const [sub] = await db.select().from(pushSubscriptionsTable).where(eq(pushSubscriptionsTable.endpoint, p.data.endpoint));
    if (!sub || !(await ready())) { res.json({ enabled: !!sub, sent: false }); return; }
    const note = (await morningNote()) ?? { title: "Notificările merg", body: "Dimineața vei vedea aici ce expiră și ce e în plan.", url: "/" };
    res.json({ enabled: true, sent: await send(sub, note) });
  } catch (err) { next(err); }
});

export default router;
