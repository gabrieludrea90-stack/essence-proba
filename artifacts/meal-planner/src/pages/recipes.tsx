// Rețete: the family's book, ordered by how much of each dish is already at home.
import { useMemo, useState } from "react";
import { Plus, Search, Sparkles, Link2, PenLine, Camera, BookOpen } from "lucide-react";
import { type Recipe, useListRecipes } from "@workspace/api-client-react";
import { Page, NavButton, Empty } from "@/components/page";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Plate } from "@/lib/plate";
import { norm } from "@/lib/kitchen";
import { useKitchen } from "@/components/kitchen";
import { cn } from "@/lib/utils";

const FILTERS = [["all", "Toate"], ["ready", "Aveți tot"], ["fast", "De post"], ["baby", "Pentru Iosif"], ["breakfast", "Mic dejun"], ["quick", "Rapide"]] as const;
type F = (typeof FILTERS)[number][0];

export default function RecipesPage() {
  const k = useKitchen();
  const { data: recipes, isLoading } = useListRecipes();
  const [q, setQ] = useState("");
  const [f, setF] = useState<F>("all");
  const list = useMemo(() => (recipes ?? [])
    .filter((r) => !q || norm(r.title + " " + r.ingredients.map((i) => i.name).join(" ")).includes(norm(q)))
    .filter((r) => f === "all" || (f === "ready" && !r.missing.length) || (f === "fast" && r.isFasting) || (f === "baby" && r.forBaby) || (f === "breakfast" && r.isBreakfast) || (f === "quick" && r.prepMinutes <= 20)),
  [recipes, q, f]);

  return (
    <Page title="Rețete" sub={recipes ? `${recipes.length} rețete · ${recipes.filter((r) => !r.missing.length).length} cu tot ce trebuie acasă` : undefined}
      actions={<>
        <NavButton label="Asistentul" onClick={() => k.open({ kind: "assistant" })}><Sparkles className="text-primary" /></NavButton>
        <DropdownMenu>
          <DropdownMenuTrigger asChild><NavButton label="Rețetă nouă"><Plus /></NavButton></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64 rounded-xl p-1">
            <DropdownMenuItem className="h-11 gap-3 rounded-lg text-[15px]" onSelect={() => k.open({ kind: "new-recipe", how: "link" })}><Link2 className="h-4 w-4" />Dintr-un link</DropdownMenuItem>
            <DropdownMenuItem className="h-11 gap-3 rounded-lg text-[15px]" onSelect={() => k.open({ kind: "new-recipe", how: "photo" })}><Camera className="h-4 w-4" />Din poza unei pagini</DropdownMenuItem>
            <DropdownMenuItem className="h-11 gap-3 rounded-lg text-[15px]" onSelect={() => k.open({ kind: "new-recipe", how: "describe" })}><Sparkles className="h-4 w-4" />Descrisă asistentului</DropdownMenuItem>
            <DropdownMenuItem className="h-11 gap-3 rounded-lg text-[15px]" onSelect={() => k.open({ kind: "edit" })}><PenLine className="h-4 w-4" />Scrisă de mână</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </>}>
      <div className="-mt-2 space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" />
          <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Caută o rețetă sau un ingredient" className="h-11 pl-10" />
        </div>
        <ToggleGroup type="single" value={f} onValueChange={(v) => v && setF(v as F)} className="-mx-4 justify-start gap-2 overflow-x-auto px-4 pb-0.5 scrollbar-none sm:mx-0 sm:px-0">
          {FILTERS.map(([key, l]) => <ToggleGroupItem key={key} value={key} variant="chip" size="chip" className="shrink-0">{l}</ToggleGroupItem>)}
        </ToggleGroup>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <div key={i}><div className="aspect-square animate-pulse rounded-2xl bg-muted" /><div className="mt-2 h-4 w-3/4 animate-pulse rounded bg-muted" /></div>)}</div>
      ) : list.length === 0 ? (
        <Empty icon={<BookOpen />} title={q || f !== "all" ? "Nicio rețetă nu se potrivește." : "Nicio rețetă încă. Adaugă una dintr-un link sau scrie-o."}
          action={q || f !== "all" ? <button className="text-[15px] font-medium text-primary" onClick={() => { setQ(""); setF("all"); }}>Arată toate</button> : undefined} />
      ) : (
        <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3">
          {list.map((r) => <RecipeTile key={r.id} r={r} onOpen={() => k.open({ kind: "recipe", recipe: r })} />)}
        </div>
      )}
    </Page>
  );
}

export function RecipeTile({ r, onOpen }: { r: Recipe; onOpen: () => void }) {
  const miss = r.missing.length;
  return (
    <button onClick={onOpen} className="press text-left">
      <span className="tile-bg relative block aspect-square overflow-hidden rounded-2xl">
        <Plate title={r.title} ingredients={r.ingredients.map((i) => i.name)} mode="thumb" className="h-full w-full" />
      </span>
      <span className="line-2 mt-2 block font-display text-[16px] font-semibold leading-snug">{r.title}</span>
      <span className="mt-0.5 block text-[13px] text-muted-foreground">
        {r.prepMinutes} min · <span className={cn(!miss && "font-medium text-[hsl(var(--ok))]")}>{miss ? `lipsesc ${miss}` : "aveți tot"}</span>
      </span>
    </button>
  );
}
