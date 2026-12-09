import { useMemo, useState } from "react";
import { Sparkles, Wand2, Plus, Trash2, Check, Baby, ShieldAlert, Layers, Recycle, Send, Pencil, Flame, CookingPot, Loader2 } from "lucide-react";
import {
  useListMealPlan, getListMealPlanQueryKey, useCreateMealEntry, useGenerateWeeklyMenu,
  useGetCookNowSuggestions, getGetCookNowSuggestionsQueryKey, useGetAiMealSuggestions,
  useUpdateMealEntry, useDeleteMealEntry, useListMembers, getListGroceryItemsQueryKey,
  getListPantryProductsQueryKey,
  type MealPlanEntry, type AiMealIdea, type AiSuggestInputFocus, type MealEntryInput, type HouseholdMember,
} from "@workspace/api-client-react";
import { useI18n, type TKey } from "@/lib/i18n";
import {
  DAYS, MEAL_TYPES, ErrorState, EmptyState, PageHeader, Pill, PrepChip, SectionTitle, SkeletonRows,
  currentWeekStart, heroImage, mealImage, todayKey, useInvalidate, Avatar,
} from "@/lib/kit";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

type Day = (typeof DAYS)[number];
const CHIPS: { focus: AiSuggestInputFocus; key: TKey; icon: typeof Recycle }[] = [
  { focus: "expiring_rescue", key: "menu.chip.rescue", icon: Recycle },
  { focus: "quick_student", key: "menu.chip.quick", icon: Flame },
  { focus: "baby_friendly", key: "menu.chip.baby", icon: Baby },
  { focus: "budget_batch", key: "menu.chip.batch", icon: CookingPot },
];

