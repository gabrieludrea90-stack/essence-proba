// The assistant: one entry (the sparkle button) that lists what it can do, and the sheets for each job.
import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { BookOpen, CalendarRange, Camera, ChefHat, Link2, Loader2, PenLine, Receipt, ShoppingBasket, Sparkles, Baby, ChevronRight } from "lucide-react";
import {
  type RecipeDraft, type ShoppingSuggestion,
  useAiIdeas, useAiImportRecipe, useAiWriteRecipe, useAiShoppingSuggestions, useCreateGroceryItem,
  useListMembers, useListPantryProducts, useGetHouseholdSettings,
} from "@workspace/api-client-react";
import { DetailSheet } from "@/components/detail-sheet";
import { PeoplePicker, FastingToggle, ChipChoice } from "@/components/choices";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Plate } from "@/lib/plate";
import { aiErrorText, missingOf, todayDay } from "@/lib/kitchen";
import { useKitchen } from "@/components/kitchen";
import { toJpegBase64 } from "@/components/add-food-sheet";
import { DAY_NAME } from "@/lib/ro";
import { cn } from "@/lib/utils";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
export function useFastingToday() {
  const { data: s } = useGetHouseholdSettings();
  const { data: members } = useListMembers();
  const text = norm([s?.principles ?? "", ...(members ?? []).map((m) => m.scheduleNote ?? "")].join(" "));
  const day = norm(DAY_NAME[todayDay()]).slice(0, 5);
  return text.includes("post") && text.includes(day);
}

export function AssistantSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const k = useKitchen();
  const [, go] = useLocation();
  const items: Array<[typeof Sparkles, string, string, () => void]> = [
    [ChefHat, "Ce gătim azi?", "Trei idei din ce aveți acasă", () => k.open({ kind: "ideas" })],
    [CalendarRange, "Planifică săptămâna", "Completează zilele libere din rețetele voastre", () => { onOpenChange(false); go("/plan?completeaza=1"); }],
    [Link2, "Rețetă dintr-un link sau o poză", "De pe un site sau din cartea de bucate", () => k.open({ kind: "new-recipe", how: "link" })],
    [PenLine, "Scrie o rețetă", "Spui ce ai în minte, primești rețeta", () => k.open({ kind: "new-recipe", how: "describe" })],
    [Receipt, "Adaugă cumpărăturile", "Din poza bonului sau dintr-o listă scrisă", () => k.open({ kind: "add-food" })],
    [ShoppingBasket, "Ce mai trebuie cumpărat?", "Din plan și din ce se termină", () => k.open({ kind: "shopping" })],
    [Baby, "Ce urmează pentru Iosif", "Următorii alergeni de introdus", () => { onOpenChange(false); go("/familie#iosif"); }],
  ];
  return (
    <DetailSheet open={open} onOpenChange={onOpenChange} title="Asistentul">
      <div className="group-list mt-1" style={{ ["--sep" as string]: "64px" }}>
        {items.map(([Icon, title, sub, on]) => (
          <button key={title} className="row min-h-[64px]" onClick={on}>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground"><Icon className="h-[18px] w-[18px]" /></span>
            <span className="min-w-0 flex-1"><span className="block text-[16px] font-medium">{title}</span><span className="block text-[13px] text-muted-foreground">{sub}</span></span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" />
          </button>
        ))}
      </div>
      <p className="mt-3 px-4 text-[13px] text-muted-foreground">Asistentul ține cont de principiile casei, de alergii și de vârsta lui Iosif.</p>
    </DetailSheet>
  );
}

/** A recipe card the assistant proposes: picture, name, time, and how much is at home. */
export function DraftCard({ r, onOpen }: { r: RecipeDraft; onOpen: () => void }) {
  const { data: products } = useListPantryProducts({});
  const miss = missingOf(r, products).length;
  return (
    <button onClick={onOpen} className="press surface flex w-full items-center gap-3 p-2.5 pr-4 text-left">
      <span className="tile-bg h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl"><Plate title={r.title} ingredients={r.ingredients.map((i) => i.name)} mode="thumb" className="h-full w-full" /></span>
      <span className="min-w-0 flex-1">
        <span className="line-2 block text-[16px] font-semibold leading-snug">{r.title}</span>
        <span className="mt-0.5 block text-[13px] text-muted-foreground">{r.prepMinutes} min · {miss ? `lipsesc ${miss}` : "aveți tot"}{r.isFasting ? " · de post" : ""}</span>
      </span>
    </button>
  );
}

