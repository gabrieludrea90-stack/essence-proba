// Familie: who eats, Iosif's new foods, the house rules the assistant follows, notifications, the account.
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, ChevronRight, Sparkles, Loader2, Bell, LogOut } from "lucide-react";
import {
  type HouseholdMember, type BabyAllergenLog, type AllergenSuggestion,
  useListMembers, useCreateMember, useUpdateMember, useDeleteMember,
  useListBabyAllergens, useCreateBabyAllergen, useUpdateBabyAllergen, useDeleteBabyAllergen,
  useGetHouseholdSettings, useUpdateHouseholdSettings, useAiNextAllergen,
} from "@workspace/api-client-react";
import { Page, Section, ListSkeleton } from "@/components/page";
import { DetailSheet, Field } from "@/components/detail-sheet";
import { NativeSelect } from "@/components/product-forms";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { useKitchen } from "@/components/kitchen";
import { supabase, LOCAL } from "@/lib/backend";
import { aiErrorText, isoDay } from "@/lib/kitchen";
import { ALLERGEN_STATUS, ALLERGEN_TONE, ROLE, count, dayWord, lei } from "@/lib/ro";
import { currentSubscription, disablePush, enablePush, pushBlocker, testPush } from "@/lib/push";

const COLORS = ["#2f6b4f", "#c2416b", "#d99a1e", "#3d6fb5", "#8a5cc2", "#c0582d"];
const split = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

export default function HouseholdPage() {
  const { data: members, isLoading } = useListMembers();
  const { data: settings } = useGetHouseholdSettings();
  const [member, setMember] = useState<HouseholdMember | "new" | null>(null);
  const [rules, setRules] = useState(false);
  const babies = (members ?? []).filter((m) => m.role === "baby");
  useEffect(() => { if (location.hash === "#iosif") setTimeout(() => document.getElementById("iosif")?.scrollIntoView({ behavior: "smooth" }), 300); }, [isLoading]);

  return (
    <Page title="Familie" sub={settings?.householdName} back={{ href: "/", label: "Azi" }}>
      <Section title="Cine mănâncă">
        {isLoading ? <ListSkeleton rows={3} /> : (
          <div className="group-list" style={{ ["--sep" as string]: "40px" }}>
            {(members ?? []).map((m) => (
              <button key={m.id} className="row" onClick={() => setMember(m)}>
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: m.avatarColor }} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px]">{m.name}</span>
                  <span className="block truncate text-[13px] text-muted-foreground">{[m.role === "baby" && m.babyAgeMonths != null ? `${m.babyAgeMonths} luni` : ROLE[m.role], ...m.dietaryRestrictions, ...m.allergies.map((a) => `alergic la ${a}`)].filter(Boolean).join(" · ")}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" />
              </button>
            ))}
            <button className="row text-[16px] text-primary" onClick={() => setMember("new")}><Plus className="h-5 w-5" />Adaugă pe cineva</button>
          </div>
        )}
      </Section>

      {babies.map((b) => <BabySection key={b.id} baby={b} />)}

      <Section title="Regulile casei" hint="Asistentul le respectă în idei, în plan și în rețetele scrise de el.">
        <button className="surface row-press block w-full px-4 py-3.5 text-left" onClick={() => setRules(true)}>
          <span className="line-clamp-3 text-[15px] leading-relaxed">{settings?.principles || "Scrie ce contează la voi: zile de post, ce evitați, ce preferați."}</span>
          <span className="mt-1.5 block text-[15px] font-medium text-primary">Modifică</span>
        </button>
      </Section>

      <Notifications />

      <Section title="Cont">
        <div className="group-list">
          {settings && <BudgetRow budget={settings.weeklyBudget} />}
          {!LOCAL && <button className="row text-[16px] text-destructive" onClick={() => supabase.auth.signOut()}><LogOut className="h-5 w-5" />Ieși din cont</button>}
        </div>
      </Section>

      <MemberSheet member={member} onClose={() => setMember(null)} />
      <RulesSheet open={rules} onOpenChange={setRules} text={settings?.principles ?? ""} name={settings?.householdName ?? ""} />
    </Page>
  );
}

