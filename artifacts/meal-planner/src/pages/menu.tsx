// Plan: the week as days, each with breakfast, lunch and dinner. Empty slots are filled from your recipes, one at a time
// or the whole week at once; a single meal is swapped without touching the rest.
import { useEffect, useMemo, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Plus, Sparkles, ShoppingBasket, Copy, Check, Loader2, Search, Leaf, Utensils } from "lucide-react";
import {
  type MealPlanEntry, type Recipe,
  useListMealPlan, useListRecipes, useListMembers, useCreateMealEntry, useDeleteMealEntry,
  useAutofillPlan, usePlanToList, useCopyPlanWeek,
} from "@workspace/api-client-react";
import { Page, NavButton, Section, ListSkeleton } from "@/components/page";
import { DetailSheet } from "@/components/detail-sheet";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plate } from "@/lib/plate";
import { useKitchen } from "@/components/kitchen";
import { addWeeks, isoDay, isoForDay, norm, todayDay, weekStartOf } from "@/lib/kitchen";
import { DAYS, DAY_NAME, DAY_SHORT, MEAL, MEALS, count, dateLong, weekRange, type Day, type Meal } from "@/lib/ro";
import { useGetHouseholdSettings } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";

const strip = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
function useFastingDays(): Day[] {
  const { data: s } = useGetHouseholdSettings();
  const { data: members } = useListMembers();
  const t = strip([s?.principles ?? "", ...(members ?? []).map((m) => m.scheduleNote ?? "")].join(" "));
  if (!t.includes("post")) return [];
  return DAYS.filter((d) => t.includes(strip(DAY_NAME[d]).slice(0, 5)));
}

