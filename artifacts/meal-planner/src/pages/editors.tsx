// Every form that takes typing lives on its own page (EditorPage): rules, people, Iosif's foods, foods, recipes, list items.
import { useEffect, useMemo, useState } from "react";
import { useLocation, useParams, useSearch } from "wouter";
import { toast } from "sonner";
import { BookOpen, Camera, Loader2, Sparkles, X } from "lucide-react";
import {
  type RecipeDraft, type Recipe, type ParsedFood, useAiIdeas,
  useGetHouseholdSettings, useUpdateHouseholdSettings, useListMembers, useCreateMember, useUpdateMember, useDeleteMember,
  useListBabyAllergens, useCreateBabyAllergen, useUpdateBabyAllergen, useDeleteBabyAllergen,
  useGetPantryProduct, getGetPantryProductQueryKey, useCreatePantryProduct, useUpdatePantryProduct, useAddProductLot,
  useListRecipes, useCreateRecipe, useUpdateRecipe, useAiImportRecipe, useAiWriteRecipe, useAiParseFood, useQuickAddFoods,
  useListGroceryItems, useUpdateGroceryItem, useDeleteGroceryItem, useCreateGroceryItem, useUpdateInventoryLot, useCreateMealLog,
} from "@workspace/api-client-react";
import { EditorPage } from "@/components/editor-page";
import { Field } from "@/components/detail-sheet";
import { NativeSelect } from "@/components/product-forms";
import { ChipChoice, PeoplePicker, FastingToggle } from "@/components/choices";
import { DraftCard, useFastingToday } from "@/components/ai-sheets";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { ListSkeleton } from "@/components/page";
import { useKitchen } from "@/components/kitchen";
import { toJpegBase64 } from "@/components/add-food-sheet";
import { fromLine } from "@/components/recipe-editor";
import { aiErrorText, guessCategory, isoDay, mealNow, nowTime } from "@/lib/kitchen";
import { useGoBack, draftStore } from "@/lib/nav";
import { ALLERGEN_STATUS, CATEGORY, CATEGORY_ORDER, LOCATION, amount, count, lei, unit as unitWord } from "@/lib/ro";
import { cn } from "@/lib/utils";

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const num = (s: string) => Number(String(s).replace(",", "."));
const split = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);
const Danger = ({ children, onClick }: { children: string; onClick: () => void }) => (
  <div className="group-list"><button className="row text-[16px] text-destructive" onClick={onClick}>{children}</button></div>
);
/** Fills the form once the data has arrived, and keeps the first value to tell whether anything changed. */
function useForm<T>(initial: T | null) {
  const [f, setF] = useState<T | null>(null);
  const [start, setStart] = useState<T | null>(null);
  useEffect(() => { if (initial && !start) { setF(initial); setStart(initial); } }, [initial, start]);
  return { f, set: (patch: Partial<T>) => setF((x) => (x ? { ...x, ...patch } : x)), dirty: !!f && !!start && !same(f, start) };
}

// ---------- Familie ----------
export function RulesPage() {
  const k = useKitchen();
  const back = useGoBack("/familie");
  const { data: s } = useGetHouseholdSettings();
  const update = useUpdateHouseholdSettings();
  const init = useMemo(() => (s ? { name: s.householdName, rules: s.principles } : null), [s]);
  const { f, set, dirty } = useForm(init);
  const save = async () => { if (!f) return; await update.mutateAsync({ data: { householdName: f.name.trim() || s!.householdName, principles: f.rules.trim() } }); k.refresh(); back(); };
  return (
    <EditorPage title="Regulile casei" parent="/familie" onSave={save} saving={update.isPending} dirty={dirty}>
      {!f ? <ListSkeleton rows={2} /> : <>
        <Field label="Numele bucătăriei"><Input value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Reguli" hint="Scrise liber, cum le-ai spune cuiva care gătește pentru voi. Asistentul le respectă."><Textarea rows={12} value={f.rules} onChange={(e) => set({ rules: e.target.value })} /></Field>
      </>}
    </EditorPage>
  );
}