function BabySection({ baby }: { baby: HouseholdMember }) {
  const { data: logs } = useListBabyAllergens({ memberId: baby.id });
  const [log, setLog] = useState<BabyAllergenLog | "new" | null>(null);
  const [ideas, setIdeas] = useState<AllergenSuggestion[] | null>(null);
  const ask = useAiNextAllergen();
  const run = async () => { try { setIdeas((await ask.mutateAsync({ data: { memberId: baby.id } })).suggestions); } catch (e) { toast(aiErrorText(e)); } };
  const sorted = [...(logs ?? [])].sort((a, b) => b.introducedAt.localeCompare(a.introducedAt));
  return (
    <Section title={`Alimente noi pentru ${baby.name}`} className="scroll-mt-20">
      <div id="iosif" />
      <div className="group-list" style={{ ["--sep" as string]: "40px" }}>
        {sorted.map((l) => (
          <button key={l.id} className="row" onClick={() => setLog(l)}>
            <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: ALLERGEN_TONE[l.reactionStatus] }} aria-label={ALLERGEN_STATUS[l.reactionStatus]} />
            <span className="min-w-0 flex-1">
              <span className="block text-[16px]">{l.allergen}</span>
              <span className="block truncate text-[13px] text-muted-foreground">{count(l.exposureCount, "dată", "ori")} · din {dayWord(l.introducedAt)} · {ALLERGEN_STATUS[l.reactionStatus].toLowerCase()}</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" />
          </button>
        ))}
        <button className="row text-[16px] text-primary" onClick={() => setLog("new")}><Plus className="h-5 w-5" />Notează un aliment nou</button>
      </div>
      <div className="surface mt-3 p-4">
        {!ideas ? (
          <button className="flex w-full items-center gap-3 text-left" onClick={run} disabled={ask.isPending}>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground">{ask.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}</span>
            <span className="flex-1"><span className="block text-[16px] font-medium">Ce urmează?</span><span className="block text-[13px] text-muted-foreground">Următorii alergeni de dat, cu ce aveți acasă</span></span>
          </button>
        ) : (
          <div className="space-y-3">
            {ideas.map((s) => <div key={s.allergen}><div className="text-[16px] font-semibold">{s.allergen}</div><p className="text-[15px] leading-relaxed text-muted-foreground">{s.how}</p></div>)}
            <p className="text-[13px] text-muted-foreground">Un aliment nou pe rând, dimineața, ca să vedeți cum reacționează. La orice semn de alergie, medicul pediatru.</p>
          </div>
        )}
      </div>
      <AllergenSheet log={log} memberId={baby.id} onClose={() => setLog(null)} />
    </Section>
  );
}

