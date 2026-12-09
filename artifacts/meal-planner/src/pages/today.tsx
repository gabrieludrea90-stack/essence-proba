// Azi: the next meal, what to use up soon, what everyone ate, and Iosif.
import { useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import { Users, Sparkles, Plus, ChevronRight, Shuffle, Play, Baby, Check, Loader2 } from "lucide-react";
import {
  type MealLog, type MealPlanEntry, type Recipe,
  useListRecipes, useListMealPlan, useListPantryProducts, useListMembers, useListMealLogs, useListBabyAllergens,
  useCreateMealLog, useDeleteMealLog,
} from "@workspace/api-client-react";
import { Page, NavButton, Section, TextAction, ListSkeleton } from "@/components/page";
import { DetailSheet, Field } from "@/components/detail-sheet";
import { PeoplePicker, ChipChoice } from "@/components/choices";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plate } from "@/lib/plate";
import { useKitchen } from "@/components/kitchen";
import { useFastingToday } from "@/components/ai-sheets";
import { isoDay, mealNow, nextMeal, nowTime, todayDay, weekStartOf } from "@/lib/kitchen";
import { LOCATION, MEAL, MEALS, amount, expiry, expiryTone, greeting, todayLong } from "@/lib/ro";
import { cn } from "@/lib/utils";

export default function TodayPage() {
  const k = useKitchen();
  const [, go] = useLocation();
  const week = weekStartOf(), day = todayDay(), today = isoDay();
  const { data: plan } = useListMealPlan({ weekStart: week });
  const { data: recipes } = useListRecipes();
  const { data: products, isLoading } = useListPantryProducts({});
  const { data: members } = useListMembers();
  const fasting = useFastingToday();

  const todays = useMemo(() => (plan ?? []).filter((e) => e.dayOfWeek === day).sort((a, b) => MEALS.indexOf(a.mealType as "lunch") - MEALS.indexOf(b.mealType as "lunch")), [plan, day]);
  const slot = nextMeal();
  const nextEntry = todays.find((e) => !e.isCooked && MEALS.indexOf(e.mealType as "lunch") >= MEALS.indexOf(slot));
  const [skip, setSkip] = useState(0);
  const suggestion = useMemo(() => {
    const pool = (recipes ?? []).filter((r) => (slot === "breakfast" ? r.isBreakfast : !r.isBreakfast) && (!fasting || r.isFasting));
    return pool.length ? pool[skip % pool.length] : undefined;
  }, [recipes, slot, fasting, skip]);
  const soon = (products ?? []).filter((p) => p.stockState !== "r" && p.nearestDaysUntilExpiry !== null && p.nearestDaysUntilExpiry <= 3)
    .sort((a, b) => (a.nearestDaysUntilExpiry ?? 0) - (b.nearestDaysUntilExpiry ?? 0));
  const rest = todays.filter((e) => e !== nextEntry);
  const baby = members?.find((m) => m.role === "baby");

  return (
    <Page title={greeting()} sub={todayLong() + (fasting ? " · zi de post" : "")}
      actions={<>
        <NavButton label="Asistentul" onClick={() => k.open({ kind: "assistant" })}><Sparkles className="text-primary" /></NavButton>
        <NavButton label="Familie și setări" onClick={() => go("/familie")}><Users /></NavButton>
      </>}>

      <NextMeal entry={nextEntry} recipe={nextEntry?.recipeId ? recipes?.find((r) => r.id === nextEntry.recipeId) : suggestion}
        slot={nextEntry ? (nextEntry.mealType as "lunch") : slot} planned={!!nextEntry}
        onShuffle={() => setSkip((s) => s + 1)} onIdeas={() => k.open({ kind: "ideas" })} />

      {rest.length > 0 && (
        <Section title="Restul zilei">
          <div className="group-list" style={{ ["--sep" as string]: "72px" }}>
            {rest.map((e) => <PlanRow key={e.id} entry={e} recipe={recipes?.find((r) => r.id === e.recipeId)} />)}
          </div>
        </Section>
      )}

      <Section title="De folosit curând" action={soon.length > 0 ? <TextAction onClick={() => k.open({ kind: "ideas", wish: `folosește ${soon.slice(0, 3).map((p) => p.name.toLowerCase()).join(", ")}` })}>Idei cu ele</TextAction> : undefined}>
        {isLoading ? <ListSkeleton rows={3} /> : soon.length === 0 ? (
          <div className="surface px-4 py-4 text-[15px] text-muted-foreground">Nimic nu expiră în următoarele trei zile.</div>
        ) : (
          <div className="group-list">
            {soon.slice(0, 5).map((p) => (
              <Link key={p.id} href={`/alimente/${p.id}`} className="row">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px]">{p.name}</span>
                  <span className="block truncate text-[13px] text-muted-foreground">{amount(p.totalActiveQuantity, p.unit)} · {LOCATION[p.storageLocation]}</span>
                </span>
                <span className={cn("shrink-0 text-[15px] font-medium", expiryTone(p.nearestDaysUntilExpiry))}>{expiry(p.nearestDaysUntilExpiry)}</span>
              </Link>
            ))}
          </div>
        )}
      </Section>

      <Eaten date={today} />

      {baby && <BabyCard id={baby.id} name={baby.name} months={baby.babyAgeMonths ?? 0} />}
    </Page>
  );
}

