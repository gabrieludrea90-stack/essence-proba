// Editing in place, for a value or a short note: no new page for one field.
// Fields stay in the page itself, so Safari moves the page for the keyboard as it does for any form.
import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { useCreateMealLog, useListMembers, useListRecipes } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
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

/** A long note shown as text; tapping it turns it into a text box in the same place, with Gata / Renunță under it. */
export function InlineNote({ value, placeholder, onCommit, saving }: { value: string; placeholder: string; onCommit: (v: string) => Promise<void>; saving?: boolean }) {
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(value);
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (!edit) setV(value); }, [value, edit]);
  useEffect(() => { if (edit) { const t = ref.current; t?.focus(); t?.setSelectionRange(t.value.length, t.value.length); } }, [edit]);
  if (!edit) return (
    <button className="surface row-press block w-full px-4 py-3.5 text-left" onClick={() => setEdit(true)}>
      <span className="block whitespace-pre-wrap text-[15px] leading-relaxed">{value || <span className="text-muted-foreground">{placeholder}</span>}</span>
    </button>
  );
  return (
    <div className="surface px-4 py-3">
      <Textarea ref={ref} value={v} onChange={(e) => setV(e.target.value)} rows={8}
        className="min-h-[180px] resize-none border-0 bg-transparent p-0 text-[15px] leading-relaxed shadow-none focus-visible:ring-0" />
      <div className="mt-2 flex justify-end gap-2">
        <Button variant="ghost" onClick={() => { setV(value); setEdit(false); }}>Renunță</Button>
        <Button onClick={async () => { await onCommit(v.trim()); setEdit(false); }} disabled={saving || v.trim() === value.trim()}>{saving && <Loader2 className="animate-spin" />}Gata</Button>
      </div>
    </div>
  );
}

const MEAL_CHOICES = [["breakfast", "Mic dejun"], ["lunch", "Prânz"], ["dinner", "Cină"], ["snack", "Gustare"]] as const;
/** Writing down a meal, in place under "Mâncat azi". */
export function MealComposer({ onDone, first }: { onDone: () => void; first?: boolean }) {
  const k = useKitchen();
  const { data: members } = useListMembers();
  const { data: recipes } = useListRecipes();
  const create = useCreateMealLog();
  const [title, setTitle] = useState("");
  const [who, setWho] = useState<number[] | null>(null);
  const [meal, setMeal] = useState<(typeof MEAL_CHOICES)[number][0]>(mealNow());
  const eaters = who ?? (members ?? []).map((m) => m.id);
  const hints = title.trim().length > 1 ? (recipes ?? []).filter((r) => r.title.toLowerCase().includes(title.trim().toLowerCase()) && r.title !== title.trim()).slice(0, 4) : [];
  const save = async () => {
    const recipeId = recipes?.find((r) => r.title === title.trim())?.id ?? null;
    for (const memberId of eaters) await create.mutateAsync({ data: { date: isoDay(), memberId, title: title.trim(), mealType: meal, time: nowTime(), recipeId } });
    k.refresh(); onDone();
  };
  return (
    <div className={`surface space-y-3.5 px-4 py-3.5 ${first ? "" : "mt-2.5"}`}>
      <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ce ați mâncat, ex. supă de legume" autoCapitalize="sentences" enterKeyHint="done" aria-label="Ce ați mâncat" />
      {hints.length > 0 && <div className="-mt-1 flex flex-wrap gap-2">{hints.map((r) => <button key={r.id} type="button" className="rounded-full bg-muted px-3 py-1.5 text-[14px]" onClick={() => setTitle(r.title)}>{r.title}</button>)}</div>}
      <PeoplePicker members={members ?? []} value={eaters} onChange={setWho} />
      <ChipChoice options={MEAL_CHOICES} value={meal} onChange={(v) => setMeal(v as typeof meal)} className="flex-wrap" />
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" size="lg" onClick={onDone}>Renunță</Button>
        <Button size="lg" onClick={save} disabled={!title.trim() || !eaters.length || create.isPending}>{create.isPending && <Loader2 className="animate-spin" />}Notează</Button>
      </div>
    </div>
  );
}
