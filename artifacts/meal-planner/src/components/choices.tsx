// Choice rows built from the shadcn ToggleGroup with the shared "chip" style.
import { Check, Leaf } from "lucide-react";
import type { HouseholdMember } from "@workspace/api-client-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Toggle } from "@/components/ui/toggle";
import { cn } from "@/lib/utils";

const Dot = ({ color }: { color: string }) => <span aria-hidden className="h-2 w-2 shrink-0 rounded-full ring-1 ring-white/70" style={{ background: color }} />;

export function PeoplePicker({ members, value, onChange, single, className }: {
  members: Pick<HouseholdMember, "id" | "name" | "avatarColor">[]; value: number[]; onChange: (v: number[]) => void; single?: boolean; className?: string;
}) {
  const items = members.map((m) => (
    // Selected: a check in place of the colour dot (Material's filter chip), so a dot that matches the fill never disappears.
    <ToggleGroupItem key={m.id} value={String(m.id)} variant="chip" size="chip" aria-label={m.name} className="group">
      <span className="contents group-data-[state=on]:hidden"><Dot color={m.avatarColor} /></span>
      <Check aria-hidden className="hidden h-3.5 w-3.5 group-data-[state=on]:block" strokeWidth={3} />{m.name}
    </ToggleGroupItem>
  ));
  return single
    ? <ToggleGroup type="single" value={value[0] ? String(value[0]) : ""} onValueChange={(v) => v && onChange([Number(v)])} className={cn("flex-wrap justify-start gap-1.5", className)}>{items}</ToggleGroup>
    : <ToggleGroup type="multiple" value={value.map(String)} onValueChange={(v) => onChange(v.map(Number))} className={cn("flex-wrap justify-start gap-1.5", className)}>{items}</ToggleGroup>;
}

export function FastingToggle({ pressed, onChange }: { pressed: boolean; onChange: (p: boolean) => void }) {
  return <Toggle variant="chip" size="chip" pressed={pressed} onPressedChange={onChange}><Leaf />De post</Toggle>;
}

export function ChipChoice<T extends string>({ options, value, onChange, className }: {
  options: ReadonlyArray<readonly [T, string]>; value: T; onChange: (v: T) => void; className?: string;
}) {
  return (
    <ToggleGroup type="single" value={value} onValueChange={(v) => v && onChange(v as T)} className={cn("justify-start gap-1.5", className)}>
      {options.map(([k, l]) => <ToggleGroupItem key={k} value={k} variant="chip" size="chip" className="shrink-0">{l}</ToggleGroupItem>)}
    </ToggleGroup>
  );
}

const STATES = [["g", "În stoc", "hsl(var(--ok))"], ["y", "Pe terminate", "hsl(var(--warn))"], ["r", "Terminat", "hsl(var(--destructive))"]] as const;
/** Segmented control, as in iOS: three states side by side, the chosen one raised. */
export function StockStatePicker({ value, onChange }: { value: "g" | "y" | "r"; onChange: (v: "g" | "y" | "r") => void }) {
  return (
    <ToggleGroup type="single" value={value} onValueChange={(v) => v && onChange(v as "g")} className="grid grid-cols-3 gap-0.5 rounded-xl bg-muted p-[3px]">
      {STATES.map(([k, l, c]) => (
        <ToggleGroupItem key={k} value={k} className="h-9 gap-1.5 whitespace-nowrap rounded-[9px] px-1 text-[14px] font-medium text-muted-foreground hover:bg-transparent data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-[0_1px_3px_rgba(0,0,0,.12)]">
          <Dot color={c} />{l}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