function NextMeal({ entry, recipe, slot, planned, onShuffle, onIdeas }: {
  entry?: MealPlanEntry; recipe?: Recipe; slot: "breakfast" | "lunch" | "dinner"; planned: boolean; onShuffle: () => void; onIdeas: () => void;
}) {
  const k = useKitchen();
  const [, go] = useLocation();
  if (!recipe && !entry) return (
    <button onClick={onIdeas} className="press flex w-full items-center gap-4 rounded-[22px] bg-[hsl(var(--hero))] p-5 text-left text-[hsl(var(--hero-foreground))]">
      <Sparkles className="h-6 w-6 shrink-0" /><span className="flex-1"><span className="block font-display text-[22px] font-semibold">Ce gătim azi?</span><span className="block text-[14px] opacity-75">Trei idei din ce aveți acasă</span></span><ChevronRight className="h-5 w-5 opacity-60" />
    </button>
  );
  const title = recipe?.title ?? entry!.title;
  const ings = recipe?.ingredients.map((i) => i.name) ?? [];
  const missing = recipe?.missing.length ?? 0;
  const open = () => recipe && k.open({ kind: "recipe", recipe, entry });
  return (
    <div className="overflow-hidden rounded-[22px] bg-[hsl(var(--hero))] text-[hsl(var(--hero-foreground))]">
      <button onClick={open} className="flex w-full items-center gap-3 p-5 pb-4 text-left">
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-medium opacity-70">{planned ? `${MEAL[slot]} · în plan` : `Pentru ${MEAL[slot].toLowerCase()}`}</span>
          <span className="mt-1 block font-display text-[26px] font-semibold leading-[1.12]">{title}</span>
          <span className="mt-1.5 block text-[14px] opacity-75">{recipe ? `${recipe.prepMinutes} min · ${missing ? `lipsesc ${missing}` : "aveți tot"}` : ""}</span>
        </span>
        <span className="-my-2 -mr-8 h-[124px] w-[124px] shrink-0"><Plate title={title} ingredients={ings} mode="bare" className="h-full w-full" /></span>
      </button>
      <div className="flex gap-2 px-5 pb-5">
        <Button size="lg" className="flex-1 bg-[hsl(var(--hero-foreground))] text-[hsl(var(--hero))]" onClick={() => recipe && k.open({ kind: "cook", recipe, servings: recipe.servings, entry })} disabled={!recipe}><Play className="fill-current" />Gătește</Button>
        {planned && entry
          ? <Button size="lg" variant="ghost" className="bg-white/10 text-inherit" onClick={() => go(`/plan?schimba=${entry.id}`)}><Shuffle />Schimbă</Button>
          : <Button size="lg" variant="ghost" className="bg-white/10 text-inherit" onClick={onShuffle}><Shuffle />Alta</Button>}
      </div>
    </div>
  );
}

function PlanRow({ entry, recipe }: { entry: MealPlanEntry; recipe?: Recipe }) {
  const k = useKitchen();
  return (
    <button className="row" onClick={() => recipe && k.open({ kind: "recipe", recipe, entry })}>
      <span className="tile-bg h-11 w-11 shrink-0 overflow-hidden rounded-full"><Plate title={entry.title} ingredients={recipe?.ingredients.map((i) => i.name)} mode="thumb" className="h-full w-full" /></span>
      <span className="min-w-0 flex-1"><span className="block text-[13px] text-muted-foreground">{MEAL[entry.mealType]}</span><span className="block truncate text-[16px]">{entry.title}</span></span>
      {entry.isCooked ? <Check className="h-5 w-5 text-[hsl(var(--ok))]" /> : <ChevronRight className="h-4 w-4 text-muted-foreground/60" />}
    </button>
  );
}

