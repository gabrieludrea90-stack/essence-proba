// "Ce mai lipsește?": AI looks at stock, the plan and what runs out, and proposes what to buy; you tick what goes on the list.
import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { type ShoppingSuggestion, useAiShoppingSuggestions, useCreateGroceryItem, getListGroceryItemsQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useInvalidate } from "@/lib/kit";
import { aiErrorText } from "@/lib/kitchen";

export function ShoppingIdeas() {
  const ask = useAiShoppingSuggestions();
  const create = useCreateGroceryItem();
  const invalidate = useInvalidate();
  const [items, setItems] = useState<ShoppingSuggestion[] | null>(null);
  const [keep, setKeep] = useState<boolean[]>([]);
  const [error, setError] = useState("");
  const run = async () => {
    setError("");
    try { const r = await ask.mutateAsync(); setItems(r.items); setKeep(r.items.map(() => true)); } catch (e) { setError(aiErrorText(e)); }
  };
  const add = async () => {
    for (const [i, it] of (items ?? []).entries()) if (keep[i]) await create.mutateAsync({ data: { name: it.name, category: it.category as "produce", quantity: 1, unit: "buc", notes: it.reason } });
    invalidate(getListGroceryItemsQueryKey()); setItems(null);
  };
  return (
    <section className="mb-6 rounded-[24px] border border-[hsl(var(--honey)/0.35)] bg-gradient-to-br from-[hsl(var(--honey)/0.13)] to-[hsl(var(--primary)/0.08)] p-4">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><Sparkles className="h-5 w-5 text-[hsl(var(--honey))]" />Ce mai lipsește?</h2>
      <p className="mt-1 text-sm text-muted-foreground">AI-ul se uită la stoc, la plan și la ce se termină.</p>
      {!items ? (
        <Button onClick={run} disabled={ask.isPending} className="mt-3 h-11 w-full rounded-xl bg-[hsl(var(--honey))] font-semibold text-[#2a1a00] hover:bg-[hsl(var(--honey)/0.9)]">
          {ask.isPending ? <><Loader2 className="h-4 w-4 animate-spin" />Mă uit prin bucătărie…</> : "Propune"}
        </Button>
      ) : items.length === 0 ? <p className="mt-3 text-sm">Nu lipsește nimic important.</p> : (
        <>
          <ul className="mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {items.map((it, i) => (
              <li key={i}><label className="flex min-h-12 items-center gap-3 px-3.5 py-2">
                <Checkbox checked={keep[i]} onCheckedChange={(c) => setKeep((k) => k.map((v, j) => (j === i ? c === true : v)))} />
                <span className="min-w-0 flex-1"><span className="block font-medium">{it.name}</span><span className="block text-xs text-muted-foreground">{it.reason}</span></span>
              </label></li>
            ))}
          </ul>
          <div className="mt-3 flex gap-2">
            <Button variant="ghost" className="h-11 flex-1 rounded-xl" onClick={() => setItems(null)}>Renunță</Button>
            <Button className="h-11 flex-[2] rounded-xl" onClick={add} disabled={create.isPending || !keep.some(Boolean)}>{create.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Pune {keep.filter(Boolean).length} pe listă</Button>
          </div>
        </>
      )}
      {error && <p className="mt-2 text-sm text-destructive" role="alert">{error}</p>}
    </section>
  );
}
