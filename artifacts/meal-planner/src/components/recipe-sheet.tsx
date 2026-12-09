// The recipe sheet: one place to read a dish, adapt it with AI, plan it, shop for it and say it was cooked.
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Clock, Loader2, ShoppingBasket, Sparkles, Trash2, Users, CalendarPlus, Leaf, Baby } from "lucide-react";
import {
  type Recipe, type RecipeDraft, type PantryProduct,
  useListPantryProducts, useListMembers, useCreateGroceryItem, useCreateMealLog, useCreateRecipe, useDeleteRecipe,
  useAiAdaptRecipe, useCreateMealEntry, useUpdatePantryProduct,
  getListRecipesQueryKey, getListGroceryItemsQueryKey, getListMealLogsQueryKey, getListMealPlanQueryKey, getListPantryProductsQueryKey,
} from "@workspace/api-client-react";
import { DetailSheet } from "@/components/detail-sheet";
import { DishImage } from "@/lib/plate";
import { aiErrorText, guessCategory, isoDay, matchProduct, mealNow, nowTime, MEAL_RO } from "@/lib/kitchen";
import { DAYS, currentWeekStart, todayKey, useInvalidate } from "@/lib/kit";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { StockStatePicker } from "@/components/choices";
import { cn } from "@/lib/utils";

const ADAPT = ["Pentru Iosif", "De post", "Cu ce am în casă", "Mai rapid", "Pentru 6 persoane"];
const DAY_RO: Record<string, string> = { monday: "Luni", tuesday: "Marți", wednesday: "Miercuri", thursday: "Joi", friday: "Vineri", saturday: "Sâmbătă", sunday: "Duminică" };

type AnyRecipe = Recipe | RecipeDraft;
const isSaved = (r: AnyRecipe): r is Recipe => typeof (r as Recipe).id === "number";

