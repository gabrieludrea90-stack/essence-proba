import { unitRo } from "@/lib/kitchen";
// Azi: the dish of the day, AI ideas from what is at home, what to use up, and what everyone ate.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { Archive, AlertTriangle, Baby, ChevronRight, Clock, Leaf, Loader2, Plus, Sparkles, Wallet, Settings } from "lucide-react";
import {
  type MealLog, type Recipe, type RecipeDraft,
  useGetDashboardSummary, useListMembers, useListRecipes, useListMealPlan, useListPantryProducts, useListMealLogs,
  useCreateMealLog, useUpdateMealLog, useDeleteMealLog, useAiIdeas, getListMealLogsQueryKey, getListMealPlanQueryKey,
} from "@workspace/api-client-react";
import { useI18n } from "@/lib/i18n";
import { Avatar, CategoryIcon, ErrorState, ExpiryBadge, SkeletonRows, currentWeekStart, todayKey } from "@/lib/kit";
import { Plate, HaveRing, DishImage, dishPhoto } from "@/lib/plate";
import { RecipeSheet } from "@/components/recipe-sheet";
import { DetailSheet } from "@/components/detail-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PeoplePicker, FastingToggle } from "@/components/choices";
import { aiErrorText, isoDay, mealNow, missingOf, nowTime, MEAL_RO } from "@/lib/kitchen";
import { cn } from "@/lib/utils";