const COLORS = ["#2f6b4f", "#c2416b", "#d99a1e", "#3d6fb5", "#8a5cc2", "#c0582d"];
export function MemberPage() {
  const { id } = useParams<{ id: string }>();
  const isNew = id === "nou";
  const k = useKitchen();
  const back = useGoBack("/familie");
  const { data: members, isLoading } = useListMembers();
  const create = useCreateMember(); const update = useUpdateMember(); const del = useDeleteMember();
  const m = members?.find((x) => x.id === Number(id));
  const init = useMemo(() => isNew ? { name: "", role: "adult", color: COLORS[3], months: "", restrictions: "", allergies: "", dislikes: "", note: "" }
    : m ? { name: m.name, role: m.role === "student" ? "adult" : m.role, color: m.avatarColor, months: m.babyAgeMonths != null ? String(m.babyAgeMonths) : "",
      restrictions: m.dietaryRestrictions.join(", "), allergies: m.allergies.join(", "), dislikes: m.dislikes.join(", "), note: m.scheduleNote ?? "" } : null, [isNew, m]);
  const { f, set, dirty } = useForm(init);
  const save = async () => {
    if (!f) return;
    const data = { name: f.name.trim(), role: f.role as "adult", avatarColor: f.color, babyAgeMonths: f.role === "baby" && f.months ? Number(f.months) : null,
      dietaryRestrictions: split(f.restrictions), allergies: split(f.allergies), dislikes: split(f.dislikes), scheduleNote: f.note.trim() || null };
    if (isNew) await create.mutateAsync({ data }); else await update.mutateAsync({ id: m!.id, data });
    k.refresh(); back();
  };
  const remove = async () => { await del.mutateAsync({ id: m!.id }); k.refresh(); back(); toast(`Șters: ${m!.name}`); };
  return (
    <EditorPage title={isNew ? "Persoană nouă" : m?.name ?? ""} parent="/familie" onSave={save} canSave={!!f?.name.trim()} saving={create.isPending || update.isPending} dirty={dirty}>
      {!f ? (isLoading ? <ListSkeleton rows={3} /> : <p className="px-1 text-muted-foreground">Persoana nu mai există.</p>) : <>
        <Field label="Nume"><Input value={f.name} onChange={(e) => set({ name: e.target.value })} autoCapitalize="words" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Vârstă"><NativeSelect value={f.role} onChange={(e) => set({ role: e.target.value })}><option value="adult">Adult</option><option value="child">Copil</option><option value="baby">Copil mic</option></NativeSelect></Field>
          {f.role === "baby" && <Field label="Luni"><Input inputMode="numeric" value={f.months} onChange={(e) => set({ months: e.target.value.replace(/\D/g, "") })} /></Field>}
        </div>
        <div><div className="mb-2 px-1 text-[13px] font-medium text-muted-foreground">Culoare</div>
          <div className="flex gap-3">{COLORS.map((c) => <button key={c} type="button" onClick={() => set({ color: c })} aria-label="Alege culoarea" className="h-9 w-9 rounded-full" style={{ background: c, boxShadow: f.color === c ? `0 0 0 2px hsl(var(--background)), 0 0 0 4px ${c}` : undefined }} />)}</div></div>
        <Field label="Ce evită" hint="Despărțite prin virgulă"><Input value={f.restrictions} onChange={(e) => set({ restrictions: e.target.value })} placeholder="ex. fără prăjeli, puțin zahăr" /></Field>
        <Field label="Alergii"><Input value={f.allergies} onChange={(e) => set({ allergies: e.target.value })} placeholder="niciuna" /></Field>
        <Field label="Nu-i place"><Input value={f.dislikes} onChange={(e) => set({ dislikes: e.target.value })} /></Field>
        <Field label="Program sau notă"><Input value={f.note} onChange={(e) => set({ note: e.target.value })} placeholder="ex. post miercurea și vinerea" /></Field>
        {!isNew && <Danger onClick={remove}>Șterge persoana</Danger>}
      </>}
    </EditorPage>
  );
}

