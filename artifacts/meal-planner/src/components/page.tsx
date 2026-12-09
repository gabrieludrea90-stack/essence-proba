// The frame of every screen, as on iPhone: a bar that stays on top with the buttons, a large title that scrolls away
// and leaves its short form in the bar, then grouped sections.
import { forwardRef, useEffect, useRef, useState, type ReactNode, type ComponentProps } from "react";
import { Link } from "wouter";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

export function Page({ title, sub, actions, back, children, className }: {
  title: string; sub?: ReactNode; actions?: ReactNode; back?: { href: string; label: string }; children: ReactNode; className?: string;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setCompact(!e.isIntersecting), { rootMargin: "-56px 0px 0px 0px", threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div className={cn("fade-in", className)}>
      <div className={cn("sticky top-0 z-30 -mx-4 bg-background px-4 pt-[env(safe-area-inset-top)] transition-shadow sm:-mx-6 sm:px-6", compact && "hairline-b")}>
        <div className="relative flex h-[52px] items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center">
            {back && (
              <Link href={back.href} className="-ml-2 flex h-11 items-center gap-0.5 pr-2 text-[17px] text-primary" aria-label={`Înapoi la ${back.label}`}>
                <ChevronLeft className="h-6 w-6" strokeWidth={2.2} />{back.label}
              </Link>
            )}
          </div>
          <div aria-hidden className={cn("pointer-events-none absolute left-1/2 max-w-[52%] -translate-x-1/2 truncate text-[17px] font-semibold transition-opacity duration-200", compact ? "opacity-100" : "opacity-0")}>{title}</div>
          <div className="flex shrink-0 items-center gap-2">{actions}</div>
        </div>
      </div>
      <header className="pb-5 pt-1">
        <h1 ref={titleRef} className="text-[32px] font-semibold leading-[1.1] sm:text-[38px]">{title}</h1>
        {sub && <div className="mt-1 text-[15px] text-muted-foreground">{sub}</div>}
      </header>
      <div className="space-y-7">{children}</div>
    </div>
  );
}

export const NavButton = forwardRef<HTMLButtonElement, ComponentProps<"button"> & { label: string }>(function NavButton({ label, className, children, ...rest }, ref) {
  return (
    <button ref={ref} type="button" aria-label={label} title={label}
      className={cn("press grid h-9 w-9 place-items-center rounded-full bg-card text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary shadow-[var(--shadow-sm)] ring-1 ring-[hsl(var(--card-border))] data-[state=open]:ring-primary/40 [&_svg]:h-[18px] [&_svg]:w-[18px]", className)} {...rest}>
      {children}
    </button>
  );
});

export function Section({ title, action, children, className, hint }: { title?: string; action?: ReactNode; children: ReactNode; className?: string; hint?: string }) {
  return (
    <section className={className}>
      {(title || action) && (
        <div className="mb-2.5 flex items-baseline justify-between gap-3 px-1">
          {title && <h2 className="text-[20px] font-semibold leading-tight">{title}</h2>}
          {action}
        </div>
      )}
      {children}
      {hint && <p className="mt-2 px-4 text-[13px] text-muted-foreground">{hint}</p>}
    </section>
  );
}

export function TextAction({ children, className, ...rest }: ComponentProps<"button">) {
  return <button type="button" className={cn("text-[15px] font-medium text-primary active:opacity-60", className)} {...rest}>{children}</button>;
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="group-list" aria-busy="true" aria-label="Se încarcă">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="row">
          <div className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-muted" />
          <div className="flex-1 space-y-2"><div className="h-3.5 w-2/5 animate-pulse rounded bg-muted" /><div className="h-3 w-1/4 animate-pulse rounded bg-muted" /></div>
        </div>
      ))}
    </div>
  );
}

/** What an empty place is, and the first step: one line, one action. */
export function Empty({ title, action, icon }: { title: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="surface flex flex-col items-center gap-3 px-6 py-8 text-center">
      {icon && <div className="text-muted-foreground [&_svg]:h-7 [&_svg]:w-7">{icon}</div>}
      <p className="text-[15px] text-muted-foreground">{title}</p>
      {action}
    </div>
  );
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="surface flex flex-col items-center gap-3 px-6 py-8 text-center" role="alert">
      <p className="text-[15px]">Datele nu s-au încărcat.</p>
      <TextAction onClick={onRetry}>Încearcă din nou</TextAction>
    </div>
  );
}
