import { type ReactNode } from "react";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import {
  Carrot, Milk, Fish, Wheat, Package, Snowflake, Cookie, Baby, Flame, CookingPot,
  RefreshCw, Clock, type LucideIcon,
} from "lucide-react";
import { getGetDashboardSummaryQueryKey } from "@workspace/api-client-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const CATEGORY_KEYS = [
  "produce", "dairy_eggs", "meat_fish", "grains_pasta", "pantry_staples",
  "frozen", "snacks_drinks", "baby_food", "condiments_spices", "leftovers",
] as const;
export const LOCATION_KEYS = [
  "fridge_top", "fridge_middle", "fridge_crisper", "fridge_door", "freezer", "pantry_shelf", "counter", "baby_station",
] as const;
export const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack", "baby_meal"] as const;

const CAT_ICON: Record<string, LucideIcon> = {
  produce: Carrot, dairy_eggs: Milk, meat_fish: Fish, grains_pasta: Wheat, pantry_staples: Package,
  frozen: Snowflake, snacks_drinks: Cookie, baby_food: Baby, condiments_spices: Flame, leftovers: CookingPot,
};
const CAT_TONE: Record<string, string> = {
  produce: "148 32% 30%", dairy_eggs: "42 70% 42%", meat_fish: "8 55% 46%", grains_pasta: "32 50% 40%",
  pantry_staples: "24 25% 38%", frozen: "200 40% 42%", snacks_drinks: "330 30% 44%", baby_food: "38 80% 44%",
  condiments_spices: "14 64% 48%", leftovers: "170 25% 34%",
};

export function CategoryIcon({ category, size = "md" }: { category: string; size?: "sm" | "md" | "lg" }) {
  const Icon = CAT_ICON[category] ?? Package;
  const tone = CAT_TONE[category] ?? "148 32% 30%";
  const box = size === "sm" ? "h-8 w-8 rounded-lg" : size === "lg" ? "h-14 w-14 rounded-2xl" : "h-11 w-11 rounded-xl";
  const ic = size === "sm" ? "h-4 w-4" : size === "lg" ? "h-7 w-7" : "h-5 w-5";
  return (
    <span className={cn("grid shrink-0 place-items-center", box)} style={{ background: `hsl(${tone} / 0.12)`, color: `hsl(${tone})` }}>
      <Icon className={ic} strokeWidth={1.9} />
    </span>
  );
}

export function ExpiryBadge({ days, className, short }: { days: number | null | undefined; className?: string; short?: boolean }) {
  const { expiry } = useI18n();
  if (days === null || days === undefined) return null;
  const cls = days < 0
    ? "bg-destructive text-destructive-foreground"
    : days <= 2
      ? "bg-destructive/12 text-destructive"
      : days <= 5
        ? "bg-accent/30 text-accent-foreground"
        : "bg-secondary text-secondary-foreground";
  return (
    <span className={cn("chip tabular", cls, className)} data-testid="badge-expiry">
      <Clock /> {expiry(days, short)}
    </span>
  );
}

export function PrepChip({ minutes, className }: { minutes: number; className?: string }) {
  const { t } = useI18n();
  return (
    <span className={cn("chip tabular bg-card/90 text-foreground border border-card-border", className)}>
      <Clock /> {minutes} {t("common.min")}
    </span>
  );
}

const IMAGES = ["skillet.jpg", "noodles.jpg", "kitchen.jpg"];
export function mealImage(title: string, mealType?: string) {
  const base = import.meta.env.BASE_URL + "images/";
  if (mealType === "baby_meal" || /baby|bebe|pur[eé]/i.test(title)) return base + "baby.jpg";
  if (/noodle|pasta|ramen|stir|tăiței|paste/i.test(title)) return base + "noodles.jpg";
  let h = 0;
  for (const c of title) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return base + IMAGES[h % IMAGES.length];
}
export const heroImage = () => import.meta.env.BASE_URL + "images/kitchen.jpg";

export function currentWeekStart() {
  const d = new Date();
  const dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow);
  return toISODate(d);
}
export function toISODate(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
export function todayKey() {
  return DAYS[(new Date().getDay() + 6) % 7];
}
export const splitList = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

export function useInvalidate() {
  const qc = useQueryClient();
  return (...keys: QueryKey[]) => {
    for (const k of keys) qc.invalidateQueries({ queryKey: k });
    qc.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
  };
}

export function PageHeader({ eyebrow, title, sub, action }: { eyebrow?: string; title: string; sub?: string; action?: ReactNode }) {
  return (
    <header className="rise flex flex-wrap items-end justify-between gap-4 pb-5 pt-2">
      <div className="min-w-0">
        {eyebrow && <div className="label-tag text-muted-foreground">{eyebrow}</div>}
        <h1 className="text-[2rem] font-semibold leading-[1.05] sm:text-[2.6rem]" data-testid="text-page-title">{title}</h1>
        {sub && <p className="mt-1.5 max-w-xl text-[15px] text-muted-foreground">{sub}</p>}
      </div>
      {action}
    </header>
  );
}

export function SectionTitle({ title, sub, action, icon }: { title: string; sub?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-xl font-semibold leading-tight">{icon}{title}</h2>
        {sub && <p className="mt-0.5 text-sm text-muted-foreground">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <div className="ticket flex flex-col items-center gap-3 px-6 py-10 text-center" data-testid="status-error">
      <p className="font-display text-lg">{t("common.loadError")}</p>
      <button onClick={onRetry} data-testid="button-retry"
        className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
        <RefreshCw className="h-4 w-4" /> {t("common.retry")}
      </button>
    </div>
  );
}

export function EmptyState({ icon, title, sub, action }: { icon: ReactNode; title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[var(--radius)] border border-dashed border-border bg-card/60 px-6 py-10 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-secondary text-primary">{icon}</div>
      <p className="font-display text-lg font-semibold">{title}</p>
      {sub && <p className="max-w-sm text-sm text-muted-foreground">{sub}</p>}
      {action}
    </div>
  );
}

export function SkeletonRows({ n = 4, h = "h-20" }: { n?: number; h?: string }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className={cn("animate-pulse rounded-[var(--radius)] bg-muted", h)} />
      ))}
    </div>
  );
}

export function Pill({ active, onClick, children, testId }: { active: boolean; onClick: () => void; children: ReactNode; testId?: string }) {
  return (
    <button type="button" onClick={onClick} data-testid={testId}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
        active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-muted",
      )}>
      {children}
    </button>
  );
}

export function Avatar({ name, color, size = 36 }: { name: string; color: string; size?: number }) {
  const initials = name.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
  return (
    <span className="grid shrink-0 place-items-center rounded-full font-semibold text-white ring-2 ring-card"
      style={{ width: size, height: size, background: color || "hsl(148 32% 30%)", fontSize: size * 0.38 }}>
      {initials}
    </span>
  );
}