export function AllergenPage() {
  const { id } = useParams<{ id: string }>();
  const memberId = Number(new URLSearchParams(useSearch()).get("copil"));
  const isNew = id === "nou";
  const k = useKitchen();
  const back = useGoBack("/familie");
  const { data: logs, isLoading } = useListBabyAllergens({ memberId: memberId || undefined });
  const create = useCreateBabyAllergen(); const update = useUpdateBabyAllergen(); const del = useDeleteBabyAllergen();
  const l = logs?.find((x) => x.id === Number(id));
  const init = useMemo(() => isNew ? { allergen: "", date: isoDay(), status: "no_reaction", notes: "", exposures: 1 }
    : l ? { allergen: l.allergen, date: l.introducedAt, status: l.reactionStatus, notes: l.notes ?? "", exposures: l.exposureCount } : null, [isNew, l]);
  const { f, set, dirty } = useForm(init);
  const save = async () => {
    if (!f) return;
    if (isNew) await create.mutateAsync({ data: { memberId, allergen: f.allergen.trim(), introducedAt: f.date, reactionStatus: f.status as "no_reaction", notes: f.notes || null, exposureCount: 1 } });
    else await update.mutateAsync({ id: l!.id, data: { reactionStatus: f.status as "no_reaction", notes: f.notes || null, exposureCount: f.exposures } });
    k.refresh(); back();
  };
  const remove = async () => { await del.mutateAsync({ id: l!.id }); k.refresh(); back(); toast(`Șters: ${l!.allergen}`); };
  return (
    <EditorPage title={isNew ? "Aliment nou" : l?.allergen ?? ""} parent="/familie" onSave={save} canSave={!!f?.allergen.trim()} saving={create.isPending || update.isPending} dirty={dirty}>
      {!f ? (isLoading ? <ListSkeleton rows={2} /> : null) : <>
        {isNew && <Field label="Aliment"><Input value={f.allergen} onChange={(e) => set({ allergen: e.target.value })} placeholder="ex. ou, arahide, susan" /></Field>}
        {isNew && <Field label="Prima dată"><Input type="date" value={f.date} onChange={(e) => set({ date: e.target.value })} /></Field>}
        {!isNew && (
          <div className="surface flex items-center justify-between px-4 py-3">
            <span className="text-[16px]">De câte ori</span>
            <div className="flex items-center gap-3">
              <button type="button" className="h-9 w-9 rounded-full bg-muted text-[18px]" onClick={() => set({ exposures: Math.max(1, f.exposures - 1) })} aria-label="Mai puțin">−</button>
              <span className="w-6 text-center text-[17px] font-semibold tabular">{f.exposures}</span>
              <button type="button" className="h-9 w-9 rounded-full bg-primary text-[18px] text-primary-foreground" onClick={() => set({ exposures: f.exposures + 1 })} aria-label="Încă o dată">+</button>
            </div>
          </div>
        )}
        <Field label="Cum a reacționat"><NativeSelect value={f.status} onChange={(e) => set({ status: e.target.value })}>{Object.entries(ALLERGEN_STATUS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</NativeSelect></Field>
        <Field label="Notă"><Textarea rows={3} value={f.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="ce i-ați dat, în ce formă" /></Field>
        {!isNew && <Danger onClick={remove}>Șterge</Danger>}
      </>}
    </EditorPage>
  );
}

// ---------- Alimente ----------
const UNITS = ["buc", "g", "kg", "ml", "l", "pachet", "borcan", "porții"];
const inDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return isoDay(d); };
const DEFAULT_DAYS: Record<string, number> = { produce: 7, dairy_eggs: 10, meat_fish: 3, grains_pasta: 180, pantry_staples: 365, frozen: 90, snacks_drinks: 120, baby_food: 30, condiments_spices: 365, leftovers: 3 };
const DEFAULT_LOC: Record<string, string> = { produce: "fridge_crisper", dairy_eggs: "fridge_middle", meat_fish: "fridge_middle", frozen: "freezer", leftovers: "fridge_top" };

export function ProductEditPage() {
  const { id } = useParams<{ id: string }>();
  const isNew = !id;
  const k = useKitchen();
  const [, go] = useLocation();
  const back = useGoBack(isNew ? "/alimente" : `/alimente?aliment=${id}`);
  const { data: p } = useGetPantryProduct(Number(id), { query: { enabled: !isNew, queryKey: getGetPantryProductQueryKey(Number(id)) } });
  const create = useCreatePantryProduct(); const update = useUpdatePantryProduct();
  const init = useMemo(() => isNew ? { name: "", category: "produce", storageLocation: "fridge_crisper", unit: "buc", quantity: "1", expiresAt: inDays(7), min: "1", price: "", baby: "", allergens: "", notes: "", auto: true }
    : p ? { name: p.name, category: p.category, storageLocation: p.storageLocation, unit: unitWord(p.unit), quantity: "", expiresAt: "", min: String(p.minStockThreshold), price: p.estimatedUnitPrice ? String(p.estimatedUnitPrice) : "",
      baby: p.babySafeMinMonths != null ? String(p.babySafeMinMonths) : "", allergens: p.allergens.join(", "), notes: p.notes ?? "", auto: false } : null, [isNew, p]);
  const { f, set, dirty } = useForm(init);
  const setName = (name: string) => {
    if (!f) return;
    if (f.auto) { const c = guessCategory(name); set({ name, category: c, storageLocation: DEFAULT_LOC[c] ?? "pantry_shelf", expiresAt: inDays(DEFAULT_DAYS[c] ?? 7) }); } else set({ name });
  };
  const save = async () => {
    if (!f) return;
    const common = { name: f.name.trim(), category: f.category as "produce", storageLocation: f.storageLocation as "pantry_shelf", unit: f.unit, minStockThreshold: num(f.min) || 0,
      estimatedUnitPrice: num(f.price) || 0, babySafeMinMonths: f.baby ? Number(f.baby) : null, allergens: split(f.allergens), notes: f.notes.trim() || null };
    if (!isNew) { await update.mutateAsync({ id: p!.id, data: common }); k.refresh(); back(); return; }
    const created = await create.mutateAsync({ data: { ...common, initialLot: num(f.quantity) > 0 ? { quantity: num(f.quantity), purchasedAt: isoDay(), expiresAt: f.expiresAt || inDays(7) } : undefined } });
    k.refresh(); go(`/alimente?aliment=${created.id}`, { replace: true }); toast(`În Alimente: ${created.name}`);
  };
  return (
    <EditorPage title={isNew ? "Aliment nou" : "Editează"} parent="/alimente" onSave={save} canSave={!!f?.name.trim()} saving={create.isPending || update.isPending} dirty={dirty}>
      {!f ? <ListSkeleton rows={4} /> : <>
        <Field label="Nume"><Input value={f.name} onChange={(e) => setName(e.target.value)} placeholder="ex. iaurt grecesc" autoCapitalize="sentences" /></Field>
        {isNew && <div className="grid grid-cols-[1fr_110px] gap-3">
          <Field label="Cât aveți"><Input inputMode="decimal" value={f.quantity} onChange={(e) => set({ quantity: e.target.value })} /></Field>
          <Field label="Unitate"><NativeSelect value={f.unit} onChange={(e) => set({ unit: e.target.value })}>{UNITS.map((u) => <option key={u}>{u}</option>)}</NativeSelect></Field>
        </div>}
        {isNew && <Field label="Expiră"><Input type="date" value={f.expiresAt} onChange={(e) => set({ expiresAt: e.target.value })} /></Field>}
        <div className="grid gap-5">
          <Field label="Raion"><NativeSelect value={f.category} onChange={(e) => set({ category: e.target.value, auto: false, ...(isNew ? { storageLocation: DEFAULT_LOC[e.target.value] ?? "pantry_shelf", expiresAt: inDays(DEFAULT_DAYS[e.target.value] ?? 7) } : {}) })}>{CATEGORY_ORDER.map((c) => <option key={c} value={c}>{CATEGORY[c]}</option>)}</NativeSelect></Field>
          <Field label="Unde stă"><NativeSelect value={f.storageLocation} onChange={(e) => set({ storageLocation: e.target.value })}>{Object.entries(LOCATION).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</NativeSelect></Field>
        </div>
        {!isNew && <Field label="Unitate"><NativeSelect value={f.unit} onChange={(e) => set({ unit: e.target.value })}>{UNITS.map((u) => <option key={u}>{u}</option>)}</NativeSelect></Field>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Pe terminate sub"><Input inputMode="decimal" value={f.min} onChange={(e) => set({ min: e.target.value })} /></Field>
          <Field label="Preț obișnuit"><Input inputMode="decimal" value={f.price} onChange={(e) => set({ price: e.target.value })} placeholder="lei" /></Field>
        </div>
        <Field label="Pentru Iosif, de la (luni)"><Input inputMode="numeric" value={f.baby} onChange={(e) => set({ baby: e.target.value.replace(/\D/g, "") })} placeholder="gol dacă nu e pentru el" /></Field>
        <Field label="Alergeni"><Input value={f.allergens} onChange={(e) => set({ allergens: e.target.value })} placeholder="ex. lapte, ou" /></Field>
        <Field label="Notă"><Textarea rows={3} value={f.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
      </>}
    </EditorPage>
  );
}

export function BoughtPage() {
  const { id } = useParams<{ id: string }>();
  const k = useKitchen();
  const back = useGoBack(`/alimente?aliment=${id}`);
  const { data: p } = useGetPantryProduct(Number(id), { query: { queryKey: getGetPantryProductQueryKey(Number(id)) } });
  const add = useAddProductLot();
  const init = useMemo(() => (p ? { quantity: String(p.lots[0]?.initialQuantity ?? 1), expiresAt: inDays(DEFAULT_DAYS[p.category] ?? 7), price: "", store: "" } : null), [p]);
  const { f, set, dirty } = useForm(init);
  const save = async () => {
    if (!f || !p) return;
    await add.mutateAsync({ id: p.id, data: { quantity: num(f.quantity) || 1, purchasedAt: isoDay(), expiresAt: f.expiresAt, purchasePrice: f.price ? num(f.price) : null, storeName: f.store.trim() || null } });
    k.refresh(); back(); toast(`Adăugat: ${amount(num(f.quantity) || 1, p.unit)} ${p.name.toLowerCase()}`);
  };
  return (
    <EditorPage title={p ? `Am cumpărat ${p.name.toLowerCase()}` : ""} parent={`/alimente?aliment=${id}`} onSave={save} canSave={!!f && num(f.quantity) > 0} saving={add.isPending} dirty={dirty}>
      {!f || !p ? <ListSkeleton rows={3} /> : <>
        <Field label={`Cât (${unitWord(p.unit)})`}><Input inputMode="decimal" value={f.quantity} onChange={(e) => set({ quantity: e.target.value })} /></Field>
        <Field label="Expiră"><Input type="date" value={f.expiresAt} onChange={(e) => set({ expiresAt: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Preț plătit"><Input inputMode="decimal" value={f.price} onChange={(e) => set({ price: e.target.value })} placeholder="lei" /></Field>
          <Field label="Magazin"><Input value={f.store} onChange={(e) => set({ store: e.target.value })} placeholder="opțional" /></Field>
        </div>
      </>}
    </EditorPage>
  );
}

/** Groceries from a receipt photo or a written list: the assistant reads them, you untick what to leave out. */
export function AddFoodPage() {
  const k = useKitchen();
  const back = useGoBack("/alimente");
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [items, setItems] = useState<ParsedFood[] | null>(null);
  const [store, setStore] = useState<string | null>(null);
  const [keep, setKeep] = useState<boolean[]>([]);
  const parse = useAiParseFood(); const add = useQuickAddFoods();
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : ""), [photo]);
  const read = async () => {
    try {
      const img = photo ? await toJpegBase64(photo) : null;
      const res = await parse.mutateAsync({ data: { text: text.trim(), ...(img ? { imageBase64: img.data, imageType: img.type } : {}) } });
      setItems(res.items); setKeep(res.items.map(() => true)); setStore(res.storeName ?? null);
      if (!res.items.length) toast("N-am găsit alimente. Scrie-le altfel sau încearcă altă poză.");
    } catch (e) { toast(aiErrorText(e)); }
  };
  const save = async () => {
    const chosen = (items ?? []).filter((_, i) => keep[i]);
    await add.mutateAsync({ data: { items: chosen, storeName: store } });
    k.refresh(); back(); toast(`În Alimente: ${count(chosen.length, "produs", "produse")}`);
  };
  const n = keep.filter(Boolean).length;
  const total = (items ?? []).reduce((a, it, i) => a + (keep[i] && it.price ? it.price : 0), 0);
  return (
    <EditorPage title="Cumpărături" parent="/alimente" onSave={items?.length ? save : undefined} canSave={n > 0} saving={add.isPending} dirty={!!text || !!photo}>
      {!items ? <>
        <label className="surface flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden text-center">
          {photo ? <img src={preview} alt="Bonul ales" className="max-h-72 w-full object-contain" /> : <><Camera className="h-7 w-7 text-muted-foreground" /><span className="text-[15px] text-muted-foreground">Fotografiază bonul</span></>}
          <input type="file" accept="image/*" className="hidden" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </label>
        {photo && <button className="mx-auto flex items-center gap-1 text-[15px] text-primary" onClick={() => setPhoto(null)}><X className="h-4 w-4" />Altă poză</button>}
        <div className="flex items-center gap-3 px-1 text-[13px] text-muted-foreground"><span className="h-px flex-1 bg-border" />sau scrie<span className="h-px flex-1 bg-border" /></div>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder="2 kg cartofi, 10 ouă, lapte, un dovleac de la mama…" />
        <Button size="lg" className="w-full" onClick={read} disabled={parse.isPending || (!text.trim() && !photo)}>{parse.isPending ? <><Loader2 className="animate-spin" />Citesc…</> : <><Sparkles />Citește</>}</Button>
      </> : <>
        {(store || total > 0) && <p className="px-1 text-[13px] text-muted-foreground">{[store, total > 0 && lei(total)].filter(Boolean).join(" · ")}</p>}
        <ul className="group-list" style={{ ["--sep" as string]: "52px" }}>
          {items.map((it, i) => (
            <li key={i} className="row"><label className="flex w-full items-center gap-3">
              <Checkbox checked={keep[i]} onCheckedChange={(c) => setKeep((x) => x.map((v, j) => (j === i ? c === true : v)))} className="h-6 w-6 rounded-full" />
              <span className="min-w-0 flex-1"><span className="block text-[16px]">{it.name}</span><span className="block text-[13px] text-muted-foreground">{LOCATION[it.storageLocation]}{it.expiresInDays != null ? ` · ține ~${count(it.expiresInDays, "zi", "zile")}` : ""}</span></span>
              <span className="shrink-0 text-right text-[15px] tabular text-muted-foreground">{amount(it.quantity, it.unit)}{it.price ? <span className="block text-[13px]">{lei(it.price)}</span> : null}</span>
            </label></li>
          ))}
        </ul>
        <p className="px-1 text-[13px] text-muted-foreground">Bifa de sus pune {count(n, "produs", "produse")} în Alimente.</p>
        <Button variant="ghost" className="w-full" onClick={() => setItems(null)}>Înapoi la bon</Button>
      </>}
    </EditorPage>
  );
}

// ---------- Rețete ----------
const toLine = (i: { name: string; quantity: string }) => (i.quantity ? `${i.quantity} ${i.name}` : i.name);
const blankRecipe: RecipeDraft = { title: "", description: "", prepMinutes: 30, servings: 4, isFasting: false, forBaby: true, isBreakfast: false, ingredients: [], steps: [], babyNote: "", source: "book" };
const recipeForm = (r: RecipeDraft) => ({ title: r.title, description: r.description ?? "", prepMinutes: String(r.prepMinutes), servings: String(r.servings), isFasting: r.isFasting, forBaby: r.forBaby, isBreakfast: r.isBreakfast,
  ingredients: r.ingredients.map(toLine).join("\n"), steps: r.steps.join("\n"), babyNote: r.babyNote ?? "", source: r.source ?? "book" });

/** /retete/:id/editeaza edits a saved recipe; /retete/noua starts blank or from a draft the assistant wrote. */
export function RecipeEditPage() {
  const { id } = useParams<{ id: string }>();
  const isNew = !id;
  const k = useKitchen();
  const [, go] = useLocation();
  const back = useGoBack("/retete");
  const { data: recipes } = useListRecipes();
  const create = useCreateRecipe(); const update = useUpdateRecipe();
  const r = recipes?.find((x) => x.id === Number(id));
  const init = useMemo(() => (isNew ? recipeForm(draftStore.get<RecipeDraft>() ?? blankRecipe) : r ? recipeForm(r) : null), [isNew, r]);
  const { f, set, dirty } = useForm(init);
  const save = async () => {
    if (!f) return;
    const data: RecipeDraft = {
      title: f.title.trim(), description: f.description.trim(), prepMinutes: Math.max(1, Number(f.prepMinutes) || 30), servings: Math.max(1, Number(f.servings) || 2),
      isFasting: f.isFasting, forBaby: f.forBaby, isBreakfast: f.isBreakfast, ingredients: f.ingredients.split("\n").map((l) => l.trim()).filter(Boolean).map(fromLine),
      steps: f.steps.split("\n").map((l) => l.trim().replace(/^\d+[.)]\s*/, "")).filter(Boolean), babyNote: f.babyNote.trim(), source: f.source as "book",
    };
    const saved: Recipe = isNew ? await create.mutateAsync({ data }) : await update.mutateAsync({ id: r!.id, data });
    sessionStorage.removeItem("mancare-draft");
    k.refresh(); toast(isNew ? "Salvată în Rețete" : "Rețeta e actualizată");
    if (isNew) go("/retete", { replace: true }); else back();
    k.open({ kind: "recipe", recipe: saved });
  };
  return (
    <EditorPage title={isNew ? "Rețetă nouă" : "Editează rețeta"} parent="/retete" onSave={save} canSave={!!f?.title.trim()} saving={create.isPending || update.isPending} dirty={dirty}>
      {!f ? <ListSkeleton rows={4} /> : <>
        <Field label="Nume"><Input value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder="ex. Ciorbă de perișoare" autoCapitalize="sentences" /></Field>
        <Field label="Pe scurt"><Input value={f.description} onChange={(e) => set({ description: e.target.value })} placeholder="o propoziție, opțional" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Minute"><Input inputMode="numeric" value={f.prepMinutes} onChange={(e) => set({ prepMinutes: e.target.value.replace(/\D/g, "") })} /></Field>
          <Field label="Porții"><Input inputMode="numeric" value={f.servings} onChange={(e) => set({ servings: e.target.value.replace(/\D/g, "") })} /></Field>
        </div>
        <div className="group-list">
          {([["isFasting", "De post"], ["forBaby", "Bună și pentru Iosif"], ["isBreakfast", "Pentru micul dejun"]] as const).map(([key, label]) => (
            <label key={key} className="row justify-between text-[16px]">{label}<Switch checked={f[key]} onCheckedChange={(v) => set({ [key]: v })} /></label>
          ))}
        </div>
        <Field label="Ingrediente" hint="Câte unul pe rând, cu cantitatea în față: 250 g spanac"><Textarea rows={8} value={f.ingredients} onChange={(e) => set({ ingredients: e.target.value })} placeholder={"500 g carne tocată\n1 ceapă\n2 linguri orez"} /></Field>
        <Field label="Pași" hint="Câte un pas pe rând"><Textarea rows={8} value={f.steps} onChange={(e) => set({ steps: e.target.value })} placeholder={"Călește ceapa 5 minute.\nAdaugă…"} /></Field>
        <Field label="Pentru Iosif"><Textarea rows={2} value={f.babyNote} onChange={(e) => set({ babyNote: e.target.value })} placeholder="cum se adaptează porția lui, opțional" /></Field>
      </>}
    </EditorPage>
  );
}

const HOW = [["link", "Link"], ["photo", "Poză"], ["text", "Text"], ["describe", "Descrie"]] as const;
type How = (typeof HOW)[number][0];
/** A new recipe from a link, a photo of a page, pasted text or a description; the result opens to be checked before saving. */
export function AddRecipePage() {
  const k = useKitchen();
  const [, go] = useLocation();
  const initial = (new URLSearchParams(useSearch()).get("din") as How) || "link";
  const [how, setHow] = useState<How>(initial);
  const [value, setValue] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const imp = useAiImportRecipe(); const write = useAiWriteRecipe();
  const busy = imp.isPending || write.isPending;
  const ready = how === "photo" ? !!photo : value.trim().length > 2;
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : ""), [photo]);
  const run = async () => {
    try {
      let r: RecipeDraft;
      if (how === "describe") r = await write.mutateAsync({ data: { description: value.trim() } });
      else if (how === "photo" && photo) { const img = await toJpegBase64(photo); r = await imp.mutateAsync({ data: { imageBase64: img.data, imageType: img.type } }); }
      else if (how === "link") r = await imp.mutateAsync({ data: { url: value.trim() } });
      else r = await imp.mutateAsync({ data: { text: value.trim() } });
      go("/retete", { replace: true });
      k.open({ kind: "recipe", recipe: r });
    } catch (e) { toast(aiErrorText(e)); }
  };
  return (
    <EditorPage title="Rețetă nouă" parent="/retete" dirty={!!value || !!photo}>
      <ChipChoice options={HOW} value={how} onChange={(v) => { setHow(v as How); setValue(""); }} className="grid grid-cols-4" />
      {how === "link" && <Input type="url" inputMode="url" value={value} onChange={(e) => setValue(e.target.value)} placeholder="https://…" />}
      {how === "text" && <Textarea rows={10} value={value} onChange={(e) => setValue(e.target.value)} placeholder="Lipește aici rețeta copiată de oriunde." />}
      {how === "describe" && <Textarea rows={5} value={value} onChange={(e) => setValue(e.target.value)} placeholder="ex. o ciorbă de post cu ce avem în frigider, gata în 40 de minute" />}
      {how === "photo" && (
        <label className={cn("surface flex min-h-40 cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden text-center")}>
          {photo ? <img src={preview} alt="" className="max-h-72 w-full object-contain" /> : <><Camera className="h-7 w-7 text-muted-foreground" /><span className="text-[15px] text-muted-foreground">Fotografiază pagina rețetei</span></>}
          <input type="file" accept="image/*" className="hidden" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </label>
      )}
      <Button size="lg" className="w-full" onClick={run} disabled={!ready || busy}>{busy ? <><Loader2 className="animate-spin" />Citesc rețeta…</> : how === "describe" ? <><Sparkles />Scrie rețeta</> : <><BookOpen />Adaugă rețeta</>}</Button>
      <p className="px-1 text-[13px] text-muted-foreground">Rețeta vine în română, cu varianta pentru Iosif. O verifici înainte s-o salvezi.</p>
    </EditorPage>
  );
}

// ---------- Listă ----------
export function GroceryItemPage() {
  const { id } = useParams<{ id: string }>();
  const k = useKitchen();
  const back = useGoBack("/lista");
  const { data: list, isLoading } = useListGroceryItems();
  const update = useUpdateGroceryItem(); const del = useDeleteGroceryItem(); const create = useCreateGroceryItem();
  const g = list?.find((x) => x.id === Number(id));
  const init = useMemo(() => (g ? { name: g.name, quantity: String(g.quantity), unit: g.unit === "pcs" ? "buc" : g.unit, category: g.category as string, price: g.estimatedPrice ? String(g.estimatedPrice) : "", notes: g.notes ?? "" } : null), [g]);
  const { f, set, dirty } = useForm(init);
  const save = async () => {
    if (!f || !g) return;
    await update.mutateAsync({ id: g.id, data: { name: f.name.trim(), quantity: num(f.quantity) || 1, unit: f.unit, category: f.category as "produce", estimatedPrice: num(f.price) || 0, notes: f.notes.trim() || null } });
    k.refresh(); back();
  };
  const remove = async () => {
    if (!g) return;
    await del.mutateAsync({ id: g.id }); k.refresh(); back();
    toast(`Scos de pe listă: ${g.name}`, { action: { label: "Anulează", onClick: async () => { await create.mutateAsync({ data: { name: g.name, quantity: g.quantity, unit: g.unit, category: g.category as "produce", estimatedPrice: g.estimatedPrice, notes: g.notes } }); k.refresh(); } } });
  };
  return (
    <EditorPage title={g?.name ?? ""} parent="/lista" onSave={save} canSave={!!f?.name.trim()} saving={update.isPending} dirty={dirty}>
      {!f ? (isLoading ? <ListSkeleton rows={3} /> : <p className="px-1 text-muted-foreground">Produsul nu mai e pe listă.</p>) : <>
        <Field label="Nume"><Input value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <div className="grid grid-cols-[1fr_120px] gap-3">
          <Field label="Cât"><Input inputMode="decimal" value={f.quantity} onChange={(e) => set({ quantity: e.target.value })} /></Field>
          <Field label="Unitate"><NativeSelect value={f.unit} onChange={(e) => set({ unit: e.target.value })}>{["buc", "g", "kg", "ml", "l", "pachet", "borcan", "legătură"].map((u) => <option key={u}>{u}</option>)}</NativeSelect></Field>
        </div>
        <div className="grid grid-cols-[1fr_120px] gap-3">
          <Field label="Raion"><NativeSelect value={f.category} onChange={(e) => set({ category: e.target.value })}>{CATEGORY_ORDER.map((c) => <option key={c} value={c}>{CATEGORY[c]}</option>)}</NativeSelect></Field>
          <Field label="Preț estimat"><Input inputMode="decimal" value={f.price} onChange={(e) => set({ price: e.target.value })} placeholder="lei" /></Field>
        </div>
        <Field label="Notă"><Input value={f.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="ex. marca preferată" /></Field>
        <Danger onClick={remove}>Scoate de pe listă</Danger>
      </>}
    </EditorPage>
  );
}

/** Took some out: the amount comes from the package that expires first. */
export function UsedPage() {
  const { id } = useParams<{ id: string }>();
  const k = useKitchen();
  const back = useGoBack(`/alimente?aliment=${id}`);
  const { data: p } = useGetPantryProduct(Number(id), { query: { queryKey: getGetPantryProductQueryKey(Number(id)) } });
  const upd = useUpdateInventoryLot();
  const [q, setQ] = useState("");
  if (!p) return <EditorPage title="" parent={`/alimente?aliment=${id}`}><ListSkeleton rows={2} /></EditorPage>;
  const active = p.lots.filter((l) => l.status !== "consumed" && l.status !== "discarded" && l.quantity > 0).sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));
  const take = async (all: boolean, discard = false) => {
    let rest = all ? Infinity : num(q);
    const before: Array<[number, number, string]> = [];
    for (const l of active) {
      if (rest <= 0) break;
      const used = Math.min(l.quantity, rest); rest -= used;
      const left = Number((l.quantity - used).toFixed(2));
      before.push([l.id, l.quantity, l.status]);
      await upd.mutateAsync({ lotId: l.id, data: { quantity: left, status: left <= 0 ? (discard ? "discarded" : "consumed") : undefined } });
    }
    k.refresh(); back();
    toast(discard ? `Aruncat: ${p.name}` : all ? `S-a terminat: ${p.name}` : `Folosit: ${amount(num(q), p.unit)} ${p.name.toLowerCase()}`, {
      action: { label: "Anulează", onClick: async () => { for (const [lotId, qty, st] of before) await upd.mutateAsync({ lotId, data: { quantity: qty, status: st as "fresh" } }); k.refresh(); } },
    });
  };
  const presets = p.unit === "g" ? [50, 100, 250] : p.unit === "ml" ? [100, 250, 500] : [1, 2, 3];
  return (
    <EditorPage title={`Am folosit ${p.name.toLowerCase()}`} parent={`/alimente?aliment=${id}`} onSave={() => take(false)} canSave={num(q) > 0} saving={upd.isPending} dirty={!!q}>
      <p className="px-1 text-[15px] text-muted-foreground">Aveți {amount(p.totalActiveQuantity, p.unit)}. Se scade întâi din ce expiră primul.</p>
      <Field label={`Cât, în ${unitWord(p.unit)}`}><Input inputMode="decimal" value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="done" /></Field>
      <div className="flex gap-2">{presets.map((n) => <button key={n} type="button" className="h-11 flex-1 rounded-xl bg-muted text-[15px] font-medium" onClick={() => setQ(String(n))}>{amount(n, p.unit)}</button>)}</div>
      <div className="group-list">
        <button className="row text-[16px] text-primary" onClick={() => take(true)}>S-a terminat tot</button>
        <button className="row text-[16px] text-destructive" onClick={() => take(true, true)}>S-a stricat, aruncă tot</button>
      </div>
    </EditorPage>
  );
}

export function BudgetPage() {
  const k = useKitchen();
  const back = useGoBack("/familie");
  const { data: s } = useGetHouseholdSettings();
  const update = useUpdateHouseholdSettings();
  const init = useMemo(() => (s ? { v: String(s.weeklyBudget) } : null), [s]);
  const { f, set, dirty } = useForm(init);
  const save = async () => { await update.mutateAsync({ data: { weeklyBudget: Number(f!.v) || s!.weeklyBudget } }); k.refresh(); back(); };
  return (
    <EditorPage title="Buget pe săptămână" parent="/familie" onSave={save} canSave={!!f && Number(f.v) > 0} saving={update.isPending} dirty={dirty}>
      {f && <Field label="Lei" hint="Lista arată cât costă ce e de luat, față de suma asta."><Input inputMode="numeric" value={f.v} onChange={(e) => set({ v: e.target.value.replace(/\D/g, "") })} /></Field>}
    </EditorPage>
  );
}

const MEAL_CHOICES = [["breakfast", "Mic dejun"], ["lunch", "Prânz"], ["dinner", "Cină"], ["snack", "Gustare"]] as const;
export function LogMealPage() {
  const k = useKitchen();
  const back = useGoBack("/");
  const { data: members } = useListMembers();
  const { data: recipes } = useListRecipes();
  const create = useCreateMealLog();
  const [title, setTitle] = useState("");
  const [who, setWho] = useState<number[] | null>(null);
  const [meal, setMeal] = useState<(typeof MEAL_CHOICES)[number][0]>(mealNow());
  const eaters = who ?? (members ?? []).map((m) => m.id);
  const hints = title.trim().length > 1 ? (recipes ?? []).filter((r) => r.title.toLowerCase().includes(title.trim().toLowerCase())).slice(0, 4) : [];
  const save = async () => {
    const recipeId = recipes?.find((r) => r.title === title.trim())?.id ?? null;
    for (const memberId of eaters) await create.mutateAsync({ data: { date: isoDay(), memberId, title: title.trim(), mealType: meal, time: nowTime(), recipeId } });
    k.refresh(); back();
  };
  return (
    <EditorPage title="Notează o masă" parent="/" onSave={save} canSave={!!title.trim() && eaters.length > 0} saving={create.isPending} dirty={!!title}>
      <Field label="Ce ați mâncat"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="ex. supă de legume" autoCapitalize="sentences" enterKeyHint="done" /></Field>
      {hints.length > 0 && <div className="-mt-2 flex flex-wrap gap-2">{hints.map((r) => <button key={r.id} type="button" className="rounded-full bg-muted px-3 py-1.5 text-[14px]" onClick={() => setTitle(r.title)}>{r.title}</button>)}</div>}
      <div><div className="mb-2 px-1 text-[13px] font-medium text-muted-foreground">Cine</div><PeoplePicker members={members ?? []} value={eaters} onChange={setWho} /></div>
      <div><div className="mb-2 px-1 text-[13px] font-medium text-muted-foreground">Masa</div><ChipChoice options={MEAL_CHOICES} value={meal} onChange={(v) => setMeal(v as typeof meal)} className="flex-wrap" /></div>
    </EditorPage>
  );
}

/** Three ideas from what is at home, for who eats today; a wish is optional. */
export function IdeasPage() {
  const k = useKitchen();
  const initial = new URLSearchParams(useSearch()).get("dorinta") ?? "";
  const { data: members } = useListMembers();
  const fastingToday = useFastingToday();
  const [wish, setWish] = useState(initial);
  const [who, setWho] = useState<number[] | null>(null);
  const [fasting, setFasting] = useState<boolean | null>(null);
  const [ideas, setIdeas] = useState<RecipeDraft[] | null>(null);
  const ask = useAiIdeas();
  const eaters = who ?? (members ?? []).map((m) => m.id);
  const fast = fasting ?? fastingToday;
  const run = async () => {
    try { const r = await ask.mutateAsync({ data: { wish: wish.trim() || undefined, memberIds: eaters, fasting: fast } }); setIdeas(r.recipes); }
    catch (e) { toast(aiErrorText(e)); }
  };
  return (
    <EditorPage title="Ce gătim azi?" parent="/">
      <Input value={wish} onChange={(e) => setWish(e.target.value)} placeholder="Poftă, opțional: ceva cald, cu pește…" enterKeyHint="search" onKeyDown={(e) => e.key === "Enter" && run()} />
      <div><div className="mb-2 px-1 text-[13px] font-medium text-muted-foreground">Mănâncă</div>
        <div className="flex flex-wrap gap-2"><PeoplePicker members={members ?? []} value={eaters} onChange={setWho} /><FastingToggle pressed={fast} onChange={setFasting} /></div></div>
      <Button size="lg" className="w-full" onClick={run} disabled={ask.isPending || !eaters.length}>{ask.isPending ? <><Loader2 className="animate-spin" />Caut idei…</> : <><Sparkles />{ideas ? "Alte trei idei" : "Propune trei idei"}</>}</Button>
      {ideas && <div className="space-y-2.5">{ideas.map((r) => <DraftCard key={r.title} r={r} onOpen={() => k.open({ kind: "recipe", recipe: r })} />)}</div>}
    </EditorPage>
  );
}
