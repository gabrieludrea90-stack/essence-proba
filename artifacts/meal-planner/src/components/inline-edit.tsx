// Editing where the value is (Settings, Notes): saved when you leave the field, no buttons.
// Writing down something new happens in a form sheet (Reminders, Calendar): X to drop it, ✓ to keep it, the field near the top so the keyboard never covers it.
// Fields stay in the page itself, so Safari moves the page for the keyboard as it does for any form.
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useCreateMealLog, useListMembers, useListRecipes } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DetailSheet, Field } from "@/components/detail-sheet";
import { PeoplePicker, ChipChoice } from "@/components/choices";
import { useKitchen } from "@/components/kitchen";
import { isoDay, mealNow, nowTime } from "@/lib/kitchen";

/** A list row whose value is a field: saved when the field loses focus or on Enter; Escape puts the old value back. */
export function InlineRowField({ label, value, onCommit, suffix, numeric }: {
  label: string; value: string; onCommit: (v: string) => void; suffix?: string; numeric?: boolean;
}) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  const commit = () => { const t = v.trim(); if (!t || t === value) { setV(value); return; } onCommit(t); };
  return (
    <label className="row justify-between gap-3 text-[16px]">
      <span className="shrink-0">{label}</span>
      <span className="flex min-w-0 flex-1 items-center justify-end gap-1 text-muted-foreground">
        <input value={v} aria-label={label} inputMode={numeric ? "numeric" : undefined} enterKeyHint="done"
          onChange={(e) => setV(numeric ? e.target.value.replace(/\D/g, "") : e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") { setV(value); (e.target as HTMLInputElement).blur(); } }}
          className="min-w-0 flex-1 bg-transparent text-right text-[16px] text-foreground outline-none focus:text-primary" />
        {suffix && <span>{suffix}</span>}
      </span>
    </label>
  );
}

/** A long note that is simply a text box: saved when you leave it (as in Notes and Settings), no buttons. */
export function InlineNote({ value, placeholder, onCommit }: { value: string; placeholder: string; onCommit: (v: string) => Promise<void> }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return (
    <Textarea value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)} rows={Math.max(4, Math.ceil(v.length / 38) + 1)}
      onBlur={async () => { if (v.trim() !== value.trim()) { await onCommit(v.trim()); toast("Regulile s-au salvat"); } }}
      className="resize-none text-[15px] leading-relaxed" aria-label="Regulile casei" />
  );
}

const MEAL_CHOICES = [["breakfast", "Mic dejun"], ["lunch", "Prânz"], ["dinner", "Cină"], ["snack", "Gustare"]] as const;
/** Writing down a meal: a form sheet, X to drop it, ✓ to note it. */
export function MealSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const k = useKitchen();
  const { data: members } = useListMembers();
  const { data: recipes } = useListRecipes();
  const create = useCreateMealLog();
  const [title, setTitle] = useState("");
  const [who, setWho] = useState<number[] | null>(null);
  const [meal, setMeal] = useState<(typeof MEAL_CHOICES)[number][0]>(mealNow());
  useEffect(() => { if (open) { setTitle(""); setWho(null); setMeal(mealNow()); } }, [open]);
  const eaters = who ?? (members ?? []).map((m) => m.id);
  const hints = title.trim().length > 1 ? (recipes ?? []).filter((r) => r.title.toLowerCase().includes(title.trim().toLowerCase()) && r.title !== title.trim()).slice(0, 4) : [];
  const save = async () => {
    const recipeId = recipes?.find((r) => r.title === title.trim())?.id ?? null;
    for (const memberId of eaters) await create.mutateAsync({ data: { date: isoDay(), memberId, title: title.trim(), mealType: meal, time: nowTime(), recipeId } });
    k.refresh(); onOpenChange(false);
  };
  return (
    <DetailSheet open={open} onOpenChange={onOpenChange} title="Notează o masă" tall
      confirm={{ label: "Notează", onClick: save, disabled: !title.trim() || !eaters.length, busy: create.isPending }}>
      <div className="space-y-5 pt-1">
        <Field label="Ce ați mâncat"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="ex. supă de legume" autoCapitalize="sentences" enterKeyHint="done" /></Field>
        {hints.length > 0 && <div className="-mt-3 flex flex-wrap gap-2">{hints.map((r) => <button key={r.id} type="button" className="rounded-full bg-muted px-3 py-1.5 text-[14px]" onClick={() => setTitle(r.title)}>{r.title}</button>)}</div>}
        <Field label="Cine"><PeoplePicker members={members ?? []} value={eaters} onChange={setWho} /></Field>
        <Field label="Masa"><ChipChoice options={MEAL_CHOICES} value={meal} onChange={(v) => setMeal(v as typeof meal)} className="flex-wrap" /></Field>
      </div>
    </DetailSheet>
  );
}