export function IdeasSheet({ wish: initial, open, onOpenChange }: { wish?: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  const k = useKitchen();
  const { data: members } = useListMembers();
  const fastingToday = useFastingToday();
  const [wish, setWish] = useState(initial ?? "");
  const [who, setWho] = useState<number[]>([]);
  const [fasting, setFasting] = useState(false);
  const [ideas, setIdeas] = useState<RecipeDraft[] | null>(null);
  const ask = useAiIdeas();
  useEffect(() => { if (open) { setWish(initial ?? ""); setIdeas(null); setFasting(fastingToday); setWho((members ?? []).map((m) => m.id)); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const run = async () => {
    try { const r = await ask.mutateAsync({ data: { wish: wish.trim() || undefined, memberIds: who, fasting } }); setIdeas(r.recipes); }
    catch (e) { toast(aiErrorText(e)); }
  };
  return (
    <DetailSheet open={open} onOpenChange={onOpenChange} title="Ce gătim azi?"
      footer={<Button size="lg" className="w-full" onClick={run} disabled={ask.isPending || !who.length}>{ask.isPending ? <><Loader2 className="animate-spin" />Caut idei…</> : <><Sparkles />{ideas ? "Alte trei idei" : "Propune trei idei"}</>}</Button>}>
      <div className="space-y-5 pt-1">
        <Input value={wish} onChange={(e) => setWish(e.target.value)} placeholder="Poftă, opțional: ceva cald, cu pește…" enterKeyHint="search" onKeyDown={(e) => e.key === "Enter" && run()} />
        <div><div className="mb-2 px-1 text-[13px] font-medium text-muted-foreground">Mănâncă</div>
          <div className="flex flex-wrap gap-2"><PeoplePicker members={members ?? []} value={who} onChange={setWho} /><FastingToggle pressed={fasting} onChange={setFasting} /></div></div>
        {ideas && (
          <div className="space-y-2.5">
            {ideas.map((r) => <DraftCard key={r.title} r={r} onOpen={() => k.open({ kind: "recipe", recipe: r })} />)}
          </div>
        )}
      </div>
    </DetailSheet>
  );
}

const HOW = [["link", "Link"], ["photo", "Poză"], ["text", "Text"], ["describe", "Descrie"]] as const;
type How = (typeof HOW)[number][0];

export function NewRecipeSheet({ how: initial, open, onOpenChange }: { how: "link" | "photo" | "describe"; open: boolean; onOpenChange: (o: boolean) => void }) {
  const k = useKitchen();
  const [how, setHow] = useState<How>(initial);
  const [value, setValue] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const imp = useAiImportRecipe();
  const write = useAiWriteRecipe();
  useEffect(() => { if (open) { setHow(initial); setValue(""); setPhoto(null); } }, [open, initial]);
  const busy = imp.isPending || write.isPending;
  const ready = how === "photo" ? !!photo : value.trim().length > 2;
  const run = async () => {
    try {
      let r: RecipeDraft;
      if (how === "describe") r = await write.mutateAsync({ data: { description: value.trim() } });
      else if (how === "photo" && photo) { const img = await toJpegBase64(photo); r = await imp.mutateAsync({ data: { imageBase64: img.data, imageType: img.type } }); }
      else if (how === "link") r = await imp.mutateAsync({ data: { url: value.trim() } });
      else r = await imp.mutateAsync({ data: { text: value.trim() } });
      k.open({ kind: "recipe", recipe: r });
    } catch (e) { toast(aiErrorText(e)); }
  };
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : ""), [photo]);
  return (
    <DetailSheet open={open} onOpenChange={onOpenChange} title="Rețetă nouă"
      footer={<Button size="lg" className="w-full" onClick={run} disabled={!ready || busy}>{busy ? <><Loader2 className="animate-spin" />Citesc rețeta…</> : how === "describe" ? <><Sparkles />Scrie rețeta</> : <><BookOpen />Adaugă rețeta</>}</Button>}>
      <div className="space-y-4 pt-1">
        <ChipChoice options={HOW} value={how} onChange={(v) => { setHow(v); setValue(""); }} className="grid grid-cols-4" />
        {how === "link" && <Input type="url" inputMode="url" value={value} onChange={(e) => setValue(e.target.value)} placeholder="https://…" autoFocus />}
        {how === "text" && <Textarea rows={8} value={value} onChange={(e) => setValue(e.target.value)} placeholder="Lipește aici rețeta copiată de oriunde." />}
        {how === "describe" && <Textarea rows={4} value={value} onChange={(e) => setValue(e.target.value)} placeholder="ex. o ciorbă de post cu ce avem în frigider, gata în 40 de minute" />}
        {how === "photo" && (
          <label className={cn("surface flex min-h-40 cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden text-center", photo && "p-0")}>
            {photo ? <img src={preview} alt="" className="max-h-72 w-full object-contain" /> : <><Camera className="h-7 w-7 text-muted-foreground" /><span className="text-[15px] text-muted-foreground">Fotografiază pagina rețetei</span></>}
            <input type="file" accept="image/*" className="hidden" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
          </label>
        )}
        <p className="px-1 text-[13px] text-muted-foreground">Rețeta vine în română, cu varianta pentru Iosif. O verifici înainte s-o salvezi.</p>
      </div>
    </DetailSheet>
  );
}

export function ShoppingIdeasSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const k = useKitchen();
  const ask = useAiShoppingSuggestions();
  const create = useCreateGroceryItem();
  const [items, setItems] = useState<ShoppingSuggestion[] | null>(null);
  const [keep, setKeep] = useState<boolean[]>([]);
  const run = async () => {
    try { const r = await ask.mutateAsync(); setItems(r.items); setKeep(r.items.map(() => true)); } catch (e) { toast(aiErrorText(e)); }
  };
  useEffect(() => { if (open) { setItems(null); void run(); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const add = async () => {
    const chosen = (items ?? []).filter((_, i) => keep[i]);
    for (const it of chosen) await create.mutateAsync({ data: { name: it.name, category: it.category as "produce", quantity: 1, unit: "buc", notes: it.reason } });
    k.refresh(); onOpenChange(false);
    toast(`Pe listă: ${chosen.map((c) => c.name).join(", ")}`);
  };
  const n = keep.filter(Boolean).length;
  return (
    <DetailSheet open={open} onOpenChange={onOpenChange} title="Ce mai trebuie cumpărat?"
      footer={items?.length ? <Button size="lg" className="w-full" onClick={add} disabled={!n || create.isPending}>{create.isPending && <Loader2 className="animate-spin" />}Pune {n} pe listă</Button> : undefined}>
      {!items ? (
        <div className="flex items-center justify-center gap-2 py-12 text-[15px] text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" />Mă uit la plan și la ce se termină…</div>
      ) : items.length === 0 ? (
        <p className="py-10 text-center text-[15px] text-muted-foreground">Aveți tot ce trebuie pentru planul de săptămâna asta.</p>
      ) : (
        <ul className="group-list mt-1" style={{ ["--sep" as string]: "52px" }}>
          {items.map((it, i) => (
            <li key={it.name} className="row"><label className="flex w-full items-center gap-3">
              <Checkbox checked={keep[i]} onCheckedChange={(c) => setKeep((x) => x.map((v, j) => (j === i ? c === true : v)))} className="h-6 w-6 rounded-full" />
              <span className="min-w-0 flex-1"><span className="block text-[16px]">{it.name}</span><span className="block text-[13px] text-muted-foreground">{it.reason}</span></span>
            </label></li>
          ))}
        </ul>
      )}
    </DetailSheet>
  );
}
