// Small shared helpers for the family kitchen screens.
import type { PantryProduct, RecipeDraft } from "@workspace/api-client-react";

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
  if (status === 503) return "AI-ul nu e pornit încă pe server. Funcțiile fără AI merg normal.";
  if (status === 401 || status === 403) return "Sesiunea a expirat. Reîncarcă aplicația și intră din nou.";
  return "N-am primit un răspuns de la AI. Mai încearcă o dată.";
}

const UNIT_RO: Record<string, string> = { pcs: "buc", pc: "buc", packs: "pachete", tbsp: "linguri", tsp: "lingurițe" };
export const unitRo = (u: string) => UNIT_RO[u] ?? u;
