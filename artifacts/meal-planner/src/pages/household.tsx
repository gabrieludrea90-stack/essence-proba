import { useEffect, useRef, useState } from "react";
import { Plus, Pencil, Trash2, Baby, Clock, Flame, ShieldCheck, Eye, ShieldAlert, Users, Globe, Save } from "lucide-react";
import {
  useListMembers, getListMembersQueryKey, useGetMember, getGetMemberQueryKey, useCreateMember, useUpdateMember, useDeleteMember,
  useListBabyAllergens, getListBabyAllergensQueryKey, useCreateBabyAllergen, useUpdateBabyAllergen, useDeleteBabyAllergen,
  useUpdateHouseholdSettings, getGetHouseholdSettingsQueryKey,
  type HouseholdMember, type MemberInputRole, type MemberInputFeedingStage, type BabyAllergenLog, type AllergenLogInputReactionStatus,
} from "@workspace/api-client-react";
import { useI18n, type Lang } from "@/lib/i18n";
import { Avatar, DAYS, EmptyState, ErrorState, PageHeader, Pill, SectionTitle, SkeletonRows, splitList, toISODate, useInvalidate } from "@/lib/kit";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const COLORS = ["#3f6b4f", "#c8603d", "#d9a53a", "#4f7a8c", "#8a5a6e", "#6b5a3f"];
const ROLES: MemberInputRole[] = ["student", "adult", "child", "baby"];
const STAGES = ["purees_6_8m", "mashed_finger_9_11m", "toddler_table_12_24m"] as const;
const REACTIONS: AllergenLogInputReactionStatus[] = ["no_reaction", "mild_watch", "reaction_avoid"];
const REACTION_STYLE: Record<string, { cls: string; icon: typeof ShieldCheck }> = {
  no_reaction: { cls: "bg-secondary text-secondary-foreground", icon: ShieldCheck },
  mild_watch: { cls: "bg-accent/35 text-accent-foreground", icon: Eye },
  reaction_avoid: { cls: "bg-destructive text-destructive-foreground", icon: ShieldAlert },
};

