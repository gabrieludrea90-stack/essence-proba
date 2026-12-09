// Shared rules for the family kitchen: name matching, quantities and units, categories, fasting days.

export const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();

/** An ingredient and a product are the same food when one name contains the other, or they share a 5-letter stem. */
export function matches(ingredient: string, product: string) {
  const a = norm(ingredient), b = norm(product);
  if (!a || !b) return false;
  return a.includes(b) || b.includes(a) || (a.length > 3 && b.length > 3 && a.slice(0, 5) === b.slice(0, 5));
}

const UNIT_ALIASES: Record<string, string> = {
  g: "g", gr: "g", gram: "g", grame: "g",
  kg: "kg", kilogram: "kg", kilograme: "kg",
  ml: "ml", mililitri: "ml",
  l: "l", litru: "l", litri: "l",
  buc: "buc", bucata: "buc", bucati: "buc", pcs: "buc", pc: "buc", bucăți: "buc",
  legatura: "buc", legaturi: "buc", catel: "buc", catei: "buc", felie: "buc", felii: "buc",
};
const FACTOR: Record<string, [string, number]> = { g: ["mass", 1], kg: ["mass", 1000], ml: ["vol", 1], l: ["vol", 1000], buc: ["count", 1] };

export const canonicalUnit = (u: string) => UNIT_ALIASES[norm(u)] ?? norm(u);

/** "250 g" → {n: 250, unit: "g"}; "1/2 kg" → {0.5, kg}; "3" → {3, buc}; "un vârf de cuțit" → null. */
export function parseQuantity(q: string): { n: number; unit: string } | null {
  const s = norm(q).replace(",", ".");
  const m = s.match(/^(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+))?\s*([a-z]*)/);
  if (!m) return null;
  let n = Number(m[1]);
  if (m[2]) n = n / Number(m[2]);
  if (!Number.isFinite(n) || n <= 0) return null;
  const unit = m[3] ? canonicalUnit(m[3]) : "buc";
  if (!FACTOR[unit]) return null;
  return { n, unit };
}

/** Converts an amount to the product's unit, or null when the units measure different things. */
export function convert(n: number, from: string, to: string): number | null {
  const a = FACTOR[canonicalUnit(from)], b = FACTOR[canonicalUnit(to)];
  if (!a || !b || a[0] !== b[0]) return null;
  return (n * a[1]) / b[1];
}

const CAT_WORDS: Array<[string, string[]]> = [
  ["dairy_eggs", ["oua", "ou ", "iaurt", "lapte", "branz", "unt", "smantana", "telemea", "cascaval", "kefir", "mozzarella"]],
  ["meat_fish", ["pui", "porc", "vita", "curcan", "peste", "pastrav", "dorad", "cod", "somon", "sardin", "carne", "ton "]],
  ["grains_pasta", ["paine", "paste", "orez", "ovaz", "bulgur", "faina", "quinoa", "mei", "hrisca", "lipii", "malai", "gris"]],
  ["frozen", ["congelat", "inghetat"]],
  ["baby_food", ["piure bebe", "cereale bebe"]],
  ["condiments_spices", ["piper", "boia", "cimbru", "oregano", "condiment", "scortisoara", "chimen", "dafin"]],
  ["pantry_staples", ["linte", "fasole", "naut", "sos", "ulei", "zahar", "sare", "conserv", "otet", "miere", "nuci", "seminte", "drojdie"]],
  ["snacks_drinks", ["suc", "apa ", "biscuit", "ciocolat", "cafea", "ceai"]],
];
export function guessCategory(name: string) {
  const n = " " + norm(name) + " ";
  return CAT_WORDS.find(([, ws]) => ws.some((w) => n.includes(w)))?.[0] ?? "produce";
}

export const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
export type Day = (typeof DAYS)[number];
const DAY_WORDS: Record<Day, string> = { monday: "lun", tuesday: "marti", wednesday: "miercur", thursday: "joi", friday: "viner", saturday: "samba", sunday: "duminic" };

/** Fasting days the family wrote in their principles or members' notes ("post miercurea și vinerea"). */
export function fastingDays(texts: string[]): Day[] {
  const t = norm(texts.join(" "));
  if (!t.includes("post")) return [];
  return DAYS.filter((d) => t.includes(DAY_WORDS[d]));
}

export function isoForDay(weekStart: string, day: Day) {
  const d = new Date(weekStart + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + DAYS.indexOf(day));
  return d.toISOString().slice(0, 10);
}