export default function MenuPage() {
  const { t, label } = useI18n();
  const week = currentWeekStart();
  const params = { weekStart: week };
  const { data: meals, isLoading, isError, refetch } = useListMealPlan(params, { query: { queryKey: getListMealPlanQueryKey(params) } });
  const { data: members } = useListMembers();
  const [day, setDay] = useState<Day>(todayKey());
  const [member, setMember] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<MealPlanEntry | null>(null);
  const [genOpen, setGenOpen] = useState(false);

  const dayMeals = useMemo(() => {
    const order = (m: MealPlanEntry) => MEAL_TYPES.indexOf(m.mealType);
    return (meals ?? [])
      .filter((m) => m.dayOfWeek === day)
      .filter((m) => member === null || m.memberIds.length === 0 || m.memberIds.includes(member))
      .sort((a, b) => order(a) - order(b));
  }, [meals, day, member]);

  const countByDay = useMemo(() => {
    const c: Record<string, number> = {};
    for (const m of meals ?? []) c[m.dayOfWeek] = (c[m.dayOfWeek] ?? 0) + 1;
    return c;
  }, [meals]);

  return (
    <div className="space-y-8">
      <PageHeader eyebrow={t("nav.menu")} title={t("menu.title")} />

      <AiKitchen week={week} day={day} />

      <section>
        <button onClick={() => setGenOpen(true)} data-testid="button-generate-open"
          className="flex w-full items-center gap-4 rounded-[calc(var(--radius)+4px)] bg-primary p-4 text-left text-primary-foreground shadow-md transition-transform active:scale-[0.99]">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary-foreground/15"><Wand2 className="h-6 w-6" /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-lg font-semibold">{t("menu.generate")}</span>
            <span className="block text-sm opacity-80">{t("menu.generateSub")}</span>
          </span>
        </button>
      </section>

      <section>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:px-0">
          {DAYS.map((d) => (
            <button key={d} onClick={() => setDay(d)} data-testid={`button-day-${d}`}
              className={cn("flex w-[3.4rem] shrink-0 flex-col items-center gap-0.5 rounded-2xl border py-2 transition-colors",
                d === day ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted")}>
              <span className="text-xs font-semibold">{label("dayShort", d)}</span>
              <span className={cn("text-[10px] tabular", d === day ? "opacity-80" : "text-muted-foreground")}>{countByDay[d] ?? 0}</span>
              {d === todayKey() && <span className={cn("h-1 w-1 rounded-full", d === day ? "bg-primary-foreground" : "bg-destructive")} />}
            </button>
          ))}
        </div>
        {members && members.length > 0 && (
          <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:px-0">
            <Pill active={member === null} onClick={() => setMember(null)} testId="pill-member-all">{t("menu.everyone")}</Pill>
            {members.map((m) => (
              <Pill key={m.id} active={member === m.id} onClick={() => setMember(m.id)} testId={`pill-member-${m.id}`}>
                <span className="h-2 w-2 rounded-full" style={{ background: m.avatarColor }} />{m.name}
              </Pill>
            ))}
          </div>
        )}
      </section>

      <section>
        <SectionTitle title={label("day", day)}
          action={<Button size="sm" variant="outline" className="rounded-full" onClick={() => { setEditing(null); setFormOpen(true); }} data-testid="button-add-meal"><Plus className="h-4 w-4" />{t("menu.addMeal")}</Button>} />
        {isLoading ? <SkeletonRows n={3} h="h-48" /> : isError ? <ErrorState onRetry={() => refetch()} /> :
          dayMeals.length === 0 ? (
            <EmptyState icon={<CookingPot className="h-7 w-7" />} title={t("menu.noMealsDay")} sub={t("menu.noMealsDaySub")} />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {dayMeals.map((m) => <MealCard key={m.id} meal={m} members={members ?? []} week={week} onEdit={() => { setEditing(m); setFormOpen(true); }} />)}
            </div>
          )}
      </section>

      <CookNowList week={week} day={day} />

      <MealFormDialog open={formOpen} onOpenChange={setFormOpen} meal={editing} week={week} day={day} members={members ?? []} />
      <GenerateDialog open={genOpen} onOpenChange={setGenOpen} week={week} />
    </div>
  );
}

function AiKitchen({ week, day }: { week: string; day: Day }) {
  const { t, label, money } = useI18n();
  const { toast } = useToast();
  const ai = useGetAiMealSuggestions();
  const create = useCreateMealEntry();
  const invalidate = useInvalidate();
  const [q, setQ] = useState("");
  const [added, setAdded] = useState<Set<string>>(new Set());

  const ask = (prompt: string, focus: AiSuggestInputFocus) => {
    if (!prompt.trim()) return;
    ai.mutate({ data: { prompt, focus } }, {
      onError: () => toast({ title: t("common.loadError"), variant: "destructive" }),
    });
  };

  const addIdea = (idea: AiMealIdea) => {
    const body: MealEntryInput = {
      weekStart: week, dayOfWeek: day, mealType: idea.mealType, title: idea.title, description: idea.description,
      prepMinutes: idea.prepMinutes, estimatedCost: idea.estimatedCost, caloriesPerServing: idea.caloriesPerServing,
      tags: idea.tags, ingredients: idea.ingredients, babyAdaptation: idea.babyAdaptation, babySafetyWarnings: idea.babySafetyWarnings,
    };
    create.mutate({ data: body }, {
      onSuccess: () => {
        setAdded((s) => new Set(s).add(idea.title));
        invalidate(getListMealPlanQueryKey({ weekStart: week }));
        toast({ title: t("menu.added", { d: label("day", day) }) });
      },
    });
  };

  return (
    <section className="overflow-hidden rounded-[calc(var(--radius)+6px)] border border-card-border bg-card shadow-sm">
      <div className="relative">
        <img src={heroImage()} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-[hsl(150_30%_10%/0.55)] bg-gradient-to-t from-[hsl(150_30%_10%/0.96)] via-[hsl(150_30%_10%/0.82)] to-[hsl(150_30%_10%/0.45)]" />
        <div className="relative p-5 pt-16 text-[hsl(40_40%_95%)]">
          <div className="flex items-center gap-2 label-tag text-[hsl(var(--honey))]"><Sparkles className="h-3.5 w-3.5" /> AI</div>
          <h2 className="mt-1 text-3xl font-semibold">{t("menu.aiTitle")}</h2>
          <p className="mt-1 max-w-md text-sm opacity-85">{t("menu.aiSub")}</p>
          <div className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 scrollbar-none">
            {CHIPS.map(({ focus, key, icon: Icon }) => (
              <button key={focus} onClick={() => ask(t(key), focus)} disabled={ai.isPending} data-testid={`chip-ai-${focus}`}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/25 bg-white/10 px-3.5 py-2 text-sm font-medium backdrop-blur transition-colors hover:bg-white/20 disabled:opacity-60">
                <Icon className="h-4 w-4" />{t(key)}
              </button>
            ))}
          </div>
          <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); ask(q, "custom"); }}>
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("menu.askPlaceholder")} data-testid="input-ai-question"
              className="h-11 flex-1 rounded-full border-white/25 bg-white/95 text-foreground placeholder:text-muted-foreground" />
            <Button type="submit" disabled={ai.isPending || !q.trim()} className="h-11 rounded-full bg-[hsl(var(--honey))] px-4 text-accent-foreground hover:bg-[hsl(var(--honey))]/90" data-testid="button-ai-ask">
              {ai.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}<span className="hidden sm:inline">{t("menu.ask")}</span>
            </Button>
          </form>
        </div>
      </div>

      {(ai.isPending || ai.data) && (
        <div className="space-y-3 p-4">
          {ai.isPending ? (
            <>
              <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />{t("menu.thinking")}</p>
              <SkeletonRows n={2} h="h-28" />
            </>
          ) : ai.data && (
            <>
              <p className="text-[15px] leading-relaxed" data-testid="text-ai-summary">{ai.data.summary}</p>
              {ai.data.ideas.map((idea, i) => (
                <div key={i} className="rise flex gap-3 rounded-2xl border border-border bg-background/60 p-3" style={{ animationDelay: `${i * 60}ms` }} data-testid={`card-ai-idea-${i}`}>
                  <img src={mealImage(idea.title, idea.mealType)} alt="" className="h-20 w-20 shrink-0 rounded-xl object-cover sm:h-24 sm:w-24" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="chip bg-secondary text-secondary-foreground">{label("meal", idea.mealType)}</span>
                      <PrepChip minutes={idea.prepMinutes} />
                      <span className="chip tabular bg-muted text-muted-foreground">{money(idea.estimatedCost)}</span>
                    </div>
                    <div className="mt-1.5 font-display text-lg font-semibold leading-snug">{idea.title}</div>
                    <p className="mt-0.5 text-sm text-muted-foreground">{idea.description}</p>
                    {idea.usesExpiringItems.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {idea.usesExpiringItems.map((x) => <span key={x} className="chip bg-destructive/10 text-destructive"><Recycle />{x}</span>)}
                      </div>
                    )}
                    {idea.babyAdaptation && <p className="mt-2 rounded-lg bg-accent/20 px-2.5 py-1.5 text-xs"><Baby className="mr-1 inline h-3.5 w-3.5" /><b>{t("menu.babyVersion")}:</b> {idea.babyAdaptation}</p>}
                    {idea.babySafetyWarnings.length > 0 && <p className="mt-1.5 text-xs text-destructive"><ShieldAlert className="mr-1 inline h-3.5 w-3.5" />{idea.babySafetyWarnings.join(" · ")}</p>}
                    <Button size="sm" className="mt-3 rounded-full" disabled={added.has(idea.title) || create.isPending} onClick={() => addIdea(idea)} data-testid={`button-add-idea-${i}`}>
                      {added.has(idea.title) ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                      {added.has(idea.title) ? t("menu.added", { d: label("dayShort", day) }) : t("menu.addToPlan")}
                    </Button>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </section>
  );
}

function MealCard({ meal, members, week, onEdit }: { meal: MealPlanEntry; members: HouseholdMember[]; week: string; onEdit: () => void }) {
  const { t, label, money } = useI18n();
  const update = useUpdateMealEntry();
  const del = useDeleteMealEntry();
  const invalidate = useInvalidate();
  const [cookOpen, setCookOpen] = useState(false);
  const [deduct, setDeduct] = useState(true);
  const [confirmDel, setConfirmDel] = useState(false);
  const keys = [getListMealPlanQueryKey({ weekStart: week }), getListPantryProductsQueryKey(), getGetCookNowSuggestionsQueryKey()];
  const eaters = members.filter((m) => meal.memberIds.includes(m.id));
  const isBaby = meal.mealType === "baby_meal";

  const setCooked = (isCooked: boolean, deductFromPantry: boolean) =>
    update.mutate({ id: meal.id, data: { isCooked, deductFromPantry } }, { onSuccess: () => { invalidate(...keys); setCookOpen(false); } });

  return (
    <article className={cn("ticket overflow-hidden", meal.isCooked && "opacity-75")} data-testid={`card-meal-${meal.id}`}>
      <div className="relative h-40">
        <img src={mealImage(meal.title, meal.mealType)} alt="" className="h-full w-full object-cover" />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between p-3">
          <span className={cn("chip", isBaby ? "bg-accent text-accent-foreground" : "bg-card/90 text-foreground")}>{isBaby && <Baby />}{label("meal", meal.mealType)}</span>
          <div className="flex gap-1.5">
            <button onClick={onEdit} className="grid h-8 w-8 place-items-center rounded-full bg-card/90 text-foreground" data-testid={`button-edit-meal-${meal.id}`}><Pencil className="h-3.5 w-3.5" /></button>
            <button onClick={() => setConfirmDel(true)} className="grid h-8 w-8 place-items-center rounded-full bg-card/90 text-destructive" data-testid={`button-delete-meal-${meal.id}`}><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        </div>
        <div className="absolute bottom-3 left-3 flex flex-wrap gap-1.5">
          <PrepChip minutes={meal.prepMinutes} />
          {meal.isBatchCook && <span className="chip bg-primary text-primary-foreground"><Layers />{t("menu.batch")}</span>}
        </div>
      </div>
      <div className="p-4">
        <h3 className={cn("text-xl font-semibold leading-snug", meal.isCooked && "line-through")}>{meal.title}</h3>
        {meal.description && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{meal.description}</p>}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span className="chip tabular bg-muted text-muted-foreground">{money(meal.estimatedCost)}</span>
          <span className="chip tabular bg-muted text-muted-foreground">{meal.servings} {t("common.servings")}</span>
          {meal.usesExpiringItems.length > 0 && <span className="chip bg-destructive/10 text-destructive"><Recycle />{t("menu.rescues", { x: meal.usesExpiringItems.slice(0, 2).join(", ") })}</span>}
        </div>
        {meal.babyAdaptation && (
          <div className="mt-3 rounded-xl bg-accent/20 px-3 py-2 text-sm"><span className="font-semibold"><Baby className="mr-1 inline h-4 w-4" />{t("menu.babyVersion")}:</span> {meal.babyAdaptation}</div>
        )}
        {meal.babySafetyWarnings.length > 0 && (
          <div className="mt-2 flex gap-1.5 text-xs text-destructive"><ShieldAlert className="h-4 w-4 shrink-0" /><span><b>{t("menu.safety")}:</b> {meal.babySafetyWarnings.join(" · ")}</span></div>
        )}
        <div className="mt-4 flex items-center justify-between gap-2">
          <div className="flex -space-x-1.5">{eaters.map((m) => <Avatar key={m.id} name={m.name} color={m.avatarColor} size={26} />)}</div>
          <Button size="sm" variant={meal.isCooked ? "secondary" : "default"} className="rounded-full" disabled={update.isPending}
            onClick={() => (meal.isCooked ? setCooked(false, false) : setCookOpen(true))} data-testid={`button-cooked-${meal.id}`}>
            <Check className="h-4 w-4" />{meal.isCooked ? t("menu.cooked") : t("menu.markCooked")}
          </Button>
        </div>
      </div>

      <Dialog open={cookOpen} onOpenChange={setCookOpen}>
        <DialogContent className="max-w-sm rounded-3xl">
          <DialogHeader><DialogTitle className="font-display">{meal.title}</DialogTitle></DialogHeader>
          <label className="flex items-center gap-3 rounded-xl bg-muted p-3 text-sm">
            <Checkbox checked={deduct} onCheckedChange={(v) => setDeduct(!!v)} data-testid="checkbox-deduct" />{t("menu.deduct")}
          </label>
          <DialogFooter>
            <Button className="w-full rounded-full" onClick={() => setCooked(true, deduct)} disabled={update.isPending} data-testid="button-confirm-cooked">
              <Check className="h-4 w-4" />{t("menu.markCooked")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={confirmDel} onOpenChange={setConfirmDel}>
        <DialogContent className="max-w-sm rounded-3xl">
          <DialogHeader><DialogTitle className="font-display">{t("common.confirmDelete")}</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">{meal.title} — {t("common.confirmDeleteBody")}</p>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-full" onClick={() => setConfirmDel(false)}>{t("common.cancel")}</Button>
            <Button variant="destructive" className="rounded-full" disabled={del.isPending} data-testid="button-confirm-delete-meal"
              onClick={() => del.mutate({ id: meal.id }, { onSuccess: () => { invalidate(...keys); setConfirmDel(false); } })}>{t("common.delete")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </article>
  );
}

function CookNowList({ week, day }: { week: string; day: Day }) {
  const { t, label } = useI18n();
  const { toast } = useToast();
  const { data, isLoading, isError, refetch } = useGetCookNowSuggestions({ query: { queryKey: getGetCookNowSuggestionsQueryKey() } });
  const create = useCreateMealEntry();
  const invalidate = useInvalidate();
  return (
    <section>
      <SectionTitle title={t("menu.cookNow")} icon={<Recycle className="h-5 w-5 text-destructive" />} />
      {isLoading ? <SkeletonRows n={2} /> : isError ? <ErrorState onRetry={() => refetch()} /> : !data || data.length === 0 ? (
        <div className="ticket px-4 py-5 text-sm text-muted-foreground">{t("menu.cookNowEmpty")}</div>
      ) : (
        <div className="space-y-3">
          {data.map((s) => (
            <div key={s.id} className="ticket flex gap-3 p-3" data-testid={`card-cooknow-${s.id}`}>
              <img src={mealImage(s.title)} alt="" className="h-20 w-20 shrink-0 rounded-xl object-cover" />
              <div className="min-w-0 flex-1">
                <div className="font-display text-lg font-semibold leading-snug">{s.title}</div>
                <p className="line-clamp-2 text-sm text-muted-foreground">{s.description}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <PrepChip minutes={s.prepMinutes} />
                  {s.rescuedItems.map((r) => <span key={r} className="chip bg-destructive/10 text-destructive"><Recycle />{r}</span>)}
                </div>
                {s.missingIngredients.length > 0 && <p className="mt-1.5 text-xs text-muted-foreground">{t("menu.missing", { x: s.missingIngredients.join(", ") })}</p>}
                {s.babyAdaptation && <p className="mt-1.5 text-xs"><Baby className="mr-1 inline h-3.5 w-3.5 text-[hsl(var(--honey))]" />{s.babyAdaptation}</p>}
                <Button size="sm" variant="outline" className="mt-2.5 rounded-full" disabled={create.isPending} data-testid={`button-add-cooknow-${s.id}`}
                  onClick={() => create.mutate({ data: { weekStart: week, dayOfWeek: day, mealType: "dinner", title: s.title, description: s.description, prepMinutes: s.prepMinutes, estimatedCost: s.estimatedCost, tags: s.tags, babyAdaptation: s.babyAdaptation } },
                    { onSuccess: () => { invalidate(getListMealPlanQueryKey({ weekStart: week })); toast({ title: t("menu.added", { d: label("day", day) }) }); } })}>
                  <Plus className="h-4 w-4" />{t("menu.addToPlan")}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function GenerateDialog({ open, onOpenChange, week }: { open: boolean; onOpenChange: (o: boolean) => void; week: string }) {
  const { t, money, settings } = useI18n();
  const { toast } = useToast();
  const gen = useGenerateWeeklyMenu();
  const invalidate = useInvalidate();
  const [maxPrep, setMaxPrep] = useState(String(settings?.defaultPrepTimeMaxMinutes ?? 30));
  const [exp, setExp] = useState(settings?.prioritizeExpiring ?? true);
  const [baby, setBaby] = useState(settings?.includeBabyMeals ?? true);
  const [quick, setQuick] = useState(true);
  const go = () => gen.mutate({ data: { weekStart: week, maxPrepMinutes: Number(maxPrep) || 30, prioritizeExpiring: exp, includeBabyMeals: baby, studentQuickWeeknights: quick, budgetTarget: settings?.weeklyBudget } }, {
    onSuccess: (r) => {
      invalidate(getListMealPlanQueryKey({ weekStart: week }), getListGroceryItemsQueryKey());
      toast({ title: t("menu.generated", { n: r.mealsCreated, c: money(r.estimatedWeeklyCost) }), description: r.aiNote ?? undefined });
      onOpenChange(false);
    },
    onError: () => toast({ title: t("common.loadError"), variant: "destructive" }),
  });
  const rows: [string, boolean, (v: boolean) => void, string][] = [
    [t("menu.prioritizeExpiring"), exp, setExp, "exp"],
    [t("menu.includeBaby"), baby, setBaby, "baby"],
    [t("menu.studentQuick"), quick, setQuick, "quick"],
  ];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-3xl">
        <DialogHeader><DialogTitle className="font-display text-2xl">{t("menu.generate")}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>{t("menu.maxPrep")}</Label>
            <div className="mt-2 flex gap-2">
              {["15", "20", "30", "45", "60"].map((m) => <Pill key={m} active={maxPrep === m} onClick={() => setMaxPrep(m)} testId={`pill-prep-${m}`}>{m} {t("common.min")}</Pill>)}
            </div>
          </div>
          {rows.map(([lbl, v, set, id]) => (
            <label key={id} className="flex items-center justify-between gap-3 rounded-xl bg-muted/70 px-3 py-3 text-sm font-medium">
              {lbl}<Switch checked={v} onCheckedChange={set} data-testid={`switch-gen-${id}`} />
            </label>
          ))}
        </div>
        <DialogFooter>
          <Button className="h-11 w-full rounded-full" onClick={go} disabled={gen.isPending} data-testid="button-generate">
            {gen.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}{t("menu.generateGo")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MealFormDialog({ open, onOpenChange, meal, week, day, members }: {
  open: boolean; onOpenChange: (o: boolean) => void; meal: MealPlanEntry | null; week: string; day: Day; members: HouseholdMember[];
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto rounded-3xl">
        {open && <MealForm meal={meal} week={week} day={day} members={members} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function MealForm({ meal, week, day, members, onDone }: { meal: MealPlanEntry | null; week: string; day: Day; members: HouseholdMember[]; onDone: () => void }) {
  const { t, label } = useI18n();
  const create = useCreateMealEntry();
  const update = useUpdateMealEntry();
  const invalidate = useInvalidate();
  const [f, setF] = useState({
    title: meal?.title ?? "", description: meal?.description ?? "", dayOfWeek: (meal?.dayOfWeek ?? day) as Day,
    mealType: meal?.mealType ?? "dinner", prepMinutes: String(meal?.prepMinutes ?? 20), servings: String(meal?.servings ?? 2),
    estimatedCost: String(meal?.estimatedCost ?? ""), caloriesPerServing: String(meal?.caloriesPerServing ?? ""),
    babyAdaptation: meal?.babyAdaptation ?? "", isBatchCook: meal?.isBatchCook ?? false, memberIds: meal?.memberIds ?? [] as number[],
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const pending = create.isPending || update.isPending;
  const submit = () => {
    if (!f.title.trim()) return;
    const body = {
      title: f.title.trim(), description: f.description, dayOfWeek: f.dayOfWeek, mealType: f.mealType,
      prepMinutes: Number(f.prepMinutes) || 0, servings: Number(f.servings) || 1, estimatedCost: Number(f.estimatedCost) || 0,
      caloriesPerServing: Number(f.caloriesPerServing) || 0, babyAdaptation: f.babyAdaptation || null, isBatchCook: f.isBatchCook, memberIds: f.memberIds,
    };
    const done = { onSuccess: () => { invalidate(getListMealPlanQueryKey({ weekStart: week })); onDone(); } };
    if (meal) update.mutate({ id: meal.id, data: body }, done);
    else create.mutate({ data: { ...body, weekStart: week } }, done);
  };
  return (
    <>
      <DialogHeader><DialogTitle className="font-display text-2xl">{meal ? t("menu.editMeal") : t("menu.addMeal")}</DialogTitle></DialogHeader>
      <div className="grid gap-3">
        <div><Label>{t("menu.form.title")}</Label><Input value={f.title} onChange={(e) => set("title", e.target.value)} data-testid="input-meal-title" /></div>
        <div><Label>{t("menu.form.description")}</Label><Textarea rows={2} value={f.description} onChange={(e) => set("description", e.target.value)} data-testid="input-meal-description" /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><Label>{t("menu.form.day")}</Label>
            <Select value={f.dayOfWeek} onValueChange={(v) => set("dayOfWeek", v as Day)}>
              <SelectTrigger data-testid="select-meal-day"><SelectValue /></SelectTrigger>
              <SelectContent>{DAYS.map((d) => <SelectItem key={d} value={d}>{label("day", d)}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label>{t("menu.form.type")}</Label>
            <Select value={f.mealType} onValueChange={(v) => set("mealType", v as typeof f.mealType)}>
              <SelectTrigger data-testid="select-meal-type"><SelectValue /></SelectTrigger>
              <SelectContent>{MEAL_TYPES.map((m) => <SelectItem key={m} value={m}>{label("meal", m)}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label>{t("menu.form.prep")}</Label><Input type="number" inputMode="numeric" value={f.prepMinutes} onChange={(e) => set("prepMinutes", e.target.value)} data-testid="input-meal-prep" /></div>
          <div><Label>{t("menu.form.servings")}</Label><Input type="number" inputMode="numeric" value={f.servings} onChange={(e) => set("servings", e.target.value)} data-testid="input-meal-servings" /></div>
          <div><Label>{t("menu.form.cost")}</Label><Input type="number" inputMode="decimal" step="0.01" value={f.estimatedCost} onChange={(e) => set("estimatedCost", e.target.value)} data-testid="input-meal-cost" /></div>
          <div><Label>{t("menu.form.kcal")}</Label><Input type="number" inputMode="numeric" value={f.caloriesPerServing} onChange={(e) => set("caloriesPerServing", e.target.value)} data-testid="input-meal-kcal" /></div>
        </div>
        <div><Label>{t("menu.form.babyAdaptation")} <span className="text-muted-foreground">({t("common.optional")})</span></Label><Input value={f.babyAdaptation} onChange={(e) => set("babyAdaptation", e.target.value)} data-testid="input-meal-baby" /></div>
        {members.length > 0 && (
          <div><Label>{t("menu.form.members")}</Label>
            <div className="mt-2 flex flex-wrap gap-2">
              {members.map((m) => (
                <Pill key={m.id} active={f.memberIds.includes(m.id)} testId={`pill-form-member-${m.id}`}
                  onClick={() => set("memberIds", f.memberIds.includes(m.id) ? f.memberIds.filter((x) => x !== m.id) : [...f.memberIds, m.id])}>{m.name}</Pill>
              ))}
            </div>
          </div>
        )}
        <label className="flex items-center justify-between rounded-xl bg-muted/70 px-3 py-3 text-sm font-medium">{t("menu.batch")}<Switch checked={f.isBatchCook} onCheckedChange={(v) => set("isBatchCook", v)} data-testid="switch-meal-batch" /></label>
      </div>
      <DialogFooter className="gap-2">
        <Button variant="outline" className="rounded-full" onClick={onDone}>{t("common.cancel")}</Button>
        <Button className="rounded-full" onClick={submit} disabled={pending || !f.title.trim()} data-testid="button-save-meal">{pending ? t("common.saving") : t("common.save")}</Button>
      </DialogFooter>
    </>
  );
}