export default function TodayPage() {
  const { money, label } = useI18n();
  const today = isoDay();
  const { data, isLoading, isError, refetch } = useGetDashboardSummary();
  const { data: members } = useListMembers();
  const { data: recipes } = useListRecipes();
  const { data: products } = useListPantryProducts({});
  const { data: plan } = useListMealPlan({ weekStart: currentWeekStart() }, { query: { queryKey: getListMealPlanQueryKey({ weekStart: currentWeekStart() }) } });
  const [pick, setPick] = useState(0);
  const [open, setOpen] = useState<Recipe | RecipeDraft | null>(null);
  const [eaters, setEaters] = useState<number[]>([]);
  useEffect(() => { if (members && !eaters.length) setEaters(members.map((m) => m.id)); }, [members]);

  // Dish of the day: what is planned for today and not cooked yet; otherwise the recipe with the fewest missing ingredients.
  const candidates = useMemo(() => {
    const planned = (plan ?? []).filter((m) => m.dayOfWeek === todayKey() && !m.isCooked)
      .map((m) => (recipes ?? []).find((r) => r.title === m.title)).filter((r): r is Recipe => !!r);
    const rest = (recipes ?? []).filter((r) => !planned.includes(r) && (eaters.length !== 1 || !isBaby(members, eaters[0]) || r.forBaby));
    return [...planned, ...rest];
  }, [plan, recipes, eaters, members]);
  const hero = candidates.length ? candidates[pick % candidates.length] : null;

  if (isLoading) return <div className="space-y-4 pt-4"><div className="h-56 animate-pulse rounded-3xl bg-muted" /><SkeletonRows n={4} /></div>;
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />;
  const counts = { g: 0, y: 0, r: 0 } as Record<string, number>;
  (products ?? []).forEach((p) => counts[p.stockState]++);
  const budgetPct = data.weeklyBudget > 0 ? Math.min(100, (data.weeklyPlannedCost / data.weeklyBudget) * 100) : 0;
  const date = new Date().toLocaleDateString("ro-RO", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="space-y-8">
      <section className="rise pt-1">
        <div className="flex items-center justify-between gap-3">
          <div className="label-tag text-muted-foreground">{date}</div>
          <Link href="/setari" aria-label="Setări" className="grid h-10 w-10 place-items-center rounded-full text-muted-foreground"><Settings className="h-5 w-5" /></Link>
        </div>
        <h1 className="mt-0.5 text-[2.1rem] font-semibold leading-[1.05]">{greeting()}</h1>
      </section>

      {hero && (
        <section className="rise -mx-4 overflow-hidden bg-[hsl(var(--hero))] text-[#f4f1e6] sm:mx-0 sm:rounded-[28px]">
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.75fr)] items-center gap-2 py-5 pl-5 sm:grid-cols-[minmax(0,1fr)_260px] sm:py-7 sm:pl-7">
            <div className="min-w-0">
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[hsl(var(--honey)/0.16)] px-2.5 py-1 text-xs font-semibold text-[hsl(var(--honey))]">
                <Sparkles className="h-3.5 w-3.5" />{(plan ?? []).some((m) => m.title === hero.title && m.dayOfWeek === todayKey()) ? "În planul de azi" : "Propunerea zilei"}
              </div>
              <button onClick={() => setOpen(hero)} className="block text-left font-display text-[1.65rem] font-semibold leading-[1.08] sm:text-4xl">{hero.title}</button>
              <div className="mt-2 text-sm text-[#f4f1e6]/75">{hero.prepMinutes} min · {hero.missing.length ? `lipsesc ${hero.missing.length}` : "ai tot ce trebuie"}</div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button onClick={() => setOpen(hero)} className="h-11 rounded-xl bg-[hsl(var(--honey))] px-4 font-semibold text-[#2a1a00] hover:bg-[hsl(var(--honey)/0.9)]">Vezi rețeta</Button>
                <Button onClick={() => setPick((p) => p + 1)} variant="outline" className="h-11 rounded-xl border-white/30 bg-transparent px-4 text-white hover:bg-white/10 hover:text-white">Alta</Button>
              </div>
            </div>
            <button onClick={() => setOpen(hero)} aria-label="Deschide rețeta" className={dishPhoto(hero.title) ? "mr-5 aspect-square overflow-hidden rounded-[22px] shadow-xl sm:mr-7" : "-mr-10 aspect-square sm:-mr-6"}>
              <DishImage title={hero.title} ingredients={hero.ingredients.map((i) => i.name)} mode="bare" className="h-full w-full" />
            </button>
          </div>
        </section>
      )}

      <IdeasBlock members={members ?? []} eaters={eaters} setEaters={setEaters} onOpen={setOpen} />

      <section className="rise grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Stat href="/alimente" icon={<Archive className="h-5 w-5 text-[hsl(var(--ok))]" />} value={counts.g} label="în stoc" />
        <Stat href="/alimente" icon={<AlertTriangle className="h-5 w-5 text-[hsl(var(--warn))]" />} value={counts.y + counts.r} label="pe terminate sau terminate" />
        <Stat href="/alimente" icon={<Clock className="h-5 w-5 text-destructive" />} value={data.expiringSoonAlerts.filter((a) => a.daysUntilExpiry <= 3).length} label="expiră în 3 zile" />
        <Stat href="/setari" icon={<Wallet className="h-5 w-5 text-primary" />} value={money(data.weeklyPlannedCost)} label={`din ${money(data.weeklyBudget)} săptămâna asta`}
          extra={<div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${budgetPct}%` }} /></div>} />
      </section>

      {data.expiringSoonAlerts.length > 0 && (
        <section className="rise">
          <h2 className="mb-1 text-xl font-semibold">De consumat curând</h2>
          <p className="mb-3 text-sm text-muted-foreground">Cele care expiră primele. Atinge ca să vezi detaliile.</p>
          <div className="ticket divide-y divide-border overflow-hidden">
            {data.expiringSoonAlerts.slice(0, 5).map((a) => (
              <Link key={a.lotId} href={`/alimente/${a.productId}`} className="flex min-h-[60px] items-center gap-3 px-4 py-2.5 active:bg-muted/60">
                <CategoryIcon category={a.category} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{a.productName}</div>
                  <div className="truncate text-xs text-muted-foreground">{a.quantity} {unitRo(a.unit)} · {label("location", a.storageLocation)}</div>
                </div>
                <ExpiryBadge days={a.daysUntilExpiry} short className="shrink-0" />
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </Link>
            ))}
          </div>
        </section>
      )}

      <EatenToday date={today} />

      {data.babySummary && (
        <section className="rise">
          <Link href="/setari" className="flex items-center gap-4 rounded-[var(--radius)] border border-accent/50 bg-accent/20 p-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-accent text-accent-foreground"><Baby className="h-6 w-6" /></span>
            <div className="min-w-0 flex-1">
              <div className="font-display text-lg font-semibold">{data.babySummary.name} · {data.babySummary.ageMonths} luni</div>
              <div className="text-sm text-muted-foreground">{data.babySummary.allergensIntroducedCount} alergeni introduși, din {data.babySummary.allergensTargetCount}</div>
            </div>
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          </Link>
        </section>
      )}

      <RecipeSheet recipe={open} open={!!open} onOpenChange={(o) => !o && setOpen(null)} eaters={eaters} />
    </div>
  );
}

const isBaby = (members: { id: number; role: string }[] | undefined, id: number) => members?.find((m) => m.id === id)?.role === "baby";
function greeting() {
  const h = new Date().getHours();
  return h < 11 ? "Bună dimineața" : h < 18 ? "Bună ziua" : "Bună seara";
}

function Stat({ href, icon, value, label, extra }: { href: string; icon: React.ReactNode; value: React.ReactNode; label: string; extra?: React.ReactNode }) {
  return (
    <Link href={href} className="ticket flex flex-col gap-0.5 p-3.5">
      {icon}
      <span className="mt-1.5 font-display text-2xl font-semibold tabular leading-none">{value}</span>
      <span className="text-xs text-muted-foreground">{label}</span>
      {extra}
    </Link>
  );
}

function IdeasBlock({ members, eaters, setEaters, onOpen }: {
  members: { id: number; name: string; avatarColor: string }[]; eaters: number[]; setEaters: (v: number[]) => void; onOpen: (r: RecipeDraft) => void;
}) {
  const [wish, setWish] = useState("");
  const [fasting, setFasting] = useState([3, 5].includes(new Date().getDay()));
  const [ideas, setIdeas] = useState<RecipeDraft[] | null>(null);
  const [error, setError] = useState("");
  const { data: products } = useListPantryProducts({});
  const ask = useAiIdeas();
  const run = async () => {
    setError("");
    try { setIdeas((await ask.mutateAsync({ data: { memberIds: eaters, fasting, wish: wish.trim() } })).recipes); }
    catch (e) { setError(aiErrorText(e)); }
  };
  return (
    <section className="rise rounded-[24px] border border-[hsl(var(--honey)/0.35)] bg-gradient-to-br from-[hsl(var(--honey)/0.13)] to-[hsl(var(--primary)/0.08)] p-4 sm:p-5">
      <h2 className="flex items-center gap-2 text-xl font-semibold"><Sparkles className="h-5 w-5 text-[hsl(var(--honey))]" />Ce gătim azi?</h2>
      <p className="mt-1 text-sm text-muted-foreground">Trei idei din ce aveți în casă, după cine mănâncă și ce expiră.</p>
      <Input value={wish} onChange={(e) => setWish(e.target.value)} enterKeyHint="go" onKeyDown={(e) => e.key === "Enter" && run()}
        placeholder="Poftă sau idee (opțional), ex. „ceva cald, rapid”" className="mt-3 h-11 bg-card" />
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <PeoplePicker members={members} value={eaters} onChange={setEaters} />
        <FastingToggle pressed={fasting} onChange={setFasting} />
      </div>
      <Button onClick={run} disabled={ask.isPending || !eaters.length} className="mt-4 h-12 w-full rounded-xl bg-[hsl(var(--honey))] text-base font-semibold text-[#2a1a00] hover:bg-[hsl(var(--honey)/0.9)]">
        {ask.isPending ? <><Loader2 className="h-4 w-4 animate-spin" />Mă gândesc…</> : "Propune 3 idei"}
      </Button>
      {error && <p className="mt-3 text-sm text-destructive" role="alert">{error}</p>}
      {ideas && ideas.length > 0 && (
        <div className="-mx-4 mt-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0">
          {ideas.map((r) => <RecipeCard key={r.title} recipe={r} missing={missingOf(r, products)} onOpen={() => onOpen(r)} className="w-[72%] shrink-0 snap-start sm:w-auto" />)}
        </div>
      )}
    </section>
  );
}

export function RecipeCard({ recipe: r, missing, onOpen, className }: { recipe: RecipeDraft; missing: string[]; onOpen: () => void; className?: string }) {
  return (
    <button onClick={onOpen} className={cn("ticket flex flex-col overflow-hidden text-left transition-transform active:scale-[0.99]", className)}>
      <div className="relative aspect-[16/10] w-full">
        <DishImage title={r.title} ingredients={r.ingredients.map((i) => i.name)} mode="tile" className="absolute inset-0" />
        <div className="absolute left-2.5 top-2.5 flex gap-1.5">
          {r.isFasting && <span className="chip bg-white/95 text-[#1b1d17]">De post</span>}
          {r.forBaby && <span className="chip bg-white/95 text-[#1b1d17]">Copil</span>}
        </div>
        <HaveRing have={r.ingredients.length - missing.length} total={r.ingredients.length} className="absolute right-2.5 top-2.5 h-11 w-11" />
      </div>
      <div className="p-3.5">
        <div className="font-display text-lg font-semibold leading-snug">{r.title}</div>
        <div className="mt-0.5 text-xs text-muted-foreground">{r.prepMinutes} min · {r.servings} porții</div>
        <div className={cn("mt-1 line-clamp-1 text-xs", missing.length ? "text-destructive" : "text-muted-foreground")}>{missing.length ? `Lipsește: ${missing.join(", ")}` : "Ai tot ce trebuie"}</div>
      </div>
    </button>
  );
}

function EatenToday({ date }: { date: string }) {
  const { data: members } = useListMembers();
  const { data: logs } = useListMealLogs({ date }, { query: { queryKey: getListMealLogsQueryKey({ date }) } });
  const create = useCreateMealLog();
  const qc = useQueryClient();
  const [who, setWho] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [open, setOpen] = useState<MealLog | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const current = who ?? members?.[0]?.id ?? null;
  const byId = (id: number) => members?.find((m) => m.id === id);
  const add = async () => {
    if (!text.trim() || !current) return;
    await create.mutateAsync({ data: { date, memberId: current, title: text.trim(), mealType: mealNow(), time: nowTime() } });
    setText(""); qc.invalidateQueries({ queryKey: getListMealLogsQueryKey({ date }) }); input.current?.focus();
  };
  return (
    <section className="rise">
      <div className="mb-3 flex items-baseline justify-between"><h2 className="text-xl font-semibold">Mâncat azi</h2><span className="text-sm text-muted-foreground">{(logs?.length ?? 0) === 1 ? "1 masă" : `${logs?.length ?? 0} mese`}</span></div>
      <div className="ticket overflow-hidden">
        <div className="px-3.5 pt-3"><PeoplePicker single members={members ?? []} value={current ? [current] : []} onChange={(v) => { setWho(v[0]); input.current?.focus(); }} /></div>
        <form onSubmit={(e) => { e.preventDefault(); add(); }} className="flex items-center gap-3 border-b border-border px-3.5 py-2">
          <Plus className="h-5 w-5 shrink-0 text-primary" />
          <input ref={input} value={text} onChange={(e) => setText(e.target.value)} enterKeyHint="done"
            placeholder={`Ce a mâncat ${byId(current ?? -1)?.name ?? ""}?`} className="h-11 min-w-0 flex-1 bg-transparent outline-none" />
          {create.isPending && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        </form>
        {(logs ?? []).length === 0 ? <p className="px-4 py-4 text-sm text-muted-foreground">Nimic notat azi.</p> :
          <ul className="divide-y divide-border">
            {(logs ?? []).map((l) => {
              const m = byId(l.memberId);
              return (
                <li key={l.id}>
                  <button onClick={() => setOpen(l)} className="flex min-h-[60px] w-full items-center gap-3 px-3.5 py-2.5 text-left active:bg-muted/60">
                    <span className="min-w-0 flex-1"><span className="block truncate font-medium">{l.title}</span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground"><span className="h-2 w-2 rounded-full" style={{ background: m?.avatarColor }} />{m?.name} · {MEAL_RO[l.mealType]}</span></span>
                    <span className="shrink-0 text-sm tabular text-muted-foreground">{l.time}</span>
                  </button>
                </li>
              );
            })}
          </ul>}
      </div>
      <LogSheet log={open} onClose={() => setOpen(null)} date={date} />
    </section>
  );
}

function LogSheet({ log, onClose, date }: { log: MealLog | null; onClose: () => void; date: string }) {
  const { data: members } = useListMembers();
  const update = useUpdateMealLog();
  const del = useDeleteMealLog();
  const qc = useQueryClient();
  const [f, setF] = useState<MealLog | null>(log);
  useEffect(() => setF(log), [log]);
  if (!f) return <DetailSheet open={false} onOpenChange={onClose} title="Masă">{null}</DetailSheet>;
  const save = async (patch: Partial<MealLog>) => {
    const next = { ...f, ...patch }; setF(next);
    await update.mutateAsync({ id: f.id, data: { memberId: next.memberId, title: next.title, mealType: next.mealType, time: next.time } });
    qc.invalidateQueries({ queryKey: getListMealLogsQueryKey({ date }) });
  };
  return (
    <DetailSheet open={!!log} onOpenChange={(o) => !o && onClose()} title="Masă"
      footer={<Button variant="ghost" className="h-11 w-full text-destructive" onClick={async () => { await del.mutateAsync({ id: f.id }); qc.invalidateQueries({ queryKey: getListMealLogsQueryKey({ date }) }); onClose(); }}>Șterge din jurnal</Button>}>
      <h2 className="text-2xl font-semibold">{f.title}</h2>
      <div className="mt-4 space-y-3">
        <label className="block"><span className="mb-1.5 block text-sm text-muted-foreground">Ce a mâncat</span>
          <Input className="h-11 bg-card" defaultValue={f.title} onBlur={(e) => e.target.value.trim() && e.target.value !== f.title && save({ title: e.target.value.trim() })} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className="mb-1.5 block text-sm text-muted-foreground">Ora</span>
            <Input type="time" className="h-11 bg-card" value={f.time} onChange={(e) => save({ time: e.target.value })} /></label>
          <label className="block"><span className="mb-1.5 block text-sm text-muted-foreground">Masa</span>
            <Select value={f.mealType} onValueChange={(v) => save({ mealType: v as MealLog["mealType"] })}>
              <SelectTrigger className="h-11 bg-card"><SelectValue /></SelectTrigger>
              <SelectContent>{(["breakfast", "lunch", "snack", "dinner"] as const).map((k) => <SelectItem key={k} value={k}>{MEAL_RO[k]}</SelectItem>)}</SelectContent>
            </Select></label>
        </div>
        <div><span className="mb-1.5 block text-sm text-muted-foreground">Cine</span>
          <PeoplePicker single members={members ?? []} value={[f.memberId]} onChange={(v) => save({ memberId: v[0] })} />
        </div>
      </div>
    </DetailSheet>
  );
}