export default function HouseholdPage() {
  const { t } = useI18n();
  const { data: members, isLoading, isError, refetch } = useListMembers({ query: { queryKey: getListMembersQueryKey() } });
  const [editId, setEditId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const babies = (members ?? []).filter((m) => m.role === "baby");

  return (
    <div className="space-y-10">
      <PageHeader eyebrow={t("nav.family")} title={t("family.title")} sub={t("family.sub")} />

      <section>
        <SectionTitle title={t("family.members")} icon={<Users className="h-5 w-5 text-primary" />}
          action={<Button size="sm" className="rounded-full" onClick={() => { setEditId(null); setFormOpen(true); }} data-testid="button-add-member"><Plus className="h-4 w-4" />{t("family.addMember")}</Button>} />
        {isLoading ? <SkeletonRows n={3} h="h-28" /> : isError ? <ErrorState onRetry={() => refetch()} /> : !members?.length ? (
          <EmptyState icon={<Users className="h-7 w-7" />} title={t("family.noMembers")} />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {members.map((m) => <MemberCard key={m.id} m={m} onEdit={() => { setEditId(m.id); setFormOpen(true); }} />)}
          </div>
        )}
      </section>

      <AllergenTracker babies={babies} />
      <SettingsPanel />

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto rounded-3xl">
          {formOpen && (editId ? <EditMemberLoader id={editId} onDone={() => setFormOpen(false)} /> : <MemberForm member={null} onDone={() => setFormOpen(false)} />)}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MemberCard({ m, onEdit }: { m: HouseholdMember; onEdit: () => void }) {
  const { t, label } = useI18n();
  const del = useDeleteMember();
  const invalidate = useInvalidate();
  const [confirm, setConfirm] = useState(false);
  const isBaby = m.role === "baby";
  const tags: [string[], string][] = [
    [m.allergies, "bg-destructive/10 text-destructive"],
    [m.dietaryRestrictions, "bg-secondary text-secondary-foreground"],
    [m.favoriteCuisines, "bg-muted text-foreground"],
  ];
  return (
    <article className={cn("ticket p-4", isBaby && "border-accent/60 bg-[hsl(42_80%_96%)]")} data-testid={`card-member-${m.id}`}>
      <div className="flex items-start gap-3">
        <Avatar name={m.name} color={m.avatarColor} size={44} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-lg font-semibold">{m.name}</h3>
            <span className={cn("chip", isBaby ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground")}>{isBaby && <Baby />}{label("role", m.role)}</span>
          </div>
          {isBaby ? (
            <div className="text-sm text-muted-foreground">{m.babyAgeMonths != null && t("family.months", { n: m.babyAgeMonths })}{m.feedingStage && ` · ${label("stage", m.feedingStage)}`}</div>
          ) : m.dailyCalorieTarget ? (
            <div className="inline-flex items-center gap-1 text-sm text-muted-foreground"><Flame className="h-3.5 w-3.5" />{t("family.kcalDay", { n: m.dailyCalorieTarget })}</div>
          ) : null}
        </div>
        <div className="flex gap-1">
          <button onClick={onEdit} className="grid h-8 w-8 place-items-center rounded-full hover:bg-muted" data-testid={`button-edit-member-${m.id}`} aria-label={t("common.edit")}><Pencil className="h-3.5 w-3.5" /></button>
          <button onClick={() => setConfirm(true)} className="grid h-8 w-8 place-items-center rounded-full text-destructive hover:bg-muted" data-testid={`button-delete-member-${m.id}`} aria-label={t("common.delete")}><Trash2 className="h-3.5 w-3.5" /></button>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {tags.flatMap(([list, cls]) => list.map((x) => <span key={cls + x} className={cn("chip", cls)}>{x}</span>))}
        {m.dislikes.map((x) => <span key={"d" + x} className="chip border border-dashed border-border text-muted-foreground line-through">{x}</span>)}
      </div>
      {m.scheduleNote && <p className="mt-2.5 flex gap-1.5 text-xs text-muted-foreground"><Clock className="mt-px h-3.5 w-3.5 shrink-0" />{m.scheduleNote}</p>}
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent className="max-w-sm rounded-3xl">
          <DialogHeader><DialogTitle className="font-display">{t("common.confirmDelete")}</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">{m.name} — {t("common.confirmDeleteBody")}</p>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-full" onClick={() => setConfirm(false)}>{t("common.cancel")}</Button>
            <Button variant="destructive" className="rounded-full" disabled={del.isPending} data-testid="button-confirm-delete-member"
              onClick={() => del.mutate({ id: m.id }, { onSuccess: () => { invalidate(getListMembersQueryKey(), getListBabyAllergensQueryKey()); setConfirm(false); } })}>{t("common.delete")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </article>
  );
}

function EditMemberLoader({ id, onDone }: { id: number; onDone: () => void }) {
  const { data, isLoading } = useGetMember(id, { query: { enabled: !!id, queryKey: getGetMemberQueryKey(id) } });
  if (isLoading || !data) return <SkeletonRows n={4} h="h-12" />;
  return <MemberForm member={data} onDone={onDone} />;
}

function MemberForm({ member, onDone }: { member: HouseholdMember | null; onDone: () => void }) {
  const { t, label } = useI18n();
  const create = useCreateMember();
  const update = useUpdateMember();
  const invalidate = useInvalidate();
  const [f, setF] = useState({
    name: member?.name ?? "", role: (member?.role ?? "adult") as MemberInputRole, avatarColor: member?.avatarColor ?? COLORS[0],
    dietaryRestrictions: (member?.dietaryRestrictions ?? []).join(", "), allergies: (member?.allergies ?? []).join(", "),
    dislikes: (member?.dislikes ?? []).join(", "), favoriteCuisines: (member?.favoriteCuisines ?? []).join(", "),
    dailyCalorieTarget: member?.dailyCalorieTarget != null ? String(member.dailyCalorieTarget) : "", scheduleNote: member?.scheduleNote ?? "",
    babyAgeMonths: member?.babyAgeMonths != null ? String(member.babyAgeMonths) : "", feedingStage: (member?.feedingStage ?? "purees_6_8m") as NonNullable<MemberInputFeedingStage>,
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const isBaby = f.role === "baby";
  const pending = create.isPending || update.isPending;
  const submit = () => {
    if (!f.name.trim()) return;
    const body = {
      name: f.name.trim(), role: f.role, avatarColor: f.avatarColor,
      dietaryRestrictions: splitList(f.dietaryRestrictions), allergies: splitList(f.allergies), dislikes: splitList(f.dislikes), favoriteCuisines: splitList(f.favoriteCuisines),
      dailyCalorieTarget: f.dailyCalorieTarget ? Number(f.dailyCalorieTarget) : null, scheduleNote: f.scheduleNote || null,
      babyAgeMonths: isBaby && f.babyAgeMonths ? Number(f.babyAgeMonths) : null, feedingStage: isBaby ? f.feedingStage : null,
    };
    const done = { onSuccess: () => { invalidate(getListMembersQueryKey(), ...(member ? [getGetMemberQueryKey(member.id)] : [])); onDone(); } };
    if (member) update.mutate({ id: member.id, data: body }, done);
    else create.mutate({ data: body }, done);
  };
  const listField = (k: "dietaryRestrictions" | "allergies" | "dislikes" | "favoriteCuisines", lbl: string) => (
    <div><Label>{lbl}</Label><Input value={f[k]} onChange={(e) => set(k, e.target.value)} placeholder={t("family.commaHint")} data-testid={`input-member-${k}`} /></div>
  );
  return (
    <>
      <DialogHeader><DialogTitle className="font-display text-2xl">{member ? t("family.editMember") : t("family.addMember")}</DialogTitle></DialogHeader>
      <div className="grid gap-3">
        <div><Label>{t("common.name")}</Label><Input value={f.name} onChange={(e) => set("name", e.target.value)} data-testid="input-member-name" /></div>
        <div><Label>{t("family.role")}</Label>
          <div className="mt-1.5 flex flex-wrap gap-1.5">{ROLES.map((r) => <Pill key={r} active={f.role === r} onClick={() => set("role", r)} testId={`pill-role-${r}`}>{label("role", r)}</Pill>)}</div>
        </div>
        <div><Label>{t("family.color")}</Label>
          <div className="mt-1.5 flex gap-2">{COLORS.map((c) => (
            <button key={c} type="button" onClick={() => set("avatarColor", c)} className={cn("h-8 w-8 rounded-full ring-offset-2 ring-offset-background", f.avatarColor === c && "ring-2 ring-foreground")} style={{ background: c }} data-testid={`button-color-${c}`} aria-label={c} />
          ))}</div>
        </div>
        {isBaby && (
          <div className="grid grid-cols-2 gap-3 rounded-2xl bg-accent/15 p-3">
            <div><Label>{t("family.babyAge")}</Label><Input type="number" inputMode="numeric" min={6} max={24} value={f.babyAgeMonths} onChange={(e) => set("babyAgeMonths", e.target.value)} data-testid="input-member-babyage" /></div>
            <div><Label>{t("family.stage")}</Label>
              <Select value={f.feedingStage} onValueChange={(v) => set("feedingStage", v as typeof f.feedingStage)}>
                <SelectTrigger data-testid="select-member-stage"><SelectValue /></SelectTrigger>
                <SelectContent>{STAGES.map((s) => <SelectItem key={s} value={s}>{label("stage", s)}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
        )}
        {listField("allergies", t("family.allergies"))}
        {listField("dietaryRestrictions", t("family.diet"))}
        {listField("dislikes", t("family.dislikes"))}
        {listField("favoriteCuisines", t("family.cuisines"))}
        {!isBaby && <div><Label>{t("family.kcal")}</Label><Input type="number" inputMode="numeric" value={f.dailyCalorieTarget} onChange={(e) => set("dailyCalorieTarget", e.target.value)} data-testid="input-member-kcal" /></div>}
        <div><Label>{t("family.schedule")}</Label><Textarea rows={2} value={f.scheduleNote} onChange={(e) => set("scheduleNote", e.target.value)} data-testid="input-member-schedule" /></div>
      </div>
      <DialogFooter className="gap-2">
        <Button variant="outline" className="rounded-full" onClick={onDone}>{t("common.cancel")}</Button>
        <Button className="rounded-full" onClick={submit} disabled={pending || !f.name.trim()} data-testid="button-save-member">{pending ? t("common.saving") : t("common.save")}</Button>
      </DialogFooter>
    </>
  );
}

function AllergenTracker({ babies }: { babies: HouseholdMember[] }) {
  const { t, label, date } = useI18n();
  const [babyId, setBabyId] = useState<number | null>(null);
  const activeId = babyId ?? babies[0]?.id ?? null;
  const params = activeId ? { memberId: activeId } : undefined;
  const { data, isLoading, isError, refetch } = useListBabyAllergens(params, { query: { enabled: !!activeId, queryKey: getListBabyAllergensQueryKey(params) } });
  const upd = useUpdateBabyAllergen();
  const del = useDeleteBabyAllergen();
  const invalidate = useInvalidate();
  const [open, setOpen] = useState(false);
  const done = { onSuccess: () => invalidate(getListBabyAllergensQueryKey()) };

  return (
    <section>
      <SectionTitle title={t("allergen.title")} sub={t("allergen.sub")} icon={<Baby className="h-5 w-5 text-[hsl(var(--honey))]" />}
        action={activeId ? <Button size="sm" className="rounded-full bg-[hsl(var(--honey))] text-accent-foreground hover:bg-[hsl(var(--honey))]/90" onClick={() => setOpen(true)} data-testid="button-add-allergen"><Plus className="h-4 w-4" />{t("allergen.add")}</Button> : undefined} />
      {babies.length === 0 ? <EmptyState icon={<Baby className="h-7 w-7" />} title={t("allergen.needBaby")} /> : (
        <>
          {babies.length > 1 && (
            <div className="mb-3 flex gap-2">{babies.map((b) => <Pill key={b.id} active={activeId === b.id} onClick={() => setBabyId(b.id)} testId={`pill-baby-${b.id}`}>{b.name}</Pill>)}</div>
          )}
          {isLoading ? <SkeletonRows n={3} h="h-16" /> : isError ? <ErrorState onRetry={() => refetch()} /> : !data?.length ? (
            <EmptyState icon={<ShieldCheck className="h-7 w-7" />} title={t("allergen.empty")} />
          ) : (
            <div className="ticket divide-y divide-border overflow-hidden">
              {data.map((a: BabyAllergenLog) => {
                const st = REACTION_STYLE[a.reactionStatus];
                const Icon = st.icon;
                return (
                  <div key={a.id} className="flex flex-wrap items-center gap-3 px-4 py-3" data-testid={`row-allergen-${a.id}`}>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold">{a.allergen}</div>
                      <div className="text-xs text-muted-foreground">{t("allergen.introduced")} {date(a.introducedAt)} · {a.textureServed}{a.notes ? ` · ${a.notes}` : ""}</div>
                    </div>
                    <Select value={a.reactionStatus} onValueChange={(v) => upd.mutate({ id: a.id, data: { reactionStatus: v as AllergenLogInputReactionStatus } }, done)}>
                      <SelectTrigger className={cn("h-8 w-auto gap-1.5 rounded-full border-0 px-3 text-xs font-semibold", st.cls)} data-testid={`select-reaction-${a.id}`}>
                        <Icon className="h-3.5 w-3.5" /><SelectValue />
                      </SelectTrigger>
                      <SelectContent>{REACTIONS.map((r) => <SelectItem key={r} value={r}>{label("reaction", r)}</SelectItem>)}</SelectContent>
                    </Select>
                    <div className="flex items-center gap-1 rounded-full border border-border bg-card p-0.5">
                      <span className="px-2 text-xs font-semibold tabular">{t("allergen.exposures", { n: a.exposureCount })}</span>
                      <button onClick={() => upd.mutate({ id: a.id, data: { exposureCount: a.exposureCount + 1 } }, done)} disabled={upd.isPending}
                        className="grid h-7 w-7 place-items-center rounded-full bg-primary text-primary-foreground" data-testid={`button-exposure-${a.id}`} aria-label="+1"><Plus className="h-3.5 w-3.5" /></button>
                    </div>
                    <button onClick={() => del.mutate({ id: a.id }, done)} className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground hover:text-destructive" data-testid={`button-delete-allergen-${a.id}`} aria-label={t("common.delete")}><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
      {activeId && <AllergenDialog open={open} onOpenChange={setOpen} memberId={activeId} />}
    </section>
  );
}

function AllergenDialog({ open, onOpenChange, memberId }: { open: boolean; onOpenChange: (o: boolean) => void; memberId: number }) {
  const { t, label } = useI18n();
  const create = useCreateBabyAllergen();
  const invalidate = useInvalidate();
  const [f, setF] = useState({ allergen: "", introducedAt: toISODate(new Date()), textureServed: "", reactionStatus: "no_reaction" as AllergenLogInputReactionStatus, notes: "" });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-3xl">
        <DialogHeader><DialogTitle className="font-display text-2xl">{t("allergen.add")}</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-3">
            <div><Label>{t("allergen.allergen")}</Label><Input value={f.allergen} onChange={(e) => setF({ ...f, allergen: e.target.value })} placeholder="Egg, peanut…" data-testid="input-allergen-name" /></div>
            <div><Label>{t("allergen.introduced")}</Label><Input type="date" value={f.introducedAt} onChange={(e) => setF({ ...f, introducedAt: e.target.value })} data-testid="input-allergen-date" /></div>
          </div>
          <div><Label>{t("allergen.texture")}</Label><Input value={f.textureServed} onChange={(e) => setF({ ...f, textureServed: e.target.value })} data-testid="input-allergen-texture" /></div>
          <div><Label>{t("allergen.reaction")}</Label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">{REACTIONS.map((r) => <Pill key={r} active={f.reactionStatus === r} onClick={() => setF({ ...f, reactionStatus: r })} testId={`pill-reaction-${r}`}>{label("reaction", r)}</Pill>)}</div>
          </div>
          <div><Label>{t("common.notes")}</Label><Textarea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} data-testid="input-allergen-notes" /></div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" className="rounded-full" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
          <Button className="rounded-full" disabled={!f.allergen.trim() || create.isPending} data-testid="button-save-allergen"
            onClick={() => create.mutate({ data: { memberId, allergen: f.allergen.trim(), introducedAt: f.introducedAt, textureServed: f.textureServed || undefined, reactionStatus: f.reactionStatus, exposureCount: 1, notes: f.notes || null } }, {
              onSuccess: () => { invalidate(getListBabyAllergensQueryKey()); setF({ ...f, allergen: "", textureServed: "", notes: "" }); onOpenChange(false); },
            })}>{t("common.save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SettingsPanel() {
  const { t, label, settings, setLang, lang } = useI18n();
  const { toast } = useToast();
  const update = useUpdateHouseholdSettings();
  const invalidate = useInvalidate();
  const initFor = useRef<number | null>(null);
  const [f, setF] = useState({ householdName: "", weeklyBudget: "", currency: "", defaultPrepTimeMaxMinutes: "", prioritizeExpiring: true, includeBabyMeals: true, batchCookDays: [] as string[] });
  useEffect(() => {
    if (settings && initFor.current !== settings.id) {
      initFor.current = settings.id;
      setF({ householdName: settings.householdName, weeklyBudget: String(settings.weeklyBudget), currency: settings.currency, defaultPrepTimeMaxMinutes: String(settings.defaultPrepTimeMaxMinutes), prioritizeExpiring: settings.prioritizeExpiring, includeBabyMeals: settings.includeBabyMeals, batchCookDays: settings.batchCookDays });
    }
  }, [settings]);
  if (!settings) return <SkeletonRows n={2} h="h-24" />;

  const save = () => update.mutate({ data: {
    householdName: f.householdName, weeklyBudget: Number(f.weeklyBudget) || 0, currency: f.currency || "USD",
    defaultPrepTimeMaxMinutes: Number(f.defaultPrepTimeMaxMinutes) || 30, prioritizeExpiring: f.prioritizeExpiring, includeBabyMeals: f.includeBabyMeals, batchCookDays: f.batchCookDays,
  } }, { onSuccess: () => { invalidate(getGetHouseholdSettingsQueryKey()); toast({ title: t("settings.saved") }); } });

  const langs: [Lang, string][] = [["en", "English"], ["ro", "Română"]];
  return (
    <section>
      <SectionTitle title={t("settings.title")} />
      <div className="ticket space-y-5 p-4 sm:p-5">
        <div>
          <Label className="flex items-center gap-1.5"><Globe className="h-4 w-4 text-primary" />{t("settings.language")}</Label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {langs.map(([code, name]) => (
              <button key={code} onClick={() => code !== lang && setLang(code)} data-testid={`button-language-${code}`}
                className={cn("flex items-center justify-between rounded-2xl border-2 px-4 py-3 text-left transition-colors",
                  lang === code ? "border-primary bg-secondary" : "border-border bg-card hover:bg-muted")}>
                <span className="font-display text-lg font-semibold">{name}</span>
                <span className="label-tag text-muted-foreground">{code}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><Label>{t("settings.name")}</Label><Input value={f.householdName} onChange={(e) => setF({ ...f, householdName: e.target.value })} data-testid="input-settings-name" /></div>
          <div><Label>{t("settings.budget")}</Label><Input type="number" inputMode="decimal" value={f.weeklyBudget} onChange={(e) => setF({ ...f, weeklyBudget: e.target.value })} data-testid="input-settings-budget" /></div>
          <div><Label>{t("settings.currency")}</Label>
            <Select value={f.currency || "USD"} onValueChange={(v) => setF({ ...f, currency: v })}>
              <SelectTrigger data-testid="select-settings-currency"><SelectValue /></SelectTrigger>
              <SelectContent>{Array.from(new Set(["USD", "EUR", "RON", "GBP", f.currency || "USD"])).map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label>{t("settings.maxPrep")}</Label><Input type="number" inputMode="numeric" value={f.defaultPrepTimeMaxMinutes} onChange={(e) => setF({ ...f, defaultPrepTimeMaxMinutes: e.target.value })} data-testid="input-settings-prep" /></div>
        </div>
        <div className="space-y-2">
          <label className="flex items-center justify-between rounded-xl bg-muted/70 px-3 py-3 text-sm font-medium">{t("settings.prioritize")}<Switch checked={f.prioritizeExpiring} onCheckedChange={(v) => setF({ ...f, prioritizeExpiring: v })} data-testid="switch-settings-expiring" /></label>
          <label className="flex items-center justify-between rounded-xl bg-muted/70 px-3 py-3 text-sm font-medium">{t("settings.baby")}<Switch checked={f.includeBabyMeals} onCheckedChange={(v) => setF({ ...f, includeBabyMeals: v })} data-testid="switch-settings-baby" /></label>
        </div>
        <div>
          <Label>{t("settings.batchDays")}</Label>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {DAYS.map((d) => (
              <Pill key={d} active={f.batchCookDays.includes(d)} testId={`pill-batch-${d}`}
                onClick={() => setF({ ...f, batchCookDays: f.batchCookDays.includes(d) ? f.batchCookDays.filter((x) => x !== d) : [...f.batchCookDays, d] })}>{label("dayShort", d)}</Pill>
            ))}
          </div>
        </div>
        <Button className="h-11 w-full rounded-full sm:w-auto" onClick={save} disabled={update.isPending} data-testid="button-save-settings"><Save className="h-4 w-4" />{update.isPending ? t("common.saving") : t("common.save")}</Button>
      </div>
    </section>
  );
}
