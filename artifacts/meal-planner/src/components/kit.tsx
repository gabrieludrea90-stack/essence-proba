import type { ReactNode, InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { AlertTriangle, RotateCw } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

export function PageHeader({ kicker, title, children }: { kicker: string; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="rise mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <div className="label-tag text-primary">{kicker}</div>
        <h1 className="mt-1 text-4xl font-extrabold leading-[0.95] md:text-5xl">{title}</h1>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="text-xl font-semibold">{children}</h2>
      {action}
    </div>
  );
}

export function Btn({
  variant = "primary",
  className,
  ...p
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "soft" | "danger" | "dark" }) {
  const v = {
    primary: "bg-primary text-primary-foreground shadow-[0_3px_0_hsl(14_70%_40%)] active:translate-y-[2px] active:shadow-[0_1px_0_hsl(14_70%_40%)]",
    dark: "bg-foreground text-background shadow-[0_3px_0_hsl(340_30%_8%)] active:translate-y-[2px] active:shadow-none",
    soft: "bg-card border border-border text-foreground shadow-[0_2px_0_hsl(var(--border))] active:translate-y-[1px] active:shadow-none",
    ghost: "text-foreground hover:bg-muted",
    danger: "bg-destructive/10 text-destructive hover:bg-destructive/15",
  }[variant];
  return (
    <button
      {...p}
      className={cn(
        "inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition-all disabled:pointer-events-none disabled:opacity-50",
        v,
        className,
      )}
    />
  );
}

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="label-tag mb-1.5 block text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
const inputCls =
  "w-full rounded-xl border border-input bg-background/60 px-3 py-2.5 text-[15px] outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20";
export const TextIn = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cn(inputCls, p.className)} />;
export const AreaIn = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea rows={3} {...p} className={cn(inputCls, p.className)} />;
export function SelectIn({ options, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { options: Record<string, string> }) {
  return (
    <select {...p} className={cn(inputCls, "appearance-none", p.className)}>
      {Object.entries(options).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </select>
  );
}

export function Drawer({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const mobile = useIsMobile();
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={mobile ? "bottom" : "right"}
        className={cn("overflow-y-auto bg-card", mobile ? "max-h-[92dvh] rounded-t-3xl" : "w-full sm:max-w-md")}
      >
        {mobile && <div className="mx-auto -mt-2 mb-2 h-1.5 w-12 rounded-full bg-border" />}
        <SheetHeader className="text-left">
          <SheetTitle className="font-display text-2xl">{title}</SheetTitle>
          {description && <SheetDescription>{description}</SheetDescription>}
        </SheetHeader>
        <div className="px-4 pb-8">{children}</div>
      </SheetContent>
    </Sheet>
  );
}

export function Empty({ title, body, art, action }: { title: string; body: string; art?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rise flex flex-col items-center rounded-3xl border-2 border-dashed border-border px-6 py-10 text-center">
      <div className="mb-4">{art ?? <JarArt />}</div>
      <h3 className="text-xl font-semibold">{title}</h3>
      <p className="mt-1 max-w-xs text-sm text-muted-foreground">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function JarArt() {
  return (
    <svg width="76" height="76" viewBox="0 0 76 76" fill="none" aria-hidden>
      <rect x="20" y="10" width="36" height="9" rx="3" fill="hsl(var(--primary))" />
      <path d="M17 24c0-3 2-5 5-5h32c3 0 5 2 5 5v38c0 4-3 7-7 7H24c-4 0-7-3-7-7V24z" fill="hsl(var(--card))" stroke="hsl(var(--foreground))" strokeWidth="2.5" />
      <rect x="24" y="36" width="28" height="14" rx="3" fill="hsl(var(--accent))" />
      <path d="M28 43h20" stroke="hsl(var(--foreground))" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function ErrorBox({ onRetry, what = "this shelf" }: { onRetry: () => void; what?: string }) {
  return (
    <div className="rise flex flex-col items-center rounded-3xl bg-destructive/8 px-6 py-10 text-center">
      <AlertTriangle className="mb-3 h-8 w-8 text-destructive" />
      <h3 className="text-xl font-semibold">Couldn't reach {what}</h3>
      <p className="mt-1 text-sm text-muted-foreground">The kitchen's a little busy. Give it another go.</p>
      <Btn variant="dark" className="mt-4" onClick={onRetry} data-testid="button-retry">
        <RotateCw className="h-4 w-4" /> Try again
      </Btn>
    </div>
  );
}

export function Skel({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-2xl bg-muted", className)} />;
}
export function SkelList({ n = 4 }: { n?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: n }).map((_, i) => (
        <Skel key={i} className="h-20" />
      ))}
    </div>
  );
}

export function Pill({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", className)}>{children}</span>;
}

export function Chips<T extends string>({
  value,
  onChange,
  options,
  testid,
}: {
  value: T;
  onChange: (v: T) => void;
  options: [T, string][];
  testid: string;
}) {
  return (
    <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
      {options.map(([k, l]) => (
        <button
          key={k}
          data-testid={`${testid}-${k}`}
          onClick={() => onChange(k)}
          className={cn(
            "shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-all",
            value === k ? "border-foreground bg-foreground text-background" : "border-border bg-card hover:border-foreground/40",
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
