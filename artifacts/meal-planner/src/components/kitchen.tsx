// The sheets that can open from anywhere (a recipe, cooking, the assistant), kept here so every screen opens them the same way.
import { createContext, lazy, Suspense, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation, useSearch } from "wouter";
import { draftStore, useGoBack } from "@/lib/nav";
import type { MealPlanEntry, Recipe, RecipeDraft } from "@workspace/api-client-react";
import { RecipeSheet } from "@/components/recipe-sheet";
import { CookMode } from "@/components/cook-mode";
import { CookedSheet } from "@/components/cooked-sheet";
import { AssistantSheet, ShoppingIdeasSheet } from "@/components/ai-sheets";
const ProductSheet = lazy(() => import("@/pages/product").then((m) => ({ default: m.ProductSheet })));

export type AnyRecipe = Recipe | RecipeDraft;
export const isSaved = (r: AnyRecipe): r is Recipe => typeof (r as Recipe).id === "number";

type Open =
  | { kind: "recipe"; recipe: AnyRecipe; entry?: MealPlanEntry }
  | { kind: "cook"; recipe: AnyRecipe; servings: number; entry?: MealPlanEntry }
  | { kind: "cooked"; recipe: Recipe; servings: number; entry?: MealPlanEntry }
  | { kind: "edit"; recipe?: AnyRecipe }
  | { kind: "ideas"; wish?: string }
  | { kind: "new-recipe"; how: "link" | "photo" | "describe" }
  | { kind: "add-food"; photo?: boolean }
  | { kind: "shopping" }
  | { kind: "assistant" };

type Ctx = {
  open: (o: Open) => void;
  close: () => void;
  refresh: () => void;
};
const KitchenCtx = createContext<Ctx | null>(null);

export function KitchenProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<Open | null>(null);
  // The last sheet stays mounted while it slides away, so its content does not vanish mid-animation.
  const [last, setLast] = useState<Open | null>(null);
  const qc = useQueryClient();
  const [, go] = useLocation();
  // Anything that takes typing opens as a page of its own; the rest are sheets.
  const open = useCallback((o: Open) => {
    if (o.kind === "edit") {
      setCurrent(null);
      if (o.recipe && isSaved(o.recipe)) go(`/retete/${o.recipe.id}/editeaza`);
      else { draftStore.set(o.recipe ?? null); go("/retete/noua"); }
      return;
    }
    if (o.kind === "new-recipe") { setCurrent(null); go(`/retete/adauga?din=${o.how}`); return; }
    if (o.kind === "add-food") { setCurrent(null); go("/alimente/cumparaturi"); return; }
    if (o.kind === "ideas") { setCurrent(null); go(`/idei${o.wish ? `?dorinta=${encodeURIComponent(o.wish)}` : ""}`); return; }
    setCurrent(o); setLast(o);
  }, [go]);
  const close = useCallback(() => setCurrent(null), []);
  const refresh = useCallback(() => { qc.invalidateQueries(); }, [qc]);
  const value = useMemo(() => ({ open, close, refresh }), [open, close, refresh]);
  const is = (k: Open["kind"]) => current?.kind === k;
  const shown = <K extends Open["kind"]>(k: K) => (current?.kind === k ? current : last?.kind === k ? last : null) as Extract<Open, { kind: K }> | null;
  const onChange = (k: Open["kind"]) => (o: boolean) => { if (!o && current?.kind === k) setCurrent(null); };

  // A food opens over the current screen; its id lives in the address (?aliment=), so Back closes it.
  const [path] = useLocation();
  const foodId = Number(new URLSearchParams(useSearch()).get("aliment")) || 0;
  const [lastFood, setLastFood] = useState(0);
  if (foodId && foodId !== lastFood) setLastFood(foodId);
  const closeFood = useGoBack(path);

  const recipe = shown("recipe"), cook = shown("cook"), cooked = shown("cooked");
  return (
    <KitchenCtx.Provider value={value}>
      {children}
      {recipe && <RecipeSheet key={(recipe.recipe as Recipe).id ?? recipe.recipe.title} recipe={recipe.recipe} entry={recipe.entry} open={is("recipe")} onOpenChange={onChange("recipe")} />}
      {cook && <CookMode recipe={cook.recipe} servings={cook.servings} entry={cook.entry} open={is("cook")} onOpenChange={onChange("cook")} />}
      {cooked && <CookedSheet recipe={cooked.recipe} servings={cooked.servings} entry={cooked.entry} open={is("cooked")} onOpenChange={onChange("cooked")} />}
      <ShoppingIdeasSheet open={is("shopping")} onOpenChange={onChange("shopping")} />
      <AssistantSheet open={is("assistant")} onOpenChange={onChange("assistant")} />
      {lastFood > 0 && <Suspense fallback={null}><ProductSheet id={lastFood} open={foodId === lastFood} onClose={closeFood} /></Suspense>}
    </KitchenCtx.Provider>
  );
}

export function useKitchen() {
  const c = useContext(KitchenCtx);
  if (!c) throw new Error("KitchenProvider missing");
  return c;
}