function AllergenSheet({ log, memberId, onClose }: { log: BabyAllergenLog | "new" | null; memberId: number; onClose: () => void }) {
  const k = useKitchen();
  const create = useCreateBabyAllergen();
  const update = useUpdateBabyAllergen();
  const del = useDeleteBabyAllergen();
  const [f, setF] = useState({ allergen: "", date: isoDay(), status: "no_reaction", notes: "", exposures: 1 });
  const [last, setLast] = useState(log);
  if (log && log !== last) {
    setLast(log);
    setF(log === "new" ? { allergen: "", date: isoDay(), status: "no_reaction", notes: "", exposures: 1 }
      : { allergen: log.allergen, date: log.introducedAt, status: log.reactionStatus, notes: log.notes ?? "", exposures: log.exposureCount });
  }
  const cur = log ?? last;
  const save = async () => {
    if (cur === "new") await create.mutateAsync({ data: { memberId, allergen: f.allergen.trim(), introducedAt: f.date, reactionStatus: f.status as "no_reaction", notes: f.notes || null, exposureCount: 1 } });
    else if (cur) await update.mutateAsync({ id: cur.id, data: { reactionStatus: f.status as "no_reaction", notes: f.notes || null, exposureCount: f.exposures } });
    k.refresh(); onClose();
  };
  const remove = async () => { if (cur && cur !== "new") { await del.mutateAsync({ id: cur.id }); k.refresh(); onClose(); toast(`Șters: ${cur.allergen}`); } };
  return (
    <DetailSheet open={!!log} onOpenChange={(o) => !o && onClose()} title={cur === "new" ? "Aliment nou" : cur?.allergen ?? ""}
      left={<button className="text-[17px] text-primary" onClick={onClose}>Renunță</button>}
      right={<button className="text-[17px] font-semibold text-primary" onClick={save} disabled={!f.allergen.trim()}>Salvează</button>}>
      <div className="space-y-5 pt-2">
        {cur === "new" && <Field label="Aliment"><Input value={f.allergen} onChange={(e) => setF({ ...f, allergen: e.target.value })} placeholder="ex. ou, arahide, susan" autoFocus /></Field>}
        {cur === "new" && <Field label="Prima dată"><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>}
        {cur !== "new" && (
          <div className="surface flex items-center justify-between px-4 py-3">
            <span className="text-[16px]">De câte ori</span>
            <div className="flex items-center gap-3">
              <button className="h-9 w-9 rounded-full bg-muted text-[18px]" onClick={() => setF({ ...f, exposures: Math.max(1, f.exposures - 1) })} aria-label="Mai puțin">−</button>
              <span className="w-6 text-center text-[17px] font-semibold tabular">{f.exposures}</span>
              <button className="h-9 w-9 rounded-full bg-primary text-[18px] text-primary-foreground" onClick={() => setF({ ...f, exposures: f.exposures + 1 })} aria-label="Încă o dată">+</button>
            </div>
          </div>
        )}
        <Field label="Cum a reacționat"><NativeSelect value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{Object.entries(ALLERGEN_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</NativeSelect></Field>
        <Field label="Notă"><Textarea rows={3} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="ce i-ați dat, în ce formă" /></Field>
        {cur !== "new" && <div className="group-list"><button className="row text-[16px] text-destructive" onClick={remove}>Șterge</button></div>}
      </div>
    </DetailSheet>
  );
}

function MemberSheet({ member, onClose }: { member: HouseholdMember | "new" | null; onClose: () => void }) {
  const k = useKitchen();
  const create = useCreateMember();
  const update = useUpdateMember();
  const del = useDeleteMember();
  const empty = { name: "", role: "adult", color: COLORS[3], months: "", restrictions: "", allergies: "", dislikes: "", note: "" };
  const [f, setF] = useState(empty);
  const [last, setLast] = useState(member);
  if (member && member !== last) {
    setLast(member);
    setF(member === "new" ? empty : { name: member.name, role: member.role === "student" ? "adult" : member.role, color: member.avatarColor, months: member.babyAgeMonths != null ? String(member.babyAgeMonths) : "",
      restrictions: member.dietaryRestrictions.join(", "), allergies: member.allergies.join(", "), dislikes: member.dislikes.join(", "), note: member.scheduleNote ?? "" });
  }
  const cur = member ?? last;
  const save = async () => {
    const data = { name: f.name.trim(), role: f.role as "adult", avatarColor: f.color, babyAgeMonths: f.role === "baby" && f.months ? Number(f.months) : null,
      dietaryRestrictions: split(f.restrictions), allergies: split(f.allergies), dislikes: split(f.dislikes), scheduleNote: f.note.trim() || null };
    if (cur === "new") await create.mutateAsync({ data }); else if (cur) await update.mutateAsync({ id: cur.id, data });
    k.refresh(); onClose();
  };
  const remove = async () => { if (cur && cur !== "new") { await del.mutateAsync({ id: cur.id }); k.refresh(); onClose(); toast(`Șters: ${cur.name}`); } };
  return (
    <DetailSheet open={!!member} onOpenChange={(o) => !o && onClose()} title={cur === "new" ? "Persoană nouă" : cur?.name ?? ""} tall
      left={<button className="text-[17px] text-primary" onClick={onClose}>Renunță</button>}
      right={<button className="text-[17px] font-semibold text-primary" onClick={save} disabled={!f.name.trim()}>Salvează</button>}>
      <div className="space-y-5 pt-2">
        <Field label="Nume"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoCapitalize="words" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Vârstă"><NativeSelect value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="adult">Adult</option><option value="child">Copil</option><option value="baby">Copil mic</option></NativeSelect></Field>
          {f.role === "baby" && <Field label="Luni"><Input inputMode="numeric" value={f.months} onChange={(e) => setF({ ...f, months: e.target.value.replace(/\D/g, "") })} /></Field>}
        </div>
        <div><div className="mb-2 px-1 text-[13px] font-medium text-muted-foreground">Culoare</div>
          <div className="flex gap-3">{COLORS.map((c) => <button key={c} onClick={() => setF({ ...f, color: c })} aria-label={`Culoarea ${c}`} className="h-9 w-9 rounded-full ring-offset-2 ring-offset-background" style={{ background: c, boxShadow: f.color === c ? `0 0 0 2px hsl(var(--background)), 0 0 0 4px ${c}` : undefined }} />)}</div></div>
        <Field label="Ce evită" hint="Despărțite prin virgulă"><Input value={f.restrictions} onChange={(e) => setF({ ...f, restrictions: e.target.value })} placeholder="ex. fără prăjeli, puțin zahăr" /></Field>
        <Field label="Alergii"><Input value={f.allergies} onChange={(e) => setF({ ...f, allergies: e.target.value })} placeholder="niciuna" /></Field>
        <Field label="Nu-i place"><Input value={f.dislikes} onChange={(e) => setF({ ...f, dislikes: e.target.value })} /></Field>
        <Field label="Program sau notă"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="ex. post miercurea și vinerea" /></Field>
        {cur !== "new" && <div className="group-list"><button className="row text-[16px] text-destructive" onClick={remove}>Șterge persoana</button></div>}
      </div>
    </DetailSheet>
  );
}

function RulesSheet({ open, onOpenChange, text, name }: { open: boolean; onOpenChange: (o: boolean) => void; text: string; name: string }) {
  const k = useKitchen();
  const update = useUpdateHouseholdSettings();
  const [v, setV] = useState(text);
  const [n, setN] = useState(name);
  useEffect(() => { if (open) { setV(text); setN(name); } }, [open, text, name]);
  const save = async () => { await update.mutateAsync({ data: { principles: v.trim(), householdName: n.trim() || name } }); k.refresh(); onOpenChange(false); };
  return (
    <DetailSheet open={open} onOpenChange={onOpenChange} title="Regulile casei" tall
      left={<button className="text-[17px] text-primary" onClick={() => onOpenChange(false)}>Renunță</button>}
      right={<button className="text-[17px] font-semibold text-primary" onClick={save}>Salvează</button>}>
      <div className="space-y-5 pt-2">
        <Field label="Numele bucătăriei"><Input value={n} onChange={(e) => setN(e.target.value)} /></Field>
        <Field label="Reguli" hint="Scrise liber, cum le-ai spune cuiva care gătește pentru voi."><Textarea rows={10} value={v} onChange={(e) => setV(e.target.value)} /></Field>
      </div>
    </DetailSheet>
  );
}

function BudgetRow({ budget }: { budget: number }) {
  const k = useKitchen();
  const update = useUpdateHouseholdSettings();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(String(budget));
  const save = async () => { await update.mutateAsync({ data: { weeklyBudget: Number(v) || budget } }); k.refresh(); setOpen(false); };
  return (
    <>
      <button className="row justify-between text-[16px]" onClick={() => { setV(String(budget)); setOpen(true); }}><span>Buget pe săptămână</span><span className="text-muted-foreground">{lei(budget)}</span></button>
      <DetailSheet open={open} onOpenChange={setOpen} title="Buget pe săptămână" footer={<Button size="lg" className="w-full" onClick={save}>Salvează</Button>}>
        <div className="pt-1"><Input inputMode="numeric" value={v} onChange={(e) => setV(e.target.value.replace(/\D/g, ""))} autoFocus /><p className="mt-2 px-1 text-[13px] text-muted-foreground">Lista arată cât costă ce e de luat, față de suma asta.</p></div>
      </DetailSheet>
    </>
  );
}

function Notifications() {
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hour, setHour] = useState(() => Number(localStorage.getItem("mancare-push-hour") ?? 9));
  const blocker = pushBlocker();
  useEffect(() => { currentSubscription().then((s) => setOn(!!s)); }, []);
  const toggle = async (v: boolean) => {
    setBusy(true);
    try {
      if (v) { await enablePush(hour); setOn(true); toast("Notificările sunt pornite"); } else { await disablePush(); setOn(false); }
    } catch { toast(Notification.permission === "denied" ? "Notificările sunt oprite din Configurări." : "Notificările nu au putut porni. Încearcă din nou."); }
    setBusy(false);
  };
  const changeHour = async (h: number) => { setHour(h); localStorage.setItem("mancare-push-hour", String(h)); if (on) await enablePush(h).catch(() => {}); };
  return (
    <Section title="Notificări" hint={blocker ?? "Dimineața, ce expiră azi și mâine și ce e în plan. Nimic dacă nu e nimic de spus."}>
      <div className="group-list">
        <label className="row justify-between"><span className="flex items-center gap-3 text-[16px]"><Bell className="h-5 w-5 text-primary" />Notificarea de dimineață</span>
          <Switch checked={on} onCheckedChange={toggle} disabled={!!blocker || busy} /></label>
        {on && (
          <>
            <label className="row justify-between text-[16px]"><span>Ora</span>
              <select value={hour} onChange={(e) => changeHour(Number(e.target.value))} className="bg-transparent text-right text-[16px] text-muted-foreground">
                {[6, 7, 8, 9, 10, 11, 12, 17, 18].map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
              </select></label>
            <button className="row text-[16px] text-primary" onClick={async () => toast((await testPush()) ? "Trimisă. Ar trebui să apară acum." : "Nu s-a putut trimite.")}>Trimite una de probă</button>
          </>
        )}
      </div>
    </Section>
  );
}