export default function MenuPage() {
  const k = useKitchen();
  const [, go] = useLocation();
  const search = useSearch();
  const thisWeek = weekStartOf();
  const [week, setWeek] = useState(thisWeek);
  const [day, setDay] = useState<Day>(todayDay());
  const { data: plan, isLoading } = useListMealPlan({ weekStart: week });
  const { data: recipes } = useListRecipes();
  const fastingDays = useFastingDays();
  const [pick, setPick] = useState<{ day: Day; meal: Meal; replace?: MealPlanEntry } | null>(null);
  const [fill, setFill] = useState(false);
  const toList = usePlanToList();
  const copy = useCopyPlanWeek();

  // Links from other screens: ?completeaza=1 opens "Completează săptămâna", ?schimba=<id> swaps one meal.
  useEffect(() => {
    const q = new URLSearchParams(search);
    if (q.get("completeaza")) { setFill(true); go("/plan", { replace: true }); }
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const id = Number(new URLSearchParams(search).get("schimba"));
    const e = id && plan?.find((x) => x.id === id);
    if (e) { setDay(e.dayOfWeek as Day); setPick({ day: e.dayOfWeek as Day, meal: e.mealType as Meal, replace: e }); go("/plan", { replace: true }); }
  }, [search, plan]); // eslint-disable-line react-hooks/exhaustive-deps

  const byDay = useMemo(() => {
    const m = new Map<string, MealPlanEntry[]>();
    for (const e of plan ?? []) m.set(e.dayOfWeek, [...(m.get(e.dayOfWeek) ?? []), e]);
    return m;
  }, [plan]);
  const today = isoDay();
  const dayIso = isoForDay(week, day);
  const past = dayIso < today;

  const shopForWeek = async () => {
    const r = await toList.mutateAsync({ data: { weekStart: week } });
    k.refresh();
    toast(r.added.length ? `Pe listă: ${r.added.slice(0, 4).join(", ")}${r.added.length > 4 ? ` și încă ${r.added.length - 4}` : ""}` : "Aveți tot ce trebuie pentru mesele din plan.",
      r.added.length ? { action: { label: "Vezi lista", onClick: () => go("/lista") } } : undefined);
  };
  const copyLast = async () => {
    const r = await copy.mutateAsync({ data: { fromWeek: addWeeks(week, -1), toWeek: week } });
    k.refresh();
    toast(r.length ? `Am copiat ${count(r.length, "masă", "mese")} din săptămâna trecută` : "Săptămâna trecută nu are mese pe zilele libere de acum.");
  };

  return (
    <Page title="Plan"
      sub={
        <div className="-ml-2 flex items-center gap-1">
          <button className="grid h-9 w-9 place-items-center rounded-full active:bg-muted" onClick={() => setWeek(addWeeks(week, -1))} aria-label="Săptămâna trecută"><ChevronLeft className="h-5 w-5" /></button>
          <span className="min-w-[128px] text-center text-[15px] font-medium text-foreground tabular">{weekRange(week)}</span>
          <button className="grid h-9 w-9 place-items-center rounded-full active:bg-muted" onClick={() => setWeek(addWeeks(week, 1))} aria-label="Săptămâna viitoare"><ChevronRight className="h-5 w-5" /></button>
          {week !== thisWeek && <button className="ml-1 text-[15px] font-medium text-primary" onClick={() => { setWeek(thisWeek); setDay(todayDay()); }}>Azi</button>}
        </div>
      }
      actions={<NavButton label="Asistentul" onClick={() => k.open({ kind: "assistant" })}><Sparkles className="text-primary" /></NavButton>}>

      <div className="-mt-2 grid grid-cols-7 gap-1" role="tablist" aria-label="Zilele săptămânii">
        {DAYS.map((d) => {
          const iso = isoForDay(week, d), n = byDay.get(d)?.length ?? 0, sel = d === day, isToday = iso === today;
          return (
            <button key={d} role="tab" aria-selected={sel} onClick={() => setDay(d)} aria-label={`${DAY_NAME[d]}, ${dateLong(iso)}`}
              className={cn("flex h-[68px] flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors", sel ? "bg-primary text-primary-foreground" : "active:bg-muted")}>
              <span className={cn("text-[12px] font-medium", sel ? "opacity-80" : isToday ? "text-primary" : "text-muted-foreground")}>{DAY_SHORT[d]}</span>
              <span className={cn("text-[19px] font-semibold tabular", !sel && isToday && "text-primary", !sel && iso < today && "text-muted-foreground")}>{Number(iso.slice(8))}</span>
              <span className="flex h-1.5 gap-[3px]">{Array.from({ length: Math.min(3, n) }).map((_, i) => <span key={i} className={cn("h-1 w-1 rounded-full", sel ? "bg-primary-foreground/80" : "bg-primary/70")} />)}</span>
            </button>
          );
        })}
      </div>

      <Section title={`${DAY_NAME[day]}, ${dateLong(dayIso)}`} action={fastingDays.includes(day) ? <span className="flex items-center gap-1 text-[14px] text-muted-foreground"><Leaf className="h-4 w-4" />zi de post</span> : undefined}>
        {isLoading ? <ListSkeleton rows={3} /> : (
          <div className="group-list" style={{ ["--sep" as string]: "76px" }}>
            {MEALS.map((m) => {
              const entries = (byDay.get(day) ?? []).filter((e) => e.mealType === m);
              if (!entries.length) return (
                <button key={m} className="row min-h-[68px]" onClick={() => setPick({ day, meal: m })} disabled={past}>
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full border-[1.5px] border-dashed border-[hsl(var(--input))] text-muted-foreground"><Plus className="h-5 w-5" /></span>
                  <span className="min-w-0 flex-1"><span className="block text-[13px] text-muted-foreground">{MEAL[m]}</span><span className="block text-[16px] text-muted-foreground">{past ? "Nimic în plan" : "Alege o rețetă"}</span></span>
                </button>
              );
              return entries.map((e) => <EntryRow key={e.id} entry={e} recipe={recipes?.find((r) => r.id === e.recipeId)} />);
            })}
            {(byDay.get(day) ?? []).filter((e) => !MEALS.includes(e.mealType as Meal)).map((e) => <EntryRow key={e.id} entry={e} recipe={recipes?.find((r) => r.id === e.recipeId)} />)}
          </div>
        )}
      </Section>

      <Section title="Săptămâna">
        <div className="group-list" style={{ ["--sep" as string]: "60px" }}>
          <button className="row" onClick={() => setFill(true)}>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground"><Sparkles className="h-4 w-4" /></span>
            <span className="min-w-0 flex-1"><span className="block text-[16px]">Completează zilele libere</span><span className="block text-[13px] text-muted-foreground">Din rețetele voastre, după ce expiră și zilele de post</span></span>
          </button>
          <button className="row" onClick={shopForWeek} disabled={toList.isPending}>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground">{toList.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingBasket className="h-4 w-4" />}</span>
            <span className="min-w-0 flex-1"><span className="block text-[16px]">Pune pe listă ce lipsește</span><span className="block text-[13px] text-muted-foreground">Pentru mesele de azi încolo</span></span>
          </button>
          {(plan?.length ?? 0) < 4 && (
            <button className="row" onClick={copyLast} disabled={copy.isPending}>
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground"><Copy className="h-4 w-4" /></span>
              <span className="min-w-0 flex-1"><span className="block text-[16px]">Copiază săptămâna trecută</span></span>
            </button>
          )}
        </div>
      </Section>

      <RecipePicker target={pick} week={week} onClose={() => setPick(null)} plan={plan ?? []} recipes={recipes ?? []} />
      <FillSheet open={fill} onOpenChange={setFill} week={week} />
    </Page>
  );
}

