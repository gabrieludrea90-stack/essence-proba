// Every word the app shows, in one place: names of categories, places, days, meals, and how dates and amounts read.

export const CATEGORY: Record<string, string> = {
  produce: "Legume și fructe", dairy_eggs: "Lactate și ouă", meat_fish: "Carne și pește", grains_pasta: "Cereale și paste",
  pantry_staples: "Produse de bază", frozen: "Congelate", snacks_drinks: "Gustări și băuturi", baby_food: "Pentru copil",
  condiments_spices: "Condimente", leftovers: "Mâncare gătită",
};
export const CATEGORY_ORDER = ["produce", "dairy_eggs", "meat_fish", "grains_pasta", "pantry_staples", "frozen", "leftovers", "baby_food", "condiments_spices", "snacks_drinks"];

export const LOCATION: Record<string, string> = {
  fridge_top: "Frigider, sus", fridge_middle: "Frigider, mijloc", fridge_crisper: "Sertarul de legume", fridge_door: "Ușa frigiderului",
  freezer: "Congelator", pantry_shelf: "Cămară", counter: "Pe blat", baby_station: "Raftul copilului",
};
/** The filter shows the four places people think in; the exact shelf stays on the product. */
export const PLACES = [["all", "Toate"], ["fridge", "Frigider"], ["freezer", "Congelator"], ["pantry", "Cămară"], ["counter", "Pe blat"]] as const;
export type Place = (typeof PLACES)[number][0];
export const placeOf = (loc: string): Place => (loc.startsWith("fridge") ? "fridge" : loc === "freezer" ? "freezer" : loc === "counter" ? "counter" : "pantry");

export const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
export type Day = (typeof DAYS)[number];
export const DAY_NAME: Record<Day, string> = { monday: "Luni", tuesday: "Marți", wednesday: "Miercuri", thursday: "Joi", friday: "Vineri", saturday: "Sâmbătă", sunday: "Duminică" };
export const DAY_SHORT: Record<Day, string> = { monday: "L", tuesday: "M", wednesday: "M", thursday: "J", friday: "V", saturday: "S", sunday: "D" };

export const MEALS = ["breakfast", "lunch", "dinner"] as const;
export type Meal = (typeof MEALS)[number];
export const MEAL: Record<string, string> = { breakfast: "Mic dejun", lunch: "Prânz", dinner: "Cină", snack: "Gustare", baby_meal: "Masa copilului" };

export const ROLE: Record<string, string> = { adult: "Adult", student: "Adult", child: "Copil", baby: "Copil mic" };

const UNIT: Record<string, string> = { pcs: "buc", pc: "buc", packs: "pachete", pack: "pachet", tbsp: "linguri", tsp: "lingurițe" };
export const unit = (u: string) => UNIT[u] ?? u;
const num = (n: number) => (Math.round(n * 10) / 10).toLocaleString("ro-RO");
export const amount = (n: number, u: string) => `${num(n)} ${unit(u)}`;
export const lei = (n: number) => `${Math.round(n).toLocaleString("ro-RO")} lei`;

/** Romanian counts: 1 zi, 2 zile, 20 de zile. */
export function count(n: number, one: string, few: string) {
  if (n === 1) return `1 ${one}`;
  const r = n % 100;
  return n === 0 || (r >= 1 && r <= 19) ? `${n} ${few}` : `${n} de ${few}`;
}

/** How long until a food expires, in words: azi, mâine, 3 zile; or how long ago it expired. */
export function expiry(days: number | null | undefined) {
  if (days === null || days === undefined) return "";
  if (days < -1) return `expirat de ${count(-days, "zi", "zile")}`;
  if (days === -1) return "expirat ieri";
  if (days === 0) return "expiră azi";
  if (days === 1) return "expiră mâine";
  return count(days, "zi", "zile");
}
export const expiryTone = (days: number | null | undefined) =>
  days === null || days === undefined ? "text-muted-foreground" : days <= 1 ? "text-destructive" : days <= 3 ? "text-[hsl(var(--warn))]" : "text-muted-foreground";

const MONTHS = ["ianuarie", "februarie", "martie", "aprilie", "mai", "iunie", "iulie", "august", "septembrie", "octombrie", "noiembrie", "decembrie"];
export const dateLong = (iso: string) => { const d = new Date(iso + "T12:00:00"); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
/** A past or future day as people say it: azi, ieri, mâine, luni, 12 decembrie. */
export function dayWord(iso: string) {
  const d = new Date(iso + "T12:00:00"), t = new Date(); t.setHours(12, 0, 0, 0);
  const diff = Math.round((d.getTime() - t.getTime()) / 864e5);
  if (diff === 0) return "azi";
  if (diff === -1) return "ieri";
  if (diff === 1) return "mâine";
  if (Math.abs(diff) < 7 && diff > 0) return DAY_NAME[DAYS[(d.getDay() + 6) % 7]].toLowerCase();
  return dateLong(iso);
}
export function weekRange(weekStart: string) {
  const a = new Date(weekStart + "T12:00:00"), b = new Date(a); b.setDate(a.getDate() + 6);
  return a.getMonth() === b.getMonth() ? `${a.getDate()} – ${b.getDate()} ${MONTHS[b.getMonth()]}` : `${a.getDate()} ${MONTHS[a.getMonth()].slice(0, 3)}. – ${b.getDate()} ${MONTHS[b.getMonth()].slice(0, 3)}.`;
}
export const todayLong = () => { const d = new Date(); return `${DAY_NAME[DAYS[(d.getDay() + 6) % 7]]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`; };
export function greeting() {
  const h = new Date().getHours();
  return h < 5 ? "Noapte bună" : h < 11 ? "Bună dimineața" : h < 18 ? "Bună ziua" : "Bună seara";
}

export const ALLERGEN_STATUS: Record<string, string> = { no_reaction: "Fără reacție", mild_watch: "De urmărit", reaction_avoid: "Cu reacție, evitat" };
export const ALLERGEN_TONE: Record<string, string> = { no_reaction: "hsl(var(--ok))", mild_watch: "hsl(var(--warn))", reaction_avoid: "hsl(var(--destructive))" };
