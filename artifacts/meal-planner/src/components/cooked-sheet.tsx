// After cooking: who ate, then the stock is updated and the sheet shows exactly what came out and what ran out.
import { useEffect, useState } from "react";
import { Check, Loader2, Minus, Plus, ShoppingBasket } from "lucide-react";
import {
  type CookedResult, type MealPlanEntry, type Recipe,
  useListMembers, useMarkRecipeCooked, useUpdatePantryProduct, useListPantryProducts, useCreatePantryProduct, useAddProductLot,
} from "@workspace/api-client-react";
import { DetailSheet } from "@/components/detail-sheet";
import { PeoplePicker, ChipChoice, StockStatePicker } from "@/components/choices";
import { Button } from "@/components/ui/button";
import { useKitchen } from "@/components/kitchen";
import { isoDay, mealNow, nowTime } from "@/lib/kitchen";
import { amount } from "@/lib/ro";

const MEAL_CHOICES = [["breakfast", "Mic dejun"], ["lunch", "Prânz"], ["dinner", "Cină"], ["snack", "Gustare"]] as const;
type M = (typeof MEAL_CHOICES)[number][0];

export function CookedSheet({ recipe, servings, entry, open, onOpenChange }: { recipe: Recipe; servings: number; entry?: MealPlanEntry; open: boolean; onOpenChange: (o: boolean) => void }) {
  const k = useKitchen();
  const { data: members } = useListMembers();
  const [who, setWho] = useState<number[]>([]);
  const [meal, setMeal] = useState<M>(mealNow());
  const [result, setResult] = useState<CookedResult | null>(null);
  const cooked = useMarkRecipeCooked();
  const update = useUpdatePantryProduct();
  useEffect(() => {
    if (!open) return;
    setResult(null);
    setWho(entry?.memberIds?.length ? entry.memberIds : (members ?? []).map((m) => m.id));
    setMeal(entry && entry.mealType !== "baby_meal" ? (entry.mealType as M) : mealNow());
  }, [open, entry, members]);

  const submit = async () => {
    const res = await cooked.mutateAsync({ id: recipe.id, data: { memberIds: who, mealType: meal, servings, date: isoDay(), time: nowTime(), entryId: entry?.id ?? null } });
    setResult(res); k.refresh();
  };
  const ranOut = result?.products.filter((p) => p.stockState === "r") ?? [];

  return (
    <DetailSheet open={open} onOpenChange={onOpenChange} title={result ? "Gata" : "Cine a mâncat?"}
      footer={result
        ? <Button size="lg" className="w-full" onClick={() => onOpenChange(false)}>Gata</Button>
        : <Button size="lg" className="w-full" onClick={submit} disabled={!who.length || cooked.isPending}>{cooked.isPending ? <Loader2 className="animate-spin" /> : <Check />}Notează masa</Button>}>
      {!result ? (
        <div className="space-y-6 pt-2">
          <p className="px-1 text-[15px] text-muted-foreground">{recipe.title} · {servings} {servings === 1 ? "porție" : "porții"}. Ingredientele se scad din Alimente.</p>
          <div><div className="mb-2 px-1 text-[13px] font-medium text-muted-foreground">Au mâncat</div><PeoplePicker members={members ?? []} value={who} onChange={setWho} /></div>
          <div><div className="mb-2 px-1 text-[13px] font-medium text-muted-foreground">Masa</div><ChipChoice options={MEAL_CHOICES} value={meal} onChange={(v) => setMeal(v as typeof meal)} className="flex-wrap" /></div>
        </div>
      ) : (
        <div className="space-y-6 pt-2">
          {result.deducted.length > 0 ? (
            <section>
              <h3 className="mb-2 px-1 text-[17px] font-semibold">Scos din Alimente</h3>
              <ul className="group-list">
                {result.deducted.map((d) => (
                  <li key={d.productId} className="row">
                    <span className="min-w-0 flex-1 text-[15px]">{d.name}</span>
                    <span className="text-[15px] tabular text-muted-foreground">−{amount(d.amount, d.unit)} · rămân {amount(d.left, d.unit)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : <p className="px-1 text-[15px] text-muted-foreground">Masa e notată. Nimic din rețetă nu se potrivea cu ce e în Alimente.</p>}
          <Leftovers title={recipe.title} />
          {ranOut.length > 0 && (
            <div className="surface flex gap-3 px-4 py-3.5">
              <ShoppingBasket className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <p className="text-[15px]">S-a terminat {ranOut.map((p) => p.name.toLowerCase()).join(", ")}. E pe listă.</p>
            </div>
          )}
          {result.unmatched.length > 0 && (
            <section>
              <h3 className="mb-1 px-1 text-[17px] font-semibold">Cât a mai rămas?</h3>
              <p className="mb-3 px-1 text-[13px] text-muted-foreground">Cantitatea din rețetă nu se poate scădea automat pentru: {result.unmatched.join(", ")}.</p>
              <div className="space-y-3">
                {result.unmatched.map((name) => <Unmatched key={name} name={name} onSet={async (id, s) => { await update.mutateAsync({ id, data: { stockState: s } }); k.refresh(); }} />)}
              </div>
            </section>
          )}
        </div>
      )}
    </DetailSheet>
  );
}

function Unmatched({ name, onSet }: { name: string; onSet: (id: number, s: "g" | "y" | "r") => void }) {
  const { products } = useKitchenProducts();
  const p = products.find((x) => x.name.toLowerCase().includes(name.split(" ")[0]));
  const [s, setS] = useState<"g" | "y" | "r">(p?.stockState ?? "g");
  if (!p) return null;
  return (
    <div>
      <div className="mb-1.5 px-1 text-[15px] font-medium">{p.name}</div>
      <StockStatePicker value={s} onChange={(v) => { setS(v); onSet(p.id, v); }} />
    </div>
  );
}

function useKitchenProducts() {
  const { data } = useListPantryProducts({});
  return { products: data ?? [] };
}

// What is left after cooking goes into Alimente as "Mâncare gătită", counted in portions, with a short date:
// 3 days in the fridge, 3 months in the freezer (the usual food-safety guidance for cooked food).
function Leftovers({ title }: { title: string }) {
  const k = useKitchen();
  const { products } = useKitchenProducts();
  const create = useCreatePantryProduct();
  const addLot = useAddProductLot();
  const [n, setN] = useState(0);
  const [where, setWhere] = useState<"fridge" | "freezer">("fridge");
  const [done, setDone] = useState(false);
  const busy = create.isPending || addLot.isPending;
  const save = async () => {
    const expiresAt = new Date(Date.now() + (where === "fridge" ? 3 : 90) * 86400000).toISOString().slice(0, 10);
    const loc = where === "fridge" ? "fridge_middle" : "freezer";
    const same = products.find((p) => p.category === "leftovers" && p.name.toLowerCase() === title.toLowerCase() && p.storageLocation === loc);
    if (same) await addLot.mutateAsync({ id: same.id, data: { quantity: n, purchasedAt: isoDay(), expiresAt, purchasePrice: null, storeName: null } });
    else await create.mutateAsync({ data: { name: title, category: "leftovers", storageLocation: loc, unit: "porții", minStockThreshold: 0, estimatedUnitPrice: 0, babySafeMinMonths: null, allergens: [], notes: null,
      initialLot: { quantity: n, purchasedAt: isoDay(), expiresAt } } });
    k.refresh(); setDone(true);
  };
  if (done) return (
    <div className="surface flex gap-3 px-4 py-3.5"><Check className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
      <p className="text-[15px]">{n} {n === 1 ? "porție" : "porții"} în Alimente, {where === "fridge" ? "în frigider, 3 zile" : "în congelator, 3 luni"}.</p></div>
  );
  return (
    <section>
      <h3 className="mb-2 px-1 text-[17px] font-semibold">A rămas ceva?</h3>
      <div className="surface space-y-3 px-4 py-3.5">
        <div className="flex items-center justify-between">
          <span className="text-[15px]">Porții rămase</span>
          <div className="flex items-center gap-1">
            <button className="grid h-8 w-8 place-items-center rounded-full bg-muted disabled:opacity-40" onClick={() => setN((x) => Math.max(0, x - 1))} disabled={n <= 0} aria-label="Mai puține porții"><Minus className="h-4 w-4" /></button>
            <span className="min-w-[40px] text-center text-[15px] tabular">{n}</span>
            <button className="grid h-8 w-8 place-items-center rounded-full bg-muted" onClick={() => setN((x) => Math.min(20, x + 1))} aria-label="Mai multe porții"><Plus className="h-4 w-4" /></button>
          </div>
        </div>
        {n > 0 && <>
          <ChipChoice options={[["fridge", "Frigider · 3 zile"], ["freezer", "Congelator · 3 luni"]] as const} value={where} onChange={(v) => setWhere(v as "fridge" | "freezer")} />
          <Button variant="secondary" className="w-full" onClick={save} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Plus />}Pune în Alimente</Button>
        </>}
      </div>
    </section>
  );
}