function EntryRow({ entry, recipe }: { entry: MealPlanEntry; recipe?: Recipe }) {
  const k = useKitchen();
  const { data: members } = useListMembers();
  const all = (members ?? []).length > 0 && entry.memberIds.length >= (members ?? []).length;
  const who = all ? "toți" : entry.memberIds.map((id) => members?.find((m) => m.id === id)?.name).filter(Boolean).join(", ");
  const leftovers = entry.tags.includes("resturi");
  return (
    <button className="row min-h-[68px]" onClick={() => recipe ? k.open({ kind: "recipe", recipe, entry }) : undefined}>
      <span className="tile-bg h-12 w-12 shrink-0 overflow-hidden rounded-full"><Plate title={entry.title} ingredients={recipe?.ingredients.map((i) => i.name)} mode="thumb" className="h-full w-full" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] text-muted-foreground">{MEAL[entry.mealType]}{leftovers ? " · resturi" : ""}</span>
        <span className="block truncate text-[16px]">{entry.title}</span>
        <span className="block truncate text-[13px] text-muted-foreground">{entry.prepMinutes} min · {who}{recipe && recipe.missing.length ? ` · lipsesc ${recipe.missing.length}` : ""}</span>
      </span>
      {entry.isCooked && <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[hsl(var(--ok))] text-white" aria-label="Gătită"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span>}
    </button>
  );
}

