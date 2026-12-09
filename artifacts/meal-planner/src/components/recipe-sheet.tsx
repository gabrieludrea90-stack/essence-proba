// A recipe: what it needs and what is at home, the steps, the baby's version. From here: cook, plan, shop, adapt.
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";
import { CalendarPlus, Check, Loader2, Minus, Pencil, Play, Plus, ShoppingBasket, Sparkles, Trash2, Baby, CalendarClock } from "lucide-react";
import {
  type MealPlanEntry, type Recipe, type RecipeDraft,
  useListPantryProducts, useListMembers, useCreateGroceryItem, useCreateRecipe, useDeleteRecipe, useAiAdaptRecipe,
  useCreateMealEntry, useDeleteMealEntry, useListMealPlan, useListGroceryItems,
} from "@workspace/api-client-react";
import { DetailSheet } from "@/components/detail-sheet";
import { Plate } from "@/lib/plate";
import { aiErrorText, guessCategory, isoForDay, matchProduct, norm, parseLine, scaleQuantity, todayDay, weekStartOf, addWeeks } from "@/lib/kitchen";
import { DAYS, DAY_NAME, MEAL, MEALS, type Day, type Meal, dayWord, dateLong } from "@/lib/ro";
import { Button } from "@/components/ui/button";
import { useKitchen, isSaved, type AnyRecipe } from "@/components/kitchen";
import { cn } from "@/lib/utils";

const ADAPT = ["Pentru Iosif", "De post", "Cu ce avem acasă", "Mai rapidă", "Pentru 6 persoane"];
const draftOf = (r: AnyRecipe): RecipeDraft => {
  const { id: _i, haveCount: _h, missing: _m, ...d } = r as Recipe;
  return d as RecipeDraft;
};