const MEAL_CHOICES = [["breakfast", "Mic dejun"], ["lunch", "Prânz"], ["dinner", "Cină"], ["snack", "Gustare"]] as const;
function Eaten({ date }: { date: string }) {
  const { data: logs, isLoading } = useListMealLogs({ date });
  const { data: members } = useListMembers();
  const [open, setOpen] = useState(false);
  const del = useDeleteMealLog();
  const create = useCreateMealLog();
  const k = useKitchen();
  // One row per dish and time, with everyone who ate it.
  const groups = useMemo(() => {
    const g = new Map<string, MealLog[]>();
    for (const l of logs ?? []) g.set(`${l.title}|${l.time}|${l.mealType}`, [...(g.get(`${l.title}|${l.time}|${l.mealType}`) ?? []), l]);
    return [...g.values()];
  }, [logs]);
  const remove = async (ls: MealLog[]) => {
    for (const l of ls) await del.mutateAsync({ id: l.id });
    k.refresh();
    toast(`Ștearsă: ${ls[0].title}`, { action: { label: "Anulează", onClick: async () => { for (const l of ls) await create.mutateAsync({ data: { date: l.date, memberId: l.memberId, title: l.title, mealType: l.mealType, time: l.time, recipeId: l.recipeId ?? null } }); k.refresh(); } } });
  };
  return (
    <Section title="Mâncat azi">
      {isLoading ? <ListSkeleton rows={2} /> : (
        <div className="group-list">
          {groups.map((ls) => (
            <div key={ls[0].id} className="row">
              <span className="w-11 shrink-0 text-[13px] tabular text-muted-foreground">{ls[0].time}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px]">{ls[0].title}</span>
                <span className="block truncate text-[13px] text-muted-foreground">{MEAL[ls[0].mealType]} · {ls.map((l) => members?.find((m) => m.id === l.memberId)?.name).filter(Boolean).join(", ")}</span>
              </span>
              <button className="text-[14px] text-muted-foreground" onClick={() => remove(ls)} aria-label={`Șterge ${ls[0].title}`}>Șterge</button>
            </div>
          ))}
          <button className="row text-[16px] text-primary" onClick={() => setOpen(true)}><Plus className="h-5 w-5" />Notează o masă</button>
        </div>
      )}
      <LogSheet open={open} onOpenChange={setOpen} date={date} members={members ?? []} />
    </Section>
  );
}

function LogSheet({ open, onOpenChange, date, members }: { open: boolean; onOpenChange: (o: boolean) => void; date: string; members: { id: number; name: string; avatarColor: string }[] }) {
  const k = useKitchen();
  const { data: recipes } = useListRecipes();
  const [title, setTitle] = useState("");
  const [who, setWho] = useState<number[]>([]);
  const [meal, setMeal] = useState<(typeof MEAL_CHOICES)[number][0]>(mealNow());
  const create = useCreateMealLog();
  const reset = (o: boolean) => { if (o) { setTitle(""); setWho(members.map((m) => m.id)); setMeal(mealNow()); } onOpenChange(o); };
  const hints = title.trim().length > 1 ? (recipes ?? []).filter((r) => r.title.toLowerCase().includes(title.trim().toLowerCase())).slice(0, 3) : [];
  const save = async () => {
    const recipeId = recipes?.find((r) => r.title === title.trim())?.id ?? null;
    for (const memberId of who) await create.mutateAsync({ data: { date, memberId, title: title.trim(), mealType: meal, time: nowTime(), recipeId } });
    k.refresh(); onOpenChange(false);
  };
  return (
    <DetailSheet open={open} onOpenChange={reset} title="Notează o masă"
      footer={<Button size="lg" className="w-full" onClick={save} disabled={!title.trim() || !who.length || create.isPending}>{create.isPending ? <Loader2 className="animate-spin" /> : <Check />}Notează</Button>}>
      <div className="space-y-5 pt-1">
        <Field label="Ce ați mâncat"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="ex. supă de legume" autoCapitalize="sentences" /></Field>
        {hints.length > 0 && (
          <div className="-mt-3 flex flex-wrap gap-2">{hints.map((r) => <button key={r.id} className="rounded-full bg-muted px-3 py-1.5 text-[14px]" onClick={() => setTitle(r.title)}>{r.title}</button>)}</div>
        )}
        <div><div className="mb-2 px-1 text-[13px] font-medium text-muted-foreground">Cine</div><PeoplePicker members={members} value={who} onChange={setWho} /></div>
        <div><div className="mb-2 px-1 text-[13px] font-medium text-muted-foreground">Masa</div><ChipChoice options={MEAL_CHOICES} value={meal} onChange={(v) => setMeal(v as typeof meal)} className="flex-wrap" /></div>
      </div>
    </DetailSheet>
  );
}

function BabyCard({ id, name, months }: { id: number; name: string; months: number }) {
  const { data: logs } = useListBabyAllergens({ memberId: id });
  const n = new Set((logs ?? []).map((l) => l.allergen.toLowerCase())).size;
  return (
    <Link href="/familie#iosif" className="surface row-press flex items-center gap-4 px-4 py-3.5">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[hsl(var(--warn)/0.16)] text-[hsl(var(--warn))]"><Baby className="h-5 w-5" /></span>
      <span className="min-w-0 flex-1"><span className="block text-[16px] font-medium">{name} · {months} luni</span><span className="block text-[13px] text-muted-foreground">{n} din cei 9 alergeni principali introduși</span></span>
      <ChevronRight className="h-4 w-4 text-muted-foreground/60" />
    </Link>
  );
}
