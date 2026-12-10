// Familie: who eats, Iosif's new foods, the house rules the assistant follows, notifications, the account.
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";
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
import { InlineNote, InlineRowField } from "@/components/inline-edit";
import { supabase, LOCAL } from "@/lib/backend";
import { aiErrorText, isoDay } from "@/lib/kitchen";
import { ALLERGEN_STATUS, ALLERGEN_TONE, ROLE, count, dayWord, lei } from "@/lib/ro";
import { currentSubscription, disablePush, enablePush, pushBlocker, testPush } from "@/lib/push";

const COLORS = ["#2f6b4f", "#c2416b", "#d99a1e", "#3d6fb5", "#8a5cc2", "#c0582d"];
const split = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

export default function HouseholdPage() {
  const { data: members, isLoading } = useListMembers();
  const { data: settings } = useGetHouseholdSettings();
  const saveSettings = useUpdateHouseholdSettings();
  const k = useKitchen();
  const [, go] = useLocation();
  const babies = (members ?? []).filter((m) => m.role === "baby");
  useEffect(() => { if (location.hash === "#iosif") setTimeout(() => document.getElementById("iosif")?.scrollIntoView({ behavior: "smooth" }), 300); }, [isLoading]);

  return (
    <Page title="Familie" sub={settings?.householdName} back={{ href: "/", label: "Azi" }}>
      <Section title="Cine mănâncă">
        {isLoading ? <ListSkeleton rows={3} /> : (
          <div className="group-list" style={{ ["--sep" as string]: "40px" }}>
            {(members ?? []).map((m) => (
              <button key={m.id} className="row" onClick={() => go(`/familie/persoana/${m.id}`)}>
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: m.avatarColor }} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px]">{m.name}</span>
                  <span className="block truncate text-[13px] text-muted-foreground">{[m.role === "baby" && m.babyAgeMonths != null ? `${m.babyAgeMonths} luni` : ROLE[m.role], ...m.dietaryRestrictions, ...m.allergies.map((a) => `alergic la ${a}`)].filter(Boolean).join(" · ")}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" />
              </button>
            ))}
            <button className="row text-[16px] text-primary" onClick={() => go("/familie/persoana/nou")}><Plus className="h-5 w-5" />Adaugă pe cineva</button>
          </div>
        )}
      </Section>

      {babies.map((b) => <BabySection key={b.id} baby={b} />)}

      <Section title="Regulile casei" hint="Asistentul le respectă în idei, în plan și în rețetele scrise de el.">
        {settings && <InlineNote value={settings.principles} placeholder="Scrie ce contează la voi: zile de post, ce evitați, ce preferați." saving={saveSettings.isPending}
          onCommit={async (v) => { await saveSettings.mutateAsync({ data: { principles: v } }); k.refresh(); }} />}
      </Section>

      <Notifications />

      <Section title="Cont">
        <div className="group-list">
          {settings && <InlineRowField label="Buget pe săptămână" numeric suffix="lei" value={String(settings.weeklyBudget)}
            onCommit={async (v) => { await saveSettings.mutateAsync({ data: { weeklyBudget: Number(v) } }); k.refresh(); }} />}
          {settings && <InlineRowField label="Numele bucătăriei" value={settings.householdName}
            onCommit={async (v) => { await saveSettings.mutateAsync({ data: { householdName: v } }); k.refresh(); }} />}
          {!LOCAL && <button className="row text-[16px] text-destructive" onClick={() => supabase.auth.signOut()}><LogOut className="h-5 w-5" />Ieși din cont</button>}
        </div>
      </Section>

    </Page>
  );
}

function BabySection({ baby }: { baby: HouseholdMember }) {
  const { data: logs } = useListBabyAllergens({ memberId: baby.id });
  const [, go] = useLocation();
  const [ideas, setIdeas] = useState<AllergenSuggestion[] | null>(null);
  const ask = useAiNextAllergen();
  const run = async () => { try { setIdeas((await ask.mutateAsync({ data: { memberId: baby.id } })).suggestions); } catch (e) { toast(aiErrorText(e)); } };
  const sorted = [...(logs ?? [])].sort((a, b) => b.introducedAt.localeCompare(a.introducedAt));
  return (
    <Section title={`Alimente noi pentru ${baby.name}`} className="scroll-mt-20">
      <div id="iosif" />
      <div className="group-list" style={{ ["--sep" as string]: "40px" }}>
        {sorted.map((l) => (
          <button key={l.id} className="row" onClick={() => go(`/familie/alergen/${l.id}?copil=${baby.id}`)}>
            <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: ALLERGEN_TONE[l.reactionStatus] }} aria-label={ALLERGEN_STATUS[l.reactionStatus]} />
            <span className="min-w-0 flex-1">
              <span className="block text-[16px]">{l.allergen}</span>
              <span className="block truncate text-[13px] text-muted-foreground">{count(l.exposureCount, "dată", "ori")} · din {dayWord(l.introducedAt)} · {ALLERGEN_STATUS[l.reactionStatus].toLowerCase()}</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" />
          </button>
        ))}
        <button className="row text-[16px] text-primary" onClick={() => go(`/familie/alergen/nou?copil=${baby.id}`)}><Plus className="h-5 w-5" />Notează un aliment nou</button>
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
    </Section>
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