export function RecipeSheet({ recipe, entry, open, onOpenChange }: { recipe: AnyRecipe; entry?: MealPlanEntry; open: boolean; onOpenChange: (o: boolean) => void }) {
  const k = useKitchen();
  const [, go] = useLocation();
  const [r, setR] = useState<AnyRecipe>(recipe);
  const [servings, setServings] = useState(recipe.servings);
  const [view, setView] = useState<"read" | "plan">("read");
  const [busy, setBusy] = useState("");
  useEffect(() => { if (open) { setR(recipe); setServings(recipe.servings); setView("read"); } }, [open, recipe]);

  const { data: products } = useListPantryProducts({});
  const { data: list } = useListGroceryItems();
  const addGrocery = useCreateGroceryItem();
  const save = useCreateRecipe();
  const del = useDeleteRecipe();
  const adapt = useAiAdaptRecipe();
  const delEntry = useDeleteMealEntry();

  const factor = servings / Math.max(1, r.servings);
  const rows = useMemo(() => r.ingredients.map((i) => ({ ...i, have: !!matchProduct(i.name, products), listed: (list ?? []).some((g) => norm(g.name) === norm(i.name)) })), [r, products, list]);
  const missing = rows.filter((i) => !i.have && !i.listed);
  const haveCount = rows.filter((i) => i.have).length;

  const addMissing = async () => {
    setBusy("list");
    for (const i of missing) {
      const q = parseLine(`${scaleQuantity(i.quantity, factor)} ${i.name}`);
      await addGrocery.mutateAsync({ data: { name: i.name, category: guessCategory(i.name) as "produce", quantity: q.name === i.name ? q.quantity : 1, unit: q.name === i.name ? q.unit : "buc" } });
    }
    k.refresh(); setBusy("");
    toast(`Pe listă: ${missing.map((m) => m.name).join(", ")}`);
  };
  const saveDraft = async () => {
    setBusy("save");
    try { const saved = await save.mutateAsync({ data: draftOf(r) }); setR(saved); k.refresh(); toast("Salvată în Rețete"); } finally { setBusy(""); }
  };
  const remove = async () => {
    if (!isSaved(r)) return;
    const copy = draftOf(r);
    await del.mutateAsync({ id: r.id });
    k.refresh(); onOpenChange(false);
    toast(`Ștearsă: ${r.title}`, { action: { label: "Anulează", onClick: async () => { await save.mutateAsync({ data: copy }); k.refresh(); } } });
  };
  const runAdapt = async (how: string) => {
    setBusy("adapt:" + how);
    try {
      const next = await adapt.mutateAsync({ data: { recipe: draftOf(r), how } });
      setR(next); setServings(next.servings);
      document.querySelector("[data-recipe-top]")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (e) { toast(aiErrorText(e)); }
    setBusy("");
  };
  const unplan = async () => {
    if (!entry) return;
    await delEntry.mutateAsync({ id: entry.id });
    k.refresh(); onOpenChange(false);
    toast(`Scoasă din plan: ${entry.title}`);
  };
  const cook = () => k.open({ kind: "cook", recipe: r, servings, entry });
  const cookedAlready = () => { if (isSaved(r)) k.open({ kind: "cooked", recipe: r, servings, entry }); };

  const footer = view === "plan" ? undefined : (
    <div className="flex gap-2.5">
      {!isSaved(r) ? (
        <Button variant="outline" size="lg" className="flex-1" onClick={saveDraft} disabled={busy === "save"}>
          {busy === "save" ? <Loader2 className="animate-spin" /> : <Check />}Salvează
        </Button>
      ) : !entry && (
        <Button variant="outline" size="lg" className="flex-1" onClick={() => setView("plan")}><CalendarPlus />În plan</Button>
      )}
      <Button size="lg" className="flex-1" onClick={cook}><Play className="fill-current" />Gătește</Button>
    </div>
  );

  return (
    <DetailSheet open={open} onOpenChange={onOpenChange} title={r.title} footer={footer} tall
      menu={isSaved(r) && view !== "plan" ? [
        { label: "Editează", icon: <Pencil />, onSelect: () => k.open({ kind: "edit", recipe: r }) },
        { label: "Marchează ca gătită", icon: <Check />, onSelect: cookedAlready },
        { label: "Șterge rețeta", icon: <Trash2 />, onSelect: remove, destructive: true },
      ] : undefined}
      hero={view === "read" ? <div data-recipe-top className="tile-bg aspect-[16/9] w-full"><Plate title={r.title} ingredients={r.ingredients.map((i) => i.name)} mode="wide" className="h-full w-full" /></div> : undefined}>
      {view === "plan" ? (
        <PlanPicker recipe={r} servings={servings} onDone={() => setView("read")} />
      ) : (
        <div className="pt-4">
          <h2 className="text-[26px] font-semibold leading-tight">{r.title}</h2>
          {r.description && <p className="mt-1.5 text-[15px] leading-relaxed text-muted-foreground">{r.description}</p>}
          <p className="mt-2 text-[14px] text-muted-foreground">
            {[`${r.prepMinutes} min`, r.isFasting && "de post", r.forBaby && "bună și pentru Iosif", r.source === "ai" && "scrisă de asistent"].filter(Boolean).join(" · ")}
          </p>

          {entry && (
            <div className="surface mt-4 flex items-center gap-3 px-4 py-3">
              <CalendarClock className="h-5 w-5 shrink-0 text-primary" />
              <div className="min-w-0 flex-1 text-[15px]"><span className="font-medium">În plan:</span> {dayWord(isoForDay(entry.weekStart, entry.dayOfWeek as Day))}, {MEAL[entry.mealType].toLowerCase()}{entry.isCooked && " · gătită"}</div>
              <button className="text-[15px] font-medium text-primary" onClick={() => { onOpenChange(false); go(`/plan?schimba=${entry.id}`); }}>Schimbă</button>
              <button className="text-[15px] font-medium text-destructive" onClick={unplan}>Scoate</button>
            </div>
          )}

          <div className="mt-6 flex items-center justify-between px-1">
            <h3 className="text-[20px] font-semibold">Ingrediente</h3>
            <div className="flex items-center gap-1" aria-label="Porții">
              <button className="grid h-8 w-8 place-items-center rounded-full bg-muted disabled:opacity-40" onClick={() => setServings((s) => Math.max(1, s - 1))} disabled={servings <= 1} aria-label="Mai puține porții"><Minus className="h-4 w-4" /></button>
              <span className="min-w-[72px] text-center text-[15px] tabular">{servings} {servings === 1 ? "porție" : "porții"}</span>
              <button className="grid h-8 w-8 place-items-center rounded-full bg-muted" onClick={() => setServings((s) => Math.min(20, s + 1))} aria-label="Mai multe porții"><Plus className="h-4 w-4" /></button>
            </div>
          </div>
          <p className="mb-2 mt-0.5 px-1 text-[13px] text-muted-foreground">Acasă: {haveCount} din {rows.length}</p>
          <ul className="group-list" style={{ ["--sep" as string]: "48px" }}>
            {rows.map((i) => (
              <li key={i.name} className="row min-h-[48px] py-2.5">
                <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full", i.have ? "bg-[hsl(var(--ok))] text-white" : "ring-[1.5px] ring-inset ring-[hsl(var(--border))]")}>
                  {i.have && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1 text-[15px]">{i.name}{!i.have && i.listed && <span className="text-muted-foreground"> · pe listă</span>}</span>
                <span className="shrink-0 text-[15px] tabular text-muted-foreground">{scaleQuantity(i.quantity, factor)}</span>
              </li>
            ))}
          </ul>
          {missing.length > 0 && (
            <Button variant="outline" className="mt-3 w-full" onClick={addMissing} disabled={busy === "list"}>
              {busy === "list" ? <Loader2 className="animate-spin" /> : <ShoppingBasket />}Pune pe listă ce lipsește ({missing.length})
            </Button>
          )}

          {r.steps.length > 0 && <>
            <h3 className="mb-3 mt-7 px-1 text-[20px] font-semibold">Pași</h3>
            <ol className="space-y-4 px-1">
              {r.steps.map((s, n) => (
                <li key={n} className="flex gap-3.5 text-[16px] leading-relaxed">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-secondary text-[14px] font-semibold text-secondary-foreground tabular">{n + 1}</span>
                  <span className="pt-0.5">{s}</span>
                </li>
              ))}
            </ol>
          </>}

          {r.babyNote && (
            <div className="mt-6 flex gap-3 rounded-2xl bg-[hsl(var(--warn)/0.12)] px-4 py-3.5">
              <Baby className="mt-0.5 h-5 w-5 shrink-0 text-[hsl(var(--warn))]" />
              <p className="text-[15px] leading-relaxed"><span className="font-semibold">Pentru Iosif.</span> {r.babyNote}</p>
            </div>
          )}

          <h3 className="mb-2.5 mt-7 flex items-center gap-2 px-1 text-[20px] font-semibold"><Sparkles className="h-[18px] w-[18px] text-primary" />Adaptează</h3>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none">
            {ADAPT.map((a) => (
              <button key={a} onClick={() => runAdapt(a)} disabled={!!busy}
                className="press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-card px-3.5 text-[14px] font-medium ring-1 ring-inset ring-[hsl(var(--input))] disabled:opacity-50">
                {busy === "adapt:" + a && <Loader2 className="h-3.5 w-3.5 animate-spin" />}{a}
              </button>
            ))}
          </div>

          {!isSaved(r) && (
            <button className="surface row-press mt-7 flex min-h-12 w-full items-center justify-center gap-2 text-[16px] font-medium text-primary" onClick={() => k.open({ kind: "edit", recipe: r })}><Pencil className="h-[18px] w-[18px]" />Modifică înainte de salvare</button>
          )}
        </div>
      )}
    </DetailSheet>
  );
}

/** Choose a day and a meal for the recipe; a taken slot shows what is there and gets replaced. */
function PlanPicker({ recipe, servings, onDone }: { recipe: AnyRecipe; servings: number; onDone: () => void }) {
  const k = useKitchen();
  const week = weekStartOf();
  const next = addWeeks(week, 1);
  const { data: a } = useListMealPlan({ weekStart: week });
  const { data: b } = useListMealPlan({ weekStart: next });
  const { data: members } = useListMembers();
  const create = useCreateMealEntry();
  const del = useDeleteMealEntry();
  const [busy, setBusy] = useState(false);
  const today = DAYS.indexOf(todayDay());
  const days = Array.from({ length: 7 }, (_, i) => { const idx = today + i; return { weekStart: idx < 7 ? week : next, day: DAYS[idx % 7] as Day }; });
  const all = [...(a ?? []), ...(b ?? [])];

  const put = async (weekStart: string, day: Day, meal: Meal) => {
    if (!isSaved(recipe)) return;
    setBusy(true);
    const taken = all.filter((e) => e.weekStart === weekStart && e.dayOfWeek === day && e.mealType === meal);
    for (const t of taken) await del.mutateAsync({ id: t.id });
    await create.mutateAsync({ data: {
      weekStart, dayOfWeek: day, mealType: meal, title: recipe.title, description: recipe.description, prepMinutes: recipe.prepMinutes, servings,
      ingredients: [], memberIds: (members ?? []).map((m) => m.id), babyAdaptation: recipe.babyNote || null, tags: recipe.isFasting ? ["post"] : [], recipeId: recipe.id,
    } });
    k.refresh(); setBusy(false); onDone();
    toast(`În plan: ${dayWord(isoForDay(weekStart, day))}, ${MEAL[meal].toLowerCase()}`);
  };

  return (
    <div className="pt-2">
      <h2 className="px-1 text-[22px] font-semibold">Când o gătiți?</h2>
      <p className="mb-4 mt-1 px-1 text-[15px] text-muted-foreground">{recipe.title}</p>
      <div className="space-y-2.5">
        {days.map(({ weekStart, day }, i) => (
          <div key={weekStart + day} className="surface px-4 py-3">
            <div className="mb-2 text-[15px] font-semibold">{i === 0 ? "Azi" : i === 1 ? "Mâine" : DAY_NAME[day]}<span className="font-normal text-muted-foreground"> · {dateLong(isoForDay(weekStart, day))}</span></div>
            <div className="grid grid-cols-3 gap-2">
              {MEALS.map((m) => {
                const t = all.find((e) => e.weekStart === weekStart && e.dayOfWeek === day && e.mealType === m);
                return (
                  <button key={m} disabled={busy} onClick={() => put(weekStart, day, m)}
                    className="press flex min-h-[52px] flex-col items-center justify-center rounded-xl bg-muted px-2 py-1.5 text-center disabled:opacity-50">
                    <span className="text-[14px] font-medium">{MEAL[m]}</span>
                    {t && <span className="line-clamp-1 w-full text-[11px] text-muted-foreground">{t.title}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <Button variant="ghost" className="mt-3 w-full" onClick={onDone}>Înapoi la rețetă</Button>
    </div>
  );
}
