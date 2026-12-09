// Small shared helpers for the family kitchen screens.
import type { PantryProduct, RecipeDraft } from "@workspace/api-client-react";
import { DAYS, type Day } from "@/lib/ro";

export const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
/** Same rule as the server: an ingredient is at home when a product that is not red matches its name. */
export function matchProduct(name: string, products: PantryProduct[] | undefined) {
  const a = norm(name);
  return (products ?? []).find((p) => {
    if (p.stockState === "r") return false;
    const b = norm(p.name);
    return a.includes(b) || b.includes(a) || (a.length > 3 && a.slice(0, 5) === b.slice(0, 5));
  });
}
export function missingOf(r: Pick<RecipeDraft, "ingredients">, products: PantryProduct[] | undefined) {
  return r.ingredients.filter((i) => !matchProduct(i.name, products)).map((i) => i.name);
}

const pad = (n: number) => String(n).padStart(2, "0");
export const isoDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const nowTime = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const mealNow = (): "breakfast" | "lunch" | "dinner" | "snack" => {
  const h = new Date().getHours();
  return h < 11 ? "breakfast" : h < 16 ? "lunch" : h < 18 ? "snack" : "dinner";
};
export const MEAL_RO: Record<string, string> = { breakfast: "Mic dejun", lunch: "Prânz", dinner: "Cină", snack: "Gustare", baby_meal: "Masa copilului" };

const CAT_WORDS: Array<[string, string[]]> = [
  ["dairy_eggs", ["oua", "ou ", "iaurt", "lapte", "branz", "unt", "smantana", "telemea", "cascaval"]],
  ["meat_fish", ["pui", "porc", "vita", "curcan", "peste", "pastrav", "dorad", "cod", "somon", "sardin", "carne"]],
  ["grains_pasta", ["paine", "paste", "orez", "ovaz", "bulgur", "faina", "quinoa", "mei", "hrisca", "lipii"]],
  ["pantry_staples", ["linte", "fasole", "naut", "sos", "ulei", "zahar", "sare", "conserv"]],
  ["frozen", ["congelat", "inghetat"]],
  ["baby_food", ["piure bebe", "cereale bebe"]],
  ["condiments_spices", ["piper", "boia", "cimbru", "oregano", "condiment"]],
  ["snacks_drinks", ["suc", "apa", "biscuit", "ciocolat", "cafea", "ceai"]],
];
export function guessCategory(name: string) {
  const n = " " + norm(name) + " ";
  return (CAT_WORDS.find(([, ws]) => ws.some((w) => n.includes(w)))?.[0] ?? "produce") as "produce";
}

export function aiErrorText(err: unknown) {
  const status = (err as { status?: number })?.status;
  if (status === 503) return "Asistentul nu e pornit pe server. Restul aplicației merge normal.";
  if (status === 401 || status === 403) return "Sesiunea a expirat. Închide aplicația și intră din nou.";
  if (status === 422) return "Pagina nu s-a putut deschide. Copiază textul rețetei și lipește-l aici.";
  if (typeof navigator !== "undefined" && !navigator.onLine) return "Nu e conexiune la internet. Încearcă din nou când revine.";
  return "Asistentul n-a răspuns de data asta. Încearcă din nou.";
}

const UNIT_RO: Record<string, string> = { pcs: "buc", pc: "buc", packs: "pachete", tbsp: "linguri", tsp: "lingurițe" };
export const unitRo = (u: string) => UNIT_RO[u] ?? u;

// ---------- weeks ----------
export function weekStartOf(d = new Date()) {
  const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return isoDay(x);
}
export function addWeeks(weekStart: string, n: number) { const x = new Date(weekStart + "T12:00:00"); x.setDate(x.getDate() + 7 * n); return isoDay(x); }
export function isoForDay(weekStart: string, day: Day) { const x = new Date(weekStart + "T12:00:00"); x.setDate(x.getDate() + DAYS.indexOf(day)); return isoDay(x); }
export const todayDay = (): Day => DAYS[(new Date().getDay() + 6) % 7];
export const nextMeal = (): "breakfast" | "lunch" | "dinner" => { const h = new Date().getHours(); return h < 10 ? "breakfast" : h < 15 ? "lunch" : "dinner"; };

// ---------- quantities ----------
const UNITS: Record<string, string> = { g: "g", gr: "g", grame: "g", kg: "kg", ml: "ml", l: "l", litru: "l", litri: "l", buc: "buc", bucati: "buc", bucata: "buc", pcs: "buc", pachet: "pachet", pachete: "pachete", legatura: "legătură", borcan: "borcan", borcane: "borcane", cutie: "cutie", cutii: "cutii" };
/** One line of the grocery list as people type it: "2 kg cartofi", "lapte", "cartofi 2 kg", "6 ouă". */
export function parseLine(s: string): { name: string; quantity: number; unit: string } {
  const t = s.trim().replace(/\s+/g, " ");
  const lead = t.match(/^(\d+(?:[.,]\d+)?)\s*([a-zA-ZăâîșțĂÂÎȘȚ]+)?\s+(.+)$/);
  const tail = t.match(/^(.+?)\s+(\d+(?:[.,]\d+)?)\s*([a-zA-ZăâîșțĂÂÎȘȚ]+)?$/);
  const pick = (n: string, u: string | undefined, name: string) => {
    const key = u ? norm(u) : "";
    if (u && !UNITS[key]) return { name: `${u} ${name}`.trim(), quantity: Number(n.replace(",", ".")), unit: "buc" };
    return { name: name.trim(), quantity: Number(n.replace(",", ".")), unit: u ? UNITS[key] : "buc" };
  };
  if (lead) return pick(lead[1], lead[2], lead[3]);
  if (tail) return pick(tail[2], tail[3], tail[1]);
  return { name: t, quantity: 1, unit: "buc" };
}
/** "250 g" × 1.5 → "375 g"; text without a number stays as written. */
export function scaleQuantity(q: string, f: number) {
  if (f === 1 || !q) return q;
  return q.replace(/(\d+(?:[.,]\d+)?)(?:\s*\/\s*(\d+))?/, (_m, a: string, b?: string) => {
    const v = (Number(a.replace(",", ".")) / (b ? Number(b) : 1)) * f;
    return (Math.round(v * 10) / 10).toLocaleString("ro-RO");
  });
}
/** Minutes mentioned in a step ("fierbe 20 de minute", "10-15 minute") for a one-tap timer. */
export function stepMinutes(step: string): number | null {
  const m = norm(step).match(/(\d+)(?:\s*[-–]\s*(\d+))?\s*(?:de\s*)?(minute|min\b|ore|ora)/);
  if (!m) return null;
  const n = Number(m[2] ?? m[1]);
  return m[3].startsWith("or") ? n * 60 : n;
}
