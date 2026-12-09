// Rețete: the household recipe book, sorted by what is at home, plus AI to write a new one.
import { useMemo, useState } from "react";
import { Loader2, Search, Sparkles } from "lucide-react";
import { type Recipe, type RecipeDraft, useListRecipes, useAiWriteRecipe } from "@workspace/api-client-react";
import { RecipeSheet } from "@/components/recipe-sheet";
import { RecipeCard } from "@/pages/today";
import { ErrorState, SkeletonRows } from "@/lib/kit";
import { Input } from "@/components/ui/input";
import { ChipChoice } from "@/components/choices";
import { Button } from "@/components/ui/button";
import { aiErrorText, norm } from "@/lib/kitchen";

const FILTERS = [["all", "Toate"], ["fasting", "De post"], ["baby", "Pentru Iosif"], ["quick", "Gata în 20 min"], ["ai", "Create cu AI"]] as const;

export default function RecipesPage() {
  const { data, isLoading, isError, refetch } = useListRecipes();
  const [q, setQ] = useState("");
  const [f, setF] = useState<(typeof FILTERS)[number][0]>("all");
  const [open, setOpen] = useState<Recipe | RecipeDraft | null>(null);
  const [desc, setDesc] = useState("");
  const [err, setErr] = useState("");
  const write = useAiWriteRecipe();
  const list = useMemo(() => (data ?? []).filter((r) =>
    (f === "all" || (f === "fasting" && r.isFasting) || (f === "baby" && r.forBaby) || (f === "quick" && r.prepMinutes <= 20) || (f === "ai" && r.source === "ai")) &&
    (!q.trim() || norm(r.title + " " + r.ingredients.map((i) => i.name).join(" ")).includes(norm(q)))), [data, f, q]);
  const create = async () => {
    setErr("");
    if (!desc.trim()) { setErr("Scrie întâi ce rețetă vrei."); return; }
    try { setOpen(await write.mutateAsync({ data: { description: desc.trim() } })); setDesc(""); } catch (e) { setErr(aiErrorText(e)); }
  };
  return (
    <div className="space-y-5">
      <header className="pt-1"><h1 className="text-[2.1rem] font-semibold leading-[1.05]">Rețete</h1><p className="mt-1 text-[15px] text-muted-foreground">Ordonate după cât din ingrediente aveți deja.</p></header>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Caută rețetă sau ingredient" className="h-11 bg-card pl-10" />
      </div>
      <div className="-mx-4 overflow-x-auto px-4 scrollbar-none"><ChipChoice<(typeof FILTERS)[number][0]> options={FILTERS} value={f} onChange={setF} className="w-max flex-nowrap" /></div>
      <section className="rounded-[24px] border border-[hsl(var(--honey)/0.35)] bg-gradient-to-br from-[hsl(var(--honey)/0.13)] to-[hsl(var(--primary)/0.08)] p-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Sparkles className="h-5 w-5 text-[hsl(var(--honey))]" />Rețetă nouă</h2>
        <p className="mt-1 text-sm text-muted-foreground">Descrie ce vrei; AI-ul o scrie după principiile voastre.</p>
        <form onSubmit={(e) => { e.preventDefault(); create(); }} className="mt-3 flex gap-2">
          <Input value={desc} onChange={(e) => setDesc(e.target.value)} enterKeyHint="go" placeholder="ex. „ciorbă de legume pe care o mănâncă și Iosif”" className="h-11 min-w-0 flex-1 bg-card" />
          <Button type="submit" className="h-11 rounded-xl bg-[hsl(var(--honey))] px-4 font-semibold text-[#2a1a00] hover:bg-[hsl(var(--honey)/0.9)]" disabled={write.isPending}>{write.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Scrie"}</Button>
        </form>
        {err && <p className="mt-2 text-sm text-destructive" role="alert">{err}</p>}
      </section>
      {isLoading ? <SkeletonRows n={3} h="h-56" /> : isError ? <ErrorState onRetry={() => refetch()} /> :
        list.length === 0 ? <p className="py-8 text-center text-muted-foreground">Nicio rețetă pentru filtrul ales.</p> :
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{list.map((r) => <RecipeCard key={r.id} recipe={r} missing={r.missing} onOpen={() => setOpen(r)} />)}</div>}
      <RecipeSheet recipe={open} open={!!open} onOpenChange={(o) => !o && setOpen(null)} />
    </div>
  );
}