const FILTERS = [["all", "Toate"], ["ready", "Aveți tot"], ["fast", "De post"], ["baby", "Pentru Iosif"], ["quick", "Rapide"]] as const;
function RecipePicker({ target, week, onClose, plan, recipes }: { target: { day: Day; meal: Meal; replace?: MealPlanEntry } | null; week: string; onClose: () => void; plan: MealPlanEntry[]; recipes: Recipe[] }) {
  const k = useKitchen();
  const { data: members } = useListMembers();
  const create = useCreateMealEntry();
  const del = useDeleteMealEntry();
  const [q, setQ] = useState("");
  const [f, setF] = useState<(typeof FILTERS)[number][0]>("all");
  const [last, setLast] = useState(target);
  useEffect(() => { if (target) { setLast(target); setQ(""); setF(target.meal === "breakfast" ? "all" : "all"); } }, [target]);
  const t = target ?? last;
  const list = useMemo(() => recipes
    .filter((r) => !q || norm(r.title + " " + r.ingredients.map((i) => i.name).join(" ")).includes(norm(q)))
    .filter((r) => f === "all" || (f === "ready" && !r.missing.length) || (f === "fast" && r.isFasting) || (f === "baby" && r.forBaby) || (f === "quick" && r.prepMinutes <= 20))
    .sort((a, b) => Number(t?.meal === "breakfast" ? b.isBreakfast : a.isBreakfast) - Number(t?.meal === "breakfast" ? a.isBreakfast : b.isBreakfast) || a.missing.length - b.missing.length),
  [recipes, q, f, t]);
  // Leftovers: dishes cooked earlier this week that made more than one meal.
  const leftovers = plan.filter((e) => e.isCooked && e.mealType !== "breakfast" && !e.tags.includes("resturi"));

  const put = async (r: Recipe | null, from?: MealPlanEntry) => {
    if (!t) return;
    if (t.replace) await del.mutateAsync({ id: t.replace.id });
    const src = r ?? recipes.find((x) => x.id === from?.recipeId);
    await create.mutateAsync({ data: {
      weekStart: week, dayOfWeek: t.day, mealType: t.meal, title: from ? from.title : r!.title, description: src?.description ?? "",
      prepMinutes: from ? 5 : r!.prepMinutes, servings: src?.servings ?? 2, ingredients: [], memberIds: t.replace?.memberIds ?? (members ?? []).map((m) => m.id),
      babyAdaptation: src?.babyNote || null, tags: from ? ["resturi"] : r!.isFasting ? ["post"] : [], recipeId: src?.id ?? null,
    } });
    k.refresh(); onClose();
    toast(`${DAY_NAME[t.day]}, ${MEAL[t.meal].toLowerCase()}: ${from ? `resturi de ${from.title.toLowerCase()}` : r!.title}`);
  };

  return (
    <DetailSheet open={!!target} onOpenChange={(o) => !o && onClose()} title={t ? `${DAY_NAME[t.day]} · ${MEAL[t.meal]}` : ""} tall>
      <div className="space-y-4 pt-1">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Caută o rețetă sau un ingredient" className="h-11 pl-10" type="search" />
        </div>
        <ToggleGroup type="single" value={f} onValueChange={(v) => v && setF(v as "all")} className="-mx-4 justify-start gap-2 overflow-x-auto px-4 scrollbar-none">
          {FILTERS.map(([key, l]) => <ToggleGroupItem key={key} value={key} variant="chip" size="chip" className="shrink-0">{l}</ToggleGroupItem>)}
        </ToggleGroup>
        {leftovers.length > 0 && !q && f === "all" && (
          <div>
            <div className="mb-2 px-1 text-[13px] font-medium text-muted-foreground">Resturi din săptămâna asta</div>
            <div className="group-list">
              {leftovers.map((e) => (
                <button key={e.id} className="row" onClick={() => put(null, e)}>
                  <Utensils className="h-5 w-5 text-muted-foreground" /><span className="flex-1 text-[16px]">{e.title}</span><span className="text-[13px] text-muted-foreground">{DAY_NAME[e.dayOfWeek as Day].toLowerCase()}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="group-list" style={{ ["--sep" as string]: "76px" }}>
          {list.map((r) => (
            <button key={r.id} className="row min-h-[68px]" onClick={() => put(r)} disabled={create.isPending}>
              <span className="tile-bg h-12 w-12 shrink-0 overflow-hidden rounded-full"><Plate title={r.title} ingredients={r.ingredients.map((i) => i.name)} mode="thumb" className="h-full w-full" /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px]">{r.title}</span>
                <span className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
                  {r.prepMinutes} min · <span className={cn(!r.missing.length && "text-[hsl(var(--ok))]")}>{r.missing.length ? `lipsesc ${r.missing.length}` : "aveți tot"}</span>
                  {r.isFasting && " · de post"}
                </span>
              </span>
            </button>
          ))}
          {!list.length && <div className="row text-[15px] text-muted-foreground">Nicio rețetă nu se potrivește.</div>}
        </div>
        <Button variant="outline" className="w-full" onClick={() => { onClose(); k.open({ kind: "ideas" }); }}><Sparkles />Idei noi de la asistent</Button>
      </div>
    </DetailSheet>
  );
}

function FillSheet({ open, onOpenChange, week }: { open: boolean; onOpenChange: (o: boolean) => void; week: string }) {
  const k = useKitchen();
  const fill = useAutofillPlan();
  const del = useDeleteMealEntry();
  const [meals, setMeals] = useState<Meal[]>(["lunch", "dinner"]);
  const [allowNew, setAllowNew] = useState(true);
  const run = async () => {
    const r = await fill.mutateAsync({ data: { weekStart: week, mealTypes: meals, fromToday: week === weekStartOf(), allowNew } });
    k.refresh(); onOpenChange(false);
    if (!r.entries.length) { toast("Toate mesele alese sunt deja în plan."); return; }
    toast(`Am pus ${count(r.entries.length, "masă", "mese")} în plan${r.newRecipes ? `, cu ${count(r.newRecipes, "rețetă nouă", "rețete noi")}` : ""}`, {
      action: { label: "Anulează", onClick: async () => { for (const e of r.entries) await del.mutateAsync({ id: e.id }); k.refresh(); } },
    });
  };
  return (
    <DetailSheet open={open} onOpenChange={onOpenChange} title="Completează zilele libere"
      footer={<Button size="lg" className="w-full" onClick={run} disabled={!meals.length || fill.isPending}>{fill.isPending ? <><Loader2 className="animate-spin" />Fac planul…</> : <><Sparkles />Completează</>}</Button>}>
      <div className="space-y-5 pt-1">
        <p className="px-1 text-[15px] text-muted-foreground">Mesele deja puse rămân. Se aleg rețete cu ce aveți acasă, întâi ce expiră, de post în zilele de post, fără aceeași rețetă în zile la rând.</p>
        <div><div className="mb-2 px-1 text-[13px] font-medium text-muted-foreground">Ce mese</div>
          <ToggleGroup type="multiple" value={meals} onValueChange={(v) => setMeals(v as Meal[])} className="justify-start gap-2">
            {MEALS.map((m) => <ToggleGroupItem key={m} value={m} variant="chip" size="chip">{MEAL[m]}</ToggleGroupItem>)}
          </ToggleGroup></div>
        <div className="group-list"><label className="row justify-between gap-4"><span><span className="block text-[16px]">Și câteva rețete noi</span><span className="block text-[13px] text-muted-foreground">Cel mult trei, pentru varietate</span></span><Switch checked={allowNew} onCheckedChange={setAllowNew} /></label></div>
      </div>
    </DetailSheet>
  );
}