export function RecipeSheet({ recipe, open, onOpenChange, eaters }: {
  recipe: AnyRecipe | null; open: boolean; onOpenChange: (o: boolean) => void; eaters?: number[];
}) {
  const [shown, setShown] = useState<AnyRecipe | null>(recipe);
  const [mode, setMode] = useState<"read" | "plan" | "cooked">("read");
  const [note, setNote] = useState("");
  useEffect(() => { if (open) { setShown(recipe); setMode("read"); setNote(""); } }, [open, recipe]);

  const qc = useQueryClient();
  const invalidate = useInvalidate();
  const { data: products } = useListPantryProducts({});
  const { data: members } = useListMembers();
  const addGrocery = useCreateGroceryItem();
  const createLog = useCreateMealLog();
  const saveRecipe = useCreateRecipe();
  const delRecipe = useDeleteRecipe();
  const adapt = useAiAdaptRecipe();
  const plan = useCreateMealEntry();
  const updateProduct = useUpdatePantryProduct();
  const [busy, setBusy] = useState("");

  if (!shown) return null;
  const r = shown;
  const missing = r.ingredients.filter((i) => !matchProduct(i.name, products));
  const used = r.ingredients.map((i) => matchProduct(i.name, products)).filter((p): p is PantryProduct => !!p);
  const who = (eaters?.length ? eaters : (members ?? []).map((m) => m.id));

  const addMissing = async () => {
    setBusy("missing");
    for (const i of missing) await addGrocery.mutateAsync({ data: { name: i.name, category: guessCategory(i.name), quantity: 1, unit: "buc" } });
    invalidate(getListGroceryItemsQueryKey());
    setBusy(""); setNote(`Am pus pe listă: ${missing.map((m) => m.name).join(", ")}.`);
  };
  const cooked = async () => {
    setBusy("cook");
    const recipeId = isSaved(r) ? r.id : null;
    for (const memberId of who) await createLog.mutateAsync({ data: { date: isoDay(), memberId, title: r.title, mealType: mealNow(), time: nowTime(), recipeId } });
    invalidate(getListMealLogsQueryKey({ date: isoDay() }));
    setBusy(""); setMode(used.length ? "cooked" : "read"); if (!used.length) setNote("Notat în jurnal.");
  };
  const save = async () => {
    setBusy("save");
    const { haveCount: _h, missing: _m, id: _i, ...draft } = r as Recipe;
    const saved = await saveRecipe.mutateAsync({ data: draft as RecipeDraft });
    qc.invalidateQueries({ queryKey: getListRecipesQueryKey() });
    setShown(saved); setBusy(""); setNote("Salvată în rețete.");
  };
  const remove = async () => {
    if (!isSaved(r)) return;
    await delRecipe.mutateAsync({ id: r.id });
    qc.invalidateQueries({ queryKey: getListRecipesQueryKey() });
    onOpenChange(false);
  };
  const runAdapt = async (how: string) => {
    setBusy("adapt:" + how); setNote("");
    try {
      const { haveCount: _h, missing: _m, id: _i, ...draft } = r as Recipe;
      const next = await adapt.mutateAsync({ data: { recipe: draft as RecipeDraft, how } });
      setShown(next);
      document.querySelector("[data-recipe-top]")?.scrollIntoView({ behavior: "smooth" });
    } catch (e) { setNote(aiErrorText(e)); }
    setBusy("");
  };
  const toPlan = async (day: string, mealType: "breakfast" | "lunch" | "dinner") => {
    setBusy("plan");
    await plan.mutateAsync({ data: {
      weekStart: currentWeekStart(), dayOfWeek: day as "monday", mealType, title: r.title, description: r.description, prepMinutes: r.prepMinutes, servings: r.servings,
      ingredients: r.ingredients.map((i) => ({ name: i.name, quantity: 1, unit: i.quantity || "buc", category: guessCategory(i.name), inPantry: !!matchProduct(i.name, products) })),
      memberIds: who, babyAdaptation: r.babyNote || null, tags: [r.isFasting ? "De post" : "", r.forBaby ? "Și pentru copil" : ""].filter(Boolean),
    } });
    invalidate(getListMealPlanQueryKey({ weekStart: currentWeekStart() }));
    setBusy(""); setMode("read"); setNote(`Pus în plan: ${DAY_RO[day]}, ${MEAL_RO[mealType].toLowerCase()}.`);
  };
  const setState = async (p: PantryProduct, s: "g" | "y" | "r") => {
    await updateProduct.mutateAsync({ id: p.id, data: { stockState: s } });
    qc.invalidateQueries({ queryKey: getListPantryProductsQueryKey() });
    if (s === "r") invalidate(getListGroceryItemsQueryKey());
  };

  const today = todayKey();
  const days = DAYS.slice(DAYS.indexOf(today));

  return (
    <DetailSheet open={open} onOpenChange={onOpenChange} title={r.title}
      hero={<div data-recipe-top className="aspect-[16/9]"><DishImage title={r.title} ingredients={r.ingredients.map((i) => i.name)} mode="wide" className="h-full w-full" /></div>}
      footer={mode === "read" ? (
        <div className="flex gap-2">
          {missing.length > 0 && <Button variant="outline" className="h-12 flex-1 rounded-xl" onClick={addMissing} disabled={busy === "missing"}>
            {busy === "missing" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingBasket className="h-4 w-4" />}Lipsesc {missing.length}</Button>}
          <Button className="h-12 flex-[1.4] rounded-xl text-base" onClick={cooked} disabled={busy === "cook"}>
            {busy === "cook" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}Am gătit asta</Button>
        </div>
      ) : undefined}>
      {mode === "plan" ? (
        <div>
          <h2 className="text-2xl font-semibold">Pune în plan</h2>
          <p className="mt-1 text-sm text-muted-foreground">{r.title}</p>
          <div className="mt-4 space-y-2">
            {days.map((d) => (
              <div key={d} className="ticket px-3.5 py-3">
                <div className="mb-2 font-semibold">{DAY_RO[d]}{d === today && <span className="ml-2 text-xs font-medium text-primary">azi</span>}</div>
                <div className="grid grid-cols-3 gap-2">
                  {(["breakfast", "lunch", "dinner"] as const).map((m) => (
                    <Button key={m} variant="outline" size="sm" className="h-10 rounded-lg" onClick={() => toPlan(d, m)} disabled={busy === "plan"}>{MEAL_RO[m]}</Button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <Button variant="ghost" className="mt-3 w-full" onClick={() => setMode("read")}>Înapoi la rețetă</Button>
        </div>
      ) : mode === "cooked" ? (
        <div>
          <h2 className="text-2xl font-semibold">Notat în jurnal</h2>
          <p className="mt-1 text-[15px] text-muted-foreground">S-a terminat ceva? Ce pui pe roșu intră singur pe lista de cumpărături.</p>
          <div className="mt-4 space-y-3">
            {used.map((p) => <StateRow key={p.id} product={p} onSet={(s) => setState(p, s)} />)}
          </div>
          <Button className="mt-5 h-12 w-full rounded-xl" onClick={() => onOpenChange(false)}>Gata</Button>
        </div>
      ) : (
        <div>
          <h2 className="text-[1.7rem] font-semibold leading-tight">{r.title}</h2>
          {r.description && <p className="mt-1.5 text-[15px] text-muted-foreground">{r.description}</p>}
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Badge variant="secondary" className="gap-1 font-medium"><Clock className="h-3 w-3" />{r.prepMinutes} min</Badge>
            <Badge variant="secondary" className="gap-1 font-medium"><Users className="h-3 w-3" />{r.servings} porții</Badge>
            {r.isFasting && <Badge variant="secondary" className="gap-1 font-medium"><Leaf className="h-3 w-3" />De post</Badge>}
            {r.forBaby && <Badge variant="secondary" className="gap-1 font-medium"><Baby className="h-3 w-3" />Și pentru Iosif</Badge>}
            {r.source === "ai" && <Badge variant="outline" className="gap-1 font-medium"><Sparkles className="h-3 w-3" />Creată cu AI</Badge>}
          </div>
          {note && <p className="mt-3 rounded-xl bg-secondary px-3.5 py-2.5 text-sm" role="status">{note}</p>}

          <h3 className="mt-6 text-lg font-semibold">Ingrediente <span className="text-sm font-normal text-muted-foreground">· ai {r.ingredients.length - missing.length} din {r.ingredients.length}</span></h3>
          <ul className="ticket mt-2 divide-y divide-border overflow-hidden">
            {r.ingredients.map((i) => {
              const p = matchProduct(i.name, products);
              return (
                <li key={i.name} className="flex items-center gap-3 px-3.5 py-3">
                  <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", p ? "bg-[hsl(var(--ok))]" : "ring-2 ring-inset ring-destructive")} />
                  <span className="min-w-0 flex-1">{i.name}{i.quantity && <span className="text-muted-foreground"> · {i.quantity}</span>}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{p ? "în casă" : "lipsește"}</span>
                </li>
              );
            })}
          </ul>

          {r.steps.length > 0 && <>
            <h3 className="mt-6 text-lg font-semibold">Pași</h3>
            <ol className="mt-2 space-y-3">
              {r.steps.map((s, n) => (
                <li key={n} className="flex gap-3 text-[15px] leading-relaxed">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-secondary text-sm font-semibold">{n + 1}</span><span className="pt-0.5">{s}</span>
                </li>
              ))}
            </ol>
          </>}
          {r.babyNote && <p className="mt-4 rounded-xl bg-[hsl(var(--honey)/0.14)] px-3.5 py-3 text-[15px]"><b>Pentru Iosif:</b> {r.babyNote}</p>}

          <div className="mt-6 grid grid-cols-2 gap-2">
            <Button variant="secondary" className="h-11 rounded-xl" onClick={() => setMode("plan")}><CalendarPlus className="h-4 w-4" />Pune în plan</Button>
            {!isSaved(r) ? <Button variant="secondary" className="h-11 rounded-xl" onClick={save} disabled={busy === "save"}>Salvează în rețete</Button>
              : r.source === "ai" ? <Button variant="ghost" className="h-11 rounded-xl text-destructive" onClick={remove}><Trash2 className="h-4 w-4" />Șterge rețeta</Button> : <span />}
          </div>

          <div className="mt-6 rounded-2xl border border-[hsl(var(--honey)/0.35)] bg-gradient-to-br from-[hsl(var(--honey)/0.12)] to-[hsl(var(--primary)/0.08)] p-4">
            <div className="flex items-center gap-2 font-semibold"><Sparkles className="h-4 w-4 text-[hsl(var(--honey))]" />Adaptează cu AI</div>
            <ToggleGroup type="single" value={busy.startsWith("adapt:") ? busy.slice(6) : ""} onValueChange={(v) => v && runAdapt(v)} disabled={!!busy} className="mt-3 flex-wrap justify-start gap-1.5">
              {ADAPT.map((a) => (
                <ToggleGroupItem key={a} value={a} variant="chip" size="chip">{busy === "adapt:" + a && <Loader2 className="animate-spin" />}{a}</ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        </div>
      )}
    </DetailSheet>
  );
}

export function StateRow({ product, onSet }: { product: PantryProduct; onSet: (s: "g" | "y" | "r") => void }) {
  const [s, setS] = useState(product.stockState);
  return (
    <div>
      <div className="mb-1.5 font-medium">{product.name}</div>
      <StockStatePicker value={s} onChange={(v) => { setS(v); onSet(v); }} />
    </div>
  );
}
