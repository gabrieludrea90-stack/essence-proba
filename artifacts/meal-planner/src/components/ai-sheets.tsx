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
