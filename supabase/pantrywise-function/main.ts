import router from "../pw-src/artifacts/api-server/src/routes/index.ts";
import type { Route } from "./express-shim.ts";
import { client } from "./db.ts";
import { sendDaily, secret as appSecret } from "../pw-src/artifacts/api-server/src/routes/push.ts";

// verify_jwt already checked the signature; here we only let in members of the household (public.membri).
const members = new Map<string, number>();
async function isMember(auth: string | null): Promise<boolean> {
  const token = auth?.replace(/^Bearer\s+/i, "") ?? "";
  let sub = "";
  try { sub = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).sub ?? ""; } catch { return false; }
  if (!sub) return false;
  const seen = members.get(sub);
  if (seen && Date.now() - seen < 300_000) return true;
  const rows = await client`select 1 from public.membri where user_id = ${sub} limit 1`;
  if (rows.length) members.set(sub, Date.now());
  return rows.length > 0;
}
const routes: Route[] = (router as any).routes;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (new URL(request.url).pathname.endsWith("/api/healthz")) {
    // Health check, open to any valid key: proves the function boots and reaches the database.
    const [{ n }] = await client`select count(*)::int as n from pantrywise.household_settings`;
    return new Response(JSON.stringify({ status: "ok", settingsRows: n }), { headers: { ...cors, "content-type": "application/json" } });
  }
  if (new URL(request.url).pathname.endsWith("/api/push/daily")) {
    // Hourly call from the database scheduler, with its own secret instead of a member's session.
    const secret = await appSecret("CRON_SECRET");
    if (!secret || request.headers.get("x-cron-secret") !== secret) return new Response("forbidden", { status: 403, headers: cors });
    return new Response(JSON.stringify(await sendDaily()), { headers: { ...cors, "content-type": "application/json" } });
  }
  if (!(await isMember(request.headers.get("authorization")))) {
    return new Response(JSON.stringify({ error: "Not a member of this kitchen" }), { status: 403, headers: { ...cors, "content-type": "application/json" } });
  }
  const url = new URL(request.url);
  const i = url.pathname.indexOf("/api/");
  const path = i >= 0 ? url.pathname.slice(i + 4) : url.pathname.replace(/^\/[^/]+/, "");
  for (const r of routes) {
    if (r.method !== request.method) continue;
    const m = r.re.exec(path);
    if (!m) continue;
    const params: Record<string, string> = {};
    r.keys.forEach((k, idx) => (params[k] = decodeURIComponent(m[idx + 1])));
    let body: unknown = undefined;
    if (request.method !== "GET" && request.method !== "DELETE") { try { body = await request.json(); } catch { body = {}; } }
    const query: Record<string, string> = Object.fromEntries(url.searchParams.entries());
    return await new Promise<Response>((resolve) => {
      let status = 200;
      const res = {
        status(s: number) { status = s; return res; },
        json(v: unknown) { resolve(new Response(JSON.stringify(v), { status, headers: { ...cors, "content-type": "application/json" } })); return res; },
        send(v?: unknown) { resolve(new Response(v == null ? null : String(v), { status, headers: cors })); return res; },
        sendStatus(s: number) { status = s; resolve(new Response(null, { status, headers: cors })); return res; },
        end() { resolve(new Response(null, { status, headers: cors })); return res; },
      };
      const next = (err?: unknown) => {
        console.error("route error", r.method, r.path, err instanceof Error ? err.stack : err);
        resolve(new Response(JSON.stringify({ error: "Internal server error" }), { status: 500, headers: { ...cors, "content-type": "application/json" } }));
      };
      Promise.resolve(r.handler({ params, query, body, method: request.method }, res, next)).catch(next);
    });
  }
  return new Response(JSON.stringify({ error: "Not found", path }), { status: 404, headers: { ...cors, "content-type": "application/json" } });
});
